
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.integrations.copilot_trend_client import CopilotTrendClient


_PERIOD_CODE = "D90"
_PERIOD_DAYS = 90

_MAX_INTEGER = 2_147_483_647
_MAX_BIG_INTEGER = 9_223_372_036_854_775_807


_ACTIVITY_COLUMNS = {
    "teams_active_users": (
        "Microsoft Teams Enabled Users",
        "Microsoft Teams Active Users",
    ),
    "word_active_users": (
        "Word Enabled Users",
        "Word Active Users",
    ),
    "excel_active_users": (
        "Excel Enabled Users",
        "Excel Active Users",
    ),
    "powerpoint_active_users": (
        "PowerPoint Enabled Users",
        "PowerPoint Active Users",
    ),
    "outlook_active_users": (
        "Outlook Enabled Users",
        "Outlook Active Users",
    ),
    "onenote_active_users": (
        "OneNote Enabled Users",
        "OneNote Active Users",
    ),
    "loop_active_users": (
        "Loop Enabled Users",
        "Loop Active Users",
    ),
    "edge_active_users": (
        "Edge Enabled Users",
        "Edge Active Users",
    ),
    "microsoft_365_app_active_users": (
        "Microsoft 365 App Enabled Users",
        "Microsoft 365 App Active Users",
    ),
    "copilot_chat_active_users": (
        "Copilot Chat Enabled Users",
        "Copilot Chat Active Users",
    ),
    "copilot_chat_work_active_users": (
        "Copilot Chat Work Enabled Users",
        "Copilot Chat Work Active Users",
    ),
    "copilot_chat_web_active_users": (
        "Copilot Chat Web Enabled Users",
        "Copilot Chat Web Active Users",
    ),
}


class CopilotTrendSyncError(ValueError):
    """Historical Copilot synchronization failure."""


@dataclass(frozen=True, slots=True)
class CopilotTrendSyncResult:

    period_code: str
    report_refresh_date: date
    period_start: date
    period_end: date
    records_processed: int
    records_persisted: int


def _minimum_group_size() -> int:

    minimum = settings.PRIVACY_MIN_GROUP_SIZE

    if type(minimum) is not int or minimum < 10:
        raise CopilotTrendSyncError(
            "Invalid privacy minimum group size."
        )

    return minimum


def _historical_exact_counts_allowed() -> bool:
    """
    Allow approved exact organization-level historical
    enabled-user and active-user counts.

    This exception does not apply to department,
    employee or application-level activity.
    """

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_RETENTION_APPROVED,
        settings.PRIVACY_HISTORICAL_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_EXACT_COUNTS_APPROVED,
    )

    return all(
        control is True
        for control in required_controls
    )


def _parse_required_date(
    value: Any,
    field: str,
) -> date:

    if not isinstance(value, str):
        raise CopilotTrendSyncError(
            f"Invalid date for {field}."
        )

    normalized = value.strip()

    if not normalized:
        raise CopilotTrendSyncError(
            f"Missing date for {field}."
        )

    for date_format in (
        "%Y-%m-%d",
        "%m/%d/%Y",
        "%m/%d/%y",
    ):
        try:
            return datetime.strptime(
                normalized,
                date_format,
            ).date()

        except ValueError:
            continue

    raise CopilotTrendSyncError(
        f"Invalid date for {field}."
    )


def _parse_optional_count(
    row: dict[str, str],
    field: str,
    maximum: int = _MAX_INTEGER,
) -> int | None:

    if field not in row:
        raise CopilotTrendSyncError(
            f"Missing report column: {field}."
        )

    value = row[field]

    if not isinstance(value, str):
        raise CopilotTrendSyncError(
            f"Invalid metric type for {field}."
        )

    normalized = value.strip()

    if not normalized:
        return None

    if (
        not normalized.isascii()
        or not normalized.isdecimal()
        or len(normalized) > 19
    ):
        raise CopilotTrendSyncError(
            f"Invalid numeric metric for {field}."
        )

    result = int(normalized)

    if result > maximum:
        raise CopilotTrendSyncError(
            f"Metric exceeds supported range: {field}."
        )

    return result


def _protect_population(
    population: int | None,
    minimum: int,
) -> int | None:

    if population is None:
        return None

    if population < minimum:
        return None

    return population


