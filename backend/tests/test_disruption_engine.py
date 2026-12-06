from datetime import UTC, datetime, timedelta

from app.disruption_engine import (
    ScheduleConflict,
    detect_conflicts,
    planned_timing,
    propagate,
)
from app.models import Flight

START = datetime(2026, 12, 5, tzinfo=UTC)


def flight(id_, departure, arrival, status="Scheduled"):
    return Flight(
        id=id_,
        departure_utc=START + timedelta(minutes=departure),
        arrival_utc=START + timedelta(minutes=arrival),
        status=status,
    )


def departures(rotation, delays, turnaround=30):
    return {
        item.flight.id: (item.departure - START) // timedelta(minutes=1)
        for item in propagate(rotation, delays, turnaround)
    }


def test_propagates_only_delay_that_exceeds_schedule_slack():
    rotation = [flight("c", 240, 300), flight("a", 0, 60), flight("b", 100, 160)]
    assert departures(rotation, {"a": 40}) == {"a": 40, "b": 130, "c": 240}
    assert departures(rotation, {"a": 10}) == {"a": 10, "b": 100, "c": 240}
    assert departures(rotation, {"a": 40}, 0) == {"a": 40, "b": 100, "c": 240}


def test_multiple_disruptions_use_stricter_bound_and_recompute_from_plan():
    rotation = [flight("a", 0, 60), flight("b", 100, 160), flight("c", 195, 255)]
    assert departures(rotation, {"a": 40, "b": 20}) == {"a": 40, "b": 130, "c": 220}
    assert departures(rotation, {"a": 40, "b": 70}) == {"a": 40, "b": 170, "c": 260}
    assert departures(rotation, {"b": 20}) == {"a": 0, "b": 120, "c": 210}
    assert departures(rotation, {}) == {"a": 0, "b": 100, "c": 195}


def test_manual_adjustment_preserves_original_and_uses_new_duration():
    first, second = flight("a", 0, 60), flight("b", 100, 160)
    first.manual_departure_utc = START + timedelta(minutes=40)
    first.manual_arrival_utc = START + timedelta(minutes=80)
    timings = propagate([first, second], {"a": 25}, 30)
    assert timings[0].arrival == START + timedelta(minutes=105)
    assert timings[1].departure == START + timedelta(minutes=135)
    assert first.departure_utc == START


def test_conflicts_distinguish_overlap_short_turn_and_exact_boundary():
    first = flight("a", 0, 60)
    overlap = flight("b", 50, 70)
    short_turn = flight("c", 85, 110)
    exact = flight("d", 140, 180)
    cancelled = flight("e", 0, 1000, "Cancelled")
    planned = list(map(planned_timing, [exact, short_turn, overlap, first, cancelled]))
    assert detect_conflicts(planned, 30) == [
        ScheduleConflict("a", "b", "Overlap"),
        ScheduleConflict("a", "c", "Insufficient turnaround"),
        ScheduleConflict("b", "c", "Insufficient turnaround"),
    ]


def test_completed_flights_stay_fixed_and_cancelled_flights_release_aircraft():
    rotation = [
        flight("a", 0, 100),
        flight("b", 50, 60, "Completed"),
        flight("c", 70, 400, "Cancelled"),
        flight("d", 90, 150),
    ]
    assert departures(rotation, {"b": 20, "c": 15}) == {
        "a": 0,
        "b": 50,
        "c": 70,
        "d": 130,
    }
    adjusted = propagate(rotation, {}, 30)
    assert detect_conflicts(adjusted, 30) == [ScheduleConflict("a", "b", "Overlap")]


def test_ties_use_stable_flight_ids_and_empty_rotations_are_valid():
    assert departures([], {}) == {}
    assert departures([flight("b", 0, 20), flight("a", 0, 15)], {}) == {"a": 0, "b": 45}
