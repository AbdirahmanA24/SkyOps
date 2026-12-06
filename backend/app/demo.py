from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import Field

from app.disruption_engine import (
    detect_conflicts,
    downstream_impact,
    planned_timing,
    propagate,
)
from app.rotation_preview import (
    MAX_PREVIEW_DELAY,
    PREVIEW_AIRCRAFT,
    PREVIEW_DAY,
    PREVIEW_FLIGHT_IDS,
    preview_flights,
)
from app.schemas.operations import (
    AircraftResponse,
    ApiSchema,
    ConflictResponse,
    DisruptionResponse,
    DisruptionUpdate,
    FlightResponse,
    RotationConflicts,
    ScheduleTimes,
)

SESSION_SECONDS = 3600
MAX_REPORTS = 12
MAX_DELAY_MINUTES = 360

LEGS = (
    ("418", "ORD", "LGA", "GUEST-201", 14 * 60, 16 * 60 + 15),
    ("419", "LGA", "ORD", "GUEST-201", 17 * 60 + 20, 19 * 60 + 55),
    ("420", "ORD", "MSP", "GUEST-201", 20 * 60 + 45, 22 * 60 + 15),
    ("207", "DFW", "DEN", "GUEST-202", 15 * 60 + 15, 17 * 60 + 15),
    ("208", "DEN", "DFW", "GUEST-202", 18 * 60 + 15, 20 * 60 + 10),
    ("209", "DFW", "MSP", "GUEST-202", 19 * 60 + 55, 22 * 60 + 10),
)
FLIGHT_IDS = frozenset(f"guest-{number}" for number, *_ in LEGS)
FLEET = (
    AircraftResponse(
        id="GUEST-201",
        registration="N831SX",
        model="Boeing 737-800",
        location="ORD",
        status="Scheduled",
        turnaround_minutes=45,
    ),
    AircraftResponse(
        id="GUEST-202",
        registration="N426SX",
        model="Airbus A320neo",
        location="DFW",
        status="Scheduled",
        turnaround_minutes=40,
    ),
    AircraftResponse(
        id="GUEST-203",
        registration="N654SX",
        model="Embraer E175",
        location="MSP",
        status="Maintenance",
    ),
)


class DemoState(ApiSchema):
    id: UUID
    expires_at: int
    preview_delay: Annotated[int, Field(ge=0, le=MAX_PREVIEW_DELAY)] | None = None
    adjustments: dict[str, ScheduleTimes] = Field(
        default_factory=dict, max_length=len(LEGS)
    )
    reports: list[DisruptionResponse] = Field(max_length=MAX_REPORTS)


class DemoSnapshot(ApiSchema):
    fleet: tuple[AircraftResponse, ...]
    flights: list[FlightResponse]
    disruptions: list[DisruptionResponse]
    impacts: dict[str, list[str]]
    conflicts: dict[str, RotationConflicts]


class AdjustSchedule(ApiSchema):
    action: Literal["adjustSchedule"]
    flight_id: str
    times: ScheduleTimes | None


class SaveDisruption(ApiSchema):
    action: Literal["saveDisruption"]
    disruption_id: str | None = None
    fields: DisruptionUpdate


DemoAction = Annotated[AdjustSchedule | SaveDisruption, Field(discriminator="action")]


def new_state(now: datetime, preview_delay: int | None = None) -> DemoState:
    initial_delay = 45 if preview_delay is None else preview_delay
    affected_flight = "guest-418" if preview_delay is None else PREVIEW_FLIGHT_IDS[0]
    return DemoState(
        id=uuid4(),
        expires_at=int(now.timestamp()) + SESSION_SECONDS,
        preview_delay=preview_delay,
        reports=[
            DisruptionResponse(
                id=str(uuid4()),
                flight_id=affected_flight,
                cause="Weather",
                delay_minutes=initial_delay,
                reported_utc=now,
                status="Active",
            )
        ]
        if initial_delay
        else [],
    )


def schedule_day(state: DemoState) -> datetime:
    if state.preview_delay is not None:
        return PREVIEW_DAY
    return datetime.fromtimestamp(state.expires_at - SESSION_SECONDS, UTC).replace(
        hour=0,
        minute=0,
        second=0,
        microsecond=0,
    )


