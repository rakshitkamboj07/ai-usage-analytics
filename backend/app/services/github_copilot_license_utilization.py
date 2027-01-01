"""
GitHub Copilot License Utilization Service.

Responsibilities
----------------
- Read synchronized enterprise and developer snapshots.
- Calculate assigned license utilization.
- Analyze developer usage frequency.
- Calculate license age and inactivity distributions.
- Identify pending license cancellations.
- Produce developer license inventory.
- Generate data-driven utilization insights.

This service performs read-only database operations.

Missing usage records are distinguished from confirmed
inactivity. No additional GitHub API calls are performed.
"""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.services.github_copilot_users_dashboard import (
    _get_enterprise,
)


# ============================================================
# 01 - Service Exceptions
# ============================================================


class GitHubLicenseUtilizationError(RuntimeError):
    """Raised when license utilization cannot be calculated."""


class GitHubLicenseUtilizationValidationError(ValueError):
    """Raised when synchronized license data is inconsistent."""


# ============================================================
# 02 - Constants
# ============================================================


REPORTING_PERIOD_DAYS = 28


USAGE_FREQUENCY_BUCKETS = (
    "0 days",
    "1-5 days",
    "6-10 days",
    "11-15 days",
    "16-20 days",
    "21-28 days",
)


INACTIVITY_BUCKETS = (
    "0-7 days",
    "8-14 days",
    "15-30 days",
    "31-60 days",
    "61+ days",
    "No recorded activity",
    "Unknown",
)


LICENSE_AGE_BUCKETS = (
    "0-30 days",
    "31-60 days",
    "61-90 days",
    "91-180 days",
    "181-365 days",
    "366+ days",
    "Unknown",
)


# ============================================================
# 03 - Shared Calculation Helpers
# ============================================================


def _percentage(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator <= 0:
        return None

    value = (
        Decimal(numerator)
        * Decimal("100")
        / Decimal(denominator)
    )

    return float(
        value.quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )
    )


def _average(
    values: list[int],
) -> float | None:

    if not values:
        return None

    result = (
        Decimal(sum(values))
        / Decimal(len(values))
    )

    return float(
        result.quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )
    )


def _date_value(
    value: Any,
) -> date | None:

    if value is None:
        return None

    if isinstance(value, datetime):

        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc)

        return value.date()

    if isinstance(value, date):
        return value

    raise GitHubLicenseUtilizationValidationError(
        "Invalid license date."
    )


def _timestamp_value(
    value: Any,
) -> str | None:

    if value is None:
        return None

    if not isinstance(value, datetime):
        raise GitHubLicenseUtilizationValidationError(
            "Invalid license timestamp."
        )

    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc)

    return value.isoformat()


def _date_string(
    value: Any,
) -> str | None:

    parsed = _date_value(value)

    return parsed.isoformat() if parsed else None


def _elapsed_days(
    reference_date: date,
    value: Any,
) -> int | None:

    parsed = _date_value(value)

    if parsed is None:
        return None

    difference = (reference_date - parsed).days

    if difference < 0:
        return None

    return difference


def _validated_count(
    value: Any,
    field: str,
) -> int:

    if (
        isinstance(value, bool)
        or not isinstance(value, int)
        or value < 0
    ):
        raise GitHubLicenseUtilizationValidationError(
            f"Invalid count for {field}."
        )

    return value


# ============================================================
# 04 - Usage Frequency Classification
# ============================================================


def _usage_frequency_bucket(
    active_days: int,
) -> str:

    if not 0 <= active_days <= REPORTING_PERIOD_DAYS:
        raise GitHubLicenseUtilizationValidationError(
            "Active days exceed the reporting period."
        )

    if active_days == 0:
        return "0 days"

    if active_days <= 5:
        return "1-5 days"

    if active_days <= 10:
        return "6-10 days"

    if active_days <= 15:
        return "11-15 days"

    if active_days <= 20:
        return "16-20 days"

    return "21-28 days"


# ============================================================
# 05 - Inactivity Classification
# ============================================================


