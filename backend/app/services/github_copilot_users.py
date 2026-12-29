"""
GitHub Copilot Users and Departments Service.

Processes verified GitHub Copilot employee usage
and current license inventory.

Responsibilities:

- Employee-level usage aggregation
- License reconciliation
- Developer activity classification
- AI credit aggregation
- Coding productivity metrics
- Verified employee identity mapping
- Department-level aggregation
- Employee search and filtering

This service does not perform database writes.

Authorization and privacy release controls must
be enforced by the calling API or synchronization
service.
"""

from __future__ import annotations

from collections import defaultdict

from dataclasses import dataclass

from datetime import date, timedelta

from decimal import Decimal

from math import isfinite

from typing import (
    Any,
    Iterable,
    Mapping,
)

from app.integrations.github_copilot_users_client import (
    GitHubCopilotUsersClient,
)


# ============================================================
# SECTION 01 - Service Exceptions
# ============================================================

class GitHubUsersError(RuntimeError):

    """
    Safe employee analytics processing error.
    """


# ============================================================
# SECTION 02 - Constants
# ============================================================

REPORTING_DAYS = 28

MAX_SEARCH_LENGTH = 100

MAX_SEARCH_RESULTS = 100

MAX_DEVELOPERS = 100_000

MAX_DAILY_RECORDS = (
    MAX_DEVELOPERS * REPORTING_DAYS
)

UNMAPPED_DEPARTMENT = "Unmapped"

STATUS_ACTIVE = "active"

STATUS_NO_ACTIVITY = "no_observed_activity"

STATUS_NO_RECORDS = "no_usage_records"

STATUS_UNKNOWN = "insufficient_telemetry"


# ============================================================
# SECTION 03 - Verified Employee Identity
# ============================================================

@dataclass(frozen=True, slots=True)
class VerifiedEmployeeIdentity:

    """
    Identity supplied by an approved mapping source.

    GitHub IDs must be linked to employee identities
    through a verified organizational mapping.
    """

    github_user_id: int

    employee_id: str

    employee_name: str

    department_id: int | None = None

    department_name: str | None = None

    def __post_init__(self) -> None:

        if (
            type(self.github_user_id) is not int
            or self.github_user_id <= 0
        ):

            raise GitHubUsersError(
                "Invalid GitHub identity."
            )

        if (
            not isinstance(self.employee_id, str)
            or not self.employee_id.strip()
            or len(self.employee_id) > 255
        ):

            raise GitHubUsersError(
                "Invalid employee identity."
            )

        if (
            not isinstance(self.employee_name, str)
            or not self.employee_name.strip()
            or len(self.employee_name) > 255
        ):

            raise GitHubUsersError(
                "Invalid employee name."
            )

        if self.department_id is not None:

            if (
                type(self.department_id) is not int
                or self.department_id <= 0
            ):

                raise GitHubUsersError(
                    "Invalid department identity."
                )

        if self.department_name is not None:

            if (
                not isinstance(
                    self.department_name,
                    str,
                )
                or not self.department_name.strip()
                or len(self.department_name) > 255
            ):

                raise GitHubUsersError(
                    "Invalid department name."
                )

        if (
            (self.department_id is None)
            != (self.department_name is None)
        ):

            raise GitHubUsersError(
                "Incomplete department mapping."
            )


# ============================================================
# SECTION 04 - Validation Helpers
# ============================================================

def _positive_id(
    value: Any,
) -> int:

    if (
        type(value) is not int
        or value <= 0
    ):

        raise GitHubUsersError(
            "Invalid GitHub user identifier."
        )

    return value


def _login(
    value: Any,
) -> str:

    if (
        not isinstance(value, str)
        or not value.strip()
        or len(value) > 255
    ):

        raise GitHubUsersError(
            "Invalid GitHub username."
        )

    return value.strip()


