from datetime import UTC, datetime
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.database import Database, commit, get_record
from app.disruption_engine import load_rotation, lock_schedule, propagate
from app.models import Disruption, Flight
from app.schemas.operations import (
    DisruptionCreate,
    DisruptionResponse,
    DisruptionUpdate,
)

router = APIRouter(prefix="/disruptions", tags=["Disruptions"])


def validate_flight(db: Database, flight_id: str, status: str) -> Flight:
    flight = db.get(Flight, flight_id, with_for_update=True)
    if flight is None:
        raise HTTPException(422, "Select an existing flight.")
    if status == "Active" and flight.status in {"Cancelled", "Completed"}:
        raise HTTPException(409, "Choose a flight that is still operating.")
    return flight


@router.get("", response_model=list[DisruptionResponse])
def list_disruptions(db: Database) -> list[Disruption]:
    return list(
        db.scalars(
            select(Disruption).order_by(Disruption.reported_utc.desc(), Disruption.id)
        )
    )


@router.post("", status_code=201, response_model=DisruptionResponse)
def create_disruption(fields: DisruptionCreate, db: Database) -> Disruption:
    lock_schedule(db)
    flight = validate_flight(db, fields.flight_id, fields.status)
    report = Disruption(
        id=str(uuid4()), reported_utc=datetime.now(UTC), **fields.model_dump()
    )
    db.add(report)
    commit(db, {flight.aircraft_id})
    return report


@router.get("/{disruption_id}", response_model=DisruptionResponse)
def read_disruption(disruption_id: str, db: Database) -> Disruption:
    return get_record(db, Disruption, disruption_id)


@router.get("/{disruption_id}/impact")
def read_impact(disruption_id: str, db: Database) -> list[str]:
    lock_schedule(db)
    report = get_record(db, Disruption, disruption_id)
    if report.status != "Active":
        return []
    aircraft = report.flight.aircraft
    flights, delays = load_rotation(db, aircraft.id)
    current = propagate(flights, delays, aircraft.turnaround_minutes)
    delays.pop(report.flight_id, None)
    baseline = {
        timing.flight.id: timing.departure
        for timing in propagate(flights, delays, aircraft.turnaround_minutes)
    }
    return [
        timing.flight.id
        for timing in current
        if timing.flight.id != report.flight_id
        and timing.departure > baseline[timing.flight.id]
    ]


@router.put("/{disruption_id}", response_model=DisruptionResponse)
def update_disruption(
    disruption_id: str, fields: DisruptionUpdate, db: Database
) -> Disruption:
    lock_schedule(db)
    report = get_record(db, Disruption, disruption_id, lock=True)
    status = fields.status or report.status
    previous_aircraft_id = report.flight.aircraft_id
    flight = validate_flight(db, fields.flight_id, status)
    if report.status == "Resolved" and (
        fields.flight_id != report.flight_id or status != "Resolved"
    ):
        raise HTTPException(409, "Keep the flight and status of a resolved disruption.")
    for key, value in fields.model_dump(exclude={"status"}).items():
        setattr(report, key, value)
    report.status = status
    commit(db, {previous_aircraft_id, flight.aircraft_id})
    return report


@router.delete("/{disruption_id}", status_code=204)
def delete_disruption(disruption_id: str, db: Database) -> None:
    lock_schedule(db)
    report = get_record(db, Disruption, disruption_id, lock=True)
    aircraft_id = report.flight.aircraft_id
    db.delete(report)
    commit(db, {aircraft_id})
