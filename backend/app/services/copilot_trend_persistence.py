
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import delete, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import CopilotUsageTrend

from app.services.copilot_trend_sync import (
    prepare_copilot_trend_records,
    CopilotTrendSyncError,
    _historical_exact_counts_allowed,
    _historical_prompt_persistence_allowed,
    _historical_prompt_independent_release_allowed,
    _minimum_group_size,
)


_PERIOD_CODE = "D90"
_EXPECTED_RECORDS = 90

_MAX_INTEGER = 2_147_483_647
_MAX_BIG_INTEGER = 9_223_372_036_854_775_807

_GRAPH_SYNC_LOCK_ID = 7241938501

_COUNT_FIELDS = (
    "enabled_users",
    "active_users",
    "teams_active_users",
    "word_active_users",
    "excel_active_users",
    "powerpoint_active_users",
    "outlook_active_users",
    "onenote_active_users",
    "loop_active_users",
    "edge_active_users",
    "microsoft_365_app_active_users",
    "copilot_chat_active_users",
    "copilot_chat_work_active_users",
    "copilot_chat_web_active_users",
)

_EXPECTED_FIELDS = frozenset({
    "period_code",
    "report_date",
    "report_refresh_date",
    "prompts_submitted",
    *_COUNT_FIELDS,
})


def _require_persistence_approval() -> None:
    """
    Require all historical persistence controls.
    """

    required_controls = (
        settings.GRAPH_SYNC_LIVE_ENABLED,
        settings.GRAPH_HISTORICAL_SYNC_ENABLED,
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_HISTORICAL_PERSISTENCE_APPROVED,
        settings.PRIVACY_HISTORICAL_RETENTION_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):
        raise CopilotTrendSyncError(
            "Live historical persistence is not yet approved."
        )


def _require_transaction(db: Session) -> None:

    if not db.in_transaction():
        raise CopilotTrendSyncError(
            "An active database transaction is required."
        )

    if db.get_bind().dialect.name != "postgresql":
        raise CopilotTrendSyncError(
            "Historical persistence requires PostgreSQL."
        )


def _require_sync_lock(db: Session) -> None:
    """
    Verify that the current PostgreSQL connection
    holds the existing Graph synchronization lock.
    """

    lock_high = _GRAPH_SYNC_LOCK_ID >> 32
    lock_low = _GRAPH_SYNC_LOCK_ID & 0xFFFFFFFF

    lock_held = db.scalar(
        text(
            """
            SELECT EXISTS (
                SELECT 1
                FROM pg_catalog.pg_locks
                WHERE locktype = 'advisory'
                  AND pid = pg_backend_pid()
                  AND granted = TRUE
                  AND mode = 'ExclusiveLock'
                  AND classid = CAST(:lock_high AS oid)
                  AND objid = CAST(:lock_low AS oid)
                  AND objsubid = 1
                  AND database = (
                      SELECT oid
                      FROM pg_catalog.pg_database
                      WHERE datname = current_database()
                  )
            )
            """
        ),
        {
            "lock_high": lock_high,
            "lock_low": lock_low,
        },
    )

    if lock_held is not True:
        raise CopilotTrendSyncError(
            "The Graph synchronization lock is required."
        )


def _validate_organization_counts(
    record: dict[str, Any],
    minimum: int,
) -> None:
    """
    Validate organization-level historical counts.

    Exact counts are permitted under the dedicated
    historical reporting approval.

    Numeric integrity checks always remain active.
    """

    enabled_users = record["enabled_users"]
    active_users = record["active_users"]

    for value in (enabled_users, active_users):

        if value is None:
            continue

        if (
            type(value) is not int
            or value < 0
            or value > _MAX_INTEGER
        ):
            raise CopilotTrendSyncError(
                "Invalid historical observation count."
            )

    if active_users is not None:

        if (
            enabled_users is None
            or active_users > enabled_users
        ):
            raise CopilotTrendSyncError(
                "Inconsistent historical user counts."
            )

    # Approved exact organization-level counts
    # do not require small-group suppression.
    if _historical_exact_counts_allowed():
        return

    # Default privacy behavior remains unchanged.
    if enabled_users is not None:

        if enabled_users < minimum:
            raise CopilotTrendSyncError(
                "Historical enabled population requires suppression."
            )

    if active_users is not None:

        if 0 < active_users < minimum:
            raise CopilotTrendSyncError(
                "Historical active population requires suppression."
            )

        inactive_users = enabled_users - active_users

        if 0 < inactive_users < minimum:
            raise CopilotTrendSyncError(
                "Historical inactive population requires suppression."
            )


