
import argparse
import json
import logging
import sys

from dataclasses import asdict
from time import monotonic

from app.collectors.graph_sync import (
    SyncAlreadyRunning,
    SyncExecutionBlocked,
    SyncExecutionFailed,
    run_graph_sync,
)


logger = logging.getLogger(__name__)


_EXIT_SUCCESS = 0
_EXIT_FAILURE = 1
_EXIT_BLOCKED = 2
_EXIT_ALREADY_RUNNING = 3
_EXIT_OUTCOME_UNCERTAIN = 4
_EXIT_INTERRUPTED = 130


def _build_parser() -> argparse.ArgumentParser:

    parser = argparse.ArgumentParser(
        description=(
            "Synchronize Microsoft Graph aggregate "
            "analytics reports."
        )
    )

    parser.add_argument(
        "--period",
        choices=[
            "D7",
            "D90",
            "D180",
        ],
        default="D90",
        help=(
            "Microsoft Graph reporting period. "
            "Default: D90."
        ),
    )

    execution_mode = (
        parser.add_mutually_exclusive_group()
    )

    execution_mode.add_argument(
        "--dry-run",
        action="store_true",
        help=(
            "Validate synchronization without "
            "committing analytics data. "
            "This is the default mode."
        ),
    )

    execution_mode.add_argument(
        "--live",
        action="store_true",
        help=(
            "Commit aggregate analytics data. "
            "Requires explicit configuration approval."
        ),
    )

    parser.add_argument(
        "--scheduled",
        action="store_true",
        help=(
            "Identify the execution as scheduled. "
            "Requires scheduled synchronization "
            "to be enabled."
        ),
    )

    return parser


def _duration_seconds(
    started_at: float,
) -> float:

    return round(
        max(
            0.0,
            monotonic() - started_at,
        ),
        3,
    )


def _write_result(
    payload: dict,
) -> None:

    print(
        json.dumps(
            payload,
            indent=4,
        ),
        flush=True,
    )


def main(
    argv: list[str] | None = None,
) -> int:

    parser = _build_parser()

    args = parser.parse_args(argv)

    started_at = monotonic()

    execution_mode = (
        "live"
        if args.live
        else "dry_run"
    )

    trigger_type = (
        "scheduled"
        if args.scheduled
        else "manual"
    )

    try:

        outcome = run_graph_sync(
            period=args.period,
            live=args.live,
            trigger_type=trigger_type,
        )

        _write_result({
            "status": "succeeded",
            "duration_seconds": _duration_seconds(
                started_at
            ),
            "outcome_uncertain": False,
            **asdict(outcome),
        })

        return _EXIT_SUCCESS

    except SyncExecutionBlocked:

        _write_result({
            "status": "blocked",
            "error_code": "execution_blocked",
            "execution_mode": execution_mode,
            "trigger_type": trigger_type,
            "analytics_committed": False,
            "outcome_uncertain": False,
            "duration_seconds": _duration_seconds(
                started_at
            ),
            "message": (
                "Synchronization is not permitted "
                "by the current configuration."
            ),
        })

        return _EXIT_BLOCKED

    except SyncAlreadyRunning:

        _write_result({
            "status": "already_running",
            "error_code": "concurrent_execution",
            "execution_mode": execution_mode,
            "trigger_type": trigger_type,
            "analytics_committed": False,
            "outcome_uncertain": False,
            "duration_seconds": _duration_seconds(
                started_at
            ),
            "message": (
                "Another synchronization execution "
                "currently holds the database lock."
            ),
        })

        return _EXIT_ALREADY_RUNNING

    except SyncExecutionFailed as error:

        if error.outcome_uncertain:

            _write_result({
                "status": "outcome_uncertain",
                "error_code": error.error_code,
                "execution_mode": execution_mode,
                "trigger_type": trigger_type,
                "analytics_committed": (
                    None if args.live else False
                ),
                "outcome_uncertain": True,
                "duration_seconds": _duration_seconds(
                    started_at
                ),
                "message": (
                    "Synchronization completion could "
                    "not be confirmed. Review durable "
                    "synchronization history before "
                    "retrying."
                ),
            })

            return _EXIT_OUTCOME_UNCERTAIN

        interrupted = (
            error.error_code == "interrupted"
        )

        _write_result({
            "status": (
                "interrupted"
                if interrupted
                else "failed"
            ),
            "error_code": error.error_code,
            "execution_mode": execution_mode,
            "trigger_type": trigger_type,
            "analytics_committed": False,
            "outcome_uncertain": False,
            "duration_seconds": _duration_seconds(
                started_at
            ),
            "message": (
                "Synchronization was interrupted."
                if interrupted
                else "Synchronization failed."
            ),
        })

        return (
            _EXIT_INTERRUPTED
            if interrupted
            else _EXIT_FAILURE
        )

    except KeyboardInterrupt:

        _write_result({
            "status": "interrupted",
            "error_code": "interrupted",
            "execution_mode": execution_mode,
            "trigger_type": trigger_type,
            "analytics_committed": (
                None if args.live else False
            ),
            "outcome_uncertain": True,
            "duration_seconds": _duration_seconds(
                started_at
            ),
            "message": (
                "Execution was interrupted outside "
                "normal coordinator error handling. "
                "Review synchronization history."
            ),
        })

        return _EXIT_INTERRUPTED

    except Exception:

        logger.error(
            "Unexpected synchronization CLI failure."
        )

        _write_result({
            "status": "outcome_uncertain",
            "error_code": "unexpected_error",
            "execution_mode": execution_mode,
            "trigger_type": trigger_type,
            "analytics_committed": (
                None if args.live else False
            ),
            "outcome_uncertain": True,
            "duration_seconds": _duration_seconds(
                started_at
            ),
            "message": (
                "An unexpected execution error occurred. "
                "Review synchronization history before "
                "retrying."
            ),
        })

        return _EXIT_OUTCOME_UNCERTAIN


if __name__ == "__main__":

    logging.basicConfig(
        level=logging.INFO,
        format=(
            "%(asctime)s | "
            "%(levelname)s | "
            "%(name)s | "
            "%(message)s"
        ),
        stream=sys.stderr,
    )

    raise SystemExit(
        main()
    )
