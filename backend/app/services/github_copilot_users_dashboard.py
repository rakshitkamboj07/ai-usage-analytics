"""
AI Usage Pulse - GitHub Copilot Users and Activity Dashboard.

Provides:

- Developer activity KPIs
- Developer engagement rankings
- AI credit consumption
- Coding productivity rankings
- Searchable developer directory
- Individual developer profiles
- Daily developer activity
- Engagement insights
- Reporting metadata

Data is retrieved exclusively from synchronized
PostgreSQL records.

No live GitHub or Microsoft Graph requests are made.

The calling API must enforce administrator authorization
and applicable privacy release controls before returning
employee-level information.
"""

from __future__ import annotations

from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

from decimal import Decimal

from typing import Any

from sqlalchemy import (
    func,
    select,
)

from sqlalchemy.orm import Session

from app.core.config import settings

from app.models.github_copilot import (
    GitHubCopilotSnapshot,
)

from app.models.github_copilot_users import (
    GitHubCopilotUserSnapshot,
    GitHubCopilotUserDailyUsage,
)


# ============================================================
# SECTION 01 - Dashboard Configuration
# ============================================================

PLATFORM = "GitHub Copilot"

PERIOD_CODE = "D28"

REPORTING_DAYS = 28

DEFAULT_PAGE_SIZE = 10

MAX_PAGE_SIZE = 100

MAX_PAGE_NUMBER = 100_000

MAX_SEARCH_LENGTH = 100

RANKING_LIMIT = 10

ALLOWED_ACTIVITY_STATUSES = {

    "active",

    "no_observed_activity",

    "no_usage_records",

    "insufficient_telemetry",

}

ALLOWED_LICENSE_FILTERS = {

    "all",

    "assigned",

    "unassigned",

}

ALLOWED_SORT_FIELDS = {

    "github_login",

    "active_days",

    "ai_credits_used",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "lines_added",

    "last_observed_activity",

    "license_last_activity_at",

}

ALLOWED_SORT_DIRECTIONS = {

    "asc",

    "desc",

}

PRODUCTIVITY_FIELDS = (

    "user_initiated_interaction_count",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "lines_added",

    "lines_deleted",

    "suggested_lines_to_add",

    "suggested_lines_to_delete",

)


# ============================================================
# SECTION 02 - Dashboard Exceptions
# ============================================================

class GitHubUsersDashboardError(RuntimeError):

    """
    Safe dashboard processing exception.
    """


class GitHubUsersDashboardValidationError(ValueError):

    """
    Invalid dashboard filter or request parameter.
    """


# ============================================================
# SECTION 03 - Source Limitations
# ============================================================

SOURCE_LIMITATIONS = [

    (
        "Developer identities are displayed using "
        "GitHub usernames."
    ),

    (
        "Current license assignments may differ from "
        "the historical reporting population."
    ),

    (
        "Active developers are identified from reported "
        "interactions, coding activity or AI credit usage."
    ),

    (
        "Missing usage records do not establish "
        "developer inactivity."
    ),

    (
        "AI credits represent reported consumption "
        "and do not directly represent billed cost."
    ),

    (
        "Daily observations may be affected by "
        "telemetry availability and reporting delays."
    ),

    (
        "Current license activity timestamps may fall "
        "outside the selected reporting period."
    ),

    (
        "Refreshing retrieves the latest synchronized "
        "database snapshot."
    ),

]


# ============================================================
# SECTION 04 - Formatting Helpers
# ============================================================

def _date_value(

    value: date | None,

) -> str | None:

    if value is None:
        return None

    return value.isoformat()


