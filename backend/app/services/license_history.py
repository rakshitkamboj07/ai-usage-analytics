
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.license_inventory import LicenseInventory
from app.models.tool import Tool

from app.schemas.license_history import (
    LicenseHistoryObservation,
    LicenseHistoryReport,
)


# =========================================
# SECTION 01 - Configuration
# =========================================

_PRODUCT_CATEGORY = "teams_premium"

_MAX_HISTORY_DAYS = 90

_MAX_SAFE_INTEGER = 9_007_199_254_740_991

_SUPPORTED_PRODUCT_NAMES = frozenset({
    "MICROSOFT_TEAMS_PREMIUM",
    "TEAMS_PREMIUM_(FOR_DEPARTMENTS)",
})

_SOURCE_LIMITATIONS = (
    "Historical inventory is based on stored "
    "Microsoft Graph license snapshots.",

    "License assignments do not represent unique "
    "employees or active Teams Premium usage.",

    "Availability and overallocation are calculated "
    "separately for each license product.",

    "Missing or incomplete inventory snapshots "
    "are excluded rather than estimated.",

    "Historical totals include currently supported "
    "active Teams Premium license products.",

    "Historical allocation percentages may exceed "
    "100 percent.",

    "License inventory dates are independent of "
    "Copilot D90 usage reporting dates.",
)


# =========================================
# SECTION 02 - Validation Helpers
# =========================================


def _validate_requested_days(days: int) -> None:

    if (
        type(days) is not int
        or not 1 <= days <= _MAX_HISTORY_DAYS
    ):
        raise ValueError(
            "Historical inventory days must be "
            "between 1 and 90."
        )


def _is_valid_count(value: object) -> bool:

    return (
        type(value) is int
        and 0 <= value <= _MAX_SAFE_INTEGER
    )


def _unavailable_report(
    days: int,
    reason: str,
) -> LicenseHistoryReport:

    return LicenseHistoryReport(
        requested_days=days,
        data_available=False,
        source_limitations=[
            *_SOURCE_LIMITATIONS,
            reason,
        ],
    )


# =========================================
# SECTION 03 - Historical Inventory Service
# =========================================


def get_license_history(
    db: Session,
    *,
    days: int = 90,
) -> LicenseHistoryReport:

    _validate_requested_days(days)

    # Privacy release control

    if settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is not True:

        return _unavailable_report(
            days,
            "Live inventory release is not approved.",
        )

    # =========================================
    # SECTION 04 - Identify License Products
    # =========================================

    products = db.execute(
        select(
            Tool.id,
            Tool.name,
        )
        .where(
            Tool.product_category == _PRODUCT_CATEGORY,
            Tool.is_active.is_(True),
            Tool.graph_sku_id.is_not(None),
        )
        .order_by(Tool.id)
    ).all()

    supported_products = [
        product
        for product in products
        if product.name.upper()
        in _SUPPORTED_PRODUCT_NAMES
    ]

    expected_product_ids = {
        product.id
        for product in supported_products
    }

    if not expected_product_ids:

        return _unavailable_report(
            days,
            "No supported Teams Premium license "
            "products were found.",
        )

    if len(supported_products) != len(products):

        return _unavailable_report(
            days,
            "The Teams Premium inventory contains "
            "an unsupported product.",
        )

    # =========================================
    # SECTION 05 - Historical Reporting Window
    # =========================================

    today = date.today()

    window_start = today - timedelta(
        days=days - 1
    )

    # Retrieve stored inventory snapshots.

    rows = db.execute(
        select(
            LicenseInventory.snapshot_date,
            LicenseInventory.tool_id,
            LicenseInventory.purchased_seats,
            LicenseInventory.consumed_seats,
        )
        .where(
            LicenseInventory.tool_id.in_(
                expected_product_ids
            ),
            LicenseInventory.snapshot_date >= window_start,
            LicenseInventory.snapshot_date <= today,
        )
        .order_by(
            LicenseInventory.snapshot_date,
            LicenseInventory.tool_id,
        )
    ).all()

    if not rows:

        return _unavailable_report(
            days,
            "No historical license inventory "
            "exists within the requested window.",
        )

    # =========================================
    # SECTION 06 - Group Snapshots by Date
    # =========================================

    snapshots = defaultdict(list)

    for row in rows:

        snapshots[row.snapshot_date].append(row)

    observations: list[
        LicenseHistoryObservation
    ] = []

    excluded_snapshots = 0

    # =========================================
    # SECTION 07 - Validate Daily Snapshots
    # =========================================

    for snapshot_date in sorted(snapshots):

        snapshot_rows = snapshots[snapshot_date]

        actual_product_ids = {
            row.tool_id
            for row in snapshot_rows
        }

        # Require every expected license product.

        if (
            actual_product_ids != expected_product_ids
            or len(snapshot_rows)
            != len(expected_product_ids)
        ):

            excluded_snapshots += 1
            continue

        # Validate stored inventory counts.

        if not all(
            _is_valid_count(row.purchased_seats)
            and _is_valid_count(row.consumed_seats)
            for row in snapshot_rows
        ):

            excluded_snapshots += 1
            continue

        # =========================================
        # SECTION 08 - Aggregate License Inventory
        # =========================================

        enabled_seats = sum(
            row.purchased_seats
            for row in snapshot_rows
        )

        assigned_seats = sum(
            row.consumed_seats
            for row in snapshot_rows
        )

        available_seats = sum(
            max(
                row.purchased_seats
                - row.consumed_seats,
                0,
            )
            for row in snapshot_rows
        )

        overallocated_seats = sum(
            max(
                row.consumed_seats
                - row.purchased_seats,
                0,
            )
            for row in snapshot_rows
        )

        totals = (
            enabled_seats,
            assigned_seats,
            available_seats,
            overallocated_seats,
        )

        if not all(
            _is_valid_count(value)
            for value in totals
        ):

            excluded_snapshots += 1
            continue

        # Allocation percentage can exceed 100%.

        allocation_percent = (
            round(
                assigned_seats
                / enabled_seats
                * 100,
                2,
            )
            if enabled_seats > 0
            else None
        )

        observation = LicenseHistoryObservation(
            snapshot_date=snapshot_date,
            enabled_seats=enabled_seats,
            assigned_seats=assigned_seats,
            available_seats=available_seats,
            overallocated_seats=overallocated_seats,
            allocation_percent=allocation_percent,
            product_count=len(snapshot_rows),
        )

        observations.append(observation)

    # =========================================
    # SECTION 09 - Availability Validation
    # =========================================

    if not observations:

        return _unavailable_report(
            days,
            "No complete historical inventory "
            "snapshots are available.",
        )

    source_limitations = list(
        _SOURCE_LIMITATIONS
    )

    if excluded_snapshots > 0:

        source_limitations.append(
            f"{excluded_snapshots} incomplete or "
            "invalid inventory snapshots were excluded."
        )

    if len(observations) < days:

        source_limitations.append(
            f"Verified inventory is available for "
            f"{len(observations)} of the requested "
            f"{days} calendar days."
        )

    # =========================================
    # SECTION 10 - Final Historical Response
    # =========================================

    return LicenseHistoryReport(
        product_category=_PRODUCT_CATEGORY,
        requested_days=days,
        period_start=observations[0].snapshot_date,
        period_end=observations[-1].snapshot_date,
        latest_snapshot_date=observations[-1].snapshot_date,
        data_available=True,
        observations=observations,
        source_limitations=source_limitations,
    )