def _protect_active_count(
    active: int | None,
    enabled: int | None,
    minimum: int,
) -> int | None:

    if active is None or enabled is None:
        return None

    if active > enabled:
        raise CopilotTrendSyncError(
            "Active count exceeds enabled population."
        )

    if enabled < minimum:
        return None

    if 0 < active < minimum:
        return None

    if 0 < enabled - active < minimum:
        return None

    return active


def _prepare_organization_counts(
    enabled: int | None,
    active: int | None,
    minimum: int,
) -> tuple[int | None, int | None]:
    """
    Prepare organization-level historical counts.

    Exact counts are retained only under the approved
    historical reporting exception.

    Missing values are never estimated.
    """

    for value in (enabled, active):

        if value is None:
            continue

        if (
            type(value) is not int
            or value < 0
            or value > _MAX_INTEGER
        ):
            raise CopilotTrendSyncError(
                "Invalid organization-level historical count."
            )

    if (
        active is not None
        and enabled is not None
        and active > enabled
    ):
        raise CopilotTrendSyncError(
            "Active count exceeds enabled population."
        )

    if _historical_exact_counts_allowed():

        if enabled is None:
            return None, None

        return enabled, active

    return (
        _protect_population(enabled, minimum),
        _protect_active_count(
            active,
            enabled,
            minimum,
        ),
    )


def _historical_prompt_persistence_allowed() -> bool:

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_RETENTION_APPROVED,
        settings.PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED,
    )

    return all(
        control is True
        for control in required_controls
    )


def _historical_prompt_independent_release_allowed() -> bool:
    """
    Allow independently approved organization-level
    historical prompt totals.

    Contributor dominance cannot independently
    be verified from this aggregate source.
    """

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_RETENTION_APPROVED,
        settings.PRIVACY_HISTORICAL_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED,
    )

    return all(
        control is True
        for control in required_controls
    )


def _protect_historical_prompts(
    prompts: int | None,
    protected_active: int | None,
    minimum: int,
) -> int | None:

    if not _historical_prompt_persistence_allowed():
        return None

    if prompts is None:
        return None

    if (
        type(prompts) is not int
        or prompts < 0
        or prompts > _MAX_BIG_INTEGER
    ):
        raise CopilotTrendSyncError(
            "Invalid historical prompt count."
        )

    if _historical_prompt_independent_release_allowed():
        return prompts

    if protected_active is None:
        return None

    if protected_active < minimum:
        return None

    return prompts


