from uuid import uuid4

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.database import Database, commit, get_record
from app.disruption_engine import lock_schedule
from app.models import Aircraft, Disruption, Flight
from app.schemas.operations import FlightFields, FlightResponse, ScheduleTimes

router = APIRouter(prefix="/flights", tags=["Flights"])


def validate_aircraft(db: Database, aircraft_id: str) -> None:
    if db.get(Aircraft, aircraft_id) is None:
        raise HTTPException(422, "Select an existing aircraft.")


@router.get("", response_model=list[FlightResponse])
def list_flights(db: Database) -> list[Flight]:
    return list(db.scalars(select(Flight).order_by(Flight.departure_utc, Flight.id)))


@router.post("", status_code=201, response_model=FlightResponse)
def create_flight(fields: FlightFields, db: Database) -> Flight:
    lock_schedule(db)
    validate_aircraft(db, fields.aircraft_id)
    flight = Flight(id=str(uuid4()), **fields.model_dump())
    db.add(flight)
    commit(db, {flight.aircraft_id})
    return flight


@router.get("/{flight_id}", response_model=FlightResponse)
def read_flight(flight_id: str, db: Database) -> Flight:
    return get_record(db, Flight, flight_id)


@router.put("/{flight_id}", response_model=FlightResponse)
def update_flight(flight_id: str, fields: FlightFields, db: Database) -> Flight:
    lock_schedule(db)
    flight = get_record(db, Flight, flight_id, lock=True)
    previous_aircraft_id = flight.aircraft_id
    validate_aircraft(db, fields.aircraft_id)
    if fields.status in {"Cancelled", "Completed"} and db.scalar(
        select(Disruption.id).where(
            Disruption.flight_id == flight_id, Disruption.status == "Active"
        )
    ):
        raise HTTPException(409, "Resolve the active disruption first.")
    for key, value in fields.model_dump().items():
        setattr(flight, key, value)
    commit(db, {previous_aircraft_id, flight.aircraft_id})
    return flight


@router.delete("/{flight_id}", status_code=204)
def delete_flight(flight_id: str, db: Database) -> None:
    lock_schedule(db)
    flight = get_record(db, Flight, flight_id, lock=True)
    db.delete(flight)
    commit(db, {flight.aircraft_id})


@router.put("/{flight_id}/schedule-adjustment", response_model=FlightResponse)
def adjust_schedule(flight_id: str, fields: ScheduleTimes, db: Database) -> Flight:
    lock_schedule(db)
    flight = get_record(db, Flight, flight_id, lock=True)
    flight.manual_departure_utc = fields.departure_utc
    flight.manual_arrival_utc = fields.arrival_utc
    commit(db, {flight.aircraft_id})
    return flight


@router.delete("/{flight_id}/schedule-adjustment", status_code=204)
def clear_schedule_adjustment(flight_id: str, db: Database) -> None:
    lock_schedule(db)
    flight = get_record(db, Flight, flight_id, lock=True)
    flight.manual_departure_utc = None
    flight.manual_arrival_utc = None
    commit(db, {flight.aircraft_id})
