import os
from uuid import uuid4

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from test_health import request

from app.database import get_engine, get_session
from app.main import app
from app.models import Aircraft, Disruption, Flight
from seed import seed

pytestmark = pytest.mark.skipif(
    os.environ.get("SKYOPS_TEST_DATABASE") != "1",
    reason="Set SKYOPS_TEST_DATABASE=1 to run rollback-only PostgreSQL tests.",
)


@pytest.fixture
def connection():
    with get_engine().connect() as connection, connection.begin() as transaction:
        assert connection.scalar(text("SELECT 1")) == 1

        def session_override():
            with Session(
                connection,
                expire_on_commit=False,
                join_transaction_mode="create_savepoint",
            ) as session:
                yield session

        app.dependency_overrides[get_session] = session_override
        try:
            yield connection
        finally:
            app.dependency_overrides.pop(get_session, None)
            transaction.rollback()


def send(method, path, payload=None, status=200):
    response = (
        request(method, path, json=payload)
        if payload is not None
        else request(method, path)
    )
    assert response.status_code == status
    return response.json() if response.content else None


def test_operations_crud(connection):
    suffix = uuid4().hex[:12].upper()
    aircraft = {
        "id": f"TEST-{suffix}",
        "registration": f"N{suffix}",
        "model": "Embraer E175",
        "location": "ord",
        "status": "Available",
    }
    aircraft_id = aircraft["id"]
    assert send("POST", "/aircraft", aircraft, 201)["location"] == "ORD"
    assert send("GET", f"/aircraft/{aircraft_id}")["id"] == aircraft_id
    assert any(item["id"] == aircraft_id for item in send("GET", "/aircraft"))
    assert (
        send("PUT", f"/aircraft/{aircraft_id}", {**aircraft, "location": "DEN"})[
            "location"
        ]
        == "DEN"
    )
    send(
        "POST",
        "/aircraft",
        {
            **aircraft,
            "id": f"ALT-{suffix}",
            "registration": aircraft["registration"].lower(),
        },
        409,
    )

    flight = {
        "number": "SK 900",
        "origin": "ORD",
        "destination": "DEN",
        "aircraftId": aircraft_id,
        "departureUtc": "2026-12-05T18:00:00Z",
        "arrivalUtc": "2026-12-05T20:30:00Z",
        "status": "Scheduled",
    }
    send("POST", "/flights", {**flight, "aircraftId": f"BAD-{suffix}"}, 422)
    send("POST", "/flights", {**flight, "arrivalUtc": flight["departureUtc"]}, 422)
    send("POST", "/flights", {**flight, "departureUtc": "2026-12-05T18:00:00"}, 422)
    flight_id = send("POST", "/flights", flight, 201)["id"]
    flight_path = f"/flights/{flight_id}"
    assert send("GET", flight_path)["aircraftId"] == aircraft_id
    assert any(item["id"] == flight_id for item in send("GET", "/flights"))
    assert (
        send("PUT", flight_path, {**flight, "status": "On time"})["status"] == "On time"
    )
    send("DELETE", f"/aircraft/{aircraft_id}", status=409)
    with connection.begin_nested(), Session(connection) as session:
        assert session.get(Flight, flight_id).aircraft.id == aircraft_id

    report = {"flightId": flight_id, "cause": "Weather", "delayMinutes": 30}
    send("POST", "/disruptions", {**report, "delayMinutes": -1}, 422)
    send("POST", "/disruptions", {**report, "delayMinutes": 2.5}, 422)
    send("POST", "/disruptions", {**report, "flightId": uuid4().hex}, 422)
    disruption_id = send("POST", "/disruptions", report, 201)["id"]
    disruption_path = f"/disruptions/{disruption_id}"
    assert send("GET", disruption_path)["flightId"] == flight_id
    assert any(item["id"] == disruption_id for item in send("GET", "/disruptions"))
    send("POST", "/disruptions", report, 409)
    send("PUT", flight_path, {**flight, "status": "Cancelled"}, 409)
    assert (
        send("PUT", disruption_path, {**report, "status": "Resolved"})["status"]
        == "Resolved"
    )
    another_id = send("POST", "/disruptions", report, 201)["id"]
    send("DELETE", f"/disruptions/{another_id}", status=204)
    send("GET", f"/disruptions/{another_id}", status=404)

    with pytest.raises(IntegrityError), connection.begin_nested():
        connection.execute(
            text(
                "UPDATE skyops.flights SET arrival_utc = departure_utc WHERE id = :id"
            ),
            {"id": flight_id},
        )

    send("DELETE", flight_path, status=204)
    send("GET", flight_path, status=404)
    send("GET", disruption_path, status=404)
    send("DELETE", f"/aircraft/{aircraft_id}", status=204)
    send("GET", f"/aircraft/{aircraft_id}", status=404)


def test_seed_is_idempotent(connection):
    with Session(connection, join_transaction_mode="create_savepoint") as session:
        seed(session)
        sample = session.get(Aircraft, "SIM-201")
        assert len(sample.flights) == 2
        sample.model = "Keep this edit"
        session.flush()
        before = tuple(
            session.scalar(select(func.count()).select_from(model))
            for model in (Aircraft, Flight, Disruption)
        )
        seed(session)
        after = tuple(
            session.scalar(select(func.count()).select_from(model))
            for model in (Aircraft, Flight, Disruption)
        )
        assert before == after
        session.refresh(sample)
        assert sample.model == "Keep this edit"