def _count(
    value: Any,
) -> int | None:

    if value is None:
        return None

    if (
        type(value) is not int
        or value < 0
    ):

        raise GitHubUsersError(
            "Invalid employee activity count."
        )

    return value


def _credits(
    value: Any,
) -> Decimal | None:

    if value is None:
        return None

    if type(value) not in (int, float):

        raise GitHubUsersError(
            "Invalid AI credit consumption."
        )

    try:

        numeric = float(value)

    except (ValueError, OverflowError):

        raise GitHubUsersError(
            "Invalid AI credit consumption."
        ) from None

    if (
        not isfinite(numeric)
        or numeric < 0
    ):

        raise GitHubUsersError(
            "Invalid AI credit consumption."
        )

    return Decimal(str(value))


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


def _validate_period(
    report_start: date,
    report_end: date,
) -> None:

    if (
        type(report_start) is not date
        or type(report_end) is not date
    ):

        raise GitHubUsersError(
            "Invalid reporting dates."
        )

    if (
        report_end - report_start
        != timedelta(days=REPORTING_DAYS - 1)
    ):

        raise GitHubUsersError(
            "Expected a 28-day reporting period."
        )


# ============================================================
# SECTION 05 - Metric Aggregation
# ============================================================

COUNT_FIELDS = (

    "user_initiated_interaction_count",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "lines_added",

    "lines_deleted",

    "suggested_lines_to_add",

    "suggested_lines_to_delete",

)


def _sum_counts(

    rows: list[dict[str, Any]],

    field: str,

) -> int | None:

    values = [

        _count(row.get(field))

        for row in rows

        if row.get(field) is not None

    ]

    if not values:
        return None

    return sum(values)


def _sum_credits(

    rows: list[dict[str, Any]],

) -> float | None:

    total = Decimal("0")

    available = False

    for row in rows:

        value = _credits(
            row.get("ai_credits_used")
        )

        if value is not None:

            total += value

            available = True

    if not available:
        return None

    result = float(total)

    if not isfinite(result):

        raise GitHubUsersError(
            "AI credit total exceeds supported limits."
        )

    return round(result, 6)


def _aggregate_metrics(

    rows: list[dict[str, Any]],

) -> dict[str, Any]:

    result = {

        field: _sum_counts(
            rows,
            field,
        )

        for field in COUNT_FIELDS

    }

    result["ai_credits_used"] = (
        _sum_credits(rows)
    )

    return result


# ============================================================
# SECTION 06 - Developer Activity Detection
# ============================================================

def _has_activity(

    record: dict[str, Any],

) -> bool:

    """
    Detect observable developer activity.

    A positive interaction, coding activity or
    reported AI credit consumption is evidence
    of activity for this dashboard.

    This is a locally defined activity metric.
    """

    for field in COUNT_FIELDS:

        value = _count(
            record.get(field)
        )

        if value is not None and value > 0:
            return True

    credits = _credits(
        record.get("ai_credits_used")
    )

    if credits is not None and credits > 0:
        return True

    return False


def _has_activity_observation(

    record: dict[str, Any],

) -> bool:

    return any(

        record.get(field) is not None

        for field in (
            *COUNT_FIELDS,
            "ai_credits_used",
        )

    )


def _activity_status(

    rows: list[dict[str, Any]],

    active_days: int,

) -> str:

    if active_days > 0:
        return STATUS_ACTIVE

    if not rows:
        return STATUS_NO_RECORDS

    if any(

        row.get("client_telemetry_present")
        is not True

        or not _has_activity_observation(row)

        for row in rows

    ):

        return STATUS_UNKNOWN

    return STATUS_NO_ACTIVITY


# ============================================================
# SECTION 07 - Identity Mapping Validation
# ============================================================

