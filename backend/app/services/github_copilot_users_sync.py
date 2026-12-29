"""
AI Usage Pulse - GitHub Copilot Developer Synchronization.

Synchronizes:

- GitHub developer usernames
- Individual license assignments
- Developer engagement
- AI credit consumption
- Coding productivity
- Individual daily usage
- Historical reporting snapshots

Uses the existing enterprise snapshot as the parent
of individual developer records.

Supports:

- Dry-run validation
- Transactional synchronization
- Duplicate prevention
- Historical reporting periods
- Rollback on failure

No Microsoft employee identity mapping is required.
"""

from __future__ import annotations

from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

from decimal import (
    Decimal,
    InvalidOperation,
    ROUND_HALF_UP,
)

from typing import Any

from sqlalchemy import (
    func,
    select,
)

from sqlalchemy.exc import SQLAlchemyError

from sqlalchemy.orm import (
    Session,
    selectinload,
)

from app.core.config import settings

from app.db.session import engine

from app.models.github_copilot import (
    GitHubCopilotSnapshot,
)

from app.models.github_copilot_users import (
    GitHubCopilotUserSnapshot,
    GitHubCopilotUserDailyUsage,
)

from app.integrations.github_copilot_client import (
    CopilotDataError,
)

from app.services.github_copilot_users import (
    GitHubUsersError,
    get_github_copilot_users,
)


from app.services.github_copilot_surfaces import (
    get_github_copilot_surfaces,
    GitHubCopilotSurfaceError,
)

from app.services.github_copilot_surface_persistence import (
    persist_github_copilot_surfaces,
    GitHubCopilotSurfacePersistenceError,
)



# ============================================================
# SECTION 01 - Synchronization Configuration
# ============================================================

REPORTING_DAYS = 28

MAX_DEVELOPERS = 100_000

MAX_DAILY_RECORDS = (
    MAX_DEVELOPERS * REPORTING_DAYS
)

MAX_BIG_INTEGER = 9_223_372_036_854_775_807

CREDIT_PRECISION = Decimal("0.000001")

MAX_CREDITS = Decimal(
    "999999999999999999.999999"
)

ALLOWED_ACTIVITY_STATUSES = {

    "active",

    "no_observed_activity",

    "no_usage_records",

    "insufficient_telemetry",

}

COUNT_FIELDS = (

    "user_initiated_interaction_count",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "lines_added",

    "lines_deleted",

    "suggested_lines_to_add",

    "suggested_lines_to_delete",

)


# ============================================================
# SECTION 02 - Synchronization Exception
# ============================================================

class GitHubUsersSyncError(RuntimeError):

    """
    Safe developer synchronization error.

    Error messages must not expose employee
    identities, credentials or access tokens.
    """


# ============================================================
# SECTION 03 - Configuration Validation
# ============================================================

def validate_sync_configuration() -> str:

    if not settings.GITHUB_COPILOT_ENABLED:

        raise GitHubUsersSyncError(
            "GitHub Copilot integration is disabled."
        )

    if not settings.GITHUB_SYNC_LIVE_ENABLED:

        raise GitHubUsersSyncError(
            "Live GitHub synchronization is disabled."
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if (
        not enterprise
        or len(enterprise) > 255
    ):

        raise GitHubUsersSyncError(
            "GitHub enterprise configuration unavailable."
        )

    return enterprise


# ============================================================
# SECTION 04 - Integer Validation
# ============================================================

def validate_integer(

    value: Any,

    field: str,

    *,

    minimum: int = 0,

    maximum: int = MAX_BIG_INTEGER,

    nullable: bool = False,

) -> int | None:

    if value is None and nullable:
        return None

    if (
        type(value) is not int
        or value < minimum
        or value > maximum
    ):

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        )

    return value


# ============================================================
# SECTION 05 - Text Validation
# ============================================================

def validate_text(

    value: Any,

    field: str,

    *,

    maximum: int = 255,

    nullable: bool = False,

) -> str | None:

    if value is None and nullable:
        return None

    if not isinstance(value, str):

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        )

    result = value.strip()

    if (
        not result
        or len(result) > maximum
        or any(
            ord(character) < 32
            for character in result
        )
    ):

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        )

    return result


