from datetime import datetime

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import DatabaseConfigurationError, get_engine
from app.disruption_engine import lock_schedule, recalculate
from app.models import Aircraft, Disruption, Flight


def seed(db: Session) -> None:
    lock_schedule(db)
    fleet = [
        {
            "id": "SIM-201",
            "registration": "N831SY",
            "model": "Boeing 737-800",
            "location": "ORD",
            "status": "Scheduled",
        },
        {
            "id": "SIM-202",
            "registration": "N426SY",
            "model": "Airbus A320neo",
            "location": "DFW",
            "status": "Scheduled",
        },
        {
            "id": "SIM-203",
            "registration": "N654SY",
            "model": "Embraer E175",
            "location": "MSP",
            "status": "Maintenance",
        },
    ]
    legs = [
        ("sim-418", "SK 418", "ORD", "LGA", "SIM-201", "14:00", "16:15"),
        ("sim-419", "SK 419", "LGA", "ORD", "SIM-201", "17:20", "19:55"),
        ("sim-420", "SK 420", "ORD", "MSP", "SIM-201", "20:45", "22:15"),
        ("sim-207", "SK 207", "DFW", "DEN", "SIM-202", "15:15", "17:15"),
        ("sim-208", "SK 208", "DEN", "DFW", "SIM-202", "18:15", "20:10"),
        ("sim-209", "SK 209", "DFW", "MSP", "SIM-202", "19:55", "22:10"),
    ]
    flights = [
        {
            "id": id_,
            "number": number,
            "origin": origin,
            "destination": destination,
            "aircraft_id": aircraft_id,
            "departure_utc": datetime.fromisoformat(f"2026-12-05T{departure}:00Z"),
            "arrival_utc": datetime.fromisoformat(f"2026-12-05T{arrival}:00Z"),
            "status": "Scheduled",
        }
        for id_, number, origin, destination, aircraft_id, departure, arrival in legs
    ]
    reports = [
        {
            "id": "SIM-DIS-001",
            "flight_id": "sim-418",
            "cause": "Weather",
            "delay_minutes": 45,
            "reported_utc": datetime.fromisoformat("2026-12-05T13:25:00Z"),
            "status": "Active",
        },
        {
            "id": "SIM-DIS-002",
            "flight_id": "sim-207",
            "cause": "Crew availability",
            "delay_minutes": 20,
            "reported_utc": datetime.fromisoformat("2026-12-05T14:20:00Z"),
            "status": "Resolved",
        },
    ]
    for model, records in ((Aircraft, fleet), (Flight, flights), (Disruption, reports)):
        db.execute(
            insert(model).values(records).on_conflict_do_nothing(index_elements=["id"])
        )
    recalculate(db, {aircraft["id"] for aircraft in fleet})


if __name__ == "__main__":
    try:
        with Session(get_engine()) as session, session.begin():
            seed(session)
    except DatabaseConfigurationError as error:
        raise SystemExit(str(error)) from None
    except SQLAlchemyError as error:
        cause = getattr(error, "orig", error)
        raise SystemExit(
            f"Seed failed ({type(cause).__name__}, SQLSTATE {getattr(cause, 'sqlstate', None)})."
        ) from None
    print("Simulated data seed completed.")
