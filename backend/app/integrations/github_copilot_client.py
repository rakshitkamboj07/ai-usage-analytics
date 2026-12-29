"""
AI Usage Pulse - GitHub Copilot API Client

Provides:
- Enterprise installation verification
- Authenticated GitHub API requests
- License inventory
- Enterprise 28-day usage metrics
- Secure NDJSON report downloads
- Daily activity trends
- Dashboard overview data
- Authentication token refresh
- Safe response validation

Read-only implementation.
"""

import json

from datetime import date, timedelta

from urllib.parse import quote, urlsplit

import httpx

from app.core.config import settings

from app.integrations.github_auth_client import (
    github_auth_client as auth,
)


# ============================================================
# SECTION 01 - GitHub Copilot Configuration
# ============================================================

GITHUB_API_BASE_URL = "https://api.github.com"

GITHUB_API_VERSION = "2026-03-10"

GITHUB_REPORT_HOST = "copilot-reports.github.com"

MAX_OVERVIEW_REPORT_BYTES = 32 * 1024 * 1024


# ============================================================
# SECTION 02 - Response Errors
# ============================================================

class CopilotDataError(RuntimeError):
    """
    Safe GitHub Copilot data retrieval exception.
    """

    pass


# ============================================================
# SECTION 03 - Numeric Validation
# ============================================================

def count(value):

    if type(value) is int and value >= 0:
        return value

    return None


# ============================================================
# SECTION 04 - GitHub Copilot Client
# ============================================================