# ============================================================
# SECTION 06 - Boolean Validation
# ============================================================

def validate_boolean(

    value: Any,

    field: str,

    *,

    nullable: bool = False,

) -> bool | None:

    if value is None and nullable:
        return None

    if type(value) is not bool:

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        )

    return value


# ============================================================
# SECTION 07 - Date Validation
# ============================================================

def parse_date(

    value: Any,

    field: str,

    *,

    nullable: bool = False,

) -> date | None:

    if value is None and nullable:
        return None

    if type(value) is date:
        return value

    if not isinstance(value, str):

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        )

    try:

        result = date.fromisoformat(
            value.strip()
        )

        if result.isoformat() != value.strip():
            raise ValueError

        return result

    except (
        TypeError,
        ValueError,
    ):

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        ) from None


# ============================================================
# SECTION 08 - Timestamp Validation
# ============================================================

def parse_timestamp(

    value: Any,

    field: str,

) -> datetime | None:

    if value is None:
        return None

    try:

        if isinstance(value, datetime):

            result = value

        elif isinstance(value, str):

            result = datetime.fromisoformat(

                value.strip().replace(
                    "Z",
                    "+00:00",
                )

            )

        else:

            raise ValueError

        if (
            result.tzinfo is None
            or result.utcoffset() is None
        ):

            raise ValueError

        return result.astimezone(
            timezone.utc
        )

    except (
        TypeError,
        ValueError,
        OverflowError,
    ):

        raise GitHubUsersSyncError(
            f"Invalid {field}."
        ) from None


# ============================================================
# SECTION 09 - AI Credit Validation
# ============================================================

def validate_credits(

    value: Any,

) -> Decimal | None:

    if value is None:
        return None

    if (
        isinstance(value, bool)
        or not isinstance(
            value,
            (int, float, Decimal),
        )
    ):

        raise GitHubUsersSyncError(
            "Invalid developer AI credits."
        )

    try:

        result = Decimal(str(value))

        if (
            not result.is_finite()
            or result < 0
            or result > MAX_CREDITS
        ):

            raise GitHubUsersSyncError(
                "Developer AI credits outside supported range."
            )

        return result.quantize(

            CREDIT_PRECISION,

            rounding=ROUND_HALF_UP,

        )

    except (
        InvalidOperation,
        ValueError,
        OverflowError,
    ):

        raise GitHubUsersSyncError(
            "Invalid AI credit precision."
        ) from None


# ============================================================
# SECTION 10 - Productivity Metric Validation
# ============================================================

def prepare_metrics(

    record: dict[str, Any],

) -> dict[str, Any]:

    metrics = {

        field: validate_integer(

            record.get(field),

            field,

            nullable=True,

        )

        for field in COUNT_FIELDS

    }

    metrics["ai_credits_used"] = (
        validate_credits(
            record.get("ai_credits_used")
        )
    )

    return metrics


# ============================================================
# SECTION 11 - Daily Developer Usage Preparation
# ============================================================

