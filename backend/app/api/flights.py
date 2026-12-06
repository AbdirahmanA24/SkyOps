from uuid import uuid4

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.database import Database, commit, get_record
from app.models import Aircraft, Disruption, Flight
from app.schemas.operations import FlightFields, FlightResponse

router = APIRouter(prefix="/flights", tags=["Flights"])


def validate_aircraft(db: Database, aircraft_id: str) -> None:
    if db.get(Aircraft, aircraft_id) is None:
        raise HTTPException(422, "Select an existing aircraft.")


@router.get("", response_model=list[FlightResponse])
def list_flights(db: Database) -> list[Flight]:
    return list(db.scalars(select(Flight).order_by(Flight.departure_utc, Flight.id)))


@router.post("", status_code=201, response_model=FlightResponse)
def create_flight(fields: FlightFields, db: Database) -> Flight:
    validate_aircraft(db, fields.aircraft_id)
    flight = Flight(id=str(uuid4()), **fields.model_dump())
    db.add(flight)
    commit(db)
    return flight


@router.get("/{flight_id}", response_model=FlightResponse)
def read_flight(flight_id: str, db: Database) -> Flight:
    return get_record(db, Flight, flight_id)


@router.put("/{flight_id}", response_model=FlightResponse)
def update_flight(flight_id: str, fields: FlightFields, db: Database) -> Flight:
    flight = get_record(db, Flight, flight_id, lock=True)
    validate_aircraft(db, fields.aircraft_id)
    if fields.status in {"Cancelled", "Completed"} and db.scalar(
        select(Disruption.id).where(
            Disruption.flight_id == flight_id, Disruption.status == "Active"
        )
    ):
        raise HTTPException(409, "Resolve the active disruption first.")
    for key, value in fields.model_dump().items():
        setattr(flight, key, value)
    commit(db)
    return flight


@router.delete("/{flight_id}", status_code=204)
def delete_flight(flight_id: str, db: Database) -> None:
    db.delete(get_record(db, Flight, flight_id, lock=True))
    commit(db)
