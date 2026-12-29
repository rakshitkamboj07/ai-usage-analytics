"""
AI Usage Pulse - GitHub Copilot Dashboard Service

Responsibilities:
- Retrieve synchronized PostgreSQL analytics.
- Calculate dashboard KPIs.
- Provide feature adoption analytics.
- Provide code productivity metrics.
- Generate 28-day dashboard trends.
- Preserve missing and unavailable observations.
- Validate reporting snapshot integrity.

This service does not perform external GitHub API calls.
"""

from datetime import timedelta

from sqlalchemy import select

from sqlalchemy.orm import (
    Session,
    joinedload,
)

from app.core.config import settings

from app.models.github_copilot import (
    GitHubCopilotSnapshot,
)


# ============================================================
# SECTION 01 - Dashboard Exceptions
# ============================================================

class DashboardDataError(RuntimeError):
    """Invalid or unavailable dashboard analytics."""

    pass


# ============================================================
# SECTION 02 - Dashboard Configuration
# ============================================================

REPORTING_DAYS = 28

PLATFORM_NAME = "GitHub Copilot"


# ============================================================
# SECTION 03 - Feature Adoption Metrics
# ============================================================

FEATURES = {

    "chat":
        "monthly_active_chat_users",

    "agent":
        "monthly_active_agent_users",

    "cli":
        "monthly_active_cli_users",

    "copilot_app":
        "monthly_active_copilot_app_users",

    "cloud_agent":
        "monthly_active_copilot_cloud_agent_users",

    "code_review":
        "monthly_active_copilot_code_review_users",

}


# ============================================================
# SECTION 04 - Productivity Metrics
# ============================================================

ACTIVITY_METRICS = (

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "loc_added_sum",

    "loc_deleted_sum",

    "loc_suggested_to_add_sum",

    "loc_suggested_to_delete_sum",

)


# ============================================================
# SECTION 05 - Daily Dashboard Metrics
# ============================================================

DAILY_METRICS = (

    "daily_active_users",

    "monthly_active_users",

    "missing_client_telemetry_user_count",

    "below_usage_metrics_minimum_user_count",

    "daily_active_cli_users",

    "daily_active_copilot_app_users",

    "daily_active_copilot_cloud_agent_users",

    "daily_active_copilot_code_review_users",

    "distinct_custom_agent_use_count",

    "distinct_mcp_use_count",

    "distinct_plugin_use_count",

    "distinct_skill_use_count",

    "distinct_slash_cmd_use_count",

    *FEATURES.values(),

    *ACTIVITY_METRICS,

)


# ============================================================
# SECTION 06 - Enterprise Configuration
# ============================================================

