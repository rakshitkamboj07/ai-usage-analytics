from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings

from app.models import (
    CopilotUsageAggregate,
    CopilotUsageTrend,
    DepartmentLicenseAggregate,
    LicenseInventory,
    Tool,
)

from app.models.sync_history import SyncHistory

from app.schemas.data_sources import (
    DataSourcesReport,
    DatasetDates,
    InventoryCoverage,
    SyncHealth,
    SyncRun,
)


# ==========================================
# SECTION 01 - Supported License Products
# ==========================================


_PRODUCTS = {
    "MICROSOFT_365_COPILOT": "paid_copilot",
    "MICROSOFT_TEAMS_PREMIUM": "teams_premium",
    "TEAMS_PREMIUM_(FOR_DEPARTMENTS)": "teams_premium",
}


# ==========================================
# SECTION 02 - Synchronization Health
# ==========================================


def _sync_health(
    db: Session,
) -> SyncHealth:
    """
    Retrieve recent Microsoft Graph synchronization
    attempts and the latest successful live run.

    Only approved operational metadata is selected.
    """

    history = SyncHistory

    base = select(
        history.id,
        history.period_code,
        history.trigger_type,
        history.execution_mode,
        history.status,
        history.started_at,
        history.completed_at,
        history.duration_seconds,
        history.error_code,
    ).where(
        history.source == "microsoft_graph"
    )

    # Retrieve the latest 30 synchronization attempts.

    recent = base.order_by(
        history.started_at.desc(),
        history.id.desc(),
    ).limit(30)

    runs = [
        SyncRun.model_validate(row)
        for row in db.execute(
            recent
        ).mappings()
    ]

    # Retrieve the latest successful live sync.
    # This may exist outside the latest 30 attempts.

    latest = (
        base.where(
            history.execution_mode == "live",
            history.status == "succeeded",
        )
        .order_by(
            history.completed_at.desc(),
            history.id.desc(),
        )
        .limit(1)
    )

    row = db.execute(
        latest
    ).mappings().first()

    return SyncHealth(
        last_successful_live=(
            SyncRun.model_validate(row)
            if row is not None
            else None
        ),
        recent_runs=runs,
    )


# ==========================================
# SECTION 03 - Historical Inventory Coverage
# ==========================================


def _inventory(
    db: Session,
    today: date,
) -> tuple[date | None, InventoryCoverage | None]:
    """
    Calculate verified inventory coverage across
    the latest 30 UTC calendar days.

    A complete snapshot requires every currently
    active supported Graph license product.
    """

    # Identify active Microsoft Graph products.

    products = db.execute(
        select(
            Tool.id,
            Tool.name,
            Tool.product_category,
        ).where(
            Tool.is_active.is_(True),
            Tool.graph_sku_id.is_not(None),
            Tool.product_category.in_(
                set(_PRODUCTS.values())
            ),
        )
    ).all()

    # Do not calculate coverage when the expected
    # product set cannot be verified.

    if not products or any(
        _PRODUCTS.get(
            (name or "").upper()
        ) != category
        for _, name, category in products
    ):
        return None, None

    ids = [
        tool_id
        for tool_id, _, _ in products
    ]

    inventory = LicenseInventory

    day = inventory.snapshot_date

    # Inclusive 30-day reporting window.

    start = today - timedelta(
        days=29
    )

    # The database enforces one inventory row
    # per tool and snapshot date.

    complete = (
        select(day)
        .where(
            inventory.tool_id.in_(ids),
            day <= today,
        )
        .group_by(day)
        .having(
            func.count(
                inventory.tool_id
            ) == len(ids)
        )
    )

    # Retrieve complete inventory dates.

    dates = list(
        db.scalars(
            complete.where(
                day >= start
            ).order_by(day)
        )
    )

    # Preserve the latest known complete inventory
    # date even when it falls outside the window.

    latest = (
        dates[-1]
        if dates
        else db.scalar(
            complete.where(
                day < start
            )
            .order_by(day.desc())
            .limit(1)
        )
    )

    return latest, InventoryCoverage(
        window_start=start,
        window_end=today,
        complete_dates=dates,
    )


# ==========================================
# SECTION 04 - Dataset Freshness
# ==========================================