def prepare_daily_usage(

    records: Any,

    *,

    report_start: date,

    report_end: date,

) -> list[dict[str, Any]]:

    if not isinstance(records, list):

        raise GitHubUsersSyncError(
            "Invalid developer daily activity collection."
        )

    if len(records) > REPORTING_DAYS:

        raise GitHubUsersSyncError(
            "Developer daily activity exceeds reporting period."
        )

    prepared = []

    seen_dates: set[date] = set()

    for record in records:

        if not isinstance(record, dict):

            raise GitHubUsersSyncError(
                "Invalid developer daily activity."
            )

        usage_date = parse_date(

            record.get("date"),

            "developer usage date",

        )

        if (
            usage_date is None
            or not (
                report_start <= usage_date <= report_end
            )
        ):

            raise GitHubUsersSyncError(
                "Developer activity outside reporting period."
            )

        if usage_date in seen_dates:

            raise GitHubUsersSyncError(
                "Duplicate developer daily activity."
            )

        seen_dates.add(usage_date)

        metrics = prepare_metrics(record)

        observed = validate_boolean(

            record.get("activity_observed"),

            "developer activity indicator",

        )

        telemetry = validate_boolean(

            record.get("client_telemetry_present"),

            "developer telemetry indicator",

            nullable=True,

        )

        has_positive_activity = any(

            value is not None and value > 0

            for value in metrics.values()

        )

        if observed != has_positive_activity:

            raise GitHubUsersSyncError(
                "Developer activity indicator mismatch."
            )

        prepared.append({

            "usage_date": usage_date,

            "activity_observed": observed,

            "client_telemetry_present": telemetry,

            **metrics,

        })

    prepared.sort(
        key=lambda item: item["usage_date"]
    )

    return prepared


# ============================================================
# SECTION 12 - Developer Snapshot Preparation
# ============================================================

