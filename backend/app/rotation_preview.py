from datetime import UTC, datetime, timedelta
from typing import Literal

from app.disruption_engine import propagate
from app.schemas.operations import ApiSchema, FlightResponse, UtcDateTime

MAX_PREVIEW_DELAY = 120
TURNAROUND_MINUTES = 45

ROTATION = (
    ("SK 152", "MSP", "ORD", 8 * 60, 9 * 60 + 25),
    ("SK 418", "ORD", "DTW", 10 * 60 + 25, 11 * 60 + 35),
    ("SK 263", "DTW", "MSP", 12 * 60 + 45, 14 * 60 + 30),
    ("SK 341", "MSP", "DEN", 15 * 60 + 50, 18 * 60),
    ("SK 506", "DEN", "SLC", 19 * 60 + 5, 20 * 60 + 30),
)


class PreviewLeg(FlightResponse):
    impact: Literal["direct", "downstream", "recovered", "on-schedule"]
    departure_delay_minutes: int
    scheduled_ground_minutes: int | None
    buffer_minutes: int | None
    absorbed_minutes: int
    projected_ready_utc: UtcDateTime | None


class RotationPreview(ApiSchema):
    initial_delay_minutes: int
    turnaround_minutes: int
    downstream_flights_affected: int
    cumulative_departure_delay_minutes: int
    absorbed_delay_minutes: int
    recovery_flight: str | None
    flights: list[PreviewLeg]


def minutes_between(later: datetime, earlier: datetime) -> int:
    return (later - earlier) // timedelta(minutes=1)


def preview_rotation(delay: int) -> RotationPreview:
    day = datetime(2026, 1, 1, tzinfo=UTC)
    flights = [
        FlightResponse(
            id=f"preview-{index}",
            number=number,
            origin=origin,
            destination=destination,
            aircraft_id="PREVIEW-1",
            status="Scheduled",
            departure_utc=day + timedelta(minutes=departure),
            arrival_utc=day + timedelta(minutes=arrival),
            manual_departure_utc=None,
            manual_arrival_utc=None,
            adjusted_departure_utc=None,
            adjusted_arrival_utc=None,
        )
        for index, (number, origin, destination, departure, arrival) in enumerate(
            ROTATION
        )
    ]
    projected = propagate(flights, {flights[0].id: delay}, TURNAROUND_MINUTES)
    legs = []
    for index, timing in enumerate(projected):
        flight = timing.flight
        departure_delay = minutes_between(timing.departure, flight.departure_utc)
        previous = projected[index - 1] if index else None
        ground = buffer = ready = None
        absorbed = 0
        impact = "on-schedule"
        if departure_delay:
            impact = "downstream" if previous else "direct"
        if previous is not None:
            ground = minutes_between(flight.departure_utc, previous.flight.arrival_utc)
            buffer = ground - TURNAROUND_MINUTES
            ready = previous.arrival + timedelta(minutes=TURNAROUND_MINUTES)
            incoming = minutes_between(previous.arrival, previous.flight.arrival_utc)
            absorbed = incoming - departure_delay
            if incoming > 0 and departure_delay == 0:
                impact = "recovered"
        legs.append(
            PreviewLeg(
                **flight.model_dump(
                    exclude={"adjusted_departure_utc", "adjusted_arrival_utc"}
                ),
                adjusted_departure_utc=timing.departure,
                adjusted_arrival_utc=timing.arrival,
                impact=impact,
                departure_delay_minutes=departure_delay,
                scheduled_ground_minutes=ground,
                buffer_minutes=buffer,
                absorbed_minutes=absorbed,
                projected_ready_utc=ready,
            )
        )

    return RotationPreview(
        initial_delay_minutes=legs[0].departure_delay_minutes,
        turnaround_minutes=TURNAROUND_MINUTES,
        downstream_flights_affected=sum(leg.impact == "downstream" for leg in legs),
        cumulative_departure_delay_minutes=sum(
            leg.departure_delay_minutes for leg in legs
        ),
        absorbed_delay_minutes=sum(leg.absorbed_minutes for leg in legs),
        recovery_flight=next(
            (leg.number for leg in legs if leg.impact == "recovered"), None
        ),
        flights=legs,
    )
