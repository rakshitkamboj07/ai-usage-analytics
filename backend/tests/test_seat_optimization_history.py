
from datetime import date, timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.core.config import settings
from app.services.seat_optimization_history import (
    get_seat_optimization_history,
)


TODAY = date.today()


@pytest.fixture
def approved_release(monkeypatch):
    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )


def make_product(
    tool_id=1,
    name="Microsoft_365_Copilot",
    category="paid_copilot",
):
    return SimpleNamespace(
        id=tool_id,
        name=name,
        product_category=category,
    )


def make_snapshot(
    tool_id=1,
    days_ago=0,
    enabled=100,
    assigned=90,
):
    return SimpleNamespace(
        tool_id=tool_id,
        snapshot_date=TODAY - timedelta(days=days_ago),
        purchased_seats=enabled,
        consumed_seats=assigned,
    )


def make_db(products, snapshots):
    db = MagicMock()

    db.execute.side_effect = [
        SimpleNamespace(all=lambda: products),
        SimpleNamespace(all=lambda: snapshots),
    ]

    return db


@pytest.mark.parametrize("days", [0, -1, 91, True, 1.5])
def test_invalid_reporting_window(days):
    db = MagicMock()

    with pytest.raises(ValueError):
        get_seat_optimization_history(db, days=days)

    db.execute.assert_not_called()


@pytest.mark.parametrize("days", [7, 30, 60, 90])
def test_supported_reporting_windows(
    approved_release,
    days,
):
    db = make_db(
        [make_product()],
        [make_snapshot()],
    )

    report = get_seat_optimization_history(
        db,
        days=days,
    )

    assert report.requested_days == days
    assert report.data_available is True

    assert (
        report.window_end - report.window_start
    ).days + 1 == days


def test_privacy_release_disabled(monkeypatch):
    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    db = MagicMock()

    report = get_seat_optimization_history(db)

    assert report.data_available is False
    assert report.products == []

    db.execute.assert_not_called()


def test_all_three_products(approved_release):
    products = [
        make_product(),
        make_product(
            2,
            "Microsoft_Teams_Premium",
            "teams_premium",
        ),
        make_product(
            3,
            "Teams_Premium_(for_Departments)",
            "teams_premium",
        ),
    ]

    snapshots = [
        make_snapshot(1, enabled=150, assigned=150),
        make_snapshot(2, enabled=66, assigned=46),
        make_snapshot(3, enabled=5, assigned=6),
    ]

    report = get_seat_optimization_history(
        make_db(products, snapshots),
    )

    assert report.data_available is True
    assert len(report.products) == 3

    by_id = {
        product.tool_id: product
        for product in report.products
    }

    assert by_id[1].minimum_available_seats == 0
    assert by_id[2].minimum_available_seats == 20
    assert by_id[3].overallocation_days == 1


def test_persistent_spare_capacity(approved_release):
    db = make_db(
        [make_product()],
        [
            make_snapshot(days_ago=2, assigned=80),
            make_snapshot(days_ago=1, assigned=85),
            make_snapshot(days_ago=0, assigned=90),
        ],
    )

    report = get_seat_optimization_history(
        db,
        days=7,
    )

    product = report.products[0]

    assert product.minimum_available_seats == 10
    assert product.maximum_available_seats == 20
    assert product.capacity_change == -10
    assert product.observed_days == 3


def test_missing_dates_are_not_fabricated(
    approved_release,
):
    db = make_db(
        [make_product()],
        [
            make_snapshot(days_ago=5),
            make_snapshot(days_ago=0),
        ],
    )

    report = get_seat_optimization_history(
        db,
        days=7,
    )

    product = report.products[0]

    assert product.observed_days == 2
    assert len(product.observations) == 2
    assert product.coverage_complete is False


def test_complete_coverage(approved_release):
    db = make_db(
        [make_product()],
        [
            make_snapshot(days_ago=day)
            for day in range(7)
        ],
    )

    report = get_seat_optimization_history(
        db,
        days=7,
    )

    assert report.products[0].coverage_complete is True


def test_overallocation_history(approved_release):
    db = make_db(
        [make_product()],
        [
            make_snapshot(days_ago=2, enabled=5, assigned=6),
            make_snapshot(days_ago=1, enabled=5, assigned=7),
            make_snapshot(days_ago=0, enabled=5, assigned=5),
        ],
    )

    report = get_seat_optimization_history(db)

    product = report.products[0]

    assert product.overallocation_days == 2
    assert product.minimum_available_seats == 0

    assert product.observations[0].allocation_percent == 120


def test_zero_enabled_capacity(approved_release):
    db = make_db(
        [make_product()],
        [make_snapshot(enabled=0, assigned=2)],
    )

    report = get_seat_optimization_history(db)

    observation = report.products[0].observations[0]

    assert observation.allocation_percent is None
    assert observation.overallocated_seats == 2


def test_single_snapshot_has_no_capacity_change(
    approved_release,
):
    db = make_db(
        [make_product()],
        [make_snapshot()],
    )

    report = get_seat_optimization_history(db)

    assert report.products[0].capacity_change is None


def test_empty_history(approved_release):
    db = make_db(
        [make_product()],
        [],
    )

    report = get_seat_optimization_history(db)

    assert report.data_available is False
    assert report.products[0].observed_days == 0
    assert report.products[0].minimum_available_seats is None


def test_unsupported_product(approved_release):
    db = make_db(
        [make_product(name="Unknown_Product")],
        [],
    )

    report = get_seat_optimization_history(db)

    assert report.data_available is False
    assert report.products == []


def test_duplicate_product_mapping(approved_release):
    db = make_db(
        [
            make_product(tool_id=1),
            make_product(tool_id=2),
        ],
        [],
    )

    report = get_seat_optimization_history(db)

    assert report.data_available is False
    assert report.products == []


def test_duplicate_snapshot_excluded(approved_release):
    db = make_db(
        [make_product()],
        [
            make_snapshot(),
            make_snapshot(),
        ],
    )

    report = get_seat_optimization_history(db)

    assert report.data_available is False
    assert report.products[0].observed_days == 0


@pytest.mark.parametrize("invalid_count", [
    -1,
    True,
    None,
    1.5,
    9_007_199_254_740_992,
])
def test_invalid_inventory_excluded(
    approved_release,
    invalid_count,
):
    db = make_db(
        [make_product()],
        [make_snapshot(enabled=invalid_count)],
    )

    report = get_seat_optimization_history(db)

    assert report.data_available is False
    assert report.products[0].observed_days == 0