def _validate_identity_mapping(

    identities: Mapping[
        int,
        VerifiedEmployeeIdentity,
    ],

) -> None:

    employee_ids: set[str] = set()

    department_names: dict[int, str] = {}

    for github_id, identity in identities.items():

        _positive_id(github_id)

        if not isinstance(
            identity,
            VerifiedEmployeeIdentity,
        ):

            raise GitHubUsersError(
                "Unverified employee mapping."
            )

        if github_id != identity.github_user_id:

            raise GitHubUsersError(
                "Employee mapping identifier mismatch."
            )

        employee_key = (
            identity.employee_id.strip().casefold()
        )

        if employee_key in employee_ids:

            raise GitHubUsersError(
                "Duplicate employee identity mapping."
            )

        employee_ids.add(employee_key)

        if (
            identity.department_id is not None
            and identity.department_name is not None
        ):

            department_name = (
                identity.department_name.strip()
            )

            existing_name = department_names.get(
                identity.department_id
            )

            if (
                existing_name is not None
                and existing_name.casefold()
                != department_name.casefold()
            ):

                raise GitHubUsersError(
                    "Conflicting department mapping."
                )

            department_names[
                identity.department_id
            ] = department_name


# ============================================================
# SECTION 08 - Employee Daily Activity
# ============================================================

def _daily_activity(

    rows: list[dict[str, Any]],

) -> list[dict[str, Any]]:

    result = []

    for row in sorted(
        rows,
        key=lambda item: item["usage_date"],
    ):

        usage_date = row["usage_date"]

        telemetry = row.get(
            "client_telemetry_present"
        )

        if (
            telemetry is not None
            and type(telemetry) is not bool
        ):

            raise GitHubUsersError(
                "Invalid telemetry indicator."
            )

        result.append({

            "date": usage_date.isoformat(),

            "activity_observed":
                _has_activity(row),

            "client_telemetry_present":
                telemetry,

            **_aggregate_metrics([row]),

        })

    return result


# ============================================================
# SECTION 09 - Individual Employee Aggregation
# ============================================================

def _build_employee(

    github_user_id: int,

    seat: dict[str, Any] | None,

    rows: list[dict[str, Any]],

    identity: VerifiedEmployeeIdentity | None,

) -> dict[str, Any]:

    ordered = sorted(

        rows,

        key=lambda item: item["usage_date"],

    )

    if seat is not None:

        login = _login(
            seat.get("github_login")
        )

    elif ordered:

        login = _login(
            ordered[-1].get("github_login")
        )

    else:

        raise GitHubUsersError(
            "Employee identity unavailable."
        )

    active_dates = [

        row["usage_date"]

        for row in ordered

        if _has_activity(row)

    ]

    active_days = len(active_dates)

    known_activity_days = sum(

        1

        for row in ordered

        if _has_activity_observation(row)

    )

    telemetry_days = sum(

        1

        for row in ordered

        if row.get(
            "client_telemetry_present"
        ) is True

    )

    credit_days = sum(

        1

        for row in ordered

        if row.get("ai_credits_used")
        is not None

    )

    first_activity = (

        min(active_dates).isoformat()

        if active_dates

        else None

    )

    last_activity = (

        max(active_dates).isoformat()

        if active_dates

        else None

    )

    employee_name = (

        identity.employee_name.strip()

        if identity is not None

        else None

    )

    employee_id = (

        identity.employee_id.strip()

        if identity is not None

        else None

    )

    department_id = (

        identity.department_id

        if identity is not None

        else None

    )

    department_name = (

        identity.department_name.strip()

        if (
            identity is not None
            and identity.department_name is not None
        )

        else None

    )

    return {

        # ----------------------------------------------------
        # Employee identity
        # ----------------------------------------------------

        "github_user_id": github_user_id,

        "github_login": login,

        "employee_id": employee_id,

        "employee_name": employee_name,

        "display_name": employee_name or login,

        "identity_mapped": identity is not None,

        "department_id": department_id,

        "department_name": department_name,

        "department_mapped":
            department_id is not None,

        # ----------------------------------------------------
        # Current license inventory
        # ----------------------------------------------------

        "license_assigned": seat is not None,

        "license_plan": (

            seat.get("plan_type")

            if seat is not None

            else None

        ),

        "license_created_at": (

            seat.get("license_created_at")

            if seat is not None

            else None

        ),

        "license_last_activity_at": (

            seat.get("last_activity_at")

            if seat is not None

            else None

        ),

        "last_activity_editor": (

            seat.get("last_activity_editor")

            if seat is not None

            else None

        ),

        "pending_cancellation_date": (

            seat.get(
                "pending_cancellation_date"
            )

            if seat is not None

            else None

        ),

        # ----------------------------------------------------
        # Employee activity
        # ----------------------------------------------------

        "activity_status": _activity_status(
            ordered,
            active_days,
        ),

        "active_days": active_days,

        "reported_days": len(ordered),

        "known_activity_days":
            known_activity_days,

        "telemetry_days": telemetry_days,

        "credit_reporting_days": credit_days,

        "first_observed_activity":
            first_activity,

        "last_observed_activity":
            last_activity,

        "reported_day_activity_percentage":
            _percentage(
                active_days,
                known_activity_days,
            ),

        # ----------------------------------------------------
        # Aggregate productivity
        # ----------------------------------------------------

        **_aggregate_metrics(ordered),

        # ----------------------------------------------------
        # Individual activity history
        # ----------------------------------------------------

        "daily_activity": _daily_activity(
            ordered
        ),

    }


