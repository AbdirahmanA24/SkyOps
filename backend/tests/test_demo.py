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


@pytest.mark.parametrize("selected_delay", [0, 10, 15, 16, 60, 95, 120])
def test_launch_preview_rotation_preserves_the_engine_result(selected_delay):
    preview = request("GET", f"/demo/preview?delay={selected_delay}").json()
    response = request("POST", f"/demo/session?delay={selected_delay}")
    assert response.status_code == 201
    session = response.json()
    assert session["previewDelay"] == selected_delay
    assert len(session["fleet"]) == 1
    assert len(session["flights"]) == 5

    # Scheduled ground gaps are 60, 70, 80 and 65 min. After the 45-min
    # minimum, their cumulative absorption is 15, 40, 75 and 95 min.
    expected = [max(0, selected_delay - slack) for slack in (0, 15, 40, 75, 95)]
    actual = []
    for guest_leg, preview_leg, expected_delay in zip(
        session["flights"], preview["flights"], expected, strict=True
    ):
        fields = (
            "id",
            "number",
            "aircraftId",
            "origin",
            "destination",
            "departureUtc",
            "arrivalUtc",
            "adjustedDepartureUtc",
            "adjustedArrivalUtc",
        )
        assert {field: guest_leg[field] for field in fields} == {
            field: preview_leg[field] for field in fields
        }
        departure = datetime.fromisoformat(guest_leg["adjustedDepartureUtc"])
        arrival = datetime.fromisoformat(guest_leg["adjustedArrivalUtc"])
        actual.append(
            (departure - datetime.fromisoformat(guest_leg["departureUtc"]))
            // timedelta(minutes=1)
        )
        assert arrival - datetime.fromisoformat(guest_leg["arrivalUtc"]) == timedelta(
            minutes=expected_delay
        )
    assert actual == expected
    assert len(session["disruptions"]) == int(selected_delay > 0)
    if selected_delay:
        report = session["disruptions"][0]
        assert report["flightId"] == "preview-0"
        assert report["delayMinutes"] == selected_delay
        assert session["impacts"][report["id"]] == [
            f"preview-{index}"
            for index, delay in enumerate(expected)
            if index and delay
        ]
    assert session["conflicts"]["PREVIEW-1"] == {"planned": [], "adjusted": []}
    assert resume(session) == session


def test_multiple_reports_propagate_and_resolve_independently():
    initial = start()
    source_id = initial["disruptions"][0]["id"]
    second = save_report(initial, "guest-419", 60)
    second_id = second["disruptions"][0]["id"]
    combined = save_report(second, "guest-207", 50)
    cross_id = combined["disruptions"][0]["id"]

    # ORD rotation: max(17:20+60, 17:00+45)=18:20, then 20:55+45=21:40.
    # DFW rotation: 18:05+40=18:45, then 20:40+40=21:20.
    expected = {
        "guest-418": ("14:45", "17:00"),
        "guest-419": ("18:20", "20:55"),
        "guest-420": ("21:40", "23:10"),
        "guest-207": ("16:05", "18:05"),
        "guest-208": ("18:45", "20:40"),
        "guest-209": ("21:20", "23:35"),
    }
    for flight_id, (departure, arrival) in expected.items():
        leg = flight(combined, flight_id)
        assert (
            leg["adjustedDepartureUtc"][11:16],
            leg["adjustedArrivalUtc"][11:16],
        ) == (departure, arrival)
    assert combined["impacts"][source_id] == []
    assert combined["impacts"][second_id] == ["guest-420"]
    assert combined["impacts"][cross_id] == ["guest-208", "guest-209"]
    assert flight(second, "guest-209")["adjustedDepartureUtc"][11:16] == "20:50"

    first_resolved = save_report(
        combined, "guest-418", 45, report_id=source_id, status="Resolved"
    )
    assert delay(first_resolved, "guest-418") == timedelta()
    for flight_id in expected.keys() - {"guest-418"}:
        assert flight(first_resolved, flight_id) == flight(combined, flight_id)

    second_resolved = save_report(
        first_resolved, "guest-419", 60, report_id=second_id, status="Resolved"
    )
    for flight_id in ("guest-418", "guest-419", "guest-420"):
        assert delay(second_resolved, flight_id) == timedelta()
    assert flight(second_resolved, "guest-209") == flight(combined, "guest-209")


def test_preview_manual_edit_resolution_reset_and_isolation():
    original = request("POST", "/demo/session?delay=60").json()
    ordinary = start()
    report = original["disruptions"][0]
    # SK 341 keeps 15:50 departure but arrives 10 min later, leaving
    # 55 min before SK 506. The 45-min minimum still fits.
    modified = action(
        original,
        {
            "action": "adjustSchedule",
            "flightId": "preview-3",
            "times": {
                "departureUtc": "2026-01-01T15:50:00Z",
                "arrivalUtc": "2026-01-01T18:10:00Z",
            },
        },
    )
    assert flight(modified, "preview-3")["adjustedArrivalUtc"] == "2026-01-01T18:10:00Z"
    assert flight(modified, "preview-3")["arrivalUtc"] == "2026-01-01T18:00:00Z"
    assert (
        flight(modified, "preview-4")["adjustedDepartureUtc"] == "2026-01-01T19:05:00Z"
    )
    assert resume(modified) == modified
    assert resume(original) == original
    assert resume(ordinary) == ordinary
    save_report(modified, "guest-418", expected=404)

    resolved = save_report(
        modified, "preview-0", 60, report_id=report["id"], status="Resolved"
    )
    assert all(delay(resolved, f"preview-{index}") == timedelta() for index in range(5))
    assert flight(resolved, "preview-3")["adjustedArrivalUtc"] == "2026-01-01T18:10:00Z"
    reset = request("POST", f"/demo/session?delay={resolved['previewDelay']}").json()
    assert reset["token"] != original["token"]
    assert reset["flights"] == original["flights"]
    assert reset["disruptions"][0]["status"] == "Active"
    assert request("POST", "/demo/session?delay=121").status_code == 422
