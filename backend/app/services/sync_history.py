
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import SyncHistory


_ALLOWED_PERIODS = frozenset({
    "D7",
    "D90",
    "D180",
})


_ALLOWED_TRIGGER_TYPES = frozenset({
    "manual",
    "scheduled",
})


_ALLOWED_EXECUTION_MODES = frozenset({
    "dry_run",
    "live",
})


_ALLOWED_ERROR_CODES = frozenset({
    "configuration_error",
    "credential_error",
    "graph_request_error",
    "data_validation_error",
    "database_error",
    "timeout",
    "interrupted",
    "unexpected_error",
})


_RESULT_COUNTERS = (
    "directory_users",
    "subscribed_skus",
    "copilot_usage_rows",
    "teams_activity_rows",
    "organization_aggregates",
    "department_aggregates",
    "department_license_aggregates",
    "unmatched_report_rows",
)


def _utc_now() -> datetime:

    return datetime.now(timezone.utc)


def _duration_seconds(
    started_at: datetime,
    completed_at: datetime,
) -> int:

    return max(
        0,
        int(
            (
                completed_at - started_at
            ).total_seconds()
        ),
    )


def _clear_report_metadata(
    history: SyncHistory,
) -> None:

    # Operational synchronization history must not
    # permanently retain tenant-level report statistics.
    #
    # Analytics data retention is managed separately
    # through the approved aggregate analytics models.

    for field in _RESULT_COUNTERS:

        setattr(
            history,
            field,
            None,
        )

    history.report_refresh_date = None


def _validate_result(
    history: SyncHistory,
    result: dict,
) -> None:

    if not isinstance(result, dict):

        raise ValueError(
            "Invalid synchronization result."
        )

    if result.get("period_code") != history.period_code:

        raise ValueError(
            "Synchronization result period mismatch."
        )

    counters = {}

    for field in _RESULT_COUNTERS:

        value = result.get(field)

        if (
            isinstance(value, bool)
            or not isinstance(value, int)
            or value < 0
        ):

            raise ValueError(
                "Invalid synchronization result counter."
            )

        counters[field] = value

    if (
        counters["unmatched_report_rows"]
        > counters["copilot_usage_rows"]
    ):

        raise ValueError(
            "Invalid unmatched report row count."
        )


def _finalize_history(
    history: SyncHistory,
    *,
    status: str,
    error_code: str | None = None,
) -> None:

    if status not in {
        "succeeded",
        "failed",
        "interrupted",
    }:

        raise ValueError(
            "Unsupported synchronization final status."
        )

    if status == "succeeded":

        if error_code is not None:

            raise ValueError(
                "Successful synchronization cannot "
                "contain an error code."
            )

    else:

        if error_code not in _ALLOWED_ERROR_CODES:

            raise ValueError(
                "Unsupported synchronization error code."
            )

        if (
            status == "interrupted"
            and error_code != "interrupted"
        ):

            raise ValueError(
                "Invalid interrupted synchronization "
                "error code."
            )

        if (
            status == "failed"
            and error_code == "interrupted"
        ):

            raise ValueError(
                "Invalid failed synchronization error code."
            )

    # Apply the same privacy policy to every
    # synchronization completion state.

    _clear_report_metadata(history)

    completed_at = max(
        _utc_now(),
        history.started_at,
    )

    history.status = status

    history.completed_at = completed_at

    history.duration_seconds = _duration_seconds(
        history.started_at,
        completed_at,
    )

    history.error_code = error_code


def start_sync_history(
    db: Session,
    *,
    period_code: str,
    trigger_type: str,
    execution_mode: str,
) -> int:

    if period_code not in _ALLOWED_PERIODS:

        raise ValueError(
            "Unsupported synchronization period."
        )

    if trigger_type not in _ALLOWED_TRIGGER_TYPES:

        raise ValueError(
            "Unsupported synchronization trigger."
        )

    if execution_mode not in _ALLOWED_EXECUTION_MODES:

        raise ValueError(
            "Unsupported synchronization mode."
        )

    history = SyncHistory(
        source="microsoft_graph",
        period_code=period_code,
        status="running",
        trigger_type=trigger_type,
        execution_mode=execution_mode,
        started_at=_utc_now(),
    )

    _clear_report_metadata(history)

    db.add(history)

    db.flush()

    return history.id


def _get_running_history(
    db: Session,
    history_id: int,
) -> SyncHistory:

    if (
        isinstance(history_id, bool)
        or not isinstance(history_id, int)
        or history_id <= 0
    ):

        raise ValueError(
            "Invalid synchronization history ID."
        )

    history = db.scalar(
        select(SyncHistory)
        .where(
            SyncHistory.id == history_id,
            SyncHistory.source == "microsoft_graph",
        )
        .with_for_update()
    )

    if history is None:

        raise RuntimeError(
            "Synchronization history record not found."
        )

    if history.status != "running":

        raise RuntimeError(
            "Synchronization history is already finalized."
        )

    return history


def complete_sync_history(
    db: Session,
    *,
    history_id: int,
    result: dict,
) -> None:

    history = _get_running_history(
        db,
        history_id,
    )

    # Validate synchronization results without
    # permanently retaining report counters.

    _validate_result(
        history,
        result,
    )

    _finalize_history(
        history,
        status="succeeded",
        error_code=None,
    )

    db.flush()


def fail_sync_history(
    db: Session,
    *,
    history_id: int,
    error_code: str,
    interrupted: bool = False,
) -> None:

    if error_code not in _ALLOWED_ERROR_CODES:

        raise ValueError(
            "Unsupported synchronization error code."
        )

    if not isinstance(interrupted, bool):

        raise ValueError(
            "Invalid synchronization interruption flag."
        )

    history = _get_running_history(
        db,
        history_id,
    )

    status = (
        "interrupted"
        if interrupted
        else "failed"
    )

    _finalize_history(
        history,
        status=status,
        error_code=error_code,
    )

    db.flush()


def recover_interrupted_syncs(
    db: Session,
) -> int:

    # IMPORTANT:
    # The caller must hold the global Microsoft Graph
    # synchronization advisory lock before invoking this.
    #
    # This prevents an active synchronization job from
    # being incorrectly marked as interrupted.

    records = db.scalars(
        select(SyncHistory)
        .where(
            SyncHistory.source == "microsoft_graph",
            SyncHistory.status == "running",
        )
        .with_for_update()
    ).all()

    recovered_count = 0

    for history in records:

        _finalize_history(
            history,
            status="interrupted",
            error_code="interrupted",
        )

        recovered_count += 1

    db.flush()

    return recovered_count