def prepare_copilot_trend_records(
    rows: list[dict[str, str]],
) -> list[dict[str, Any]]:
    """
    Validate and prepare organization-level
    historical records without database writes.

    Exact historical counts and independent prompt
    totals require their respective approvals.

    Application-level privacy protections remain
    unchanged.
    """

    minimum = _minimum_group_size()

    if (
        not isinstance(rows, list)
        or len(rows) != _PERIOD_DAYS
    ):
        raise CopilotTrendSyncError(
            "Expected exactly 90 historical records."
        )

    today = datetime.now(timezone.utc).date()

    report_dates: set[date] = set()
    refresh_dates: set[date] = set()

    prepared: list[dict[str, Any]] = []

    for row in rows:

        if not isinstance(row, dict):
            raise CopilotTrendSyncError(
                "Invalid historical report record."
            )

        report_date = _parse_required_date(
            row.get("Report Date"),
            "Report Date",
        )

        refresh_date = _parse_required_date(
            row.get("Report Refresh Date"),
            "Report Refresh Date",
        )

        if (
            refresh_date > today
            or report_date > refresh_date
        ):
            raise CopilotTrendSyncError(
                "Invalid historical reporting window."
            )

        if report_date in report_dates:
            raise CopilotTrendSyncError(
                "Duplicate historical reporting date."
            )

        report_dates.add(report_date)
        refresh_dates.add(refresh_date)

        period = _parse_optional_count(
            row,
            "Report Period",
        )

        if period != _PERIOD_DAYS:
            raise CopilotTrendSyncError(
                "Unexpected historical report period."
            )

        enabled = _parse_optional_count(
            row,
            "Any App Enabled Users",
        )

        active = _parse_optional_count(
            row,
            "Any App Active Users",
        )

        # Approved organization-level historical
        # counts are prepared independently.
        prepared_enabled, prepared_active = (
            _prepare_organization_counts(
                enabled,
                active,
                minimum,
            )
        )

        # Preserve the original protected population
        # for application-level and default prompt
        # privacy decisions.
        protected_active = _protect_active_count(
            active,
            enabled,
            minimum,
        )

        prompts = _parse_optional_count(
            row,
            "Prompts Submitted",
            maximum=_MAX_BIG_INTEGER,
        )

        protected_prompts = _protect_historical_prompts(
            prompts=prompts,
            protected_active=protected_active,
            minimum=minimum,
        )

        values = {
            "period_code": _PERIOD_CODE,
            "report_date": report_date,
            "report_refresh_date": refresh_date,
            "enabled_users": prepared_enabled,
            "active_users": prepared_active,
            "prompts_submitted": protected_prompts,
        }

        # Application-level privacy is unchanged.
        for field, columns in _ACTIVITY_COLUMNS.items():

            enabled_column, active_column = columns

            app_enabled = _parse_optional_count(
                row,
                enabled_column,
            )

            app_active = _parse_optional_count(
                row,
                active_column,
            )

            protected_app_active = _protect_active_count(
                app_active,
                app_enabled,
                minimum,
            )

            if (
                protected_active is None
                or protected_active < minimum
            ):
                protected_app_active = None

            if protected_app_active is not None:

                if protected_app_active > protected_active:
                    raise CopilotTrendSyncError(
                        "Application activity exceeds "
                        "overall active population."
                    )

                residual = (
                    protected_active
                    - protected_app_active
                )

                if 0 < residual < minimum:
                    protected_app_active = None

            values[field] = protected_app_active

        prepared.append(values)

    if len(refresh_dates) != 1:
        raise CopilotTrendSyncError(
            "Inconsistent historical refresh dates."
        )

    ordered_dates = sorted(report_dates)

    expected_dates = [
        ordered_dates[0] + timedelta(days=index)
        for index in range(_PERIOD_DAYS)
    ]

    if ordered_dates != expected_dates:
        raise CopilotTrendSyncError(
            "Historical reporting dates contain gaps."
        )

    prepared.sort(
        key=lambda record: record["report_date"]
    )

    return prepared


def _validate_sync_execution(
    db: Session,
    persist: bool,
) -> None:

    if type(persist) is not bool:
        raise CopilotTrendSyncError(
            "Invalid historical synchronization mode."
        )

    if settings.ENVIRONMENT != "development":
        raise CopilotTrendSyncError(
            "Development environment required."
        )

    if settings.GRAPH_SYNC_LIVE_ENABLED is not True:
        raise CopilotTrendSyncError(
            "Live Graph access is disabled."
        )

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):
        raise CopilotTrendSyncError(
            "Live analytics access is not approved."
        )

    if not persist:
        return

    required_controls = (
        settings.GRAPH_HISTORICAL_SYNC_ENABLED,
        settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_RETENTION_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):
        raise CopilotTrendSyncError(
            "Historical persistence is not yet approved."
        )

    from app.services.copilot_trend_persistence import (
        _require_transaction,
        _require_sync_lock,
    )

    _require_transaction(db)
    _require_sync_lock(db)


def sync_copilot_usage_trend(
    db: Session,
    client: CopilotTrendClient,
    *,
    persist: bool = False,
) -> CopilotTrendSyncResult:
    """
    Retrieve and validate historical Copilot data.

    Validation-only mode is the default.

    Persistence requires explicit approval,
    PostgreSQL transaction ownership and the
    existing Graph synchronization lock.

    This service never commits independently.
    """

    _validate_sync_execution(
        db,
        persist,
    )

    rows = client.get_copilot_usage_trend(
        _PERIOD_CODE
    )

    prepared = prepare_copilot_trend_records(
        rows
    )

    records_persisted = 0

    if persist:

        from app.services.copilot_trend_persistence import (
            persist_copilot_trend,
        )

        records_persisted = persist_copilot_trend(
            db,
            rows,
        )

        if records_persisted != _PERIOD_DAYS:
            raise CopilotTrendSyncError(
                "Historical persistence verification failed."
            )

    return CopilotTrendSyncResult(
        period_code=_PERIOD_CODE,
        report_refresh_date=(
            prepared[0]["report_refresh_date"]
        ),
        period_start=prepared[0]["report_date"],
        period_end=prepared[-1]["report_date"],
        records_processed=len(prepared),
        records_persisted=records_persisted,
    )