def _inactivity_bucket(
    inactive_days: int | None,
    *,
    has_activity_timestamp: bool,
) -> str:

    if inactive_days is None:

        if not has_activity_timestamp:
            return "No recorded activity"

        return "Unknown"

    if inactive_days < 0:
        return "Unknown"

    if inactive_days <= 7:
        return "0-7 days"

    if inactive_days <= 14:
        return "8-14 days"

    if inactive_days <= 30:
        return "15-30 days"

    if inactive_days <= 60:
        return "31-60 days"

    return "61+ days"


def _inactivity_status(
    inactive_days: int | None,
) -> str:

    if inactive_days is None or inactive_days < 0:
        return "unknown"

    if inactive_days <= 7:
        return "recently_active"

    if inactive_days <= 14:
        return "moderately_active"

    if inactive_days <= 30:
        return "low_activity"

    if inactive_days <= 60:
        return "inactive"

    return "prolonged_inactivity"


# ============================================================
# 06 - License Age Classification
# ============================================================


def _license_age_bucket(
    license_age_days: int | None,
) -> str:

    if license_age_days is None or license_age_days < 0:
        return "Unknown"

    if license_age_days <= 30:
        return "0-30 days"

    if license_age_days <= 60:
        return "31-60 days"

    if license_age_days <= 90:
        return "61-90 days"

    if license_age_days <= 180:
        return "91-180 days"

    if license_age_days <= 365:
        return "181-365 days"

    return "366+ days"


# ============================================================
# 07 - Database Retrieval
# ============================================================


_LICENSE_QUERY = text(
    """
    WITH latest_snapshot AS (

        SELECT
            s.id,
            s.enterprise,
            s.report_start,
            s.report_end,
            s.observed_days,
            s.current_assigned_seats,
            s.inventory_retrieved_at,
            s.created_at,
            s.updated_at

        FROM github_copilot_snapshots AS s

        WHERE s.enterprise = :enterprise

        ORDER BY
            s.report_end DESC,
            s.inventory_retrieved_at DESC,
            s.id DESC

        LIMIT 1
    )

    SELECT
        s.id AS snapshot_id,
        s.enterprise,
        s.report_start,
        s.report_end,
        s.observed_days,
        s.current_assigned_seats,
        s.inventory_retrieved_at,
        s.created_at AS snapshot_created_at,
        s.updated_at AS snapshot_updated_at,

        u.id AS developer_snapshot_id,
        u.github_user_id,
        u.github_login,
        u.license_assigned,
        u.license_plan,
        u.license_created_at,
        u.license_last_activity_at,
        u.last_activity_editor,
        u.pending_cancellation_date,

        u.activity_status,
        u.active_days,
        u.reported_days,
        u.known_activity_days,
        u.telemetry_days,

        u.first_observed_activity,
        u.last_observed_activity

    FROM latest_snapshot AS s

    LEFT JOIN github_copilot_user_snapshots AS u

        ON u.snapshot_id = s.id
        AND u.license_assigned IS TRUE

    ORDER BY
        LOWER(u.github_login),
        u.github_user_id
    """
)


def _load_license_data(
    db: Session,
    enterprise: str,
) -> tuple[
    dict[str, Any] | None,
    list[dict[str, Any]],
]:

    rows = db.execute(
        _LICENSE_QUERY,
        {
            "enterprise": enterprise,
        },
    ).mappings().all()

    if not rows:
        return None, []

    first = rows[0]

    snapshot = {
        "snapshot_id": first["snapshot_id"],
        "enterprise": first["enterprise"],
        "report_start": first["report_start"],
        "report_end": first["report_end"],
        "observed_days": first["observed_days"],
        "current_assigned_seats": first[
            "current_assigned_seats"
        ],
        "inventory_retrieved_at": first[
            "inventory_retrieved_at"
        ],
        "snapshot_created_at": first[
            "snapshot_created_at"
        ],
        "snapshot_updated_at": first[
            "snapshot_updated_at"
        ],
    }

    developers = [
        dict(row)
        for row in rows
        if row["developer_snapshot_id"] is not None
    ]

    return snapshot, developers


# ============================================================
# 08 - Snapshot Validation
# ============================================================


