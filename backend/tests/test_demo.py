from datetime import UTC, datetime, timedelta

import pytest
from test_health import request

from app.api import demo as demo_routes
from app.database import get_session
from app.demo import MAX_REPORTS, SESSION_SECONDS
from app.main import app


@pytest.fixture(autouse=True)
def isolated_demo(monkeypatch):
    def unexpected_database():
        pytest.fail("Guest request tried to access the operator database.")

    monkeypatch.setenv("DEMO_SIGNING_KEY", "test-fixture-" * 4)
    monkeypatch.setitem(app.dependency_overrides, get_session, unexpected_database)


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def start():
    response = request("POST", "/demo/session")
    assert response.status_code == 201
    assert response.headers["cache-control"] == "no-store"
    return response.json()


def resume(session):
    response = request("GET", "/demo/session", headers=auth(session["token"]))
    assert response.status_code == 200
    return response.json()


def action(session, payload, status=200):
    response = request("POST", "/demo/actions", auth(session["token"]), json=payload)
    assert response.status_code == status, response.text
    return response.json()


def save_report(
    session, flight_id, delay=60, *, report_id=None, status=None, expected=200
):
    fields = {"flightId": flight_id, "cause": "Weather", "delayMinutes": delay}
    if status:
        fields["status"] = status
    return action(
        session,
        {
            "action": "saveDisruption",
            "disruptionId": report_id,
            "fields": fields,
        },
        expected,
    )


def flight(session, flight_id):
    return next(item for item in session["flights"] if item["id"] == flight_id)


def delay(session, flight_id):
    item = flight(session, flight_id)
    return datetime.fromisoformat(
        item["adjustedDepartureUtc"]
    ) - datetime.fromisoformat(item["departureUtc"])


def test_guest_isolation_propagation_resolution_and_reset():
    first, second = start(), start()
    assert first["token"] != second["token"]
    assert first["disruptions"][0]["id"] != second["disruptions"][0]["id"]
    assert delay(first, "guest-418") == timedelta(minutes=45)
    assert first["impacts"][first["disruptions"][0]["id"]] == ["guest-419", "guest-420"]
    assert first["conflicts"]["GUEST-202"]["planned"][0]["kind"] == "Overlap"
    assert first["conflicts"]["GUEST-202"]["adjusted"] == []

    changed = save_report(first, "guest-207", 60)
    report_id = changed["disruptions"][0]["id"]
    assert changed["expiresAt"] == first["expiresAt"]
    assert changed["impacts"][report_id] == ["guest-208", "guest-209"]
    assert delay(changed, "guest-208") > delay(first, "guest-208")
    assert resume(changed)["flights"] == changed["flights"]
    assert len(resume(second)["disruptions"]) == 1
    assert resume(second)["flights"] == second["flights"]

    edited = save_report(changed, "guest-207", 20, report_id=report_id)
    assert delay(edited, "guest-207") == timedelta(minutes=20)
    resolved = save_report(
        edited, "guest-207", 20, report_id=report_id, status="Resolved"
    )
    assert report_id not in resolved["impacts"]
    assert delay(resolved, "guest-208") == delay(first, "guest-208")
    reset = start()
    assert len(reset["disruptions"]) == 1
    assert reset["disruptions"][0]["flightId"] == "guest-418"
    assert all(item["manualDepartureUtc"] is None for item in reset["flights"])


def test_manual_adjustment_and_clear_preserve_scheduled_times():
    initial = start()
    original = flight(initial, "guest-207")
    times = {
        key: (datetime.fromisoformat(original[key]) + timedelta(minutes=30)).isoformat()
        for key in ("departureUtc", "arrivalUtc")
    }
    command = {"action": "adjustSchedule", "flightId": "guest-207", "times": times}
    adjusted = action(initial, command)
    assert flight(adjusted, "guest-207")["departureUtc"] == original["departureUtc"]
    assert delay(adjusted, "guest-207") == timedelta(minutes=30)
    assert delay(adjusted, "guest-208") == timedelta(minutes=10)
    cleared = action(adjusted, {**command, "times": None})
    assert cleared["flights"] == initial["flights"]
    action(
        initial,
        {**command, "times": {**times, "arrivalUtc": times["departureUtc"]}},
        422,
    )
    action(
        initial,
        {
            **command,
            "times": {
                "departureUtc": "9999-12-30T12:00:00Z",
                "arrivalUtc": "9999-12-30T14:00:00Z",
            },
        },
        422,
    )