def prepare_developer_snapshot(

    employee: dict[str, Any],

    *,

    report_start: date,

    report_end: date,

) -> tuple[

    dict[str, Any],

    list[dict[str, Any]],

]:

    if not isinstance(employee, dict):

        raise GitHubUsersSyncError(
            "Invalid developer snapshot."
        )

    github_user_id = validate_integer(

        employee.get("github_user_id"),

        "GitHub developer ID",

        minimum=1,

    )

    github_login = validate_text(

        employee.get("github_login"),

        "GitHub username",

    )

    status = validate_text(

        employee.get("activity_status"),

        "developer activity status",

        maximum=40,

    )

    if status not in ALLOWED_ACTIVITY_STATUSES:

        raise GitHubUsersSyncError(
            "Unsupported developer activity status."
        )

    daily_rows = prepare_daily_usage(

        employee.get("daily_activity"),

        report_start=report_start,

        report_end=report_end,

    )

    # --------------------------------------------------------
    # Validate reporting day counts
    # --------------------------------------------------------

    day_fields = (

        "active_days",

        "reported_days",

        "known_activity_days",

        "telemetry_days",

        "credit_reporting_days",

    )

    days = {

        field: validate_integer(

            employee.get(field),

            field,

            maximum=REPORTING_DAYS,

        )

        for field in day_fields

    }

    if days["reported_days"] != len(daily_rows):

        raise GitHubUsersSyncError(
            "Developer reporting day mismatch."
        )

    active_dates = [

        row["usage_date"]

        for row in daily_rows

        if row["activity_observed"]

    ]

    if days["active_days"] != len(active_dates):

        raise GitHubUsersSyncError(
            "Developer active day mismatch."
        )

    telemetry_days = sum(

        row["client_telemetry_present"] is True

        for row in daily_rows

    )

    if days["telemetry_days"] != telemetry_days:

        raise GitHubUsersSyncError(
            "Developer telemetry day mismatch."
        )

    credit_days = sum(

        row["ai_credits_used"] is not None

        for row in daily_rows

    )

    if days["credit_reporting_days"] != credit_days:

        raise GitHubUsersSyncError(
            "Developer credit reporting mismatch."
        )

    known_days = sum(

        any(

            row[field] is not None

            for field in (
                *COUNT_FIELDS,
                "ai_credits_used",
            )

        )

        for row in daily_rows

    )

    if days["known_activity_days"] != known_days:

        raise GitHubUsersSyncError(
            "Known activity day mismatch."
        )

    # --------------------------------------------------------
    # Validate activity classification
    # --------------------------------------------------------

    if active_dates:

        expected_status = "active"

    elif not daily_rows:

        expected_status = "no_usage_records"

    elif (
        telemetry_days != len(daily_rows)
        or known_days != len(daily_rows)
    ):

        expected_status = "insufficient_telemetry"

    else:

        expected_status = "no_observed_activity"

    if status != expected_status:

        raise GitHubUsersSyncError(
            "Developer activity classification mismatch."
        )

    # --------------------------------------------------------
    # Validate first and last activity
    # --------------------------------------------------------

    first_activity = parse_date(

        employee.get("first_observed_activity"),

        "first observed activity",

        nullable=True,

    )

    last_activity = parse_date(

        employee.get("last_observed_activity"),

        "last observed activity",

        nullable=True,

    )

    expected_first = (
        min(active_dates)
        if active_dates
        else None
    )

    expected_last = (
        max(active_dates)
        if active_dates
        else None
    )

    if (
        first_activity != expected_first
        or last_activity != expected_last
    ):

        raise GitHubUsersSyncError(
            "Developer activity date mismatch."
        )

    # --------------------------------------------------------
    # Verify aggregate productivity metrics
    # --------------------------------------------------------

    metrics = prepare_metrics(employee)

    for field in COUNT_FIELDS:

        values = [

            row[field]

            for row in daily_rows

            if row[field] is not None

        ]

        expected = (

            sum(values)

            if values

            else None

        )

        if metrics[field] != expected:

            raise GitHubUsersSyncError(
                f"Developer aggregate mismatch: {field}."
            )

    # --------------------------------------------------------
    # Validate AI credit reconciliation
    # --------------------------------------------------------

    daily_credits = [

        row["ai_credits_used"]

        for row in daily_rows

        if row["ai_credits_used"] is not None

    ]

    expected_credits = (

        sum(
            daily_credits,
            Decimal("0"),
        )

        if daily_credits

        else None

    )

    aggregate_credits = metrics["ai_credits_used"]

    if (
        expected_credits is None
        or aggregate_credits is None
    ):

        if expected_credits != aggregate_credits:

            raise GitHubUsersSyncError(
                "Developer AI credit availability mismatch."
            )

    else:

        tolerance = (
            CREDIT_PRECISION
            * max(1, len(daily_credits))
        )

        if abs(
            expected_credits - aggregate_credits
        ) > tolerance:

            raise GitHubUsersSyncError(
                "Developer AI credit total mismatch."
            )

        metrics["ai_credits_used"] = (
            validate_credits(expected_credits)
        )

    # --------------------------------------------------------
    # Normalize developer snapshot
    # --------------------------------------------------------

    snapshot = {

        "github_user_id": github_user_id,

        "github_login": github_login,

        "license_assigned": validate_boolean(

            employee.get("license_assigned"),

            "developer license assignment",

        ),

        "license_plan": validate_text(

            employee.get("license_plan"),

            "developer license plan",

            maximum=100,

            nullable=True,

        ),

        "license_created_at": parse_timestamp(

            employee.get("license_created_at"),

            "license creation timestamp",

        ),

        "license_last_activity_at": parse_timestamp(

            employee.get("license_last_activity_at"),

            "license activity timestamp",

        ),

        "last_activity_editor": validate_text(

            employee.get("last_activity_editor"),

            "developer activity editor",

            nullable=True,

        ),

        "pending_cancellation_date": parse_date(

            employee.get("pending_cancellation_date"),

            "license cancellation date",

            nullable=True,

        ),

        "activity_status": status,

        "first_observed_activity": first_activity,

        "last_observed_activity": last_activity,

        **days,

        **metrics,

    }

    return snapshot, daily_rows


# ============================================================
# SECTION 13 - Complete Developer Dataset Preparation
# ============================================================