def apply_action(state: DemoState, command: DemoAction, now: datetime) -> None:
    flight_ids = FLIGHT_IDS if state.preview_delay is None else PREVIEW_FLIGHT_IDS
    if isinstance(command, AdjustSchedule):
        if command.flight_id not in flight_ids:
            raise HTTPException(404, "Demo flight not found.")
        if command.times is None:
            state.adjustments.pop(command.flight_id, None)
            return
        day = schedule_day(state)
        if (
            not day - timedelta(days=1)
            <= command.times.departure_utc
            < command.times.arrival_utc
            <= day + timedelta(days=3)
        ):
            raise HTTPException(
                422, "Keep adjusted times within three days of the demo schedule."
            )
        state.adjustments[command.flight_id] = command.times
        return

    fields = command.fields
    if fields.flight_id not in flight_ids:
        raise HTTPException(404, "Demo flight not found.")
    if fields.delay_minutes > MAX_DELAY_MINUTES:
        raise HTTPException(
            422, f"Demo delays are limited to {MAX_DELAY_MINUTES} minutes."
        )
    existing = next(
        (report for report in state.reports if report.id == command.disruption_id), None
    )
    if command.disruption_id is not None and existing is None:
        raise HTTPException(404, "Demo disruption not found.")
    status = fields.status or (existing.status if existing else "Active")
    if (
        existing
        and existing.status == "Resolved"
        and (fields.flight_id != existing.flight_id or status != "Resolved")
    ):
        raise HTTPException(409, "Keep the flight and status of a resolved disruption.")
    if status == "Active" and any(
        report.id != command.disruption_id
        and report.flight_id == fields.flight_id
        and report.status == "Active"
        for report in state.reports
    ):
        raise HTTPException(409, "This flight already has an active disruption.")
    if existing is None and len(state.reports) >= MAX_REPORTS:
        raise HTTPException(
            409,
            "The demo report limit was reached. Reset the simulation to start again.",
        )
    report = DisruptionResponse(
        id=existing.id if existing else str(uuid4()),
        reported_utc=existing.reported_utc if existing else now,
        **fields.model_dump(exclude={"status"}),
        status=status,
    )
    if existing:
        state.reports[state.reports.index(existing)] = report
    else:
        state.reports.insert(0, report)


def guest_flights(day: datetime) -> list[FlightResponse]:
    return [
        FlightResponse(
            id=f"guest-{number}",
            number=f"SK {number}",
            origin=origin,
            destination=destination,
            aircraft_id=aircraft_id,
            status="Scheduled",
            departure_utc=day + timedelta(minutes=departure),
            arrival_utc=day + timedelta(minutes=arrival),
            manual_departure_utc=None,
            manual_arrival_utc=None,
            adjusted_departure_utc=None,
            adjusted_arrival_utc=None,
        )
        for number, origin, destination, aircraft_id, departure, arrival in LEGS
    ]


def snapshot(state: DemoState) -> DemoSnapshot:
    if state.preview_delay is None:
        fleet, flights = FLEET, guest_flights(schedule_day(state))
    else:
        fleet, flights = (PREVIEW_AIRCRAFT,), preview_flights()
    for flight in flights:
        manual = state.adjustments.get(flight.id)
        if manual is not None:
            flight.manual_departure_utc = manual.departure_utc
            flight.manual_arrival_utc = manual.arrival_utc
    impacts = {}
    conflicts = {}
    for aircraft in fleet:
        rotation = [flight for flight in flights if flight.aircraft_id == aircraft.id]
        flight_ids = {flight.id for flight in rotation}
        active = [
            report
            for report in state.reports
            if report.flight_id in flight_ids and report.status == "Active"
        ]
        delays = {report.flight_id: report.delay_minutes for report in active}
        turnaround = aircraft.turnaround_minutes
        adjusted = propagate(rotation, delays, turnaround)
        for timing in adjusted:
            timing.flight.adjusted_departure_utc = timing.departure
            timing.flight.adjusted_arrival_utc = timing.arrival
        for report in active:
            impacts[report.id] = downstream_impact(
                rotation, delays, turnaround, report.flight_id
            )
        conflicts[aircraft.id] = RotationConflicts(
            planned=[
                ConflictResponse.model_validate(item)
                for item in detect_conflicts(
                    [planned_timing(flight) for flight in rotation], turnaround
                )
            ],
            adjusted=[
                ConflictResponse.model_validate(item)
                for item in detect_conflicts(adjusted, turnaround)
            ],
        )
    return DemoSnapshot(
        fleet=fleet,
        flights=flights,
        disruptions=state.reports,
        impacts=impacts,
        conflicts=conflicts,
    )
