import os
from uuid import uuid4

import pytest
from sqlalchemy import event, func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from test_health import request

from app.auth import require_operator
from app.database import create_database_engine, get_session
from app.main import app
from app.models import Aircraft, Disruption, Flight
from seed import seed

pytestmark = pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"),
    reason="Set TEST_DATABASE_URL to an isolated PostgreSQL database with migrations applied.",
)


@pytest.fixture(scope="module")
def test_engine():
    engine = create_database_engine(os.environ["TEST_DATABASE_URL"])
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def connection(test_engine):
    with test_engine.connect() as connection, connection.begin() as transaction:
        assert connection.scalar(text("SELECT 1")) == 1

        def session_override():
            with Session(
                connection,
                expire_on_commit=False,
                join_transaction_mode="create_savepoint",
            ) as session:
                yield session

        app.dependency_overrides[get_session] = session_override
        app.dependency_overrides[require_operator] = lambda: None
        try:
            yield connection
        finally:
            app.dependency_overrides.pop(get_session, None)
            app.dependency_overrides.pop(require_operator, None)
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
        assert len(sample.flights) == 3
        assert session.get(Flight, "sim-419").adjusted_departure_utc.hour == 17
        assert session.get(Flight, "sim-419").adjusted_departure_utc.minute == 45
        assert session.get(Flight, "sim-420").adjusted_departure_utc.hour == 21
        assert session.get(Flight, "sim-420").adjusted_departure_utc.minute == 5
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


def test_disruption_projection_and_manual_adjustments(connection):
    key = uuid4().hex[:10].upper()
    aircraft = {
        "id": f"TEST-{key}",
        "registration": f"N{key}",
        "model": "Airbus A320neo",
        "location": "ORD",
        "status": "Scheduled",
        "turnaroundMinutes": 30,
    }
    aircraft_path = f"/aircraft/{aircraft['id']}"
    send("POST", "/aircraft", aircraft, 201)
    flight = {
        "number": "SK 911",
        "origin": "ORD",
        "destination": "DEN",
        "aircraftId": aircraft["id"],
        "departureUtc": "2026-12-05T09:00:00Z",
        "arrivalUtc": "2026-12-05T10:00:00Z",
        "status": "Scheduled",
    }
    first = send("POST", "/flights", flight, 201)
    second = send(
        "POST",
        "/flights",
        {
            **flight,
            "number": "SK 912",
            "origin": "DEN",
            "destination": "ORD",
            "departureUtc": "2026-12-05T09:45:00Z",
            "arrivalUtc": "2026-12-05T10:45:00Z",
        },
        201,
    )
    first_path = f"/flights/{first['id']}"
    second_path = f"/flights/{second['id']}"
    conflicts = send("GET", aircraft_path + "/conflicts")
    assert conflicts["planned"] == [
        {
            "firstFlightId": first["id"],
            "secondFlightId": second["id"],
            "kind": "Overlap",
        }
    ]
    assert conflicts["adjusted"] == []
    assert second["adjustedDepartureUtc"] == "2026-12-05T10:30:00Z"

    report = {"flightId": first["id"], "cause": "Weather", "delayMinutes": 30}
    schedule_writes = []

    def capture_updates(
        _connection, _cursor, statement, _params, _context, executemany
    ):
        if statement.startswith("UPDATE skyops.flights SET adjusted_departure_utc"):
            schedule_writes.append(executemany)

    event.listen(connection, "before_cursor_execute", capture_updates)
    try:
        disruption = send("POST", "/disruptions", report, 201)
    finally:
        event.remove(connection, "before_cursor_execute", capture_updates)
    assert schedule_writes == [False]
    disruption_path = f"/disruptions/{disruption['id']}"
    assert send("GET", disruption_path + "/impact") == [second["id"]]
    assert send("GET", second_path)["adjustedDepartureUtc"] == "2026-12-05T11:00:00Z"
    send("PUT", disruption_path, {**report, "delayMinutes": 45})
    send("PUT", disruption_path, {**report, "delayMinutes": 45})
    assert send("GET", second_path)["adjustedDepartureUtc"] == "2026-12-05T11:15:00Z"

    other_report = {
        "flightId": second["id"],
        "cause": "Crew availability",
        "delayMinutes": 110,
    }
    other = send("POST", "/disruptions", other_report, 201)
    assert send("GET", second_path)["adjustedDepartureUtc"] == "2026-12-05T11:35:00Z"
    send("PUT", f"/disruptions/{other['id']}", {**other_report, "status": "Resolved"})
    assert send("GET", second_path)["adjustedDepartureUtc"] == "2026-12-05T11:15:00Z"

    adjustment_path = first_path + "/schedule-adjustment"
    adjusted = send(
        "PUT",
        adjustment_path,
        {
            "departureUtc": "2026-12-05T07:15:00Z",
            "arrivalUtc": "2026-12-05T08:15:00Z",
        },
    )
    assert adjusted["departureUtc"] == flight["departureUtc"]
    assert adjusted["manualDepartureUtc"] == "2026-12-05T07:15:00Z"
    assert adjusted["adjustedArrivalUtc"] == "2026-12-05T09:00:00Z"
    assert send("GET", second_path)["adjustedDepartureUtc"] == second["departureUtc"]
    send("DELETE", adjustment_path, status=204)
    send("PUT", disruption_path, {**report, "status": "Resolved"})
    assert send("GET", disruption_path + "/impact") == []
    assert send("GET", second_path)["adjustedDepartureUtc"] == "2026-12-05T10:30:00Z"
    send("PUT", aircraft_path, {**aircraft, "turnaroundMinutes": 0})
    assert send("GET", second_path)["adjustedDepartureUtc"] == flight["arrivalUtc"]

    edge = send(
        "POST",
        "/flights",
        {
            **flight,
            "departureUtc": "9999-12-31T23:00:00Z",
            "arrivalUtc": "9999-12-31T23:30:00Z",
        },
        201,
    )
    send(
        "POST",
        "/disruptions",
        {**report, "flightId": edge["id"], "delayMinutes": 60},
        422,
    )
    assert (
        send("GET", f"/flights/{edge['id']}")["adjustedDepartureUtc"]
        == edge["departureUtc"]
    )
    assert all(item["flightId"] != edge["id"] for item in send("GET", "/disruptions"))