# ============================================================
# SECTION 10 - Department Aggregation
# ============================================================

def _build_departments(

    employees: list[dict[str, Any]],

) -> list[dict[str, Any]]:

    groups: dict[

        int | None,

        list[dict[str, Any]],

    ] = defaultdict(list)

    for employee in employees:

        groups[
            employee["department_id"]
        ].append(employee)

    departments = []

    for department_id, members in groups.items():

        assigned = [

            member

            for member in members

            if member["license_assigned"]

        ]

        active = [

            member

            for member in assigned

            if member["activity_status"]
            == STATUS_ACTIVE

        ]

        reported_active = [

            member

            for member in members

            if member["activity_status"]
            == STATUS_ACTIVE

        ]

        no_activity = sum(

            1

            for member in assigned

            if member["activity_status"]
            == STATUS_NO_ACTIVITY

        )

        no_records = sum(

            1

            for member in assigned

            if member["activity_status"]
            == STATUS_NO_RECORDS

        )

        insufficient_telemetry = sum(

            1

            for member in assigned

            if member["activity_status"]
            == STATUS_UNKNOWN

        )

        name = (

            members[0]["department_name"]

            if department_id is not None

            else UNMAPPED_DEPARTMENT

        )

        departments.append({

            "department_id": department_id,

            "department_name": name,

            "department_mapped":
                department_id is not None,

            "total_developers": len(members),

            "assigned_licenses": len(assigned),

            "active_assigned_developers":
                len(active),

            "active_reported_developers":
                len(reported_active),

            "no_observed_activity":
                no_activity,

            "no_usage_records":
                no_records,

            "insufficient_telemetry":
                insufficient_telemetry,

            "observed_adoption_percentage":
                _percentage(
                    len(active),
                    len(assigned),
                ),

            **_aggregate_metrics(members),

        })

    departments.sort(

        key=lambda item: (

            item["department_id"] is None,

            -item["assigned_licenses"],

            item["department_name"].casefold(),

        ),

    )

    return departments


# ============================================================
# SECTION 11 - Organization Summary
# ============================================================