def get_configured_enterprise() -> str:

    if not settings.GITHUB_COPILOT_ENABLED:

        raise DashboardDataError(
            "GitHub Copilot integration is disabled."
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if not enterprise:

        raise DashboardDataError(
            "GitHub enterprise is not configured."
        )

    return enterprise


# ============================================================
# SECTION 07 - Retrieve Latest Reporting Snapshot
# ============================================================

def get_latest_snapshot(
    db: Session,
    enterprise: str,
) -> GitHubCopilotSnapshot | None:

    statement = (

        select(
            GitHubCopilotSnapshot
        )

        .options(
            joinedload(
                GitHubCopilotSnapshot.daily_usage
            )
        )

        .where(
            GitHubCopilotSnapshot.enterprise
            == enterprise
        )

        .order_by(

            GitHubCopilotSnapshot.report_end.desc(),

            GitHubCopilotSnapshot.updated_at.desc(),

            GitHubCopilotSnapshot.id.desc(),

        )

        .limit(1)
    )

    return (
        db.execute(statement)
        .unique()
        .scalar_one_or_none()
    )


# ============================================================
# SECTION 08 - Numeric Validation
# ============================================================

def validate_count(
    value,
    field: str,
) -> int | None:

    if value is None:
        return None

    if (
        type(value) is not int
        or value < 0
    ):

        raise DashboardDataError(
            f"Invalid stored metric: {field}."
        )

    return value


# ============================================================
# SECTION 09 - Percentage Calculation
# ============================================================

def calculate_percentage(
    numerator: int | None,
    denominator: int | None,
    *,
    bounded: bool = True,
) -> float | None:

    if (
        numerator is None
        or denominator is None
        or denominator <= 0
        or numerator < 0
    ):

        return None

    if bounded and numerator > denominator:

        return None

    return round(
        numerator * 100 / denominator,
        2,
    )


# ============================================================
# SECTION 10 - Read Daily Metrics
# ============================================================

def read_metric(
    row,
    field: str,
) -> int | None:

    if not row.observed:

        return None

    additional = row.additional_metrics or {}

    if not isinstance(additional, dict):

        raise DashboardDataError(
            "Invalid additional metrics structure."
        )

    value = getattr(
        row,
        field,
        additional.get(field),
    )

    return validate_count(
        value,
        field,
    )


# ============================================================
# SECTION 11 - Validate Reporting Snapshot
# ============================================================

def validate_snapshot(
    snapshot: GitHubCopilotSnapshot,
) -> list:

    rows = sorted(
        snapshot.daily_usage,
        key=lambda row: row.usage_date,
    )

    if len(rows) != REPORTING_DAYS:

        raise DashboardDataError(
            "Incomplete GitHub reporting series."
        )

    expected_end = (
        snapshot.report_start
        + timedelta(days=REPORTING_DAYS - 1)
    )

    if snapshot.report_end != expected_end:

        raise DashboardDataError(
            "Invalid GitHub reporting period."
        )

    observed_days = sum(
        row.observed
        for row in rows
    )

    if (
        observed_days != snapshot.observed_days
        or not 1 <= observed_days <= REPORTING_DAYS
    ):

        raise DashboardDataError(
            "Reporting observation count mismatch."
        )

    for index, row in enumerate(rows):

        expected_date = (
            snapshot.report_start
            + timedelta(days=index)
        )

        if row.usage_date != expected_date:

            raise DashboardDataError(
                "Missing or duplicate reporting date."
            )

    validate_count(
        snapshot.current_assigned_seats,
        "current_assigned_seats",
    )

    return rows


# ============================================================
# SECTION 12 - Daily Usage Trend
# ============================================================

def build_daily_trend(
    rows: list,
) -> list[dict]:

    trend = []

    for row in rows:

        observation = {

            "day":
                row.usage_date.isoformat(),

            "observed":
                row.observed,

            **{
                field: read_metric(row, field)
                for field in DAILY_METRICS
            },

        }

        trend.append(observation)

    return trend


# ============================================================
# SECTION 13 - Latest Available Observation
# ============================================================

def get_latest_observation(
    trend: list[dict],
) -> dict:

    for observation in reversed(trend):

        if observation["observed"]:

            return observation

    raise DashboardDataError(
        "No observed GitHub usage data."
    )


# ============================================================
# SECTION 14 - Code Productivity Analytics
# ============================================================

def build_productivity(
    snapshot: GitHubCopilotSnapshot,
    trend: list[dict],
) -> dict:

    totals = {}

    for field in ACTIVITY_METRICS:

        values = [
            row[field]
            for row in trend
        ]

        # Preserve unavailable metrics.

        totals[field] = (
            None
            if None in values
            else sum(values)
        )

    if totals != snapshot.period_totals:

        raise DashboardDataError(
            "Stored productivity totals disagree "
            "with daily observations."
        )

    return {

        "code_generation_activity_count":
            totals["code_generation_activity_count"],

        "code_acceptance_activity_count":
            totals["code_acceptance_activity_count"],

        "lines_added":
            totals["loc_added_sum"],

        "lines_deleted":
            totals["loc_deleted_sum"],

        "suggested_lines_to_add":
            totals["loc_suggested_to_add_sum"],

        "suggested_lines_to_delete":
            totals["loc_suggested_to_delete_sum"],

    }


# ============================================================
# SECTION 15 - Feature Adoption Analytics
# ============================================================

def build_feature_adoption(
    latest: dict,
) -> list[dict]:

    monthly_active = latest[
        "monthly_active_users"
    ]

    labels = {

        "chat": "Copilot Chat",

        "agent": "Agent Mode",

        "cli": "Copilot CLI",

        "copilot_app": "Copilot App",

        "cloud_agent": "Cloud Agent",

        "code_review": "Code Review",

    }

    features = []

    for feature, field in FEATURES.items():

        users = latest[field]

        adoption = calculate_percentage(
            users,
            monthly_active,
        )

        features.append({

            "feature": feature,

            "label": labels[feature],

            "active_users": users,

            "adoption_percentage": adoption,

        })

    return features


# ============================================================
# SECTION 16 - User Engagement Analytics
# ============================================================

def build_engagement(
    trend: list[dict],
) -> dict:

    available_days = [

        row

        for row in trend

        if row["daily_active_users"] is not None
    ]

    if not available_days:

        return {

            "average_daily_active_users": None,

            "peak_daily_active_users": None,

            "peak_activity_date": None,

            "minimum_daily_active_users": None,

            "days_with_activity": None,

            "days_without_activity": None,

            "available_days": 0,

        }

    daily_values = [

        row["daily_active_users"]

        for row in available_days
    ]

    peak_day = max(
        available_days,
        key=lambda row: row["daily_active_users"],
    )

    average = round(
        sum(daily_values) / len(daily_values),
        2,
    )

    return {

        "average_daily_active_users":
            average,

        "peak_daily_active_users":
            peak_day["daily_active_users"],

        "peak_activity_date":
            peak_day["day"],

        "minimum_daily_active_users":
            min(daily_values),

        "days_with_activity":
            sum(
                value > 0
                for value in daily_values
            ),

        "days_without_activity":
            sum(
                value == 0
                for value in daily_values
            ),

        "available_days":
            len(available_days),

    }


# ============================================================
# SECTION 17 - Dashboard KPI Cards
# ============================================================

def build_kpis(
    snapshot: GitHubCopilotSnapshot,
    latest: dict,
    engagement: dict,
) -> dict:

    assigned_seats = (
        snapshot.current_assigned_seats
    )

    monthly_active = latest[
        "monthly_active_users"
    ]

    daily_active = latest[
        "daily_active_users"
    ]

    # Current license inventory and historical activity
    # may represent different populations.

    usage_to_seat_ratio = calculate_percentage(
        monthly_active,
        assigned_seats,
        bounded=False,
    )

    return {

        "assigned_seats":
            assigned_seats,

        "monthly_active_users":
            monthly_active,

        "daily_active_users":
            daily_active,

        "monthly_active_chat_users":
            latest["monthly_active_chat_users"],

        "monthly_active_agent_users":
            latest["monthly_active_agent_users"],

        "monthly_active_cli_users":
            latest["monthly_active_cli_users"],

        "monthly_active_cloud_agent_users":
            latest[
                "monthly_active_copilot_cloud_agent_users"
            ],

        "monthly_active_code_review_users":
            latest[
                "monthly_active_copilot_code_review_users"
            ],

        "usage_to_current_seats_percentage":
            usage_to_seat_ratio,

        "average_daily_active_users":
            engagement["average_daily_active_users"],

        "peak_daily_active_users":
            engagement["peak_daily_active_users"],

        "missing_client_telemetry_users":
            latest[
                "missing_client_telemetry_user_count"
            ],

    }


# ============================================================
# SECTION 18 - Advanced AI Adoption
# ============================================================

def build_advanced_usage(
    latest: dict,
) -> dict:

    return {

        "distinct_custom_agents":
            latest["distinct_custom_agent_use_count"],

        "distinct_mcp":
            latest["distinct_mcp_use_count"],

        "distinct_plugins":
            latest["distinct_plugin_use_count"],

        "distinct_skills":
            latest["distinct_skill_use_count"],

        "distinct_slash_commands":
            latest["distinct_slash_cmd_use_count"],

    }


# ============================================================
# SECTION 19 - Dashboard Data Quality
# ============================================================

def build_data_quality(
    snapshot: GitHubCopilotSnapshot,
    latest: dict,
) -> dict:

    missing_days = (
        REPORTING_DAYS - snapshot.observed_days
    )

    return {

        "reporting_days":
            REPORTING_DAYS,

        "observed_days":
            snapshot.observed_days,

        "missing_days":
            missing_days,

        "complete_reporting_period":
            missing_days == 0,

        "reporting_coverage_percentage":
            calculate_percentage(
                snapshot.observed_days,
                REPORTING_DAYS,
            ),

        "missing_client_telemetry_users":
            latest[
                "missing_client_telemetry_user_count"
            ],

        "below_usage_metrics_minimum_user_count":
            latest[
                "below_usage_metrics_minimum_user_count"
            ],

        "latest_observation_date":
            latest["day"],

        "inventory_retrieved_at":
            snapshot.inventory_retrieved_at.isoformat(),

        "last_synchronized_at":
            snapshot.updated_at.isoformat(),

    }


# ============================================================
# SECTION 20 - Source Limitations
# ============================================================

def build_source_limitations() -> list[str]:

    return [

        (
            "Usage metrics are based on GitHub's "
            "available 28-day reporting period."
        ),

        (
            "License inventory represents the assigned "
            "seats at synchronization time."
        ),

        (
            "Monthly active users and current assigned "
            "seats may represent different populations."
        ),

        (
            "Feature adoption categories may overlap."
        ),

        (
            "Missing observations are preserved as "
            "unavailable values."
        ),

        (
            "Productivity totals require complete "
            "daily observations for the relevant metric."
        ),

        (
            "Individual license inactivity requires "
            "employee-level license and usage matching."
        ),

    ]


# ============================================================
# SECTION 21 - Main Dashboard Service
# ============================================================

def get_github_copilot_dashboard(
    db: Session,
) -> dict:

    """
    Retrieve the latest synchronized GitHub Copilot
    enterprise overview from PostgreSQL.

    Authorization and privacy release controls must
    be enforced by the calling API router.
    """

    enterprise = get_configured_enterprise()

    snapshot = get_latest_snapshot(
        db,
        enterprise,
    )

    # ========================================================
    # No synchronized data
    # ========================================================

    if snapshot is None:

        return {

            "platform": PLATFORM_NAME,

            "enterprise": enterprise,

            "data_available": False,

            "period_code": "D28",

            "report_start": None,

            "report_end": None,

            "snapshot_id": None,

            "kpis": None,

            "engagement": None,

            "productivity": None,

            "feature_adoption": [],

            "advanced_usage": None,

            "daily_trend": [],

            "data_quality": None,

            "source_limitations": [
                "GitHub Copilot data has not been synchronized."
            ],

        }

    # ========================================================
    # Validate synchronized database data
    # ========================================================

    rows = validate_snapshot(snapshot)

    trend = build_daily_trend(rows)

    latest = get_latest_observation(trend)

    # ========================================================
    # Calculate dashboard components
    # ========================================================

    engagement = build_engagement(
        trend
    )

    kpis = build_kpis(
        snapshot,
        latest,
        engagement,
    )

    productivity = build_productivity(
        snapshot,
        trend,
    )

    features = build_feature_adoption(
        latest
    )

    advanced_usage = build_advanced_usage(
        latest
    )

    data_quality = build_data_quality(
        snapshot,
        latest,
    )

    # ========================================================
    # Final dashboard response
    # ========================================================

    return {

        "platform": PLATFORM_NAME,

        "enterprise": enterprise,

        "data_available": True,

        "period_code": "D28",

        "report_start":
            snapshot.report_start.isoformat(),

        "report_end":
            snapshot.report_end.isoformat(),

        "snapshot_id":
            snapshot.id,

        "kpis":
            kpis,

        "engagement":
            engagement,

        "productivity":
            productivity,

        "feature_adoption":
            features,

        "advanced_usage":
            advanced_usage,

        "daily_trend":
            trend,

        "data_quality":
            data_quality,

        "source_limitations":
            build_source_limitations(),

    }