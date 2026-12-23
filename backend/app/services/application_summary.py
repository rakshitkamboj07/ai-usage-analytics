from datetime import date
from typing import Any


# =========================================================
# Microsoft Graph Application Summary Column Mapping
# =========================================================

SUMMARY_APPLICATION_COLUMNS = {
    "copilot_chat": "Copilot Chat Active Users",
    "copilot_chat_work": "Copilot Chat Work Active Users",
    "edge_copilot": "Edge Active Users",
}


SUMMARY_APPLICATION_ENABLED_COLUMNS = {
    "copilot_chat": "Copilot Chat Enabled Users",
    "copilot_chat_work": "Copilot Chat Work Enabled Users",
    "edge_copilot": "Edge Enabled Users",
}


# =========================================================
# Numeric Count Validation
# =========================================================

def _parse_count(value: Any) -> int | None:

    if value is None or isinstance(value, bool):
        return None

    normalized = str(value).strip()

    if not normalized.isascii():
        return None

    if not normalized.isdecimal():
        return None

    return int(normalized)


# =========================================================
# Application Summary Validation
# =========================================================

def validate_application_summary(
    rows: list[dict[str, Any]],
    *,
    refresh_date: date,
    reported_users: int,
    overall_active_users: int | None,
    minimum_group_size: int,
) -> dict[str, int | None]:

    result: dict[str, int | None] = {
        application: None
        for application in SUMMARY_APPLICATION_COLUMNS
    }

    # -----------------------------------------------------
    # Validate Privacy Threshold
    # -----------------------------------------------------

    if (
        type(minimum_group_size) is not int
        or minimum_group_size < 10
    ):
        raise ValueError(
            "Invalid application summary privacy threshold."
        )

    # -----------------------------------------------------
    # Validate Report Structure
    # -----------------------------------------------------

    if len(rows) != 1:
        return result

    row = rows[0]

    if not isinstance(row, dict):
        return result

    # -----------------------------------------------------
    # Validate Database Population
    # -----------------------------------------------------

    if type(reported_users) is not int:
        return result

    if type(overall_active_users) is not int:
        return result

    if not (
        minimum_group_size
        <= overall_active_users
        <= reported_users
    ):
        return result

    # -----------------------------------------------------
    # Validate Report Refresh Date
    # -----------------------------------------------------

    report_refresh_date = str(
        row.get("Report Refresh Date", "")
    ).strip()

    if report_refresh_date != refresh_date.isoformat():
        return result

    # -----------------------------------------------------
    # Validate Reporting Period
    # -----------------------------------------------------

    report_period = str(
        row.get("Report Period", "")
    ).strip()

    if report_period != "90":
        return result

    # -----------------------------------------------------
    # Validate Summary API Organization Population
    # -----------------------------------------------------

    summary_enabled = _parse_count(
        row.get("Any App Enabled Users")
    )

    summary_active = _parse_count(
        row.get("Any App Active Users")
    )

    if summary_enabled is None:
        return result

    if summary_active is None:
        return result

    if not (
        minimum_group_size
        <= summary_active
        <= summary_enabled
    ):
        return result

    # Matching counts alone do not establish that
    # the two API populations are identical.

    if summary_enabled != reported_users:
        return result

    if summary_active != overall_active_users:
        return result

    # -----------------------------------------------------
    # Validate Individual Application Populations
    # -----------------------------------------------------

    for application, active_column in (
        SUMMARY_APPLICATION_COLUMNS.items()
    ):

        enabled_column = (
            SUMMARY_APPLICATION_ENABLED_COLUMNS[
                application
            ]
        )

        application_enabled = _parse_count(
            row.get(enabled_column)
        )

        application_active = _parse_count(
            row.get(active_column)
        )

        # Missing or invalid API values.

        if application_enabled is None:
            continue

        if application_active is None:
            continue

        # Application active users cannot exceed
        # application enabled users.

        if not (
            0 <= application_active <= application_enabled
        ):
            continue

        # Application population cannot exceed
        # the organization summary population.

        if application_enabled > summary_enabled:
            continue

        if application_active > summary_active:
            continue

        # Minimum active group protection.

        if application_active < minimum_group_size:
            continue

        # Application complementary population
        # protection.

        if (
            application_enabled - application_active
            < minimum_group_size
        ):
            continue

        # Organization enabled population protection.

        if (
            summary_enabled - application_active
            < minimum_group_size
        ):
            continue

        # Organization active population protection.

        if (
            summary_active - application_active
            < minimum_group_size
        ):
            continue

        # Existing detail population protection.

        if (
            reported_users - application_active
            < minimum_group_size
        ):
            continue

        if (
            overall_active_users - application_active
            < minimum_group_size
        ):
            continue

        # Individually validated application count.
        # Combined disclosure checks are required
        # before persistence or dashboard release.

        result[application] = application_active

    return result