def _validate_historical_prompts(
    record: dict[str, Any],
    minimum: int,
) -> None:
    """
    Validate approved organization-level prompt counts.

    Independent prompt approval allows prompt totals
    without requiring a minimum active population.

    Contributor dominance cannot independently
    be verified from the aggregate Graph report.
    """

    prompts = record["prompts_submitted"]

    if prompts is None:
        return

    _require_persistence_approval()

    if not _historical_prompt_persistence_allowed():
        raise CopilotTrendSyncError(
            "Historical prompt persistence is prohibited."
        )

    if (
        type(prompts) is not int
        or prompts < 0
        or prompts > _MAX_BIG_INTEGER
    ):
        raise CopilotTrendSyncError(
            "Invalid historical prompt count."
        )

    # Validate available organization counts
    # according to their own approved policy.
    _validate_organization_counts(
        record,
        minimum,
    )

    if _historical_prompt_independent_release_allowed():
        return

    enabled_users = record["enabled_users"]
    active_users = record["active_users"]

    # Default prompt privacy remains unchanged
    # when independent prompt approval is disabled.
    if (
        enabled_users is None
        or active_users is None
        or enabled_users < minimum
        or active_users < minimum
    ):
        raise CopilotTrendSyncError(
            "Historical prompt population is insufficient."
        )

    inactive_users = enabled_users - active_users

    if 0 < inactive_users < minimum:
        raise CopilotTrendSyncError(
            "Historical prompt population requires suppression."
        )


def _validate_snapshot(
    records: list[dict[str, Any]],
) -> date:
    """
    Validate the prepared historical snapshot
    before any database modifications.
    """

    if (
        not isinstance(records, list)
        or len(records) != _EXPECTED_RECORDS
    ):
        raise CopilotTrendSyncError(
            "Invalid historical snapshot size."
        )

    minimum = _minimum_group_size()

    refresh_dates: set[date] = set()
    report_dates: set[date] = set()

    today = datetime.now(timezone.utc).date()

    for record in records:

        if (
            not isinstance(record, dict)
            or set(record) != _EXPECTED_FIELDS
        ):
            raise CopilotTrendSyncError(
                "Invalid historical snapshot fields."
            )

        if record["period_code"] != _PERIOD_CODE:
            raise CopilotTrendSyncError(
                "Invalid historical snapshot period."
            )

        refresh_date = record["report_refresh_date"]
        report_date = record["report_date"]

        if (
            type(refresh_date) is not date
            or type(report_date) is not date
        ):
            raise CopilotTrendSyncError(
                "Invalid historical snapshot dates."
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
                "Duplicate historical observation date."
            )

        refresh_dates.add(refresh_date)
        report_dates.add(report_date)

        # Validate every available numeric count.
        for field in _COUNT_FIELDS:

            value = record[field]

            if value is None:
                continue

            if (
                type(value) is not int
                or value < 0
                or value > _MAX_INTEGER
            ):
                raise CopilotTrendSyncError(
                    "Invalid historical observation count."
                )

        # Apply the approved organization-level
        # historical count policy.
        _validate_organization_counts(
            record,
            minimum,
        )

        # Application-level historical persistence
        # remains disabled in this implementation.
        for field in _COUNT_FIELDS:

            if field in (
                "enabled_users",
                "active_users",
            ):
                continue

            if record[field] is not None:
                raise CopilotTrendSyncError(
                    "Historical application persistence is prohibited."
                )

        _validate_historical_prompts(
            record,
            minimum,
        )

    if len(refresh_dates) != 1:
        raise CopilotTrendSyncError(
            "Inconsistent historical snapshot dates."
        )

    ordered_dates = sorted(report_dates)

    for index in range(1, len(ordered_dates)):

        if (
            ordered_dates[index]
            - ordered_dates[index - 1]
            != timedelta(days=1)
        ):
            raise CopilotTrendSyncError(
                "Historical observation dates are not consecutive."
            )

    return next(iter(refresh_dates))