def prepare_github_users_data(

    data: dict[str, Any],

) -> dict[str, Any]:

    if not isinstance(data, dict):

        raise GitHubUsersSyncError(
            "Invalid GitHub developer response."
        )

    if data.get("platform") != "GitHub Copilot":

        raise GitHubUsersSyncError(
            "Unexpected developer platform."
        )

    if data.get("period_code") != "D28":

        raise GitHubUsersSyncError(
            "Unexpected developer reporting period."
        )

    report_start = parse_date(

        data.get("report_start"),

        "developer report start",

    )

    report_end = parse_date(

        data.get("report_end"),

        "developer report end",

    )

    if (
        report_start is None
        or report_end is None
        or report_end - report_start
        != timedelta(days=REPORTING_DAYS - 1)
    ):

        raise GitHubUsersSyncError(
            "Invalid developer reporting period."
        )

    employees = data.get("employees")

    if not isinstance(employees, list):

        raise GitHubUsersSyncError(
            "Developer collection unavailable."
        )

    if not employees:

        raise GitHubUsersSyncError(
            "Empty developer dataset cannot replace stored data."
        )

    if len(employees) > MAX_DEVELOPERS:

        raise GitHubUsersSyncError(
            "Developer count exceeds supported limit."
        )

    summary = data.get("summary")

    if not isinstance(summary, dict):

        raise GitHubUsersSyncError(
            "Developer summary unavailable."
        )

    quality = data.get("data_quality")

    if not isinstance(quality, dict):

        raise GitHubUsersSyncError(
            "Developer data quality unavailable."
        )

    prepared = []

    seen_ids: set[int] = set()

    daily_count = 0

    assigned_count = 0

    active_count = 0

    active_assigned_count = 0

    for employee in employees:

        snapshot, daily = (
            prepare_developer_snapshot(

                employee,

                report_start=report_start,

                report_end=report_end,

            )
        )

        github_user_id = snapshot[
            "github_user_id"
        ]

        if github_user_id in seen_ids:

            raise GitHubUsersSyncError(
                "Duplicate GitHub developer identity."
            )

        seen_ids.add(github_user_id)

        daily_count += len(daily)

        if daily_count > MAX_DAILY_RECORDS:

            raise GitHubUsersSyncError(
                "Developer daily record limit exceeded."
            )

        if snapshot["license_assigned"]:

            assigned_count += 1

        if snapshot["activity_status"] == "active":

            active_count += 1

            if snapshot["license_assigned"]:

                active_assigned_count += 1

        prepared.append({

            "snapshot": snapshot,

            "daily": daily,

        })

    # --------------------------------------------------------
    # Reconcile service summary
    # --------------------------------------------------------

    expected_summary = {

        "total_developers": len(prepared),

        "assigned_licenses": assigned_count,

        "active_assigned_developers":
            active_assigned_count,

        "active_reported_developers":
            active_count,

    }

    for field, expected in expected_summary.items():

        actual = validate_integer(

            summary.get(field),

            field,

        )

        if actual != expected:

            raise GitHubUsersSyncError(
                f"Developer summary mismatch: {field}."
            )

    if validate_integer(

        quality.get("employee_daily_records"),

        "employee daily records",

    ) != daily_count:

        raise GitHubUsersSyncError(
            "Developer daily record count mismatch."
        )

    return {

        "report_start": report_start,

        "report_end": report_end,

        "developers": prepared,

        "developer_count": len(prepared),

        "assigned_licenses": assigned_count,

        "active_developers": active_count,

        "active_assigned_developers":
            active_assigned_count,

        "daily_records": daily_count,

    }


# ============================================================
# SECTION 14 - Resolve Enterprise Snapshot
# ============================================================

def get_enterprise_snapshot(

    db: Session,

    *,

    enterprise: str,

    report_start: date,

    report_end: date,

    lock: bool,

) -> GitHubCopilotSnapshot:

    statement = (

        select(
            GitHubCopilotSnapshot
        )

        .where(

            GitHubCopilotSnapshot.enterprise
            == enterprise,

            GitHubCopilotSnapshot.report_start
            == report_start,

            GitHubCopilotSnapshot.report_end
            == report_end,

        )

    )

    if lock:

        statement = statement.with_for_update()

    snapshot = db.execute(
        statement
    ).scalar_one_or_none()

    if snapshot is None:

        raise GitHubUsersSyncError(
            "Matching GitHub enterprise snapshot unavailable. "
            "Synchronize the GitHub overview first."
        )

    return snapshot


# ============================================================
# SECTION 15 - Update Model Fields
# ============================================================

def _apply_values(

    instance: Any,

    values: dict[str, Any],

) -> bool:

    changed = False

    for field, value in values.items():

        if getattr(instance, field) != value:

            setattr(
                instance,
                field,
                value,
            )

            changed = True

    return changed


