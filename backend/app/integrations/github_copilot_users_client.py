"""
GitHub Copilot Employee Usage Client.

Retrieves:

- Enterprise Copilot license assignments
- Individual developer usage records
- Daily developer activity
- Coding activity
- AI credit consumption
- IDE, language and feature metrics

Authentication, request handling and report downloads
reuse the existing GitHub Copilot client.

Employee identities are never inferred from usernames.
"""

from datetime import date, timedelta
from math import isfinite
from typing import Any, Iterator

from app.integrations.github_copilot_client import (
    CopilotDataError,
    GitHubCopilotClient,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================

PAGE_SIZE = 100

MAX_PAGES = 1_000

MAX_REPORT_FILES = 100

MAX_USAGE_RECORDS = 2_800_000

REPORTING_DAYS = 28


# ============================================================
# SECTION 02 - Validation Helpers
# ============================================================

def _positive_integer(
    value: Any,
    field: str,
) -> int:

    if (
        type(value) is not int
        or value <= 0
    ):

        raise CopilotDataError(
            f"Invalid {field}."
        )

    return value


def _optional_count(
    value: Any,
    field: str,
) -> int | None:

    if value is None:
        return None

    if (
        type(value) is not int
        or value < 0
    ):

        raise CopilotDataError(
            f"Invalid {field}."
        )

    return value


def _optional_number(
    value: Any,
    field: str,
) -> float | None:

    if value is None:
        return None

    if type(value) not in (int, float):

        raise CopilotDataError(
            f"Invalid {field}."
        )

    try:

        result = float(value)

    except (ValueError, OverflowError):

        raise CopilotDataError(
            f"Invalid {field}."
        ) from None

    if (
        not isfinite(result)
        or result < 0
    ):

        raise CopilotDataError(
            f"Invalid {field}."
        )

    return result


def _required_text(
    value: Any,
    field: str,
) -> str:

    if (
        not isinstance(value, str)
        or not value.strip()
        or len(value) > 255
    ):

        raise CopilotDataError(
            f"Invalid {field}."
        )

    return value.strip()


def _optional_text(
    value: Any,
    field: str,
) -> str | None:

    if value is None:
        return None

    return _required_text(
        value,
        field,
    )


def _parse_date(
    value: Any,
    field: str,
) -> date:

    try:

        if not isinstance(value, str):
            raise ValueError

        parsed = date.fromisoformat(value)

        if parsed.isoformat() != value:
            raise ValueError

        return parsed

    except (TypeError, ValueError):

        raise CopilotDataError(
            f"Invalid {field}."
        ) from None


def _optional_boolean(
    value: Any,
    field: str,
) -> bool | None:

    if value is None:
        return None

    if type(value) is not bool:

        raise CopilotDataError(
            f"Invalid {field}."
        )

    return value


def _metric_list(
    value: Any,
    field: str,
) -> list[dict[str, Any]] | None:

    if value is None:
        return None

    if (
        not isinstance(value, list)
        or not all(
            isinstance(item, dict)
            for item in value
        )
    ):

        raise CopilotDataError(
            f"Invalid {field}."
        )

    return value


# ============================================================
# SECTION 03 - GitHub Copilot Users Client
# ============================================================

class GitHubCopilotUsersClient(
    GitHubCopilotClient
):

    """
    Employee-level GitHub Copilot integration.

    Reuses existing:

    - GitHub App authentication
    - Installation token caching
    - Enterprise configuration
    - HTTP request handling
    - Secure report downloads
    """

    # ========================================================
    # SECTION 04 - Individual License Assignments
    # ========================================================

    def get_employee_license_inventory(
        self,
    ) -> dict[str, Any]:

        seats: list[dict[str, Any]] = []

        expected_total: int | None = None

        seen_users: set[int] = set()

        for page in range(
            1,
            MAX_PAGES + 1,
        ):

            response = self._get(

                "/copilot/billing/seats",

                {
                    "page": page,
                    "per_page": PAGE_SIZE,
                },

            )

            if not isinstance(response, dict):

                raise CopilotDataError(
                    "Employee license inventory unavailable."
                )

            total = response.get("total_seats")

            if (
                type(total) is not int
                or total < 0
            ):

                raise CopilotDataError(
                    "Invalid employee license total."
                )

            if expected_total is None:

                expected_total = total

            elif total != expected_total:

                raise CopilotDataError(
                    "License inventory changed during retrieval."
                )

            current_seats = response.get("seats")

            if not isinstance(current_seats, list):

                raise CopilotDataError(
                    "Invalid employee license collection."
                )

            if len(current_seats) > PAGE_SIZE:

                raise CopilotDataError(
                    "Unexpected license page size."
                )

            for seat in current_seats:

                normalized = self._normalize_seat(
                    seat
                )

                user_id = normalized["github_user_id"]

                if user_id in seen_users:

                    raise CopilotDataError(
                        "Duplicate GitHub license assignment."
                    )

                seen_users.add(user_id)

                seats.append(normalized)

            if len(seats) > expected_total:

                raise CopilotDataError(
                    "License inventory exceeds reported total."
                )

            if len(seats) == expected_total:

                return {

                    "total_seats": expected_total,

                    "retrieved_seats": len(seats),

                    "seats": seats,

                }

            if not current_seats:

                raise CopilotDataError(
                    "Incomplete employee license inventory."
                )

        raise CopilotDataError(
            "Employee license pagination limit exceeded."
        )

    # ========================================================
    # SECTION 05 - License Normalization
    # ========================================================

    @staticmethod
    def _normalize_seat(
        seat: Any,
    ) -> dict[str, Any]:

        if not isinstance(seat, dict):

            raise CopilotDataError(
                "Invalid employee license record."
            )

        assignee = seat.get("assignee")

        if not isinstance(assignee, dict):

            raise CopilotDataError(
                "Invalid license assignee."
            )

        assigning_team = seat.get(
            "assigning_team"
        )

        team_id = None

        team_name = None

        if assigning_team is not None:

            if not isinstance(assigning_team, dict):

                raise CopilotDataError(
                    "Invalid assigning team."
                )

            if assigning_team.get("id") is not None:

                team_id = _positive_integer(
                    assigning_team.get("id"),
                    "assigning team ID",
                )

            team_name = _optional_text(
                assigning_team.get("name"),
                "assigning team name",
            )

        return {

            "github_user_id": _positive_integer(
                assignee.get("id"),
                "GitHub user ID",
            ),

            "github_login": _required_text(
                assignee.get("login"),
                "GitHub login",
            ),

            "account_type": _optional_text(
                assignee.get("type"),
                "account type",
            ),

            "license_created_at": _optional_text(
                seat.get("created_at"),
                "license creation timestamp",
            ),

            "license_updated_at": _optional_text(
                seat.get("updated_at"),
                "license update timestamp",
            ),

            "last_activity_at": _optional_text(
                seat.get("last_activity_at"),
                "last activity timestamp",
            ),

            "last_activity_editor": _optional_text(
                seat.get("last_activity_editor"),
                "last activity editor",
            ),

            "pending_cancellation_date": _optional_text(
                seat.get("pending_cancellation_date"),
                "pending cancellation date",
            ),

            "plan_type": _optional_text(
                seat.get("plan_type"),
                "license plan",
            ),

            "assigning_team_id": team_id,

            "assigning_team_name": team_name,

        }

    # ========================================================
    # SECTION 06 - Employee Usage Report Metadata
    # ========================================================

    def get_employee_metrics_metadata(
        self,
    ) -> dict[str, Any]:

        metadata = self._get(

            "/copilot/metrics/reports/"
            "users-28-day/latest"

        )

        if not isinstance(metadata, dict):

            raise CopilotDataError(
                "Employee usage report unavailable."
            )

        start = _parse_date(
            metadata.get("report_start_day"),
            "employee report start date",
        )

        end = _parse_date(
            metadata.get("report_end_day"),
            "employee report end date",
        )

        if (
            end - start
            != timedelta(
                days=REPORTING_DAYS - 1
            )
        ):

            raise CopilotDataError(
                "Unexpected employee reporting period."
            )

        links = metadata.get(
            "download_links"
        )

        if (
            not isinstance(links, list)
            or not links
            or len(links) > MAX_REPORT_FILES
            or not all(
                isinstance(link, str)
                and bool(link.strip())
                for link in links
            )
        ):

            raise CopilotDataError(
                "Invalid employee report download metadata."
            )

        if len(set(links)) != len(links):

            raise CopilotDataError(
                "Duplicate employee report download links."
            )

        return {

            "report_start": start,

            "report_end": end,

            "download_links": links,

        }

    # ========================================================
    # SECTION 07 - Employee Daily Usage Normalization
    # ========================================================

    @staticmethod
    def _normalize_usage(
        record: Any,
        report_start: date,
        report_end: date,
    ) -> dict[str, Any]:

        if not isinstance(record, dict):

            raise CopilotDataError(
                "Invalid employee usage record."
            )

        usage_date = _parse_date(
            record.get("day"),
            "employee activity date",
        )

        if not (
            report_start <= usage_date <= report_end
        ):

            raise CopilotDataError(
                "Employee activity outside reporting period."
            )

        if record.get("report_start_day") is not None:

            if _parse_date(
                record["report_start_day"],
                "record report start",
            ) != report_start:

                raise CopilotDataError(
                    "Employee report start mismatch."
                )

        if record.get("report_end_day") is not None:

            if _parse_date(
                record["report_end_day"],
                "record report end",
            ) != report_end:

                raise CopilotDataError(
                    "Employee report end mismatch."
                )

        return {

            # GitHub identity

            "github_user_id": _positive_integer(
                record.get("user_id"),
                "GitHub usage user ID",
            ),

            "github_login": _required_text(
                record.get("user_login"),
                "GitHub usage login",
            ),

            "enterprise_id": _required_text(
                record.get("enterprise_id"),
                "enterprise ID",
            ),

            "usage_date": usage_date,

            # Telemetry

            "client_telemetry_present": _optional_boolean(
                record.get(
                    "client_telemetry_present"
                ),
                "client telemetry",
            ),

            # Interaction metrics

            "user_initiated_interaction_count":
                _optional_count(

                    record.get(
                        "user_initiated_interaction_count"
                    ),

                    "user interactions",

                ),

            # Coding activity

            "code_generation_activity_count":
                _optional_count(

                    record.get(
                        "code_generation_activity_count"
                    ),

                    "code generation activities",

                ),

            "code_acceptance_activity_count":
                _optional_count(

                    record.get(
                        "code_acceptance_activity_count"
                    ),

                    "code acceptance activities",

                ),

            # Lines of code

            "lines_added": _optional_count(
                record.get("loc_added_sum"),
                "lines added",
            ),

            "lines_deleted": _optional_count(
                record.get("loc_deleted_sum"),
                "lines deleted",
            ),

            "suggested_lines_to_add": _optional_count(
                record.get(
                    "loc_suggested_to_add_sum"
                ),
                "suggested line additions",
            ),

            "suggested_lines_to_delete": _optional_count(
                record.get(
                    "loc_suggested_to_delete_sum"
                ),
                "suggested line deletions",
            ),

            # AI credit consumption

            "ai_credits_used": _optional_number(
                record.get("ai_credits_used"),
                "AI credits",
            ),

            # Advanced feature usage

            "distinct_custom_agent_use_count":
                _optional_count(

                    record.get(
                        "distinct_custom_agent_use_count"
                    ),

                    "custom agent usage",

                ),

            "distinct_mcp_use_count":
                _optional_count(

                    record.get(
                        "distinct_mcp_use_count"
                    ),

                    "MCP usage",

                ),

            "distinct_plugin_use_count":
                _optional_count(

                    record.get(
                        "distinct_plugin_use_count"
                    ),

                    "plugin usage",

                ),

            "distinct_skill_use_count":
                _optional_count(

                    record.get(
                        "distinct_skill_use_count"
                    ),

                    "skill usage",

                ),

            # Detailed usage breakdowns

            "feature_usage": _metric_list(
                record.get("totals_by_feature"),
                "feature usage",
            ),

            "ide_usage": _metric_list(
                record.get("totals_by_ide"),
                "IDE usage",
            ),

            "language_feature_usage": _metric_list(
                record.get(
                    "totals_by_language_feature"
                ),
                "language feature usage",
            ),

            "model_feature_usage": _metric_list(
                record.get(
                    "totals_by_model_feature"
                ),
                "model feature usage",
            ),

            "client_usage": _metric_list(
                record.get("totals_by_client"),
                "client usage",
            ),

        }

    # ========================================================
    # SECTION 08 - Stream Employee Usage Records
    # ========================================================

    def iter_employee_usage(
        self,
        metadata: dict[str, Any],
    ) -> Iterator[dict[str, Any]]:

        report_start = metadata["report_start"]

        report_end = metadata["report_end"]

        links = metadata["download_links"]

        seen_records: set[
            tuple[int, date]
        ] = set()

        enterprise_id: str | None = None

        record_count = 0

        for link in links:

            for record in self._report(link):

                normalized = self._normalize_usage(

                    record,

                    report_start,

                    report_end,

                )

                current_enterprise = normalized[
                    "enterprise_id"
                ]

                if enterprise_id is None:

                    enterprise_id = current_enterprise

                elif current_enterprise != enterprise_id:

                    raise CopilotDataError(
                        "Mixed enterprise usage records."
                    )

                key = (

                    normalized["github_user_id"],

                    normalized["usage_date"],

                )

                if key in seen_records:

                    raise CopilotDataError(
                        "Duplicate employee daily usage."
                    )

                seen_records.add(key)

                record_count += 1

                if record_count > MAX_USAGE_RECORDS:

                    raise CopilotDataError(
                        "Employee usage record limit exceeded."
                    )

                yield normalized

    # ========================================================
    # SECTION 09 - Employee Report Verification
    # ========================================================

    def verify_employee_data(
        self,
    ) -> dict[str, Any]:

        inventory = (
            self.get_employee_license_inventory()
        )

        metadata = (
            self.get_employee_metrics_metadata()
        )

        licensed_ids = {

            seat["github_user_id"]

            for seat in inventory["seats"]

        }

        reported_ids: set[int] = set()

        reporting_dates: set[date] = set()

        usage_records = 0

        total_credits = 0.0

        credit_records = 0

        total_generation = 0

        generation_records = 0

        total_acceptance = 0

        acceptance_records = 0

        has_ide_data = False

        has_feature_data = False

        has_language_data = False

        has_model_data = False

        for record in self.iter_employee_usage(
            metadata
        ):

            usage_records += 1

            reported_ids.add(
                record["github_user_id"]
            )

            reporting_dates.add(
                record["usage_date"]
            )

            credits = record["ai_credits_used"]

            if credits is not None:

                total_credits += credits

                credit_records += 1

            generation = record[
                "code_generation_activity_count"
            ]

            if generation is not None:

                total_generation += generation

                generation_records += 1

            acceptance = record[
                "code_acceptance_activity_count"
            ]

            if acceptance is not None:

                total_acceptance += acceptance

                acceptance_records += 1

            has_ide_data = (
                has_ide_data
                or bool(record["ide_usage"])
            )

            has_feature_data = (
                has_feature_data
                or bool(record["feature_usage"])
            )

            has_language_data = (
                has_language_data
                or bool(
                    record["language_feature_usage"]
                )
            )

            has_model_data = (
                has_model_data
                or bool(
                    record["model_feature_usage"]
                )
            )

        return {

            "report_start":
                metadata["report_start"].isoformat(),

            "report_end":
                metadata["report_end"].isoformat(),

            "assigned_licenses":
                inventory["total_seats"],

            "retrieved_license_records":
                inventory["retrieved_seats"],

            "employee_daily_records":
                usage_records,

            "distinct_reported_developers":
                len(reported_ids),

            "assigned_users_with_usage_records":
                len(
                    licensed_ids & reported_ids
                ),

            "assigned_users_without_usage_records":
                len(
                    licensed_ids - reported_ids
                ),

            "reported_users_without_current_seat":
                len(
                    reported_ids - licensed_ids
                ),

            "dates_with_usage_records":
                len(reporting_dates),

            "reported_ai_credits":
                round(total_credits, 6)
                if credit_records
                else None,

            "records_with_credit_data":
                credit_records,

            "code_generation_activities":
                total_generation
                if generation_records
                else None,

            "code_acceptance_activities":
                total_acceptance
                if acceptance_records
                else None,

            "ide_data_available":
                has_ide_data,

            "feature_data_available":
                has_feature_data,

            "language_data_available":
                has_language_data,

            "model_data_available":
                has_model_data,

        }