def _build_summary(

    employees: list[dict[str, Any]],

    departments: list[dict[str, Any]],

) -> dict[str, Any]:

    assigned = [

        employee

        for employee in employees

        if employee["license_assigned"]

    ]

    active_assigned = [

        employee

        for employee in assigned

        if employee["activity_status"]
        == STATUS_ACTIVE

    ]

    active_reported = [

        employee

        for employee in employees

        if employee["activity_status"]
        == STATUS_ACTIVE

    ]

    no_activity = sum(

        employee["activity_status"]
        == STATUS_NO_ACTIVITY

        for employee in assigned

    )

    no_records = sum(

        employee["activity_status"]
        == STATUS_NO_RECORDS

        for employee in assigned

    )

    insufficient_telemetry = sum(

        employee["activity_status"]
        == STATUS_UNKNOWN

        for employee in assigned

    )

    mapped_employees = sum(

        employee["identity_mapped"]

        for employee in employees

    )

    mapped_departments = [

        department

        for department in departments

        if department["department_mapped"]

    ]

    active_departments = sum(

        department[
            "active_reported_developers"
        ] > 0

        for department in mapped_departments

    )

    return {

        "total_developers":
            len(employees),

        "assigned_licenses":
            len(assigned),

        "active_assigned_developers":
            len(active_assigned),

        "active_reported_developers":
            len(active_reported),

        "no_observed_activity":
            no_activity,

        "no_usage_records":
            no_records,

        "insufficient_telemetry":
            insufficient_telemetry,

        "reported_without_current_license":
            len(employees) - len(assigned),

        "observed_adoption_percentage":
            _percentage(
                len(active_assigned),
                len(assigned),
            ),

        "mapped_employees":
            mapped_employees,

        "unmapped_employees":
            len(employees) - mapped_employees,

        "identity_mapping_percentage":
            _percentage(
                mapped_employees,
                len(employees),
            ),

        "mapped_departments":
            len(mapped_departments),

        "active_departments":
            active_departments,

        "developers_without_department":
            sum(
                employee["department_id"] is None
                for employee in employees
            ),

        **_aggregate_metrics(employees),

    }


# ============================================================
# SECTION 12 - Main Employee Analytics Builder
# ============================================================