def _dataset_dates(
    db: Session,
    today: date,
    latest: date | None,
) -> DatasetDates:
    """
    Retrieve the latest available reporting dates
    for each supported analytics dataset.

    Reporting dates are independent of the time
    at which synchronization was executed.
    """

    usage = CopilotUsageAggregate

    department = DepartmentLicenseAggregate

    trend = CopilotUsageTrend

    # ==========================================
    # Microsoft 365 Copilot Usage
    # ==========================================

    usage_date = db.scalar(
        select(
            func.max(
                usage.report_refresh_date
            )
        ).where(
            usage.scope == "organization",
            usage.period_code == "D90",
            usage.report_refresh_date <= today,
        )
    )

    # ==========================================
    # Department License Inventory
    # ==========================================

    department_date = db.scalar(
        select(
            func.max(
                department.snapshot_date
            )
        ).where(
            department.snapshot_date <= today
        )
    )

    # ==========================================
    # Historical Copilot Reporting
    # ==========================================

    refresh = None
    observation = None

    if (
        settings.GRAPH_HISTORICAL_SYNC_ENABLED
        is True

        and settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED
        is True

        and settings.PRIVACY_HISTORICAL_RETENTION_APPROVED
        is True
    ):

        row = db.execute(
            select(
                trend.report_refresh_date,
                func.max(
                    trend.report_date
                ),
            )
            .where(
                trend.period_code == "D90",
                trend.report_refresh_date <= today,
            )
            .group_by(
                trend.report_refresh_date
            )
            .order_by(
                trend.report_refresh_date.desc()
            )
            .limit(1)
        ).first()

        if row is not None:

            refresh, observation = row

    # ==========================================
    # Final Dataset Dates
    # ==========================================

    return DatasetDates(
        license_inventory=latest,

        copilot_usage_d90=usage_date,

        department_licenses=department_date,

        copilot_trends_refresh=refresh,

        copilot_trends_latest_observation=observation,
    )


# ==========================================
# SECTION 05 - Data Sources Main Service
# ==========================================


def get_data_sources(
    db: Session,
) -> DataSourcesReport:
    """
    Retrieve consolidated operational information
    for the AI Usage Pulse Data Sources page.

    This service performs read-only queries.

    It does not trigger Microsoft Graph requests,
    modify inventory or execute synchronization.
    """

    # ==========================================
    # Privacy Release Validation
    # ==========================================

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise PermissionError(
            "Analytics data release is unavailable."
        )

    # Match the UTC inventory snapshot dates
    # used by Microsoft Graph synchronization.

    now = datetime.now(
        timezone.utc
    )

    # ==========================================
    # Inventory Coverage
    # ==========================================

    latest, coverage = _inventory(
        db,
        now.date(),
    )

    # ==========================================
    # Data Sources and Reporting Limitations
    # ==========================================

    notes = [
        "Dates reflect stored reports and snapshots. "
        "Live connectivity is unverified.",

        "Success rate uses completed live runs "
        "among the latest 30 attempts.",

        "Inventory coverage requires every currently "
        "active supported Graph license product "
        "on the same UTC date.",
    ]

    if coverage is None:

        notes.append(
            "The inventory product set "
            "could not be verified."
        )

    # ==========================================
    # Final Validated Response
    # ==========================================

    return DataSourcesReport(
        generated_at=now,

        datasets=_dataset_dates(
            db,
            now.date(),
            latest,
        ),

        sync_health=_sync_health(
            db,
        ),

        inventory_coverage=coverage,

        source_limitations=notes,
    )


# ==========================================
# DATA INTEGRITY AND SECURITY NOTES
# ==========================================
#
# - Read-only database queries.
# - No independent database commits.
# - No modifications to stored analytics.
# - No direct Microsoft Graph API calls.
# - No employee-level information.
# - No access tokens or client credentials.
# - No raw synchronization exceptions.
# - No fabricated historical observations.
# - Incomplete inventory snapshots are excluded.
# - Future inventory dates are excluded.
# - Dry runs cannot establish live sync success.
# - Dataset dates are independently calculated.
# - Existing authorization controls remain
#   mandatory at the API boundary.
#
# ==========================================