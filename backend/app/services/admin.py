"""
AI Usage Pulse - Administration Overview Service.

Read-only operational monitoring using existing
PostgreSQL synchronization history and dataset metadata.

This service does not initiate Microsoft Graph requests,
trigger synchronization or commit database changes.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings

from app.schemas.admin import (
    AdminAutomationSchedule,
    AdminDatabaseHealth,
    AdminDatasetFreshness,
    AdminOverview,
    AdminProcessedRecords,
    AdminSyncPerformance,
    AdminSyncRun,
    AdminSyncStatistics,
)

from app.services.data_sources import (
    get_data_sources,
)


# ============================================================
# SECTION 01 - Service Configuration
# ============================================================

_RECENT_RUN_LIMIT = 30

_MONITORING_WINDOW_HOURS = 24


# ============================================================
# SECTION 02 - Privacy Release Validation
# ============================================================

def _require_privacy_release() -> None:

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise PermissionError(
            "Administration analytics are unavailable."
        )


# ============================================================
# SECTION 03 - Database Connectivity
# ============================================================

def _get_database_health(
    db: Session,
) -> AdminDatabaseHealth:

    result = db.execute(
        text("SELECT 1")
    ).scalar_one()

    if result != 1:

        raise RuntimeError(
            "Database connectivity verification failed."
        )

    return AdminDatabaseHealth(

        status="connected",

        checked_at=datetime.now(
            timezone.utc
        ),

    )


# ============================================================
# SECTION 04 - Synchronization Statistics Query
#
# Both historical statistics and last 24-hour statistics
# are calculated using a single PostgreSQL statement.
#
# Only live synchronization executions are included.
# ============================================================

_SYNC_STATISTICS_QUERY = text(
    """
    SELECT

        COUNT(*) AS total_runs,

        COUNT(*) FILTER (
            WHERE status = 'succeeded'
        ) AS successful_runs,

        COUNT(*) FILTER (
            WHERE status = 'failed'
        ) AS failed_runs,

        COUNT(*) FILTER (
            WHERE status = 'interrupted'
        ) AS interrupted_runs,

        COUNT(*) FILTER (
            WHERE status = 'running'
        ) AS running_runs,

        COUNT(*) FILTER (
            WHERE trigger_type = 'scheduled'
        ) AS scheduled_runs,

        COUNT(*) FILTER (
            WHERE trigger_type = 'manual'
        ) AS manual_runs,


        COUNT(*) FILTER (
            WHERE started_at >= :window_start
        ) AS recent_total_runs,

        COUNT(*) FILTER (
            WHERE started_at >= :window_start
            AND status = 'succeeded'
        ) AS recent_successful_runs,

        COUNT(*) FILTER (
            WHERE started_at >= :window_start
            AND status = 'failed'
        ) AS recent_failed_runs,

        COUNT(*) FILTER (
            WHERE started_at >= :window_start
            AND status = 'interrupted'
        ) AS recent_interrupted_runs,

        COUNT(*) FILTER (
            WHERE started_at >= :window_start
            AND status = 'running'
        ) AS recent_running_runs,

        COUNT(*) FILTER (
            WHERE started_at >= :window_start
            AND trigger_type = 'scheduled'
        ) AS recent_scheduled_runs,

        COUNT(*) FILTER (
            WHERE started_at >= :window_start
            AND trigger_type = 'manual'
        ) AS recent_manual_runs,


        MAX(completed_at) FILTER (
            WHERE status = 'succeeded'
        ) AS last_successful_sync,

        MAX(completed_at) FILTER (
            WHERE status = 'failed'
        ) AS last_failed_sync,

        MAX(completed_at) FILTER (
            WHERE status = 'interrupted'
        ) AS last_interrupted_sync,

        MAX(started_at) AS last_started_sync,


        ROUND(
            AVG(duration_seconds) FILTER (
                WHERE status = 'succeeded'
            ),
            2
        ) AS average_success_duration_seconds,

        MAX(duration_seconds) FILTER (
            WHERE status = 'succeeded'
        ) AS maximum_success_duration_seconds,

        MIN(duration_seconds) FILTER (
            WHERE status = 'succeeded'
        ) AS minimum_success_duration_seconds


    FROM sync_history

    WHERE execution_mode = 'live'

    AND started_at <= :window_end
    """
)


# ============================================================
# SECTION 05 - Retrieve Synchronization Statistics
# ============================================================

def _get_sync_statistics(

    db: Session,

    generated_at: datetime,

) -> tuple[

    AdminSyncStatistics,

    AdminSyncStatistics,

    AdminSyncPerformance,

]:

    window_start = (

        generated_at

        - timedelta(
            hours=_MONITORING_WINDOW_HOURS
        )

    )

    result = db.execute(

        _SYNC_STATISTICS_QUERY,

        {

            "window_start": window_start,

            "window_end": generated_at,

        },

    ).mappings().one()


    # --------------------------------------------------------
    # Historical live synchronization statistics
    # --------------------------------------------------------

    historical = AdminSyncStatistics(

        total_runs=result[
            "total_runs"
        ],

        successful_runs=result[
            "successful_runs"
        ],

        failed_runs=result[
            "failed_runs"
        ],

        interrupted_runs=result[
            "interrupted_runs"
        ],

        running_runs=result[
            "running_runs"
        ],

        scheduled_runs=result[
            "scheduled_runs"
        ],

        manual_runs=result[
            "manual_runs"
        ],

    )


    # --------------------------------------------------------
    # Last 24-hour live synchronization statistics
    # --------------------------------------------------------

    recent = AdminSyncStatistics(

        total_runs=result[
            "recent_total_runs"
        ],

        successful_runs=result[
            "recent_successful_runs"
        ],

        failed_runs=result[
            "recent_failed_runs"
        ],

        interrupted_runs=result[
            "recent_interrupted_runs"
        ],

        running_runs=result[
            "recent_running_runs"
        ],

        scheduled_runs=result[
            "recent_scheduled_runs"
        ],

        manual_runs=result[
            "recent_manual_runs"
        ],

    )


    # --------------------------------------------------------
    # Synchronization performance
    # --------------------------------------------------------

    performance = AdminSyncPerformance(

        last_successful_sync=result[
            "last_successful_sync"
        ],

        last_failed_sync=result[
            "last_failed_sync"
        ],

        last_interrupted_sync=result[
            "last_interrupted_sync"
        ],

        last_started_sync=result[
            "last_started_sync"
        ],

        average_success_duration_seconds=(
            _optional_float(
                result[
                    "average_success_duration_seconds"
                ]
            )
        ),

        maximum_success_duration_seconds=(
            _optional_float(
                result[
                    "maximum_success_duration_seconds"
                ]
            )
        ),

        minimum_success_duration_seconds=(
            _optional_float(
                result[
                    "minimum_success_duration_seconds"
                ]
            )
        ),

    )

    return (

        historical,

        recent,

        performance,

    )


# ============================================================
# SECTION 06 - Optional Numeric Conversion
# ============================================================

def _optional_float(
    value: Any,
) -> float | None:

    if value is None:

        return None

    return float(value)


# ============================================================
# SECTION 07 - Recent Synchronization History Query
#
# Only operational metadata is selected.
# Employee-level records are not accessed.
# ============================================================

_RECENT_RUNS_QUERY = text(
    """
    SELECT

        id,

        source,

        period_code,

        status,

        trigger_type,

        execution_mode,

        started_at,

        completed_at,

        duration_seconds,

        report_refresh_date,

        error_code

    FROM sync_history

    WHERE execution_mode = 'live'

    AND started_at <= :window_end

    ORDER BY

        started_at DESC,

        id DESC

    LIMIT :run_limit
    """
)


# ============================================================
# SECTION 08 - Retrieve Recent Synchronization History
# ============================================================

def _get_recent_runs(

    db: Session,

    generated_at: datetime,

) -> tuple[AdminSyncRun, ...]:

    rows = db.execute(

        _RECENT_RUNS_QUERY,

        {

            "window_end": generated_at,

            "run_limit": _RECENT_RUN_LIMIT,

        },

    ).mappings().all()

    return tuple(

        AdminSyncRun(

            id=row["id"],

            source=row["source"],

            period_code=row["period_code"],

            status=row["status"],

            trigger_type=row["trigger_type"],

            execution_mode=row["execution_mode"],

            started_at=row["started_at"],

            completed_at=row["completed_at"],

            duration_seconds=row["duration_seconds"],

            report_refresh_date=row[
                "report_refresh_date"
            ],

            error_code=row["error_code"],

        )

        for row in rows

    )


# ============================================================
# SECTION 09 - Dataset Freshness
#
# Reuse the existing validated Data Sources service.
# ============================================================

def _get_dataset_freshness(

    db: Session,

) -> AdminDatasetFreshness:

    report = get_data_sources(db)

    payload = report.model_dump(
        mode="python"
    )

    datasets = payload.get(
        "datasets"
    )

    if not isinstance(
        datasets,
        dict,
    ):

        raise ValueError(
            "Dataset freshness information "
            "has an invalid structure."
        )

    return AdminDatasetFreshness(

        license_inventory=datasets.get(
            "license_inventory"
        ),

        department_licenses=datasets.get(
            "department_licenses"
        ),

        copilot_usage_d90=datasets.get(
            "copilot_usage_d90"
        ),

        copilot_trends_refresh=datasets.get(
            "copilot_trends_refresh"
        ),

        copilot_trends_latest_observation=(
            datasets.get(
                "copilot_trends_latest_observation"
            )
        ),

    )


# ============================================================
# SECTION 10 - Automation Schedule
#
# Historical execution timestamps do not establish
# the next scheduled execution.
#
# Availability will be extended when an authoritative
# scheduler configuration is integrated.
# ============================================================

def _get_automation_schedule() -> AdminAutomationSchedule:

    return AdminAutomationSchedule(

        schedule_available=False,

        next_scheduled_sync=None,

    )


# ============================================================
# SECTION 11 - Processed Record Availability
#
# Existing synchronization history intentionally avoids
# permanently retaining report processing counters.
#
# Respect that existing retention design.
# ============================================================

def _get_processed_records() -> AdminProcessedRecords:

    return AdminProcessedRecords()


# ============================================================
# SECTION 12 - Main Administration Overview Service
# ============================================================

def get_admin_overview(

    db: Session,

) -> AdminOverview:

    """
    Build the administrator operational overview.

    The calling API endpoint must independently enforce
    administrator authorization.

    The service enforces live analytics release approval
    and performs read-only queries.
    """

    _require_privacy_release()

    generated_at = datetime.now(
        timezone.utc
    )

    with db.no_autoflush:

        database = _get_database_health(
            db
        )

        (

            live_sync,

            last_24_hours,

            performance,

        ) = _get_sync_statistics(

            db,

            generated_at,

        )

        recent_runs = _get_recent_runs(

            db,

            generated_at,

        )

        datasets = _get_dataset_freshness(
            db
        )

        automation = _get_automation_schedule()

        processed_records = _get_processed_records()

        return AdminOverview(

            generated_at=generated_at,

            database=database,

            live_sync=live_sync,

            last_24_hours=last_24_hours,

            performance=performance,

            automation=automation,

            processed_records=processed_records,

            datasets=datasets,

            recent_runs=recent_runs,

        )


# ============================================================
# SECURITY AND IMPLEMENTATION NOTES
# ============================================================
#
# - Existing PostgreSQL connection reused.
# - Existing Data Sources service reused.
# - Live analytics release approval required.
# - Administrator authorization belongs to API dependency.
# - No additional Microsoft Graph requests.
# - No new database tables.
# - No synchronization execution.
# - No database commits or rollbacks.
# - No employee identities selected by this service.
# - No database credentials returned.
# - No raw exception information added to response schemas.
# - Dry runs excluded from live statistics.
# - Interrupted executions tracked independently.
# - Running executions excluded from success percentages.
# - Missing report counters remain unavailable.
# - Next scheduled execution remains unavailable.
# - Database connection failures propagate to the API layer.
#
# ============================================================