def build_github_copilot_users(

    *,

    report_start: date,

    report_end: date,

    inventory: dict[str, Any],

    usage_records: Iterable[dict[str, Any]],

    identities: Mapping[
        int,
        VerifiedEmployeeIdentity,
    ] | None = None,

) -> dict[str, Any]:

    """
    Builds employee and department analytics
    from normalized GitHub records.

    This is an internal service result.

    Employee details must only be released through
    authorized API endpoints.
    """

    _validate_period(
        report_start,
        report_end,
    )

    identity_map = (
        identities
        if identities is not None
        else {}
    )

    _validate_identity_mapping(
        identity_map
    )

    if not isinstance(inventory, dict):

        raise GitHubUsersError(
            "Invalid license inventory."
        )

    seats = inventory.get("seats")

    total_seats = inventory.get("total_seats")

    if (
        not isinstance(seats, list)
        or type(total_seats) is not int
        or total_seats < 0
        or total_seats != len(seats)
    ):

        raise GitHubUsersError(
            "Incomplete license inventory."
        )

    if len(seats) > MAX_DEVELOPERS:

        raise GitHubUsersError(
            "Developer inventory exceeds limit."
        )

    seat_map: dict[

        int,

        dict[str, Any],

    ] = {}

    for seat in seats:

        if not isinstance(seat, dict):

            raise GitHubUsersError(
                "Invalid license assignment."
            )

        github_user_id = _positive_id(
            seat.get("github_user_id")
        )

        _login(
            seat.get("github_login")
        )

        if github_user_id in seat_map:

            raise GitHubUsersError(
                "Duplicate license assignment."
            )

        seat_map[github_user_id] = seat

    grouped_usage: dict[

        int,

        list[dict[str, Any]],

    ] = defaultdict(list)

    seen_records: set[
        tuple[int, date]
    ] = set()

    reported_dates: set[date] = set()

    enterprise_id: str | None = None

    developer_ids = set(seat_map)

    for index, record in enumerate(
        usage_records,
        start=1,
    ):

        if index > MAX_DAILY_RECORDS:

            raise GitHubUsersError(
                "Usage record limit exceeded."
            )

        if not isinstance(record, dict):

            raise GitHubUsersError(
                "Invalid developer activity record."
            )

        github_user_id = _positive_id(
            record.get("github_user_id")
        )

        _login(
            record.get("github_login")
        )

        current_enterprise = record.get(
            "enterprise_id"
        )

        if (
            not isinstance(current_enterprise, str)
            or not current_enterprise.strip()
        ):

            raise GitHubUsersError(
                "Invalid usage enterprise."
            )

        if enterprise_id is None:

            enterprise_id = current_enterprise

        elif enterprise_id != current_enterprise:

            raise GitHubUsersError(
                "Mixed enterprise activity records."
            )

        usage_date = record.get("usage_date")

        if (
            type(usage_date) is not date
            or not (
                report_start
                <= usage_date
                <= report_end
            )
        ):

            raise GitHubUsersError(
                "Usage record outside reporting period."
            )

        key = (
            github_user_id,
            usage_date,
        )

        if key in seen_records:

            raise GitHubUsersError(
                "Duplicate employee daily activity."
            )

        seen_records.add(key)

        reported_dates.add(usage_date)

        developer_ids.add(github_user_id)

        if len(developer_ids) > MAX_DEVELOPERS:

            raise GitHubUsersError(
                "Developer count exceeds limit."
            )

        # Retain only fields required for employee
        # analytics. Detailed IDE and model breakdowns
        # are handled by their dedicated services.

        compact_record = {

            "github_user_id": github_user_id,

            "github_login": record["github_login"],

            "usage_date": usage_date,

            "client_telemetry_present":
                record.get(
                    "client_telemetry_present"
                ),

            "ai_credits_used":
                record.get("ai_credits_used"),

            **{

                field: record.get(field)

                for field in COUNT_FIELDS

            },

        }

        grouped_usage[
            github_user_id
        ].append(compact_record)

    employees = []

    for github_user_id in sorted(developer_ids):

        employee = _build_employee(

            github_user_id=github_user_id,

            seat=seat_map.get(
                github_user_id
            ),

            rows=grouped_usage.get(
                github_user_id,
                [],
            ),

            identity=identity_map.get(
                github_user_id
            ),

        )

        employees.append(employee)

    employees.sort(

        key=lambda employee: (

            not employee["license_assigned"],

            employee["display_name"].casefold(),

            employee["github_user_id"],

        ),

    )

    departments = _build_departments(
        employees
    )

    summary = _build_summary(

        employees,

        departments,

    )

    return {

        "platform": "GitHub Copilot",

        "period_code": "D28",

        "report_start":
            report_start.isoformat(),

        "report_end":
            report_end.isoformat(),

        "summary": summary,

        "departments": departments,

        "employees": employees,

        "data_quality": {

            "reporting_days":
                REPORTING_DAYS,

            "dates_with_usage_records":
                len(reported_dates),

            "employee_daily_records":
                len(seen_records),

            "identity_mapping_available":
                summary["mapped_employees"] > 0,

            "department_mapping_available":
                summary["mapped_departments"] > 0,

        },

        "source_limitations": [

            (
                "Employee names and departments require "
                "verified organizational identity mappings."
            ),

            (
                "Current license inventory may differ "
                "from the historical reporting population."
            ),

            (
                "Missing usage records do not establish "
                "developer inactivity."
            ),

            (
                "Activity is calculated from reported "
                "interactions, coding activity and AI credits."
            ),

            (
                "AI credit consumption does not directly "
                "represent billed monetary cost."
            ),

            (
                "Aggregated metrics include available "
                "observations only."
            ),

        ],

    }


# ============================================================
# SECTION 13 - Live Employee Data Retrieval
# ============================================================