# ============================================================
# SECTION 16 - Persist Developer Records
# ============================================================

def persist_github_users(

    db: Session,

    *,

    enterprise_snapshot: GitHubCopilotSnapshot,

    prepared: dict[str, Any],

) -> dict[str, int]:

    """
    Upsert developer records and daily usage.

    The caller owns the database transaction.

    Existing records are never silently deleted
    when a new report is incomplete.
    """

    snapshot_id = enterprise_snapshot.id

    statement = (

        select(
            GitHubCopilotUserSnapshot
        )

        .where(

            GitHubCopilotUserSnapshot.snapshot_id
            == snapshot_id

        )

        .options(

            selectinload(
                GitHubCopilotUserSnapshot.daily_usage
            )

        )

    )

    existing_rows = db.execute(
        statement
    ).scalars().all()

    existing = {

        row.github_user_id: row

        for row in existing_rows

    }

    incoming_ids = {

        item["snapshot"]["github_user_id"]

        for item in prepared["developers"]

    }

    # --------------------------------------------------------
    # Prevent incomplete reports from removing developers
    # --------------------------------------------------------

    missing_ids = (
        set(existing) - incoming_ids
    )

    if missing_ids:

        raise GitHubUsersSyncError(
            "Incoming report omits previously stored developers. "
            "Synchronization stopped for review."
        )

    counters = {

        "developers_inserted": 0,

        "developers_updated": 0,

        "developers_unchanged": 0,

        "daily_inserted": 0,

        "daily_updated": 0,

        "daily_unchanged": 0,

    }

    for item in prepared["developers"]:

        values = item["snapshot"]

        github_user_id = values[
            "github_user_id"
        ]

        row = existing.get(
            github_user_id
        )

        if row is None:

            row = GitHubCopilotUserSnapshot(

                snapshot_id=snapshot_id,

                **values,

            )

            db.add(row)

            counters["developers_inserted"] += 1

        else:

            changed = _apply_values(

                row,

                values,

            )

            if changed:

                counters["developers_updated"] += 1

            else:

                counters[
                    "developers_unchanged"
                ] += 1

        # ----------------------------------------------------
        # Daily activity reconciliation
        # ----------------------------------------------------

        existing_daily = {

            record.usage_date: record

            for record in row.daily_usage

        }

        incoming_dates = {

            record["usage_date"]

            for record in item["daily"]

        }

        missing_dates = (

            set(existing_daily)
            - incoming_dates

        )

        if missing_dates:

            raise GitHubUsersSyncError(
                "Incoming report omits previously stored "
                "developer activity dates."
            )

        for daily_values in item["daily"]:

            usage_date = daily_values[
                "usage_date"
            ]

            daily_row = existing_daily.get(
                usage_date
            )

            if daily_row is None:

                daily_row = (
                    GitHubCopilotUserDailyUsage(

                        **daily_values

                    )
                )

                row.daily_usage.append(
                    daily_row
                )

                counters["daily_inserted"] += 1

            else:

                changed = _apply_values(

                    daily_row,

                    daily_values,

                )

                if changed:

                    counters["daily_updated"] += 1

                else:

                    counters["daily_unchanged"] += 1

    # Flush both developer and daily records.

    db.flush()

    return counters


# ============================================================
# SECTION 17 - Database Reconciliation
# ============================================================

