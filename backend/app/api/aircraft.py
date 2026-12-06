from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.database import Database, commit, get_record
from app.models import Aircraft
from app.schemas.operations import AircraftCreate, AircraftResponse, AircraftUpdate

router = APIRouter(prefix="/aircraft", tags=["Aircraft"])


@router.get("", response_model=list[AircraftResponse])
def list_aircraft(db: Database) -> list[Aircraft]:
    return list(db.scalars(select(Aircraft).order_by(Aircraft.id)))


@router.post("", status_code=201, response_model=AircraftResponse)
def create_aircraft(fields: AircraftCreate, db: Database) -> Aircraft:
    aircraft = Aircraft(**fields.model_dump())
    db.add(aircraft)
    commit(db)
    return aircraft


@router.get("/{aircraft_id}", response_model=AircraftResponse)
def read_aircraft(aircraft_id: str, db: Database) -> Aircraft:
    return get_record(db, Aircraft, aircraft_id)


@router.put("/{aircraft_id}", response_model=AircraftResponse)
def update_aircraft(aircraft_id: str, fields: AircraftUpdate, db: Database) -> Aircraft:
    aircraft = get_record(db, Aircraft, aircraft_id, lock=True)
    if fields.id is not None and fields.id != aircraft_id:
        raise HTTPException(422, "Keep the original aircraft ID when editing.")
    for key, value in fields.model_dump(exclude={"id"}).items():
        setattr(aircraft, key, value)
    commit(db)
    return aircraft


@router.delete("/{aircraft_id}", status_code=204)
def delete_aircraft(aircraft_id: str, db: Database) -> None:
    db.delete(get_record(db, Aircraft, aircraft_id, lock=True))
    commit(db)