def get_github_copilot_users(

    *,

    identities: Mapping[
        int,
        VerifiedEmployeeIdentity,
    ] | None = None,

    client: GitHubCopilotUsersClient | None = None,

) -> dict[str, Any]:

    """
    Retrieve and process the latest GitHub Copilot
    employee report.

    Intended for controlled synchronization and
    backend verification.
    """

    github_client = (

        client

        if client is not None

        else GitHubCopilotUsersClient()

    )

    inventory = (
        github_client.get_employee_license_inventory()
    )

    metadata = (
        github_client.get_employee_metrics_metadata()
    )

    return build_github_copilot_users(

        report_start=metadata["report_start"],

        report_end=metadata["report_end"],

        inventory=inventory,

        usage_records=(
            github_client.iter_employee_usage(
                metadata
            )
        ),

        identities=identities,

    )


# ============================================================
# SECTION 14 - Employee Search and Filtering
# ============================================================

def search_github_copilot_users(

    analytics: dict[str, Any],

    *,

    search: str = "",

    department_id: int | None = None,

    activity_status: str | None = None,

    assigned_only: bool = False,

    limit: int = 25,

) -> dict[str, Any]:

    """
    Search an already authorized employee collection.

    This function does not grant access to employee
    data or replace API authorization.
    """

    if not isinstance(search, str):

        raise GitHubUsersError(
            "Invalid employee search."
        )

    if len(search) > MAX_SEARCH_LENGTH:

        raise GitHubUsersError(
            "Employee search is too long."
        )

    if (
        type(limit) is not int
        or not 1 <= limit <= MAX_SEARCH_RESULTS
    ):

        raise GitHubUsersError(
            "Invalid employee result limit."
        )

    if department_id is not None:

        if (
            type(department_id) is not int
            or department_id <= 0
        ):

            raise GitHubUsersError(
                "Invalid department filter."
            )

    if type(assigned_only) is not bool:

        raise GitHubUsersError(
            "Invalid license filter."
        )

    allowed_statuses = (

        STATUS_ACTIVE,

        STATUS_NO_ACTIVITY,

        STATUS_NO_RECORDS,

        STATUS_UNKNOWN,

    )

    if (
        activity_status is not None
        and activity_status not in allowed_statuses
    ):

        raise GitHubUsersError(
            "Invalid activity filter."
        )

    terms = search.strip().casefold().split()

    matches = []

    for employee in analytics["employees"]:

        if (
            department_id is not None
            and employee["department_id"]
            != department_id
        ):

            continue

        if (
            activity_status is not None
            and employee["activity_status"]
            != activity_status
        ):

            continue

        if (
            assigned_only
            and not employee["license_assigned"]
        ):

            continue

        searchable = " ".join([

            employee["github_login"],

            employee["employee_name"] or "",

            employee["department_name"] or "",

        ]).casefold()

        if terms and not all(

            term in searchable

            for term in terms

        ):

            continue

        # Do not include individual daily activity
        # in search results.

        matches.append({

            "github_user_id":
                employee["github_user_id"],

            "github_login":
                employee["github_login"],

            "display_name":
                employee["display_name"],

            "employee_name":
                employee["employee_name"],

            "department_id":
                employee["department_id"],

            "department_name":
                employee["department_name"],

            "license_assigned":
                employee["license_assigned"],

            "activity_status":
                employee["activity_status"],

            "active_days":
                employee["active_days"],

            "last_observed_activity":
                employee["last_observed_activity"],

            "ai_credits_used":
                employee["ai_credits_used"],

        })

    return {

        "total_results": len(matches),

        "returned_results": min(
            limit,
            len(matches),
        ),

        "employees": matches[:limit],

    }


# ============================================================
# SECTION 15 - Individual Developer Profile
# ============================================================

def get_github_copilot_employee_profile(

    analytics: dict[str, Any],

    github_user_id: int,

) -> dict[str, Any] | None:

    """
    Resolve an individual developer from an
    already authorized analytics collection.
    """

    _positive_id(github_user_id)

    for employee in analytics["employees"]:

        if (
            employee["github_user_id"]
            == github_user_id
        ):

            return employee

    return None