def _replace_snapshot(
    db: Session,
    records: list[dict[str, Any]],
) -> int:
    """
    Replace a validated historical snapshot.

    The caller owns the transaction and the
    Graph synchronization advisory lock.

    This function never commits independently.
    """

    _require_persistence_approval()

    _require_transaction(db)

    refresh_date = _validate_snapshot(records)

    _require_sync_lock(db)

    latest_refresh = db.scalar(
        select(
            func.max(
                CopilotUsageTrend.report_refresh_date
            )
        ).where(
            CopilotUsageTrend.period_code
            == _PERIOD_CODE
        )
    )

    if (
        latest_refresh is not None
        and refresh_date < latest_refresh
    ):
        raise CopilotTrendSyncError(
            "Historical snapshot is older than "
            "the existing snapshot."
        )

    statement = insert(
        CopilotUsageTrend
    ).values(records)

    statement = statement.on_conflict_do_update(
        constraint=(
            "uq_copilot_trend_period_refresh_date"
        ),
        set_={
            field: statement.excluded[field]
            for field in (
                *_COUNT_FIELDS,
                "prompts_submitted",
            )
        },
    )

    db.execute(statement)

    report_dates = [
        record["report_date"]
        for record in records
    ]

    # Retain only the latest snapshot.
    db.execute(
        delete(CopilotUsageTrend).where(
            CopilotUsageTrend.period_code
            == _PERIOD_CODE,
            CopilotUsageTrend.report_refresh_date
            != refresh_date,
        )
    )

    # Remove obsolete dates when the provider
    # corrects an existing snapshot.
    db.execute(
        delete(CopilotUsageTrend).where(
            CopilotUsageTrend.period_code
            == _PERIOD_CODE,
            CopilotUsageTrend.report_refresh_date
            == refresh_date,
            CopilotUsageTrend.report_date.not_in(
                report_dates
            ),
        )
    )

    db.flush()

    persisted_count = db.scalar(
        select(func.count())
        .select_from(CopilotUsageTrend)
        .where(
            CopilotUsageTrend.period_code
            == _PERIOD_CODE
        )
    )

    if persisted_count != _EXPECTED_RECORDS:
        raise CopilotTrendSyncError(
            "Historical snapshot verification failed."
        )

    return persisted_count


def persist_copilot_trend(
    db: Session,
    rows: list[dict[str, str]],
) -> int:
    """
    Persist approved organization-level observations.

    Exact historical counts and independent prompts
    follow their respective approved policies.

    Application-level history remains disabled.

    Transaction ownership remains with the
    Graph synchronization coordinator.
    """

    _require_persistence_approval()

    _require_transaction(db)

    records = prepare_copilot_trend_records(rows)

    prompts_approved = (
        _historical_prompt_persistence_allowed()
    )

    independent_prompts_approved = (
        _historical_prompt_independent_release_allowed()
    )

    minimum = _minimum_group_size()

    for record in records:

        # Do not persist historical application data.
        for field in _COUNT_FIELDS:

            if field not in (
                "enabled_users",
                "active_users",
            ):
                record[field] = None

        # Never retain historical prompts
        # without metric-specific approval.
        if not prompts_approved:

            record["prompts_submitted"] = None

        elif not independent_prompts_approved:

            enabled_users = record["enabled_users"]
            active_users = record["active_users"]

            if (
                enabled_users is None
                or active_users is None
                or enabled_users < minimum
                or active_users < minimum
            ):
                record["prompts_submitted"] = None

            elif 0 < enabled_users - active_users < minimum:

                record["prompts_submitted"] = None

    return _replace_snapshot(
        db,
        records,
    )
