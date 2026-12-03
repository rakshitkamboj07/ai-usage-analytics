
from datetime import date

import pytest

from app.services.microsoft_graph_sync import (
    GraphSyncError,
    _parse_date,
    _protect_count,
)


@pytest.mark.parametrize("value", [None, "", "   "])
def test_blank_activity_date(value):
    assert _parse_date(value) is None


@pytest.mark.parametrize(
    "value",
    [
        "2026-11-16",
        "11/16/2026",
        "11/16/26",
    ],
)
def test_valid_activity_date(value):
    assert _parse_date(value) == date(2026, 11, 16)


@pytest.mark.parametrize(
    "value",
    [
        "invalid",
        "2026-02-30",
        "11/35/2026",
    ],
)
def test_invalid_activity_date(value):
    with pytest.raises(GraphSyncError):
        _parse_date(value)


def test_small_activity_group_suppressed():
    assert _protect_count(5, 40) is None


def test_small_residual_group_suppressed():
    assert _protect_count(35, 40) is None


def test_safe_activity_group_preserved():
    assert _protect_count(20, 40) == 20


def test_unavailable_activity_preserved():
    assert _protect_count(None, 40) is None


def test_invalid_activity_count_rejected():
    with pytest.raises(GraphSyncError):
        _protect_count(41, 40)
