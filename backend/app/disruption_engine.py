from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from sqlalchemy import DateTime, String, column, select, text, update, values
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import set_committed_value

from app.models import Aircraft, Disruption, Flight


class ScheduledFlight(Protocol):
    id: str
    status: str
    departure_utc: datetime
    arrival_utc: datetime
    manual_departure_utc: datetime | None
    manual_arrival_utc: datetime | None


@dataclass(frozen=True)
class FlightTiming[FlightType: ScheduledFlight]:
    flight: FlightType
    departure: datetime
    arrival: datetime


@dataclass(frozen=True)
class ScheduleConflict:
    first_flight_id: str
    second_flight_id: str
    kind: str


def planned_timing[FlightType: ScheduledFlight](
    flight: FlightType,
) -> FlightTiming[FlightType]:
    return FlightTiming(
        flight,
        flight.manual_departure_utc or flight.departure_utc,
        flight.manual_arrival_utc or flight.arrival_utc,
    )


def propagate[FlightType: ScheduledFlight](
    flights: Sequence[FlightType], delays: dict[str, int], turnaround_minutes: int
) -> list[FlightTiming[FlightType]]:
    turnaround = timedelta(minutes=turnaround_minutes)
    available_at = None
    result = []
    planned = sorted(
        map(planned_timing, flights), key=lambda item: (item.departure, item.flight.id)
    )

    for timing in planned:
        flight = timing.flight
        if flight.status == "Cancelled":
            result.append(timing)
            continue
        departure, arrival = timing.departure, timing.arrival
        if flight.status != "Completed":
            departure += timedelta(minutes=delays.get(flight.id, 0))
            if available_at is not None:
                departure = max(departure, available_at + turnaround)
            arrival = departure + (timing.arrival - timing.departure)
        available_at = (
            max(available_at, arrival) if available_at is not None else arrival
        )
        result.append(FlightTiming(flight, departure, arrival))

    return result


def downstream_impact(
    flights: Sequence[ScheduledFlight],
    delays: dict[str, int],
    turnaround_minutes: int,
    disrupted_flight_id: str,
) -> list[str]:
    current = propagate(flights, delays, turnaround_minutes)
    other_delays = {
        key: delay for key, delay in delays.items() if key != disrupted_flight_id
    }
    baseline = {
        timing.flight.id: timing.departure
        for timing in propagate(flights, other_delays, turnaround_minutes)
    }
    return [
        timing.flight.id
        for timing in current
        if timing.flight.id != disrupted_flight_id
        and timing.departure > baseline[timing.flight.id]
    ]


def detect_conflicts(
    timings: Sequence[FlightTiming], turnaround_minutes: int
) -> list[ScheduleConflict]:
    ordered = sorted(
        (item for item in timings if item.flight.status != "Cancelled"),
        key=lambda item: (item.departure, item.flight.id),
    )
    turnaround = timedelta(minutes=turnaround_minutes)
    conflicts = []
    for index, first in enumerate(ordered):
        for second_index in range(index + 1, len(ordered)):
            second = ordered[second_index]
            gap = second.departure - first.arrival
            if gap >= turnaround:
                break
            kind = "Overlap" if gap < timedelta() else "Insufficient turnaround"
            conflicts.append(ScheduleConflict(first.flight.id, second.flight.id, kind))
    return conflicts


def lock_schedule(db: Session) -> None:
    # All schedule writers take this transaction lock before reading a rotation.
    db.execute(text("SELECT pg_advisory_xact_lock(1397442895, 1)"))


def recalculate(db: Session, aircraft_ids: set[str]) -> None:
    db.flush()
    for aircraft_id in sorted(aircraft_ids):
        aircraft = db.get(Aircraft, aircraft_id)
        if aircraft is None:
            continue
        flights, delays = load_rotation(db, aircraft_id)
        timings = [
            timing
            for timing in propagate(flights, delays, aircraft.turnaround_minutes)
            if timing.departure != timing.flight.adjusted_departure_utc
            or timing.arrival != timing.flight.adjusted_arrival_utc
        ]
        if not timings:
            continue

        # A single UPDATE avoids Psycopg's pipelined executemany on a transaction pooler.
        changes = values(
            column("flight_id", String),
            column("departure", DateTime(timezone=True)),
            column("arrival", DateTime(timezone=True)),
            name="timing",
        ).data([(item.flight.id, item.departure, item.arrival) for item in timings])
        db.execute(
            update(Flight.__table__)
            .where(Flight.id == changes.c.flight_id)
            .values(
                adjusted_departure_utc=changes.c.departure,
                adjusted_arrival_utc=changes.c.arrival,
            )
        )
        for timing in timings:
            set_committed_value(
                timing.flight, "adjusted_departure_utc", timing.departure
            )
            set_committed_value(timing.flight, "adjusted_arrival_utc", timing.arrival)


def load_rotation(db: Session, aircraft_id: str) -> tuple[list[Flight], dict[str, int]]:
    flights = list(db.scalars(select(Flight).where(Flight.aircraft_id == aircraft_id)))
    delays = dict(
        db.execute(
            select(Disruption.flight_id, Disruption.delay_minutes)
            .join(Flight)
            .where(Flight.aircraft_id == aircraft_id, Disruption.status == "Active")
        ).all()
    )
    return flights, delays