def _validate_snapshot(
    snapshot: dict[str, Any],
    developers: list[dict[str, Any]],
) -> None:

    report_start = _date_value(
        snapshot["report_start"]
    )

    report_end = _date_value(
        snapshot["report_end"]
    )

    inventory_date = _date_value(
        snapshot["inventory_retrieved_at"]
    )

    if (
        report_start is None
        or report_end is None
        or inventory_date is None
    ):
        raise GitHubLicenseUtilizationValidationError(
            "Required snapshot dates are unavailable."
        )

    period_days = (
        report_end - report_start
    ).days + 1

    if period_days != REPORTING_PERIOD_DAYS:
        raise GitHubLicenseUtilizationValidationError(
            "Unexpected GitHub reporting period."
        )

    observed_days = _validated_count(
        snapshot["observed_days"],
        "observed_days",
    )

    if observed_days > period_days:
        raise GitHubLicenseUtilizationValidationError(
            "Observed days exceed the reporting period."
        )

    assigned_seats = _validated_count(
        snapshot["current_assigned_seats"],
        "current_assigned_seats",
    )

    if assigned_seats != len(developers):
        raise GitHubLicenseUtilizationError(
            "Enterprise license inventory and developer "
            "snapshots do not reconcile. Synchronize "
            "developer snapshots for the latest report."
        )

    seen_ids: set[int] = set()
    seen_logins: set[str] = set()

    for developer in developers:

        github_id = developer["github_user_id"]

        login = developer["github_login"]

        if (
            not isinstance(github_id, int)
            or isinstance(github_id, bool)
            or github_id <= 0
        ):
            raise GitHubLicenseUtilizationValidationError(
                "Invalid GitHub developer identifier."
            )

        if not isinstance(login, str) or not login.strip():
            raise GitHubLicenseUtilizationValidationError(
                "Invalid GitHub developer login."
            )

        normalized_login = login.strip().casefold()

        if (
            github_id in seen_ids
            or normalized_login in seen_logins
        ):
            raise GitHubLicenseUtilizationValidationError(
                "Duplicate developer license detected."
            )

        seen_ids.add(github_id)
        seen_logins.add(normalized_login)

        active_days = _validated_count(
            developer["active_days"],
            "active_days",
        )

        reported_days = _validated_count(
            developer["reported_days"],
            "reported_days",
        )

        known_days = _validated_count(
            developer["known_activity_days"],
            "known_activity_days",
        )

        telemetry_days = _validated_count(
            developer["telemetry_days"],
            "telemetry_days",
        )

        if not (
            active_days
            <= known_days
            <= reported_days
            <= REPORTING_PERIOD_DAYS
        ):
            raise GitHubLicenseUtilizationValidationError(
                "Developer reporting day counts are inconsistent."
            )

        if telemetry_days > REPORTING_PERIOD_DAYS:
            raise GitHubLicenseUtilizationValidationError(
                "Invalid developer telemetry coverage."
            )

        status = developer["activity_status"]

        if (
            not isinstance(status, str)
            or not status.strip()
        ):
            raise GitHubLicenseUtilizationValidationError(
                "Missing developer activity status."
            )

        if (status == "active") != (active_days > 0):
            raise GitHubLicenseUtilizationValidationError(
                "Developer activity status does not reconcile."
            )

        if (status == "no_usage_records") != (
            reported_days == 0
        ):
            raise GitHubLicenseUtilizationValidationError(
                "Developer usage record status does not reconcile."
            )


# ============================================================
# 09 - Developer License Inventory
# ============================================================