def verify_persisted_github_users(

    db: Session,

    *,

    snapshot_id: int,

    prepared: dict[str, Any],

) -> dict[str, int]:

    # --------------------------------------------------------
    # Developer count
    # --------------------------------------------------------

    stored_developers = db.scalar(

        select(func.count())

        .select_from(
            GitHubCopilotUserSnapshot
        )

        .where(

            GitHubCopilotUserSnapshot.snapshot_id
            == snapshot_id

        )

    )

    # --------------------------------------------------------
    # Assigned license count
    # --------------------------------------------------------

    stored_assigned = db.scalar(

        select(func.count())

        .select_from(
            GitHubCopilotUserSnapshot
        )

        .where(

            GitHubCopilotUserSnapshot.snapshot_id
            == snapshot_id,

            GitHubCopilotUserSnapshot.license_assigned
            .is_(True),

        )

    )

    # --------------------------------------------------------
    # Active developer count
    # --------------------------------------------------------

    stored_active = db.scalar(

        select(func.count())

        .select_from(
            GitHubCopilotUserSnapshot
        )

        .where(

            GitHubCopilotUserSnapshot.snapshot_id
            == snapshot_id,

            GitHubCopilotUserSnapshot.activity_status
            == "active",

        )

    )

    # --------------------------------------------------------
    # Daily usage count
    # --------------------------------------------------------

    stored_daily = db.scalar(

        select(func.count())

        .select_from(
            GitHubCopilotUserDailyUsage
        )

        .join(

            GitHubCopilotUserSnapshot,

            GitHubCopilotUserSnapshot.id
            == GitHubCopilotUserDailyUsage.user_snapshot_id,

        )

        .where(

            GitHubCopilotUserSnapshot.snapshot_id
            == snapshot_id

        )

    )

    # --------------------------------------------------------
    # Reconciliation checks
    # --------------------------------------------------------

    if stored_developers != prepared["developer_count"]:

        raise GitHubUsersSyncError(
            "Persisted developer count mismatch."
        )

    if stored_assigned != prepared["assigned_licenses"]:

        raise GitHubUsersSyncError(
            "Persisted license count mismatch."
        )

    if stored_active != prepared["active_developers"]:

        raise GitHubUsersSyncError(
            "Persisted active developer count mismatch."
        )

    if stored_daily != prepared["daily_records"]:

        raise GitHubUsersSyncError(
            "Persisted daily usage count mismatch."
        )

    return {

        "stored_developers": stored_developers,

        "stored_assigned_licenses": stored_assigned,

        "stored_active_developers": stored_active,

        "stored_daily_records": stored_daily,

    }


# ============================================================
# SECTION 18 - Main Developer Synchronization
# ============================================================

