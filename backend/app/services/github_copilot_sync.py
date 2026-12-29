"""
AI Usage Pulse - GitHub Copilot Synchronization Service

Responsibilities:
- Retrieve GitHub Copilot enterprise analytics.
- Validate incoming analytics data.
- Persist reporting snapshots.
- Persist daily activity and productivity metrics.
- Prevent duplicate reporting periods.
- Preserve historical reporting data.
- Prevent concurrent database synchronization.
- Roll back incomplete database writes.

This service does not persist employee identities,
access tokens, private keys or signed report URLs.
"""

from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

from sqlalchemy import (
    func,
    select,
    text,
)

from sqlalchemy.dialects.postgresql import (
    insert as pg_insert,
)

from sqlalchemy.orm import Session

from app.core.config import settings

from app.db.session import engine

from app.integrations.github_copilot_client import (
    GitHubCopilotClient,
)

from app.models.github_copilot import (
    GitHubCopilotSnapshot,
    GitHubCopilotDailyUsage,
)


# ============================================================
# SECTION 01 - Synchronization Exceptions
# ============================================================

class GitHubSyncError(RuntimeError):
    """GitHub Copilot synchronization failure."""

    pass


# ============================================================
# SECTION 02 - Synchronization Configuration
# ============================================================

REPORTING_DAYS = 28

MAX_DATABASE_INTEGER = 2_147_483_647

SYNC_LOCK_NAMESPACE = 742001

SYNC_LOCK_RESOURCE = 1001


# ============================================================
# SECTION 03 - Core Dashboard Metrics
# ============================================================

CORE_METRICS = (

    "daily_active_users",

    "monthly_active_users",

    "monthly_active_chat_users",

    "monthly_active_agent_users",

    "monthly_active_cli_users",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "loc_added_sum",

    "loc_deleted_sum",

)


# ============================================================
# SECTION 04 - Additional Dashboard Metrics
# ============================================================

ADDITIONAL_METRICS = (

    "daily_active_cli_users",

    "daily_active_copilot_app_users",

    "monthly_active_copilot_app_users",

    "daily_active_copilot_cloud_agent_users",

    "monthly_active_copilot_cloud_agent_users",

    "daily_active_copilot_code_review_users",

    "monthly_active_copilot_code_review_users",

    "missing_client_telemetry_user_count",

    "below_usage_metrics_minimum_user_count",

    "loc_suggested_to_add_sum",

    "loc_suggested_to_delete_sum",

    "distinct_custom_agent_use_count",

    "distinct_mcp_use_count",

    "distinct_plugin_use_count",

    "distinct_skill_use_count",

    "distinct_slash_cmd_use_count",

)


# ============================================================
# SECTION 05 - Aggregated Productivity Metrics
# ============================================================

PRODUCTIVITY_METRICS = (

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "loc_added_sum",

    "loc_deleted_sum",

    "loc_suggested_to_add_sum",

    "loc_suggested_to_delete_sum",

)


# ============================================================
# SECTION 06 - Configuration Validation
# ============================================================