def test_token_boundary_tampering_and_expiry(monkeypatch):
    initial = start()
    token = initial["token"]
    bad_token = token[:-1] + ("0" if token[-1] != "0" else "1")
    assert request("GET", "/demo/session", auth(bad_token)).status_code == 401
    assert (
        request("GET", "/demo/session", auth("supabase.jwt.token")).status_code == 401
    )
    assert request("GET", "/demo/session").status_code == 401
    for method, path, payload in (
        ("GET", "/flights", None),
        ("DELETE", "/aircraft/OPERATOR-RECORD", None),
        (
            "PUT",
            "/flights/operator-record/schedule-adjustment",
            {
                "departureUtc": "2026-12-05T18:00:00Z",
                "arrivalUtc": "2026-12-05T20:30:00Z",
            },
        ),
        ("DELETE", "/disruptions/operator-record", None),
    ):
        assert request(method, path, auth(token), json=payload).status_code == 401
    save_report(initial, "operator-record", expected=404)
    save_report(initial, "guest-418", report_id="operator-record", expected=404)

    class Later(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime.fromtimestamp(initial["expiresAt"], tz=UTC)

    monkeypatch.setattr(demo_routes, "datetime", Later)
    assert request("GET", "/demo/session", auth(token)).status_code == 401
    save_report(initial, "guest-207", expected=401)
    assert start()["expiresAt"] == initial["expiresAt"] + SESSION_SECONDS


def test_guest_demo_resource_limits(monkeypatch):
    initial = start()
    save_report(initial, "guest-418", expected=409)
    save_report(initial, "guest-207", 361, expected=422)
    action(
        initial,
        {"action": "adjustSchedule", "flightId": "x" * 2048, "times": None},
        413,
    )
    action(initial, {"action": "deleteFlight", "flightId": "guest-418"}, 422)
    session = initial
    for _ in range(MAX_REPORTS - 1):
        session = save_report(session, "guest-207", status="Resolved")
    save_report(session, "guest-207", status="Resolved", expected=409)
    assert len(resume(session)["disruptions"]) == MAX_REPORTS
    monkeypatch.delenv("DEMO_SIGNING_KEY")
    assert request("POST", "/demo/session").status_code == 503


@pytest.mark.parametrize(
    ("delay_minutes", "expected_delays", "absorbed", "recovery"),
    [
        (0, [0, 0, 0, 0, 0], 0, None),
        (15, [15, 0, 0, 0, 0], 15, "SK 418"),
        (60, [60, 45, 20, 0, 0], 60, "SK 341"),
        (95, [95, 80, 55, 20, 0], 95, "SK 506"),
        (120, [120, 105, 80, 45, 25], 95, None),
    ],
)
def test_preview_rotation(delay_minutes, expected_delays, absorbed, recovery):
    response = request("GET", f"/demo/preview?delay={delay_minutes}")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    result = response.json()
    assert result["initialDelayMinutes"] == delay_minutes
    assert result["turnaroundMinutes"] == 45
    assert result["downstreamFlightsAffected"] == sum(
        delay > 0 for delay in expected_delays[1:]
    )
    assert result["absorbedDelayMinutes"] == absorbed
    assert result["cumulativeDepartureDelayMinutes"] == sum(expected_delays)
    assert result["recoveryFlight"] == recovery
    assert "token" not in result
    assert "expiresAt" not in result
    assert [
        flight["departureDelayMinutes"] for flight in result["flights"]
    ] == expected_delays

    for index, leg in enumerate(result["flights"]):
        assert datetime.fromisoformat(
            leg["adjustedDepartureUtc"]
        ) - datetime.fromisoformat(leg["departureUtc"]) == timedelta(
            minutes=expected_delays[index]
        )
        assert datetime.fromisoformat(
            leg["adjustedArrivalUtc"]
        ) - datetime.fromisoformat(leg["arrivalUtc"]) == timedelta(
            minutes=expected_delays[index]
        )
        if not index:
            assert leg["impact"] == ("direct" if delay_minutes else "on-schedule")
            continue
        previous = result["flights"][index - 1]
        assert previous["destination"] == leg["origin"]
        assert leg["scheduledGroundMinutes"] == 45 + leg["bufferMinutes"]
        assert (
            leg["absorbedMinutes"]
            == expected_delays[index - 1] - expected_delays[index]
        )
        assert datetime.fromisoformat(
            leg["projectedReadyUtc"]
        ) == datetime.fromisoformat(previous["adjustedArrivalUtc"]) + timedelta(
            minutes=45
        )
        assert leg["impact"] == (
            "recovered"
            if leg["number"] == recovery
            else "downstream"
            if expected_delays[index]
            else "on-schedule"
        )


def test_preview_does_not_change_active_guest_session(monkeypatch):
    session = save_report(start(), "guest-207", 30)
    for requested_delay in ("-1", "121", "1.5", "unknown"):
        assert (
            request("GET", f"/demo/preview?delay={requested_delay}").status_code == 422
        )

    assert request("GET", "/demo/preview?delay=120").status_code == 200
    assert resume(session) == session
    monkeypatch.delenv("DEMO_SIGNING_KEY")
    assert request("GET", "/demo/preview").status_code == 503