class GitHubCopilotClient:

    def __init__(self):

        slug = (
            settings.GITHUB_ENTERPRISE or ""
        ).strip()

        if (
            not slug
            or not settings.GITHUB_COPILOT_ENABLED
        ):

            raise CopilotDataError(
                "GitHub enterprise configuration unavailable."
            )

        installation = auth.installation_info()

        if (
            installation["type"] != "Enterprise"
            or installation["account"] != slug
        ):

            raise CopilotDataError(
                "GitHub enterprise mismatch."
            )

        self.base = (
            GITHUB_API_BASE_URL
            + "/enterprises/"
            + quote(slug, safe="")
        )

        self.timeout = (
            settings.GITHUB_REQUEST_TIMEOUT_SECONDS
        )


    # ========================================================
    # SECTION 05 - Authenticated API Requests
    # ========================================================

    def _get(
        self,
        path: str,
        params=None,
    ):

        for attempt in range(2):

            headers = {
                "Authorization": (
                    "Bearer " + auth.get_access_token()
                ),
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": GITHUB_API_VERSION,
                "User-Agent": "AI-Usage-Pulse",
            }

            try:

                response = httpx.get(
                    self.base + path,
                    headers=headers,
                    params=params,
                    timeout=self.timeout,
                    follow_redirects=False,
                )

                # Renew the installation token once
                # when GitHub rejects authentication.

                if (
                    response.status_code == 401
                    and attempt == 0
                ):

                    auth.invalidate()

                    continue

                # No available reporting data.

                if response.status_code == 204:

                    return None

                if response.status_code != 200:

                    raise CopilotDataError(
                        "GitHub API returned HTTP "
                        f"{response.status_code}."
                    )

                return response.json()

            except (
                httpx.HTTPError,
                ValueError,
            ):

                raise CopilotDataError(
                    "GitHub API request or decoding failed."
                ) from None

        raise CopilotDataError(
            "GitHub authentication failed."
        )


    # ========================================================
    # SECTION 06 - Secure Report Download
    # ========================================================

    def _report(
        self,
        link: str,
    ):

        try:

            url = urlsplit(link)

            if (
                url.scheme != "https"
                or url.hostname != GITHUB_REPORT_HOST
                or url.port not in (None, 443)
                or url.username is not None
                or url.password is not None
                or url.fragment
            ):

                raise CopilotDataError(
                    "Unapproved GitHub report URL."
                )

            # Signed URLs are retrieved independently.
            # Never forward the GitHub installation token.

            with httpx.stream(
                "GET",
                link,
                timeout=self.timeout,
                follow_redirects=False,
            ) as response:

                if response.status_code != 200:

                    raise CopilotDataError(
                        "GitHub report returned HTTP "
                        f"{response.status_code}."
                    )

                content = bytearray()

                for chunk in response.iter_bytes(
                    chunk_size=65536
                ):

                    if (
                        len(content) + len(chunk)
                        > MAX_OVERVIEW_REPORT_BYTES
                    ):

                        raise CopilotDataError(
                            "Overview report exceeds "
                            "the permitted size."
                        )

                    content.extend(chunk)

            # Parse newline-delimited JSON.

            for line in content.splitlines():

                if not line.strip():
                    continue

                row = json.loads(line)

                if not isinstance(row, dict):

                    raise ValueError(
                        "Invalid report record."
                    )

                yield row

        except (
            httpx.HTTPError,
            ValueError,
            TypeError,
        ):

            raise CopilotDataError(
                "Invalid or unavailable metrics report."
            ) from None


    # ========================================================
    # SECTION 07 - License Inventory
    # ========================================================

    def get_license_inventory(self):

        response = self._get(
            "/copilot/billing/seats",
            {
                "page": 1,
                "per_page": 1,
            },
        )

        if not isinstance(response, dict):

            raise CopilotDataError(
                "License inventory unavailable."
            )

        total_seats = count(
            response.get("total_seats")
        )

        if total_seats is None:

            raise CopilotDataError(
                "Invalid GitHub Copilot seat count."
            )

        return {
            "total_seats": total_seats,
        }


    # ========================================================
    # SECTION 08 - Enterprise Metrics Metadata
    # ========================================================

    def get_enterprise_metrics_metadata(self):

        metadata = self._get(
            "/copilot/metrics/reports/"
            "enterprise-28-day/latest"
        )

        if not isinstance(metadata, dict):

            raise CopilotDataError(
                "Enterprise usage report unavailable."
            )

        return metadata


    # ========================================================
    # SECTION 09 - Dashboard Overview
    # ========================================================

    def overview(self) -> dict:

        inventory = self.get_license_inventory()

        metadata = (
            self.get_enterprise_metrics_metadata()
        )

        # ====================================================
        # Validate reporting period
        # ====================================================

        try:

            start = date.fromisoformat(
                metadata["report_start_day"]
            )

            end = date.fromisoformat(
                metadata["report_end_day"]
            )

        except (
            KeyError,
            TypeError,
            ValueError,
        ):

            raise CopilotDataError(
                "Invalid GitHub reporting dates."
            ) from None

        links = metadata.get("download_links")

        if (
            end - start != timedelta(days=27)
            or not isinstance(links, list)
            or not links
            or not all(
                isinstance(link, str)
                for link in links
            )
        ):

            raise CopilotDataError(
                "Invalid 28-day report metadata."
            )

        # ====================================================
        # Verified enterprise metric fields
        # ====================================================

        fields = (
            "daily_active_users",
            "monthly_active_users",

            "monthly_active_chat_users",
            "monthly_active_agent_users",
            "monthly_active_cli_users",

            "daily_active_cli_users",

            "daily_active_copilot_app_users",

            "monthly_active_copilot_app_users",

            "daily_active_copilot_cloud_agent_users",

            "monthly_active_copilot_cloud_agent_users",

            "daily_active_copilot_code_review_users",

            "monthly_active_copilot_code_review_users",

            "missing_client_telemetry_user_count",

            "below_usage_metrics_minimum_user_count",

            "code_generation_activity_count",

            "code_acceptance_activity_count",

            "loc_added_sum",
            "loc_deleted_sum",

            "loc_suggested_to_add_sum",
            "loc_suggested_to_delete_sum",

            "distinct_custom_agent_use_count",

            "distinct_mcp_use_count",

            "distinct_plugin_use_count",

            "distinct_skill_use_count",

            "distinct_slash_cmd_use_count",
        )

        days = {}

        # ====================================================
        # Process enterprise report records
        # ====================================================

        for link in links:

            for row in self._report(link):

                totals = row.get("day_totals")

                if not isinstance(totals, list):

                    raise CopilotDataError(
                        "Missing enterprise day totals."
                    )

                for item in totals:

                    try:

                        day = date.fromisoformat(
                            item["day"]
                        )

                    except (
                        KeyError,
                        TypeError,
                        ValueError,
                    ):

                        raise CopilotDataError(
                            "Invalid daily usage record."
                        ) from None

                    if (
                        not start <= day <= end
                        or day in days
                    ):

                        raise CopilotDataError(
                            "Duplicate or out-of-range "
                            "reporting date."
                        )

                    days[day] = {
                        key: count(item.get(key))
                        for key in fields
                    }

        if not days:

            raise CopilotDataError(
                "No daily observations available."
            )

        # ====================================================
        # SECTION 10 - Continuous Daily Trend
        # ====================================================

        series = []

        for offset in range(28):

            day = start + timedelta(days=offset)

            series.append(
                {
                    "day": day.isoformat(),

                    "observed": day in days,

                    **days.get(
                        day,
                        dict.fromkeys(fields),
                    ),
                }
            )

        # ====================================================
        # SECTION 11 - Reporting Period Totals
        # ====================================================

        def period_total(field: str):

            values = [
                row[field]
                for row in series
            ]

            # Do not silently convert missing data into zero.

            if any(
                value is None
                for value in values
            ):
                return None

            return sum(values)

        totals = {

            "code_generation_activity_count":
                period_total(
                    "code_generation_activity_count"
                ),

            "code_acceptance_activity_count":
                period_total(
                    "code_acceptance_activity_count"
                ),

            "loc_added_sum":
                period_total(
                    "loc_added_sum"
                ),

            "loc_deleted_sum":
                period_total(
                    "loc_deleted_sum"
                ),

            "loc_suggested_to_add_sum":
                period_total(
                    "loc_suggested_to_add_sum"
                ),

            "loc_suggested_to_delete_sum":
                period_total(
                    "loc_suggested_to_delete_sum"
                ),
        }

        # ====================================================
        # SECTION 12 - Final Dashboard Response
        # ====================================================

        return {

            "platform": "GitHub Copilot",

            "current_assigned_seats":
                inventory["total_seats"],

            "report_start":
                start.isoformat(),

            "report_end":
                end.isoformat(),

            "reporting_days": 28,

            "observed_days":
                len(days),

            "latest":
                series[-1],

            "period_totals":
                totals,

            "trend":
                series,

        }