def _build_developer_record(
    developer: dict[str, Any],
    reference_date: date,
) -> dict[str, Any]:

    assigned_at = developer["license_created_at"]

    last_activity = developer[
        "license_last_activity_at"
    ]

    cancellation_date = _date_value(
        developer["pending_cancellation_date"]
    )

    license_age_days = _elapsed_days(
        reference_date,
        assigned_at,
    )

    inactive_days = _elapsed_days(
        reference_date,
        last_activity,
    )

    active_days = developer["active_days"]

    status = developer["activity_status"]

    plan = developer["license_plan"]

    if isinstance(plan, str) and plan.strip():
        plan = plan.strip().lower()
    else:
        plan = "unknown"

    days_until_cancellation = (
        (cancellation_date - reference_date).days
        if cancellation_date is not None
        else None
    )

    pending_cancellation = (
        days_until_cancellation is not None
        and days_until_cancellation >= 0
    )

    cancellation_status = "none"

    if cancellation_date is not None:

        if pending_cancellation:
            cancellation_status = "scheduled"
        else:
            cancellation_status = "past_due"

    return {

        "github_user_id": developer["github_user_id"],

        "github_login": developer[
            "github_login"
        ].strip(),

        "license_assigned": True,

        "license_plan": plan,

        "license_created_at": _timestamp_value(
            assigned_at
        ),

        "license_age_days": license_age_days,

        "license_age_bucket": _license_age_bucket(
            license_age_days
        ),

        "license_last_activity_at": _timestamp_value(
            last_activity
        ),

        "last_activity_editor": developer[
            "last_activity_editor"
        ],

        "inactive_days": inactive_days,

        "inactivity_bucket": _inactivity_bucket(
            inactive_days,
            has_activity_timestamp=(
                last_activity is not None
            ),
        ),

        "inactivity_status": _inactivity_status(
            inactive_days
        ),

        "activity_status": status,

        "is_active": status == "active",

        "has_usage_records": (
            developer["reported_days"] > 0
        ),

        "active_days": active_days,

        "reported_days": developer[
            "reported_days"
        ],

        "known_activity_days": developer[
            "known_activity_days"
        ],

        "telemetry_days": developer[
            "telemetry_days"
        ],

        "usage_frequency_bucket":
            _usage_frequency_bucket(
                active_days
            ),

        "first_observed_activity": _date_string(
            developer["first_observed_activity"]
        ),

        "last_observed_activity": _date_string(
            developer["last_observed_activity"]
        ),

        "pending_cancellation": pending_cancellation,

        "pending_cancellation_date": (
            cancellation_date.isoformat()
            if cancellation_date is not None
            else None
        ),

        "days_until_cancellation": (
            days_until_cancellation
        ),

        "cancellation_status": cancellation_status,
    }


# ============================================================
# 10 - License Utilization KPIs
# ============================================================


def _build_kpis(
    inventory: list[dict[str, Any]],
) -> dict[str, Any]:

    assigned = len(inventory)

    active = sum(
        row["is_active"]
        for row in inventory
    )

    no_usage = sum(
        row["activity_status"] == "no_usage_records"
        for row in inventory
    )

    no_last_activity = sum(
        row["license_last_activity_at"] is None
        for row in inventory
    )

    pending = sum(
        row["pending_cancellation"]
        for row in inventory
    )

    inactive_over_30 = sum(
        row["inactive_days"] is not None
        and row["inactive_days"] > 30
        for row in inventory
    )

    inactive_over_60 = sum(
        row["inactive_days"] is not None
        and row["inactive_days"] > 60
        for row in inventory
    )

    active_day_values = [
        row["active_days"]
        for row in inventory
        if row["is_active"]
    ]

    license_ages = [
        row["license_age_days"]
        for row in inventory
        if row["license_age_days"] is not None
    ]

    return {

        "assigned_licenses": assigned,

        "active_licenses": active,

        "licenses_without_observed_activity": (
            assigned - active
        ),

        "no_usage_records": no_usage,

        "no_last_activity_recorded": (
            no_last_activity
        ),

        "pending_cancellations": pending,

        "inactive_over_30_days": inactive_over_30,

        "inactive_over_60_days": inactive_over_60,

        "utilization_percentage": _percentage(
            active,
            assigned,
        ),

        "no_usage_percentage": _percentage(
            no_usage,
            assigned,
        ),

        "pending_cancellation_percentage": (
            _percentage(pending, assigned)
        ),

        "average_active_days_per_active_license": (
            _average(active_day_values)
        ),

        "maximum_active_days": (
            max(
                (
                    row["active_days"]
                    for row in inventory
                ),
                default=None,
            )
        ),

        "average_license_age_days": _average(
            license_ages
        ),
    }


# ============================================================
# 11 - Generic Distribution Builder
# ============================================================