def validate_sync_configuration() -> str:

    if not settings.GITHUB_COPILOT_ENABLED:

        raise GitHubSyncError(
            "GitHub Copilot integration is disabled."
        )

    if not settings.GITHUB_SYNC_LIVE_ENABLED:

        raise GitHubSyncError(
            "GitHub live synchronization is disabled."
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if not enterprise or len(enterprise) > 255:

        raise GitHubSyncError(
            "Invalid GitHub enterprise configuration."
        )

    return enterprise


# ============================================================
# SECTION 07 - Numeric Metric Validation
# ============================================================

def validate_metric(
    value,
    field: str,
    *,
    nullable: bool = True,
):

    if value is None and nullable:
        return None

    if (
        type(value) is not int
        or value < 0
        or value > MAX_DATABASE_INTEGER
    ):

        raise GitHubSyncError(
            f"Invalid metric value for {field}."
        )

    return value


# ============================================================
# SECTION 08 - Validate and Prepare Dashboard Data
# ============================================================

def prepare_dashboard_data(
    data: dict,
) -> tuple[dict, list[dict]]:

    if not isinstance(data, dict):

        raise GitHubSyncError(
            "Invalid dashboard response."
        )

    try:

        start = date.fromisoformat(
            data["report_start"]
        )

        end = date.fromisoformat(
            data["report_end"]
        )

        trend = data["trend"]

        seats = validate_metric(
            data["current_assigned_seats"],
            "current_assigned_seats",
            nullable=False,
        )

    except (
        KeyError,
        TypeError,
        ValueError,
    ):

        raise GitHubSyncError(
            "Invalid GitHub dashboard structure."
        ) from None

    if (
        end != start + timedelta(days=27)
        or not isinstance(trend, list)
        or len(trend) != REPORTING_DAYS
    ):

        raise GitHubSyncError(
            "Expected a complete 28-day reporting series."
        )

    rows = []

    # ========================================================
    # Validate individual daily observations
    # ========================================================

    for index, item in enumerate(trend):

        if not isinstance(item, dict):

            raise GitHubSyncError(
                "Invalid daily reporting record."
            )

        try:

            usage_date = date.fromisoformat(
                item["day"]
            )

            observed = item["observed"]

        except (
            KeyError,
            TypeError,
            ValueError,
        ):

            raise GitHubSyncError(
                "Invalid daily reporting date."
            ) from None

        expected_date = start + timedelta(
            days=index
        )

        if usage_date != expected_date:

            raise GitHubSyncError(
                "Unexpected or duplicate reporting date."
            )

        if type(observed) is not bool:

            raise GitHubSyncError(
                "Invalid observation status."
            )

        # Validate the approved metric allowlist.

        for field in (
            CORE_METRICS + ADDITIONAL_METRICS
        ):

            if field not in item:

                raise GitHubSyncError(
                    f"Missing dashboard field: {field}."
                )

            value = validate_metric(
                item[field],
                field,
            )

            if not observed and value is not None:

                raise GitHubSyncError(
                    "Unobserved day contains analytics."
                )

        # ====================================================
        # Prepare database record
        # ====================================================

        daily_record = {

            "usage_date": usage_date,

            "observed": observed,

            "additional_metrics": (

                {
                    field: item[field]
                    for field in ADDITIONAL_METRICS
                }

                if observed

                else None
            ),

            **{
                field: item[field]
                for field in CORE_METRICS
            },
        }

        rows.append(daily_record)

    # ========================================================
    # Validate observed days
    # ========================================================

    observed_days = sum(
        row["observed"]
        for row in rows
    )

    if (
        observed_days < 1
        or type(data.get("observed_days")) is not int
        or observed_days != data["observed_days"]
    ):

        raise GitHubSyncError(
            "Observed reporting day count mismatch."
        )

    # ========================================================
    # Recalculate period productivity totals
    # ========================================================

    totals = {}

    for field in PRODUCTIVITY_METRICS:

        values = [
            row[field]
            for row in trend
        ]

        totals[field] = (
            None
            if None in values
            else sum(values)
        )

    supplied_totals = data.get("period_totals")

    if (
        not isinstance(supplied_totals, dict)
        or totals != supplied_totals
    ):

        raise GitHubSyncError(
            "Productivity totals do not match daily data."
        )

    snapshot = {

        "report_start": start,

        "report_end": end,

        "current_assigned_seats": seats,

        "observed_days": observed_days,

        "period_totals": totals,

    }

    return snapshot, rows


# ============================================================
# SECTION 09 - Concurrent Database Write Protection
# ============================================================

def acquire_sync_lock(
    db: Session,
) -> None:

    acquired = db.execute(

        text(
            """
            SELECT pg_try_advisory_xact_lock(
                :namespace,
                :resource
            )
            """
        ),

        {
            "namespace": SYNC_LOCK_NAMESPACE,
            "resource": SYNC_LOCK_RESOURCE,
        },

    ).scalar_one()

    if not acquired:

        raise GitHubSyncError(
            "Another GitHub Copilot database "
            "synchronization is running."
        )


# ============================================================
# SECTION 10 - Snapshot Persistence
# ============================================================

def persist_snapshot(
    db: Session,
    enterprise: str,
    snapshot_data: dict,
    retrieved_at: datetime,
) -> int:

    table = GitHubCopilotSnapshot.__table__

    statement = pg_insert(table).values(

        enterprise=enterprise,

        report_start=snapshot_data["report_start"],

        report_end=snapshot_data["report_end"],

        observed_days=snapshot_data["observed_days"],

        current_assigned_seats=(
            snapshot_data["current_assigned_seats"]
        ),

        period_totals=snapshot_data["period_totals"],

        inventory_retrieved_at=retrieved_at,

    )

    statement = statement.on_conflict_do_update(

        constraint="uq_ghcp_snapshot_period",

        set_={

            "observed_days":
                statement.excluded.observed_days,

            "current_assigned_seats":
                statement.excluded.current_assigned_seats,

            "period_totals":
                statement.excluded.period_totals,

            "inventory_retrieved_at":
                statement.excluded.inventory_retrieved_at,

            "updated_at":
                func.now(),

        },

        # An older request must not replace a newer sync.

        where=(
            table.c.inventory_retrieved_at
            <= statement.excluded.inventory_retrieved_at
        ),

    ).returning(
        table.c.id
    )

    snapshot_id = db.execute(
        statement
    ).scalar_one_or_none()

    if snapshot_id is None:

        raise GitHubSyncError(
            "A newer reporting snapshot already exists."
        )

    return snapshot_id


# ============================================================
# SECTION 11 - Daily Usage Persistence
# ============================================================

def persist_daily_usage(
    db: Session,
    snapshot_id: int,
    rows: list[dict],
) -> None:

    table = GitHubCopilotDailyUsage.__table__

    records = [

        {
            "snapshot_id": snapshot_id,
            **row,
        }

        for row in rows
    ]

    if len(records) != REPORTING_DAYS:

        raise GitHubSyncError(
            "Invalid daily usage record count."
        )

    statement = pg_insert(table).values(
        records
    )

    update_fields = (

        "observed",

        *CORE_METRICS,

        "additional_metrics",

    )

    statement = statement.on_conflict_do_update(

        constraint="uq_ghcp_daily_snapshot_date",

        set_={

            field: getattr(
                statement.excluded,
                field,
            )

            for field in update_fields
        },
    )

    db.execute(statement)


# ============================================================
# SECTION 12 - Database Integrity Verification
# ============================================================

def verify_persisted_snapshot(
    db: Session,
    snapshot_id: int,
    snapshot_data: dict,
) -> None:

    usage = GitHubCopilotDailyUsage

    result = db.execute(

        select(

            func.count(usage.id),

            func.min(usage.usage_date),

            func.max(usage.usage_date),

            func.count(usage.id).filter(
                usage.observed.is_(True)
            ),

        ).where(
            usage.snapshot_id == snapshot_id
        )

    ).one()

    (
        record_count,
        first_date,
        last_date,
        observed_count,
    ) = result

    if record_count != REPORTING_DAYS:

        raise GitHubSyncError(
            "Persisted daily record count mismatch."
        )

    if (
        first_date != snapshot_data["report_start"]
        or last_date != snapshot_data["report_end"]
    ):

        raise GitHubSyncError(
            "Persisted reporting dates mismatch."
        )

    if observed_count != snapshot_data["observed_days"]:

        raise GitHubSyncError(
            "Persisted observation count mismatch."
        )


# ============================================================
# SECTION 13 - Main Synchronization Service
# ============================================================

def sync_github_copilot(
    *,
    dry_run: bool = False,
) -> dict:

    enterprise = validate_sync_configuration()

    # Retrieve GitHub data before opening the database
    # write transaction.

    retrieved_at = datetime.now(
        timezone.utc
    )

    client = GitHubCopilotClient()

    dashboard = client.overview()

    snapshot_data, rows = prepare_dashboard_data(
        dashboard
    )

    # ========================================================
    # Dry-run mode
    # ========================================================

    if dry_run:

        return {

            "status": "validated",

            "dry_run": True,

            "enterprise": enterprise,

            "report_start": (
                snapshot_data["report_start"].isoformat()
            ),

            "report_end": (
                snapshot_data["report_end"].isoformat()
            ),

            "assigned_seats": (
                snapshot_data["current_assigned_seats"]
            ),

            "observed_days": (
                snapshot_data["observed_days"]
            ),

            "daily_records": len(rows),

            "database_modified": False,

        }

    # ========================================================
    # Atomic database synchronization
    # ========================================================

    with Session(engine) as db:

        with db.begin():

            acquire_sync_lock(db)

            snapshot_id = persist_snapshot(
                db,
                enterprise,
                snapshot_data,
                retrieved_at,
            )

            persist_daily_usage(
                db,
                snapshot_id,
                rows,
            )

            db.flush()

            verify_persisted_snapshot(
                db,
                snapshot_id,
                snapshot_data,
            )

    # Transaction committed successfully.

    return {

        "status": "completed",

        "dry_run": False,

        "enterprise": enterprise,

        "snapshot_id": snapshot_id,

        "report_start": (
            snapshot_data["report_start"].isoformat()
        ),

        "report_end": (
            snapshot_data["report_end"].isoformat()
        ),

        "assigned_seats": (
            snapshot_data["current_assigned_seats"]
        ),

        "observed_days": (
            snapshot_data["observed_days"]
        ),

        "daily_records": len(rows),

        "database_modified": True,

        "synchronized_at": (
            datetime.now(timezone.utc).isoformat()
        ),

    }