def _timestamp_value(

    value: datetime | None,

) -> str | None:

    if value is None:
        return None

    if (
        value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise GitHubUsersDashboardError(
            "Invalid synchronized timestamp."
        )

    return value.astimezone(
        timezone.utc
    ).isoformat()


def _integer_value(

    value: Decimal | int | None,

) -> int | None:

    """
    Convert PostgreSQL aggregate counts to Python integers.

    Preserve unavailable values and reject fractional,
    negative or non-finite activity counts.
    """

    if value is None:
        return None

    if type(value) is int:

        if value < 0:

            raise GitHubUsersDashboardError(
                "Negative developer activity count."
            )

        return value

    if isinstance(value, Decimal):

        if (
            not value.is_finite()
            or value < 0
            or value != value.to_integral_value()
        ):

            raise GitHubUsersDashboardError(
                "Invalid aggregated developer count."
            )

        return int(value)

    raise GitHubUsersDashboardError(
        "Unexpected developer count type."
    )


def _credit_value(

    value: Decimal | int | float | None,

) -> float | None:

    if value is None:
        return None

    result = Decimal(str(value))

    if (
        not result.is_finite()
        or result < 0
    ):

        raise GitHubUsersDashboardError(
            "Invalid synchronized AI credits."
        )

    return round(float(result), 6)


def _percentage(

    numerator: int,

    denominator: int,

) -> float | None:

    if denominator <= 0:
        return None

    return round(

        (numerator / denominator) * 100,

        2,

    )


def _average(

    numerator: int,

    denominator: int,

) -> float | None:

    if denominator <= 0:
        return None

    return round(
        numerator / denominator,
        2,
    )


# ============================================================
# SECTION 05 - Configuration Validation
# ============================================================

def _get_enterprise() -> str:

    if not settings.GITHUB_COPILOT_ENABLED:

        raise GitHubUsersDashboardError(
            "GitHub Copilot analytics are disabled."
        )

    enterprise = (
        settings.GITHUB_ENTERPRISE or ""
    ).strip()

    if (
        not enterprise
        or len(enterprise) > 255
    ):

        raise GitHubUsersDashboardError(
            "GitHub enterprise configuration unavailable."
        )

    return enterprise


# ============================================================
# SECTION 06 - Filter Validation
# ============================================================

def _validate_filters(

    *,

    search: str,

    activity_status: str,

    license_status: str,

    sort_by: str,

    sort_direction: str,

    page: int,

    page_size: int,

) -> str:

    if (
        not isinstance(search, str)
        or len(search) > MAX_SEARCH_LENGTH
        or any(
            ord(character) < 32
            for character in search
        )
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid GitHub username search."
        )

    if (
        not isinstance(activity_status, str)
        or (
            activity_status != "all"
            and activity_status
            not in ALLOWED_ACTIVITY_STATUSES
        )
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid developer activity filter."
        )

    if (
        not isinstance(license_status, str)
        or license_status
        not in ALLOWED_LICENSE_FILTERS
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid developer license filter."
        )

    if (
        not isinstance(sort_by, str)
        or sort_by not in ALLOWED_SORT_FIELDS
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid developer sorting field."
        )

    if (
        not isinstance(sort_direction, str)
        or sort_direction
        not in ALLOWED_SORT_DIRECTIONS
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid sorting direction."
        )

    if (
        type(page) is not int
        or not 1 <= page <= MAX_PAGE_NUMBER
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid developer page number."
        )

    if (
        type(page_size) is not int
        or not 1 <= page_size <= MAX_PAGE_SIZE
    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid developer page size."
        )

    normalized = search.strip()

    if normalized.startswith("@"):

        normalized = normalized[1:].strip()

    return normalized


# ============================================================
# SECTION 07 - Latest Enterprise Snapshot
# ============================================================

def _latest_snapshot(

    db: Session,

    enterprise: str,

) -> GitHubCopilotSnapshot | None:

    statement = (

        select(
            GitHubCopilotSnapshot
        )

        .where(

            GitHubCopilotSnapshot.enterprise
            == enterprise

        )

        .order_by(

            GitHubCopilotSnapshot.report_end.desc(),

            GitHubCopilotSnapshot.id.desc(),

        )

        .limit(1)

    )

    snapshot = db.execute(
        statement
    ).scalar_one_or_none()

    if snapshot is None:
        return None

    if (
        snapshot.report_end
        - snapshot.report_start
        != timedelta(days=REPORTING_DAYS - 1)
    ):

        raise GitHubUsersDashboardError(
            "Invalid GitHub reporting period."
        )

    return snapshot


# ============================================================
# SECTION 08 - Empty Dashboard Response
# ============================================================

def _empty_dashboard(

    enterprise: str,

    snapshot: GitHubCopilotSnapshot | None,

    page: int,

    page_size: int,

) -> dict[str, Any]:

    return {

        "platform": PLATFORM,

        "enterprise": enterprise,

        "data_available": False,

        "period_code": PERIOD_CODE,

        "snapshot_id": (

            snapshot.id
            if snapshot is not None
            else None

        ),

        "report_start": (

            _date_value(snapshot.report_start)

            if snapshot is not None

            else None

        ),

        "report_end": (

            _date_value(snapshot.report_end)

            if snapshot is not None

            else None

        ),

        "kpis": None,

        "activity_distribution": [],

        "developer_ranking": [],

        "credit_ranking": [],

        "productivity_ranking": [],

        "daily_activity": [],

        "developers": [],

        "pagination": {

            "page": page,

            "page_size": page_size,

            "total_records": 0,

            "total_pages": 0,

            "has_next": False,

            "has_previous": False,

        },

        "insights": [],

        "data_quality": None,

        "source_limitations": SOURCE_LIMITATIONS.copy(),

    }


# ============================================================
# SECTION 09 - Organization KPI Aggregation
# ============================================================

def _get_kpis(

    db: Session,

    snapshot: GitHubCopilotSnapshot,

) -> dict[str, Any]:

    model = GitHubCopilotUserSnapshot

    assigned = model.license_assigned.is_(True)

    active = model.activity_status == "active"

    statement = (

        select(

            func.count(model.id).label(
                "total_developers"
            ),

            func.count(model.id)
            .filter(assigned)
            .label("assigned_licenses"),

            func.count(model.id)
            .filter(active)
            .label("active_developers"),

            func.count(model.id)
            .filter(assigned, active)
            .label("active_assigned_developers"),

            func.count(model.id)
            .filter(

                assigned,

                model.activity_status
                == "no_observed_activity",

            )
            .label("no_observed_activity"),

            func.count(model.id)
            .filter(

                assigned,

                model.activity_status
                == "no_usage_records",

            )
            .label("no_usage_records"),

            func.count(model.id)
            .filter(

                assigned,

                model.activity_status
                == "insufficient_telemetry",

            )
            .label("insufficient_telemetry"),

            func.count(model.id)
            .filter(

                model.license_assigned.is_(False)

            )
            .label("without_current_license"),

            func.sum(
                model.ai_credits_used
            ).label("total_ai_credits"),

            func.count(
                model.ai_credits_used
            ).label("developers_with_credit_data"),

            func.sum(
                model.active_days
            ).label("total_active_days"),

            func.sum(
                model.user_initiated_interaction_count
            ).label("total_interactions"),

            func.sum(
                model.code_generation_activity_count
            ).label("code_generation_activities"),

            func.sum(
                model.code_acceptance_activity_count
            ).label("code_acceptance_activities"),

            func.sum(
                model.lines_added
            ).label("lines_added"),

            func.sum(
                model.lines_deleted
            ).label("lines_deleted"),

        )

        .where(

            model.snapshot_id == snapshot.id

        )

    )

    row = db.execute(
        statement
    ).mappings().one()

    total = row["total_developers"]

    licensed = row["assigned_licenses"]

    active_assigned = row[
        "active_assigned_developers"
    ]

    if (
        total > 0
        and licensed
        != snapshot.current_assigned_seats
    ):

        raise GitHubUsersDashboardError(
            "Developer license inventory is out of sync."
        )

    classified = (

        active_assigned

        + row["no_observed_activity"]

        + row["no_usage_records"]

        + row["insufficient_telemetry"]

    )

    if classified != licensed:

        raise GitHubUsersDashboardError(
            "Developer activity classification mismatch."
        )

    return {

        "total_developers": total,

        "assigned_licenses": licensed,

        "active_developers":
            row["active_developers"],

        "active_assigned_developers":
            active_assigned,

        "no_observed_activity":
            row["no_observed_activity"],

        "no_usage_records":
            row["no_usage_records"],

        "insufficient_telemetry":
            row["insufficient_telemetry"],

        "without_current_license":
            row["without_current_license"],

        "observed_adoption_percentage":
            _percentage(
                active_assigned,
                licensed,
            ),

        "total_ai_credits":
            _credit_value(
                row["total_ai_credits"]
            ),

        "developers_with_credit_data":
            row["developers_with_credit_data"],

        "total_active_days":
            row["total_active_days"],

        "average_active_days":
            _average(

                row["total_active_days"] or 0,

                row["active_developers"],

            ),

        "total_interactions":
            _integer_value(row["total_interactions"]),

        "code_generation_activities":
            _integer_value(row["code_generation_activities"]),

        "code_acceptance_activities":
            _integer_value(row["code_acceptance_activities"]),

        "lines_added":
            _integer_value(row["lines_added"]),

        "lines_deleted":
            _integer_value(row["lines_deleted"]),

    }


# ============================================================
# SECTION 10 - Activity Distribution
# ============================================================

def _activity_distribution(

    kpis: dict[str, Any],

) -> list[dict[str, Any]]:

    assigned = kpis["assigned_licenses"]

    definitions = [

        (

            "active",

            "Active",

            kpis["active_assigned_developers"],

        ),

        (

            "no_observed_activity",

            "No observed activity",

            kpis["no_observed_activity"],

        ),

        (

            "no_usage_records",

            "No usage records",

            kpis["no_usage_records"],

        ),

        (

            "insufficient_telemetry",

            "Insufficient telemetry",

            kpis["insufficient_telemetry"],

        ),

    ]

    return [

        {

            "status": status,

            "label": label,

            "developers": count,

            "percentage": _percentage(
                count,
                assigned,
            ),

        }

        for status, label, count in definitions

    ]


# ============================================================
# SECTION 11 - Developer Activity Ranking
# ============================================================

def _developer_ranking(

    db: Session,

    snapshot_id: int,

) -> list[dict[str, Any]]:

    model = GitHubCopilotUserSnapshot

    statement = (

        select(

            model.github_user_id,

            model.github_login,

            model.active_days,

            model.reported_days,

            model.known_activity_days,

            model.ai_credits_used,

            model.license_assigned,

            model.last_observed_activity,

        )

        .where(

            model.snapshot_id == snapshot_id,

            model.activity_status == "active",

        )

        .order_by(

            model.active_days.desc(),

            model.github_login.asc(),

            model.github_user_id.asc(),

        )

        .limit(RANKING_LIMIT)

    )

    rows = db.execute(
        statement
    ).mappings().all()

    return [

        {

            "rank": index,

            "github_user_id":
                row["github_user_id"],

            "github_login":
                row["github_login"],

            "active_days":
                row["active_days"],

            "reported_days":
                row["reported_days"],

            "known_activity_days":
                row["known_activity_days"],

            "observed_day_activity_percentage":
                _percentage(

                    row["active_days"],

                    row["known_activity_days"],

                ),

            "ai_credits_used": _credit_value(
                row["ai_credits_used"]
            ),

            "license_assigned":
                row["license_assigned"],

            "last_observed_activity":
                _date_value(
                    row["last_observed_activity"]
                ),

        }

        for index, row in enumerate(
            rows,
            start=1,
        )

    ]


# ============================================================
# SECTION 12 - AI Credit Consumption Ranking
# ============================================================

def _credit_ranking(

    db: Session,

    snapshot_id: int,

    total_credits: float | None,

) -> list[dict[str, Any]]:

    model = GitHubCopilotUserSnapshot

    statement = (

        select(

            model.github_user_id,

            model.github_login,

            model.ai_credits_used,

            model.credit_reporting_days,

            model.active_days,

            model.license_assigned,

        )

        .where(

            model.snapshot_id == snapshot_id,

            model.ai_credits_used.is_not(None),

            model.ai_credits_used > 0,

        )

        .order_by(

            model.ai_credits_used.desc(),

            model.github_login.asc(),

            model.github_user_id.asc(),

        )

        .limit(RANKING_LIMIT)

    )

    rows = db.execute(
        statement
    ).mappings().all()

    result = []

    for index, row in enumerate(
        rows,
        start=1,
    ):

        credits = _credit_value(
            row["ai_credits_used"]
        )

        share = None

        if (
            credits is not None
            and total_credits is not None
            and total_credits > 0
        ):

            share = round(

                (credits / total_credits) * 100,

                2,

            )

        result.append({

            "rank": index,

            "github_user_id":
                row["github_user_id"],

            "github_login":
                row["github_login"],

            "ai_credits_used":
                credits,

            "credit_share_percentage":
                share,

            "credit_reporting_days":
                row["credit_reporting_days"],

            "active_days":
                row["active_days"],

            "license_assigned":
                row["license_assigned"],

        })

    return result


# ============================================================
# SECTION 13 - Coding Productivity Ranking
# ============================================================

def _productivity_ranking(

    db: Session,

    snapshot_id: int,

) -> list[dict[str, Any]]:

    model = GitHubCopilotUserSnapshot

    statement = (

        select(

            model.github_user_id,

            model.github_login,

            model.code_generation_activity_count,

            model.code_acceptance_activity_count,

            model.lines_added,

            model.lines_deleted,

            model.user_initiated_interaction_count,

            model.active_days,

        )

        .where(

            model.snapshot_id == snapshot_id,

            model.code_generation_activity_count > 0,

        )

        .order_by(

            model.code_generation_activity_count.desc(),

            model.github_login.asc(),

            model.github_user_id.asc(),

        )

        .limit(RANKING_LIMIT)

    )

    rows = db.execute(
        statement
    ).mappings().all()

    return [

        {

            "rank": index,

            "github_user_id":
                row["github_user_id"],

            "github_login":
                row["github_login"],

            "code_generation_activity_count":
                row["code_generation_activity_count"],

            "code_acceptance_activity_count":
                row["code_acceptance_activity_count"],

            "lines_added":
                row["lines_added"],

            "lines_deleted":
                row["lines_deleted"],

            "user_initiated_interaction_count":
                row["user_initiated_interaction_count"],

            "active_days":
                row["active_days"],

        }

        for index, row in enumerate(
            rows,
            start=1,
        )

    ]


# ============================================================
# SECTION 14 - Daily Developer Activity Trend
# ============================================================

def _daily_activity(

    db: Session,

    snapshot: GitHubCopilotSnapshot,

) -> list[dict[str, Any]]:

    developer = GitHubCopilotUserSnapshot

    daily = GitHubCopilotUserDailyUsage

    statement = (

        select(

            daily.usage_date,

            func.count(
                daily.id
            ).label("reported_developers"),

            func.count(daily.id)
            .filter(
                daily.activity_observed.is_(True)
            )
            .label("active_developers"),

            func.sum(
                daily.ai_credits_used
            ).label("ai_credits_used"),

            func.sum(
                daily.code_generation_activity_count
            ).label("code_generation_activity_count"),

            func.sum(
                daily.code_acceptance_activity_count
            ).label("code_acceptance_activity_count"),

            func.sum(
                daily.lines_added
            ).label("lines_added"),

            func.sum(
                daily.lines_deleted
            ).label("lines_deleted"),

        )

        .select_from(daily)

        .join(

            developer,

            developer.id
            == daily.user_snapshot_id,

        )

        .where(

            developer.snapshot_id
            == snapshot.id,

        )

        .group_by(daily.usage_date)

        .order_by(daily.usage_date)

    )

    rows = db.execute(
        statement
    ).mappings().all()

    lookup = {

        row["usage_date"]: row

        for row in rows

    }

    if any(

        not (
            snapshot.report_start
            <= usage_date
            <= snapshot.report_end
        )

        for usage_date in lookup

    ):

        raise GitHubUsersDashboardError(
            "Developer activity outside reporting period."
        )

    result = []

    for offset in range(REPORTING_DAYS):

        day = (
            snapshot.report_start
            + timedelta(days=offset)
        )

        row = lookup.get(day)

        if row is None:

            result.append({

                "day": day.isoformat(),

                "observed": False,

                "reported_developers": None,

                "active_developers": None,

                "ai_credits_used": None,

                "code_generation_activity_count":
                    None,

                "code_acceptance_activity_count":
                    None,

                "lines_added": None,

                "lines_deleted": None,

            })

            continue

        result.append({

            "day": day.isoformat(),

            "observed": True,

            "reported_developers":
                row["reported_developers"],

            "active_developers":
                row["active_developers"],

            "ai_credits_used": _credit_value(
                row["ai_credits_used"]
            ),

            "code_generation_activity_count":
                _integer_value(row["code_generation_activity_count"]),

            "code_acceptance_activity_count":
                _integer_value(row["code_acceptance_activity_count"]),

            "lines_added":
                _integer_value(row["lines_added"]),

            "lines_deleted":
                _integer_value(row["lines_deleted"]),

        })

    return result


# ============================================================
# SECTION 15 - Developer Directory Record
# ============================================================

def _developer_record(

    developer: GitHubCopilotUserSnapshot,

) -> dict[str, Any]:

    return {

        "github_user_id":
            developer.github_user_id,

        "github_login":
            developer.github_login,

        "license_assigned":
            developer.license_assigned,

        "license_plan":
            developer.license_plan,

        "license_created_at":
            _timestamp_value(
                developer.license_created_at
            ),

        "license_last_activity_at":
            _timestamp_value(
                developer.license_last_activity_at
            ),

        "last_activity_editor":
            developer.last_activity_editor,

        "pending_cancellation_date":
            _date_value(
                developer.pending_cancellation_date
            ),

        "activity_status":
            developer.activity_status,

        "active_days":
            developer.active_days,

        "reported_days":
            developer.reported_days,

        "known_activity_days":
            developer.known_activity_days,

        "telemetry_days":
            developer.telemetry_days,

        "credit_reporting_days":
            developer.credit_reporting_days,

        "first_observed_activity":
            _date_value(
                developer.first_observed_activity
            ),

        "last_observed_activity":
            _date_value(
                developer.last_observed_activity
            ),

        "observed_day_activity_percentage":
            _percentage(

                developer.active_days,

                developer.known_activity_days,

            ),

        "ai_credits_used":
            _credit_value(
                developer.ai_credits_used
            ),

        "user_initiated_interaction_count":
            developer.user_initiated_interaction_count,

        "code_generation_activity_count":
            developer.code_generation_activity_count,

        "code_acceptance_activity_count":
            developer.code_acceptance_activity_count,

        "lines_added":
            developer.lines_added,

        "lines_deleted":
            developer.lines_deleted,

        "suggested_lines_to_add":
            developer.suggested_lines_to_add,

        "suggested_lines_to_delete":
            developer.suggested_lines_to_delete,

    }


# ============================================================
# SECTION 16 - Searchable Developer Directory
# ============================================================

def _developer_directory(

    db: Session,

    *,

    snapshot_id: int,

    search: str,

    activity_status: str,

    license_status: str,

    sort_by: str,

    sort_direction: str,

    page: int,

    page_size: int,

) -> tuple[

    list[dict[str, Any]],

    dict[str, Any],

]:

    model = GitHubCopilotUserSnapshot

    filters = [

        model.snapshot_id == snapshot_id

    ]

    # --------------------------------------------------------
    # GitHub username search
    # --------------------------------------------------------

    if search:

        filters.append(

            func.lower(
                model.github_login
            ).contains(

                search.lower(),

                autoescape=True,

            )

        )

    # --------------------------------------------------------
    # Activity filter
    # --------------------------------------------------------

    if activity_status != "all":

        filters.append(

            model.activity_status
            == activity_status

        )

    # --------------------------------------------------------
    # License assignment filter
    # --------------------------------------------------------

    if license_status == "assigned":

        filters.append(
            model.license_assigned.is_(True)
        )

    elif license_status == "unassigned":

        filters.append(
            model.license_assigned.is_(False)
        )

    # --------------------------------------------------------
    # Filtered employee count
    # --------------------------------------------------------

    total = db.scalar(

        select(func.count())

        .select_from(model)

        .where(*filters)

    ) or 0

    # --------------------------------------------------------
    # Allowlisted sorting
    # --------------------------------------------------------

    sorting = {

        "github_login":
            func.lower(model.github_login),

        "active_days":
            model.active_days,

        "ai_credits_used":
            model.ai_credits_used,

        "code_generation_activity_count":
            model.code_generation_activity_count,

        "code_acceptance_activity_count":
            model.code_acceptance_activity_count,

        "lines_added":
            model.lines_added,

        "last_observed_activity":
            model.last_observed_activity,

        "license_last_activity_at":
            model.license_last_activity_at,

    }

    column = sorting[sort_by]

    order = (

        column.asc().nulls_last()

        if sort_direction == "asc"

        else column.desc().nulls_last()

    )

    statement = (

        select(model)

        .where(*filters)

        .order_by(

            order,

            model.github_user_id.asc(),

        )

        .offset(
            (page - 1) * page_size
        )

        .limit(page_size)

    )

    rows = db.execute(
        statement
    ).scalars().all()

    developers = [

        _developer_record(row)

        for row in rows

    ]

    total_pages = (

        (total + page_size - 1)
        // page_size

    )

    pagination = {

        "page": page,

        "page_size": page_size,

        "total_records": total,

        "total_pages": total_pages,

        "has_next": page < total_pages,

        "has_previous": (
            page > 1 and total > 0
        ),

    }

    return developers, pagination


# ============================================================
# SECTION 17 - Reporting Data Quality
# ============================================================

def _data_quality(

    db: Session,

    snapshot: GitHubCopilotSnapshot,

    daily_activity: list[dict[str, Any]],

) -> dict[str, Any]:

    developer = GitHubCopilotUserSnapshot

    daily = GitHubCopilotUserDailyUsage

    developer_updated = db.scalar(

        select(

            func.max(
                developer.updated_at
            )

        )

        .where(

            developer.snapshot_id
            == snapshot.id

        )

    )

    daily_updated = db.scalar(

        select(

            func.max(
                daily.updated_at
            )

        )

        .select_from(daily)

        .join(

            developer,

            developer.id
            == daily.user_snapshot_id,

        )

        .where(

            developer.snapshot_id
            == snapshot.id

        )

    )

    timestamps = [

        value

        for value in [

            developer_updated,

            daily_updated,

        ]

        if value is not None

    ]

    latest_update = (

        max(timestamps)

        if timestamps

        else None

    )

    observed = [

        item

        for item in daily_activity

        if item["observed"]

    ]

    observed_days = len(observed)

    return {

        "reporting_days":
            REPORTING_DAYS,

        "observed_days":
            observed_days,

        "missing_days":
            REPORTING_DAYS - observed_days,

        "complete_reporting_period":
            observed_days == REPORTING_DAYS,

        "reporting_coverage_percentage":
            _percentage(
                observed_days,
                REPORTING_DAYS,
            ),

        "latest_observation_date": (

            observed[-1]["day"]

            if observed

            else None

        ),

        "last_synchronized_at":
            _timestamp_value(
                latest_update
            ),

        "inventory_retrieved_at":
            _timestamp_value(
                snapshot.inventory_retrieved_at
            ),

    }


# ============================================================
# SECTION 18 - Automatic Engagement Insights
# ============================================================

def _build_insights(

    kpis: dict[str, Any],

    developer_ranking: list[dict[str, Any]],

    credit_ranking: list[dict[str, Any]],

    quality: dict[str, Any],

) -> list[dict[str, Any]]:

    insights = []

    # --------------------------------------------------------
    # Developer adoption
    # --------------------------------------------------------

    adoption = kpis[
        "observed_adoption_percentage"
    ]

    if adoption is not None:

        insights.append({

            "id": "developer_adoption",

            "category": "adoption",

            "title": "Developer adoption",

            "description": (

                f"{kpis['active_assigned_developers']} "
                f"of {kpis['assigned_licenses']} "
                "currently assigned developers recorded "
                f"activity during the reporting period "
                f"({adoption:.2f}%)."

            ),

        })

    # --------------------------------------------------------
    # Highest observed engagement
    # --------------------------------------------------------

    if developer_ranking:

        leading = developer_ranking[0]

        insights.append({

            "id": "highest_engagement",

            "category": "engagement",

            "title": "Highest observed engagement",

            "description": (

                f"@{leading['github_login']} recorded "
                f"{leading['active_days']} active days "
                "during the reporting period."

            ),

        })

    # --------------------------------------------------------
    # AI credit concentration
    # --------------------------------------------------------

    if credit_ranking:

        leading = credit_ranking[0]

        share = leading[
            "credit_share_percentage"
        ]

        if share is not None:

            insights.append({

                "id": "credit_consumption",

                "category": "consumption",

                "title": "AI credit consumption",

                "description": (

                    f"@{leading['github_login']} accounted "
                    f"for {share:.2f}% of reported "
                    "AI credit consumption."

                ),

            })

    # --------------------------------------------------------
    # Missing usage records
    # --------------------------------------------------------

    no_records = kpis["no_usage_records"]

    if no_records > 0:

        insights.append({

            "id": "missing_usage",

            "category": "data_quality",

            "title": "Developers without usage records",

            "description": (

                f"{no_records} currently assigned "
                "developers have no usage records in "
                "the reporting period. Review telemetry "
                "and assignment dates before classifying "
                "these accounts as inactive."

            ),

        })

    # --------------------------------------------------------
    # Insufficient telemetry
    # --------------------------------------------------------

    insufficient = kpis[
        "insufficient_telemetry"
    ]

    if insufficient > 0:

        insights.append({

            "id": "insufficient_telemetry",

            "category": "data_quality",

            "title": "Limited telemetry availability",

            "description": (

                f"{insufficient} licensed developers "
                "have insufficient telemetry to determine "
                "their activity status."

            ),

        })

    # --------------------------------------------------------
    # Reporting coverage
    # --------------------------------------------------------

    if quality["missing_days"] > 0:

        insights.append({

            "id": "reporting_coverage",

            "category": "data_quality",

            "title": "Usage reporting coverage",

            "description": (

                f"Developer usage records were available "
                f"for {quality['observed_days']} of "
                f"{REPORTING_DAYS} reporting days. "
                "Days without records may also represent "
                "days without reported developer usage."

            ),

        })

    return insights


# ============================================================
# SECTION 19 - Main Users and Activity Dashboard
# ============================================================

def get_github_copilot_users_dashboard(

    db: Session,

    *,

    search: str = "",

    activity_status: str = "all",

    license_status: str = "all",

    sort_by: str = "active_days",

    sort_direction: str = "desc",

    page: int = 1,

    page_size: int = DEFAULT_PAGE_SIZE,

) -> dict[str, Any]:

    """
    Retrieve the latest synchronized developer dashboard.

    Search, filters and pagination apply to the
    developer directory.

    Organization-wide KPI cards and rankings remain
    independent of directory filters.
    """

    enterprise = _get_enterprise()

    normalized_search = _validate_filters(

        search=search,

        activity_status=activity_status,

        license_status=license_status,

        sort_by=sort_by,

        sort_direction=sort_direction,

        page=page,

        page_size=page_size,

    )

    snapshot = _latest_snapshot(

        db,

        enterprise,

    )

    if snapshot is None:

        return _empty_dashboard(

            enterprise,

            None,

            page,

            page_size,

        )

    kpis = _get_kpis(

        db,

        snapshot,

    )

    if kpis["total_developers"] == 0:

        return _empty_dashboard(

            enterprise,

            snapshot,

            page,

            page_size,

        )

    activity_distribution = (
        _activity_distribution(kpis)
    )

    developer_ranking = _developer_ranking(

        db,

        snapshot.id,

    )

    credit_ranking = _credit_ranking(

        db,

        snapshot.id,

        kpis["total_ai_credits"],

    )

    productivity_ranking = (
        _productivity_ranking(

            db,

            snapshot.id,

        )
    )

    daily_activity = _daily_activity(

        db,

        snapshot,

    )

    developers, pagination = (
        _developer_directory(

            db,

            snapshot_id=snapshot.id,

            search=normalized_search,

            activity_status=activity_status,

            license_status=license_status,

            sort_by=sort_by,

            sort_direction=sort_direction,

            page=page,

            page_size=page_size,

        )
    )

    quality = _data_quality(

        db,

        snapshot,

        daily_activity,

    )

    insights = _build_insights(

        kpis,

        developer_ranking,

        credit_ranking,

        quality,

    )

    return {

        "platform": PLATFORM,

        "enterprise": enterprise,

        "data_available": True,

        "period_code": PERIOD_CODE,

        "snapshot_id": snapshot.id,

        "report_start":
            snapshot.report_start.isoformat(),

        "report_end":
            snapshot.report_end.isoformat(),

        "kpis": kpis,

        "activity_distribution":
            activity_distribution,

        "developer_ranking":
            developer_ranking,

        "credit_ranking":
            credit_ranking,

        "productivity_ranking":
            productivity_ranking,

        "daily_activity":
            daily_activity,

        "developers":
            developers,

        "pagination":
            pagination,

        "insights":
            insights,

        "data_quality":
            quality,

        "source_limitations":
            SOURCE_LIMITATIONS.copy(),

    }


# ============================================================
# SECTION 20 - Individual Developer Profile
# ============================================================

def get_github_copilot_developer_profile(

    db: Session,

    github_user_id: int,

) -> dict[str, Any] | None:

    """
    Retrieve an individual developer profile
    from the latest enterprise snapshot.

    Only the selected developer's activity
    history is loaded.
    """

    if (

        type(github_user_id) is not int

        or github_user_id <= 0

        or github_user_id > 9_223_372_036_854_775_807

    ):

        raise GitHubUsersDashboardValidationError(
            "Invalid GitHub developer identifier."
        )

    enterprise = _get_enterprise()

    snapshot = _latest_snapshot(

        db,

        enterprise,

    )

    if snapshot is None:
        return None

    model = GitHubCopilotUserSnapshot

    developer = db.execute(

        select(model)

        .where(

            model.snapshot_id == snapshot.id,

            model.github_user_id == github_user_id,

        )

    ).scalar_one_or_none()

    if developer is None:
        return None

    daily_model = GitHubCopilotUserDailyUsage

    rows = db.execute(

        select(daily_model)

        .where(

            daily_model.user_snapshot_id
            == developer.id

        )

        .order_by(

            daily_model.usage_date.asc()

        )

    ).scalars().all()

    if len(rows) != developer.reported_days:

        raise GitHubUsersDashboardError(
            "Developer daily history mismatch."
        )

    lookup = {

        row.usage_date: row

        for row in rows

    }

    if any(

        not (
            snapshot.report_start
            <= usage_date
            <= snapshot.report_end
        )

        for usage_date in lookup

    ):

        raise GitHubUsersDashboardError(
            "Developer history outside reporting period."
        )

    daily_activity = []

    for offset in range(REPORTING_DAYS):

        day = (

            snapshot.report_start

            + timedelta(days=offset)

        )

        row = lookup.get(day)

        if row is None:

            daily_activity.append({

                "day": day.isoformat(),

                "observed": False,

                "activity_observed": None,

                "client_telemetry_present": None,

                "ai_credits_used": None,

                **{

                    field: None

                    for field in PRODUCTIVITY_FIELDS

                },

            })

            continue

        daily_activity.append({

            "day": day.isoformat(),

            "observed": True,

            "activity_observed":
                row.activity_observed,

            "client_telemetry_present":
                row.client_telemetry_present,

            "ai_credits_used":
                _credit_value(
                    row.ai_credits_used
                ),

            **{

                field: getattr(row, field)

                for field in PRODUCTIVITY_FIELDS

            },

        })

    recorded_active_days = sum(

        item["activity_observed"] is True

        for item in daily_activity

    )

    if recorded_active_days != developer.active_days:

        raise GitHubUsersDashboardError(
            "Developer active day reconciliation failed."
        )

    return {

        "platform": PLATFORM,

        "enterprise": enterprise,

        "period_code": PERIOD_CODE,

        "snapshot_id": snapshot.id,

        "report_start":
            snapshot.report_start.isoformat(),

        "report_end":
            snapshot.report_end.isoformat(),

        "developer": _developer_record(
            developer
        ),

        "daily_activity":
            daily_activity,

        "data_quality": {

            "reporting_days":
                REPORTING_DAYS,

            "reported_days":
                developer.reported_days,

            "missing_record_days":
                REPORTING_DAYS - developer.reported_days,

            "telemetry_days":
                developer.telemetry_days,

            "known_activity_days":
                developer.known_activity_days,

            "credit_reporting_days":
                developer.credit_reporting_days,

            "last_synchronized_at":
                _timestamp_value(
                    max(
                        [
                            developer.updated_at,

                            *[
                                row.updated_at
                                for row in rows
                            ],
                        ]
                    )
                ),

        },

        "source_limitations":
            SOURCE_LIMITATIONS.copy(),

    }