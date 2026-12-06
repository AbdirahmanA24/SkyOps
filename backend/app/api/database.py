from typing import Annotated

from fastapi import Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_session
from app.disruption_engine import recalculate
from app.models import Base

Database = Annotated[Session, Depends(get_session)]

CONFLICTS = {
    "aircraft_pkey": "That aircraft ID is already in use.",
    "aircraft_registration_key": "That registration is already in use.",
    "flights_aircraft_id_fkey": "The aircraft is missing or still has assigned flights.",
    "disruptions_flight_id_fkey": "The affected flight no longer exists.",
    "uq_disruptions_active_flight": "This flight already has an active disruption.",
}


def get_record[Record: Base](
    db: Session, model: type[Record], record_id: str, *, lock: bool = False
) -> Record:
    record = db.get(model, record_id, with_for_update=lock)
    if record is None:
        raise HTTPException(404, "Record not found.")
    return record


def commit(db: Session, aircraft_ids: set[str] | None = None) -> None:
    try:
        if aircraft_ids:
            recalculate(db, aircraft_ids)
        db.commit()
    except OverflowError:
        db.rollback()
        raise HTTPException(
            422, "Adjusted times exceed the supported date range."
        ) from None
    except IntegrityError as error:
        db.rollback()
        constraint = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
        raise HTTPException(
            409, CONFLICTS.get(constraint, "The change violates a database constraint.")
        ) from None
