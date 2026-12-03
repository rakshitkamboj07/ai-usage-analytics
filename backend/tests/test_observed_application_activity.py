
from datetime import date, timedelta

import pytest

from app.services.application_activity import (
    calculate_observed_application_users,
)


WINDOW_END = date(2026, 11, 16)
WINDOW_START = WINDOW_END - timedelta(days=89)


def calculate(dates, active=40, minimum=10):
    return calculate_observed_application_users(
        dates,
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        minimum_group_size=minimum,
        overall_active_users=active,
    )


def test_partial_activity_dates():
    dates = [WINDOW_END] * 20 + [None] * 20
    assert calculate(dates) == 20


def test_all_activity_dates_missing():
    assert calculate([None] * 40) is None


def test_all_users_observed():
    assert calculate([WINDOW_END] * 40) == 40


def test_small_population_suppressed():
    assert calculate([WINDOW_END] * 5, active=5) is None


def test_small_activity_group_suppressed():
    dates = [WINDOW_END] * 5 + [None] * 35
    assert calculate(dates) is None


def test_small_population_residual_suppressed():
    dates = [WINDOW_END] * 35 + [None] * 5
    assert calculate(dates) is None


def test_small_active_residual_suppressed():
    dates = [WINDOW_END] * 20 + [None] * 20
    assert calculate(dates, active=25) is None


def test_dates_outside_reporting_window():
    old_date = WINDOW_START - timedelta(days=1)
    dates = [WINDOW_END] * 20 + [old_date] * 20
    assert calculate(dates) == 20


def test_reporting_window_boundaries():
    dates = [WINDOW_START] * 10 + [WINDOW_END] * 10
    dates += [None] * 20
    assert calculate(dates) == 20


def test_future_activity_date_rejected():
    future_date = WINDOW_END + timedelta(days=1)

    with pytest.raises(ValueError):
        calculate([future_date] * 40)


def test_invalid_activity_date_rejected():
    with pytest.raises(ValueError):
        calculate(["invalid"] * 40)


def test_unknown_overall_activity():
    assert calculate([WINDOW_END] * 40, active=None) is None


def test_inconsistent_activity_suppressed():
    assert calculate([WINDOW_END] * 40, active=30) is None


def test_configured_privacy_threshold():
    dates = [WINDOW_END] * 15 + [None] * 25
    assert calculate(dates, minimum=20) is None


def test_unsafe_privacy_threshold_rejected():
    with pytest.raises(ValueError):
        calculate([WINDOW_END] * 40, minimum=5)


def test_invalid_overall_activity_rejected():
    with pytest.raises(ValueError):
        calculate([WINDOW_END] * 40, active=41)
