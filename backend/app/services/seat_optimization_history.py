
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.license_inventory import LicenseInventory
from app.models.tool import Tool

from app.schemas.license_history import (
    LicenseHistoryObservation,
)

from app.schemas.seat_optimization_history import (
    ProductLicenseHistory,
    SeatOptimizationHistoryReport,
)


_MAX_SAFE_INTEGER = 9_007_199_254_740_991

_SUPPORTED_PRODUCTS = {
    "MICROSOFT_365_COPILOT": "paid_copilot",
    "MICROSOFT_TEAMS_PREMIUM": "teams_premium",
    "TEAMS_PREMIUM_(FOR_DEPARTMENTS)": "teams_premium",
}

_SOURCE_LIMITATIONS = (
    "Historical inventory originates from stored Microsoft Graph snapshots.",

    "License assignments do not represent employee activity.",

    "Capacity is calculated independently for each license product.",

    "Missing historical dates are not estimated or replaced with zero.",

    "Minimum available capacity represents recorded observations only.",

    "Available capacity does not establish confirmed recoverable licenses.",

    "Different license products are not automatically interchangeable.",

    "Historical allocation percentages may exceed 100 percent.",
)


def _is_valid_count(value: object) -> bool:

    return (
        type(value) is int
        and 0 <= value <= _MAX_SAFE_INTEGER
    )


def get_seat_optimization_history(
    db: Session,
    *,
    days: int = 90,
) -> SeatOptimizationHistoryReport:

    if type(days) is not int or not 1 <= days <= 90:
        raise ValueError(
            "Historical inventory days must be between 1 and 90."
        )

    today = datetime.now(timezone.utc).date()

    window_start = today - timedelta(
        days=days - 1
    )

    limitations = list(_SOURCE_LIMITATIONS)

    def unavailable(reason: str):

        return SeatOptimizationHistoryReport(
            requested_days=days,
            window_start=window_start,
            window_end=today,
            data_available=False,
            products=[],
            source_limitations=[
                *limitations,
                reason,
            ],
        )

    # 01 - Privacy approval

    if settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is not True:

        return unavailable(
            "Live inventory release is not approved."
        )

    # 02 - Supported license products

    products = db.execute(
        select(
            Tool.id,
            Tool.name,
            Tool.product_category,
        )
        .where(
            Tool.product_category.in_(
                ("paid_copilot", "teams_premium")
            ),
            Tool.is_active.is_(True),
            Tool.graph_sku_id.is_not(None),
        )
        .order_by(Tool.name, Tool.id)
    ).all()

    supported_products = [
        product
        for product in products
        if _SUPPORTED_PRODUCTS.get(
            product.name.upper()
        ) == product.product_category
    ]

    if not supported_products:

        return unavailable(
            "No supported license products were found."
        )

    if len(supported_products) != len(products):

        return unavailable(
            "Unsupported license products require validation."
        )

    product_names = [
        product.name.upper()
        for product in supported_products
    ]

    if len(product_names) != len(set(product_names)):

        return unavailable(
            "Duplicate license product mappings detected."
        )

    product_ids = [
        product.id
        for product in supported_products
    ]

    # 03 - Retrieve historical snapshots

    rows = db.execute(
        select(
            LicenseInventory.tool_id,
            LicenseInventory.snapshot_date,
            LicenseInventory.purchased_seats,
            LicenseInventory.consumed_seats,
        )
        .where(
            LicenseInventory.tool_id.in_(
                product_ids
            ),
            LicenseInventory.snapshot_date >= window_start,
            LicenseInventory.snapshot_date <= today,
        )
        .order_by(
            LicenseInventory.tool_id,
            LicenseInventory.snapshot_date,
        )
    ).all()

    snapshots = defaultdict(
        lambda: defaultdict(list)
    )

    for row in rows:

        snapshots[row.tool_id][
            row.snapshot_date
        ].append(row)

    histories: list[ProductLicenseHistory] = []

    # 04 - Calculate product-specific history

    for product in supported_products:

        observations: list[
            LicenseHistoryObservation
        ] = []

        excluded_snapshots = 0

        product_snapshots = snapshots.get(
            product.id,
            {},
        )

        for snapshot_date in sorted(
            product_snapshots
        ):

            snapshot_rows = product_snapshots[
                snapshot_date
            ]

            if len(snapshot_rows) != 1:

                excluded_snapshots += 1
                continue

            row = snapshot_rows[0]

            enabled = row.purchased_seats
            assigned = row.consumed_seats

            if not (
                _is_valid_count(enabled)
                and _is_valid_count(assigned)
            ):

                excluded_snapshots += 1
                continue

            available = max(
                enabled - assigned,
                0,
            )

            overallocated = max(
                assigned - enabled,
                0,
            )

            allocation_percent = (
                round(
                    assigned / enabled * 100,
                    2,
                )
                if enabled > 0
                else None
            )

            observations.append(
                LicenseHistoryObservation(
                    snapshot_date=snapshot_date,
                    enabled_seats=enabled,
                    assigned_seats=assigned,
                    available_seats=available,
                    overallocated_seats=overallocated,
                    allocation_percent=allocation_percent,
                    product_count=1,
                )
            )

        observed_days = len(observations)

        available_counts = [
            row.available_seats
            for row in observations
        ]

        # 05 - Persistent spare capacity

        minimum_available = (
            min(available_counts)
            if available_counts
            else None
        )

        maximum_available = (
            max(available_counts)
            if available_counts
            else None
        )

        capacity_change = (
            available_counts[-1] - available_counts[0]
            if observed_days >= 2
            else None
        )

        # 06 - Historical capacity exceptions

        overallocation_days = sum(
            row.overallocated_seats > 0
            for row in observations
        )

        histories.append(
            ProductLicenseHistory(
                tool_id=product.id,
                tool_name=product.name,
                product_category=product.product_category,
                requested_days=days,
                observed_days=observed_days,

                first_snapshot_date=(
                    observations[0].snapshot_date
                    if observations
                    else None
                ),

                latest_snapshot_date=(
                    observations[-1].snapshot_date
                    if observations
                    else None
                ),

                data_available=bool(observations),

                coverage_complete=(
                    observed_days == days
                ),

                minimum_available_seats=minimum_available,

                maximum_available_seats=maximum_available,

                capacity_change=capacity_change,

                overallocation_days=overallocation_days,

                observations=observations,
            )
        )

        if observed_days < days:

            limitations.append(
                f"{product.name}: verified inventory is "
                f"available for {observed_days} of "
                f"{days} requested calendar days."
            )

        if excluded_snapshots > 0:

            limitations.append(
                f"{product.name}: "
                f"{excluded_snapshots} invalid or duplicate "
                "snapshots were excluded."
            )

    # 07 - Final response

    return SeatOptimizationHistoryReport(
        requested_days=days,
        window_start=window_start,
        window_end=today,

        data_available=any(
            product.data_available
            for product in histories
        ),

        products=histories,

        source_limitations=limitations,
    )