def sync_github_copilot_users(

    *,

    dry_run: bool = False,

) -> dict[str, Any]:

    """
    Retrieve and synchronize GitHub Copilot
    employee-level analytics.

    Dry run:

    - Retrieve live GitHub data
    - Validate developer records
    - Validate the matching enterprise snapshot
    - Do not modify database records

    Normal execution:

    - Retrieve live GitHub data
    - Validate developer records
    - Lock the matching enterprise snapshot
    - Insert or update developer snapshots
    - Insert or update daily activity
    - Verify persisted row counts
    - Commit only after successful verification
    """

    if type(dry_run) is not bool:

        raise GitHubUsersSyncError(
            "Invalid dry-run configuration."
        )

    enterprise = validate_sync_configuration()

    started_at = datetime.now(
        timezone.utc
    )

    try:

        # ----------------------------------------------------
        # Retrieve live developer analytics
        # ----------------------------------------------------

        data = get_github_copilot_users()

        # SURFACE AND TOKEN SYNCHRONIZATION

        surface_report = get_github_copilot_surfaces()

        if surface_report["enterprise"] != enterprise:
            raise GitHubUsersSyncError(
                "Surface report enterprise mismatch."
            )

        if not surface_report["data_available"]:
            raise GitHubUsersSyncError(
                "Surface analytics report is unavailable."
            )


        prepared = prepare_github_users_data(
            data
        )

        # ----------------------------------------------------

        if (
            surface_report["report_start"]
            != prepared["report_start"]
            or surface_report["report_end"]
            != prepared["report_end"]
        ):
            raise GitHubUsersSyncError(
                "Developer and surface reporting periods differ."
            )

        # Prepare aggregate response
        # ----------------------------------------------------

        result = {

            "platform": "GitHub Copilot",

            "enterprise": enterprise,

            "period_code": "D28",

            "dry_run": dry_run,

            "report_start":
                prepared["report_start"].isoformat(),

            "report_end":
                prepared["report_end"].isoformat(),

            "developer_count":
                prepared["developer_count"],

            "assigned_licenses":
                prepared["assigned_licenses"],

            "active_developers":
                prepared["active_developers"],

            "active_assigned_developers":
                prepared["active_assigned_developers"],

            "daily_records":
                prepared["daily_records"],

            "started_at":
                started_at.isoformat(),

        }

        # ----------------------------------------------------
        # Database transaction
        # ----------------------------------------------------

        with Session(engine) as db:

            with db.begin():

                enterprise_snapshot = (
                    get_enterprise_snapshot(

                        db,

                        enterprise=enterprise,

                        report_start=prepared[
                            "report_start"
                        ],

                        report_end=prepared[
                            "report_end"
                        ],

                        lock=not dry_run,

                    )
                )

                result["snapshot_id"] = (
                    enterprise_snapshot.id
                )

                result["enterprise_assigned_seats"] = (
                    enterprise_snapshot.current_assigned_seats
                )

                result["license_inventory_matches"] = (

                    enterprise_snapshot.current_assigned_seats

                    == prepared["assigned_licenses"]

                )

                if not result["license_inventory_matches"]:

                    raise GitHubUsersSyncError(
                        "License inventory differs from the "
                        "enterprise snapshot. Refresh the "
                        "GitHub overview before developer sync."
                    )

                # ------------------------------------------------
                # Dry-run validation
                # ------------------------------------------------

                if dry_run:

                    result["status"] = "validated"

                else:

                    # --------------------------------------------
                    # Persist developer and daily activity
                    # --------------------------------------------

                    changes = persist_github_users(

                        db,

                        enterprise_snapshot=(
                            enterprise_snapshot
                        ),

                        prepared=prepared,

                    )

                    verification = (
                        verify_persisted_github_users(

                            db,

                            snapshot_id=(
                                enterprise_snapshot.id
                            ),

                            prepared=prepared,

                        )
                    )


                    db.flush()

                    surface_result = (
                        persist_github_copilot_surfaces(
                            db,
                            surface_report,
                        )
                    )

                    if (
                        surface_result["snapshot_id"]
                        != enterprise_snapshot.id
                    ):
                        raise GitHubUsersSyncError(
                            "Surface snapshot mismatch."
                        )

                    result["surface_analytics"] = {
                        "status": surface_result["status"],
                        "surface_records":
                            surface_result["surface_records"],
                        "client_records":
                            surface_result["client_records"],
                        "model_records":
                            surface_result["model_records"],
                        "client_token_totals":
                            surface_result["client_token_totals"],
                        "model_token_totals":
                            surface_result["model_token_totals"],
                        "token_reconciliation_passed":
                            surface_result[
                                "token_reconciliation_passed"
                            ],
                    }

                    result.update(changes)

                    result.update(verification)

                    result["status"] = "synchronized"

        # Transaction has completed successfully.

        completed_at = datetime.now(
            timezone.utc
        )

        result["completed_at"] = (
            completed_at.isoformat()
        )

        result["duration_seconds"] = round(

            (
                completed_at - started_at
            ).total_seconds(),

            2,

        )

        return result


    except (
        GitHubCopilotSurfaceError,
        GitHubCopilotSurfacePersistenceError,
    ) as exc:

        raise GitHubUsersSyncError(
            "GitHub surface synchronization failed: "
            + str(exc)
        ) from None

    except GitHubUsersSyncError:

        raise

    except (
        CopilotDataError,
        GitHubUsersError,
    ):

        raise GitHubUsersSyncError(
            "GitHub developer data retrieval or "
            "aggregation failed."
        ) from None

    except SQLAlchemyError:

        raise GitHubUsersSyncError(
            "GitHub developer database synchronization failed. "
            "The transaction was rolled back."
        ) from None

    except (
        ValueError,
        TypeError,
        KeyError,
        OverflowError,
    ):

        raise GitHubUsersSyncError(
            "Unexpected GitHub developer data format."
        ) from None