def _build_distribution(
    inventory: list[dict[str, Any]],
    field: str,
    buckets: tuple[str, ...],
) -> list[dict[str, Any]]:

    counts = Counter(
        row[field]
        for row in inventory
    )

    unexpected = set(counts) - set(buckets)

    if unexpected:
        raise GitHubLicenseUtilizationValidationError(
            "Unexpected license distribution category."
        )

    total = len(inventory)

    return [
        {
            "label": label,
            "count": counts[label],
            "percentage": _percentage(
                counts[label],
                total,
            ),
        }
        for label in buckets
    ]


# ============================================================
# 12 - License Utilization Distribution
# ============================================================


def _build_utilization_distribution(
    inventory: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    total = len(inventory)

    active = sum(
        row["is_active"]
        for row in inventory
    )

    missing = sum(
        row["activity_status"] == "no_usage_records"
        for row in inventory
    )

    other = total - active - missing

    categories = (
        ("Active", active),
        ("No usage records", missing),
        ("Other non-active status", other),
    )

    return [
        {
            "label": label,
            "count": count,
            "percentage": _percentage(
                count,
                total,
            ),
        }
        for label, count in categories
    ]


# ============================================================
# 13 - License Plan Distribution
# ============================================================


def _build_plan_distribution(
    inventory: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    plans = sorted({
        row["license_plan"]
        for row in inventory
    })

    results = []

    for plan in plans:

        records = [
            row
            for row in inventory
            if row["license_plan"] == plan
        ]

        assigned = len(records)

        active = sum(
            row["is_active"]
            for row in records
        )

        missing = sum(
            row["activity_status"] == "no_usage_records"
            for row in records
        )

        pending = sum(
            row["pending_cancellation"]
            for row in records
        )

        results.append({

            "license_plan": plan,

            "assigned_licenses": assigned,

            "active_licenses": active,

            "no_usage_records": missing,

            "pending_cancellations": pending,

            "utilization_percentage": _percentage(
                active,
                assigned,
            ),

            "inventory_percentage": _percentage(
                assigned,
                len(inventory),
            ),
        })

    return results


# ============================================================
# 14 - License Age vs Developer Activity
# ============================================================


def _build_age_activity_analysis(
    inventory: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    results = []

    for bucket in LICENSE_AGE_BUCKETS:

        records = [
            row
            for row in inventory
            if row["license_age_bucket"] == bucket
        ]

        count = len(records)

        active = sum(
            row["is_active"]
            for row in records
        )

        missing = sum(
            row["activity_status"] == "no_usage_records"
            for row in records
        )

        observed_active_days = [
            row["active_days"]
            for row in records
            if row["known_activity_days"] > 0
        ]

        results.append({

            "label": bucket,

            "assigned_licenses": count,

            "active_licenses": active,

            "no_usage_records": missing,

            "utilization_percentage": _percentage(
                active,
                count,
            ),

            "average_active_days": _average(
                observed_active_days
            ),
        })

    return results


# ============================================================
# 15 - Upcoming License Cancellations
# ============================================================


def _build_pending_cancellations(
    inventory: list[dict[str, Any]],
) -> list[dict[str, Any]]:

    cancellations = []

    for row in inventory:

        if not row["pending_cancellation"]:
            continue

        cancellations.append({

            "github_user_id": row[
                "github_user_id"
            ],

            "github_login": row[
                "github_login"
            ],

            "license_plan": row[
                "license_plan"
            ],

            "license_created_at": row[
                "license_created_at"
            ],

            "license_last_activity_at": row[
                "license_last_activity_at"
            ],

            "active_days": row[
                "active_days"
            ],

            "activity_status": row[
                "activity_status"
            ],

            "pending_cancellation_date": row[
                "pending_cancellation_date"
            ],

            "days_until_cancellation": row[
                "days_until_cancellation"
            ],
        })

    return sorted(
        cancellations,
        key=lambda row: (
            row["pending_cancellation_date"],
            row["github_login"].casefold(),
        ),
    )


# ============================================================
# 16 - Data Quality
# ============================================================


def _build_data_quality(
    snapshot: dict[str, Any],
    inventory: list[dict[str, Any]],
) -> dict[str, Any]:

    missing_usage = sum(
        row["activity_status"] == "no_usage_records"
        for row in inventory
    )

    missing_activity = sum(
        row["license_last_activity_at"] is None
        for row in inventory
    )

    missing_assignment = sum(
        row["license_created_at"] is None
        for row in inventory
    )

    invalid_activity_dates = sum(
        row["license_last_activity_at"] is not None
        and row["inactive_days"] is None
        for row in inventory
    )

    invalid_assignment_dates = sum(
        row["license_created_at"] is not None
        and row["license_age_days"] is None
        for row in inventory
    )

    past_due_cancellations = sum(
        row["cancellation_status"] == "past_due"
        for row in inventory
    )

    observed_days = snapshot["observed_days"]

    return {

        "reporting_days": REPORTING_PERIOD_DAYS,

        "observed_days": observed_days,

        "complete_enterprise_reporting_period": (
            observed_days == REPORTING_PERIOD_DAYS
        ),

        "inventory_reconciled": (
            snapshot["current_assigned_seats"]
            == len(inventory)
        ),

        "developers_with_usage_records": (
            len(inventory) - missing_usage
        ),

        "developers_without_usage_records": (
            missing_usage
        ),

        "missing_last_activity": missing_activity,

        "missing_assignment_date": missing_assignment,

        "invalid_activity_dates": (
            invalid_activity_dates
        ),

        "invalid_assignment_dates": (
            invalid_assignment_dates
        ),

        "past_due_cancellations": (
            past_due_cancellations
        ),

        "limitations": [

            (
                "Utilization represents assigned developers "
                "with observed activity during the reporting period."
            ),

            (
                "Missing usage records do not establish "
                "confirmed inactivity."
            ),

            (
                "A missing last activity timestamp does not "
                "establish that a license was never used."
            ),

            (
                "License age, inactivity and cancellation "
                "countdowns are calculated as of the inventory "
                "retrieval date in UTC."
            ),

            (
                "Historical utilization requires multiple "
                "synchronized developer inventory snapshots."
            ),
        ],
    }


# ============================================================
# 17 - License Utilization Insights
# ============================================================


def _build_insights(
    kpis: dict[str, Any],
    cancellations: list[dict[str, Any]],
) -> list[dict[str, str]]:

    insights = []

    assigned = kpis["assigned_licenses"]

    active = kpis["active_licenses"]

    utilization = kpis["utilization_percentage"]

    missing = kpis["no_usage_records"]

    pending = kpis["pending_cancellations"]

    no_activity = kpis["no_last_activity_recorded"]

    inactive_30 = kpis["inactive_over_30_days"]

    if assigned == 0:

        return [
            {
                "code": "no_assigned_licenses",
                "severity": "info",
                "title": "No assigned licenses",
                "description": (
                    "The synchronized inventory contains "
                    "no assigned GitHub Copilot licenses."
                ),
            }
        ]

    if utilization is not None:

        insights.append({

            "code": "license_utilization",

            "severity": "info",

            "title": "License utilization",

            "description": (
                f"{active} of {assigned} assigned licenses "
                f"showed activity during the reporting "
                f"period ({utilization:g}%)."
            ),
        })

    if missing > 0:

        insights.append({

            "code": "missing_usage_records",

            "severity": "warning",

            "title": "Usage records unavailable",

            "description": (
                f"{missing} assigned licenses have no "
                "developer usage records for this period. "
                "Their activity cannot be confirmed."
            ),
        })

    if pending > 0:

        earliest_date = cancellations[0][
            "pending_cancellation_date"
        ]

        insights.append({

            "code": "pending_cancellations",

            "severity": "warning",

            "title": "Upcoming license cancellations",

            "description": (
                f"{pending} licenses have scheduled "
                "cancellations. The earliest cancellation "
                f"date is {earliest_date}."
            ),
        })

    if inactive_30 > 0:

        insights.append({

            "code": "inactivity_over_30_days",

            "severity": "warning",

            "title": "Extended inactivity",

            "description": (
                f"{inactive_30} licenses have a last "
                "recorded activity more than 30 days "
                "before the inventory date."
            ),
        })

    if no_activity > 0:

        insights.append({

            "code": "missing_last_activity",

            "severity": "info",

            "title": "Last activity unavailable",

            "description": (
                f"{no_activity} assigned licenses have "
                "no recorded last activity timestamp."
            ),
        })

    return insights


# ============================================================
# 18 - Empty Dashboard
# ============================================================


def _empty_dashboard(
    enterprise: str,
) -> dict[str, Any]:

    return {

        "data_available": False,

        "enterprise": enterprise,

        "snapshot_id": None,

        "report_start": None,

        "report_end": None,

        "inventory_retrieved_at": None,

        "reference_date": None,

        "last_sync_at": None,

        "kpis": None,

        "utilization_distribution": [],

        "usage_frequency": [],

        "inactivity_distribution": [],

        "license_age_distribution": [],

        "license_age_activity": [],

        "plan_distribution": [],

        "pending_cancellations": [],

        "developers": [],

        "insights": [],

        "data_quality": None,
    }


# ============================================================
# 19 - Public Dashboard Service
# ============================================================


def get_github_copilot_license_utilization(
    db: Session,
) -> dict[str, Any]:
    """
    Return GitHub Copilot license utilization analytics.

    Reads the latest enterprise snapshot and its matching
    assigned developer records.

    The calling API must enforce administrator authorization
    before returning individual developer information.
    """

    enterprise = _get_enterprise()

    if (
        not isinstance(enterprise, str)
        or not enterprise.strip()
    ):
        raise GitHubLicenseUtilizationError(
            "GitHub enterprise configuration unavailable."
        )

    snapshot, developers = _load_license_data(
        db,
        enterprise,
    )

    if snapshot is None:
        return _empty_dashboard(enterprise)

    _validate_snapshot(
        snapshot,
        developers,
    )

    reference_date = _date_value(
        snapshot["inventory_retrieved_at"]
    )

    if reference_date is None:
        raise GitHubLicenseUtilizationValidationError(
            "Inventory reference date unavailable."
        )

    inventory = [
        _build_developer_record(
            developer,
            reference_date,
        )
        for developer in developers
    ]

    kpis = _build_kpis(inventory)

    cancellations = _build_pending_cancellations(
        inventory
    )

    utilization_distribution = (
        _build_utilization_distribution(
            inventory
        )
    )

    usage_frequency = _build_distribution(
        inventory,
        "usage_frequency_bucket",
        USAGE_FREQUENCY_BUCKETS,
    )

    inactivity_distribution = _build_distribution(
        inventory,
        "inactivity_bucket",
        INACTIVITY_BUCKETS,
    )

    license_age_distribution = _build_distribution(
        inventory,
        "license_age_bucket",
        LICENSE_AGE_BUCKETS,
    )

    license_age_activity = (
        _build_age_activity_analysis(
            inventory
        )
    )

    plan_distribution = _build_plan_distribution(
        inventory
    )

    data_quality = _build_data_quality(
        snapshot,
        inventory,
    )

    insights = _build_insights(
        kpis,
        cancellations,
    )

    return {

        "data_available": True,

        "enterprise": snapshot["enterprise"],

        "snapshot_id": snapshot["snapshot_id"],

        "report_start": _date_string(
            snapshot["report_start"]
        ),

        "report_end": _date_string(
            snapshot["report_end"]
        ),

        "inventory_retrieved_at": _timestamp_value(
            snapshot["inventory_retrieved_at"]
        ),

        "reference_date": reference_date.isoformat(),

        "last_sync_at": _timestamp_value(
            snapshot["snapshot_updated_at"]
        ),

        "kpis": kpis,

        "utilization_distribution": (
            utilization_distribution
        ),

        "usage_frequency": usage_frequency,

        "inactivity_distribution": (
            inactivity_distribution
        ),

        "license_age_distribution": (
            license_age_distribution
        ),

        "license_age_activity": (
            license_age_activity
        ),

        "plan_distribution": plan_distribution,

        "pending_cancellations": cancellations,

        "developers": inventory,

        "insights": insights,

        "data_quality": data_quality,
    }