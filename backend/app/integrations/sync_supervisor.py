
import argparse
import json
import logging
import math
import queue
import subprocess
import sys
import threading

from time import monotonic

from app.core.config import settings


logger = logging.getLogger(__name__)


_EXIT_SUCCESS = 0
_EXIT_FAILURE = 1
_EXIT_BLOCKED = 2
_EXIT_ALREADY_RUNNING = 3
_EXIT_OUTCOME_UNCERTAIN = 4
_EXIT_INTERRUPTED = 130


_MAX_WORKER_OUTPUT_LENGTH = 16384
_WORKER_READ_CHUNK_SIZE = 4096
_WORKER_CLEANUP_TIMEOUT_SECONDS = 5


_ALLOWED_WORKER_EXIT_CODES = frozenset({
    _EXIT_SUCCESS,
    _EXIT_FAILURE,
    _EXIT_BLOCKED,
    _EXIT_ALREADY_RUNNING,
    _EXIT_OUTCOME_UNCERTAIN,
    _EXIT_INTERRUPTED,
})


_EXPECTED_STATUSES = {
    _EXIT_SUCCESS: "succeeded",
    _EXIT_FAILURE: "failed",
    _EXIT_BLOCKED: "blocked",
    _EXIT_ALREADY_RUNNING: "already_running",
    _EXIT_OUTCOME_UNCERTAIN: "outcome_uncertain",
    _EXIT_INTERRUPTED: "interrupted",
}


_ALLOWED_ERROR_CODES = frozenset({
    "execution_blocked",
    "concurrent_execution",
    "configuration_error",
    "credential_error",
    "graph_request_error",
    "data_validation_error",
    "database_error",
    "timeout",
    "interrupted",
    "unexpected_error",
})


_ERROR_MESSAGES = {
    "execution_blocked":
        "Synchronization is disabled by configuration.",

    "concurrent_execution":
        "Another synchronization execution is running.",

    "configuration_error":
        "Synchronization configuration is invalid.",

    "credential_error":
        "Synchronization credentials are unavailable.",

    "graph_request_error":
        "Microsoft Graph request failed.",

    "data_validation_error":
        "Synchronization data validation failed.",

    "database_error":
        "Synchronization database operation failed.",

    "timeout":
        "Synchronization exceeded its execution deadline.",

    "interrupted":
        "Synchronization was interrupted.",

    "unexpected_error":
        "Synchronization encountered an unexpected error.",
}


class WorkerOutputLimitExceeded(RuntimeError):
    """Worker stdout exceeded its permitted byte limit."""


class WorkerExecutionError(RuntimeError):
    """Worker execution or cleanup could not be confirmed."""


def _build_parser() -> argparse.ArgumentParser:

    parser = argparse.ArgumentParser(
        description=(
            "Execute Microsoft Graph synchronization "
            "under an overall process deadline."
        )
    )

    parser.add_argument(
        "--period",
        choices=["D7", "D90", "D180"],
        default="D90",
    )

    execution_mode = (
        parser.add_mutually_exclusive_group()
    )

    execution_mode.add_argument(
        "--dry-run",
        action="store_true",
    )

    execution_mode.add_argument(
        "--live",
        action="store_true",
    )

    parser.add_argument(
        "--scheduled",
        action="store_true",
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


def _write_result(payload: dict) -> None:

    print(
        json.dumps(
            payload,
            indent=4,
            allow_nan=False,
        ),
        flush=True,
    )


def _failure_payload(
    *,
    args,
    started_at: float,
    status: str,
    error_code: str,
    message: str,
    outcome_uncertain: bool,
) -> dict:

    return {
        "status": status,
        "error_code": error_code,
        "execution_mode": (
            "live" if args.live else "dry_run"
        ),
        "trigger_type": (
            "scheduled"
            if args.scheduled
            else "manual"
        ),
        "analytics_committed": (
            None
            if args.live and outcome_uncertain
            else False
        ),
        "outcome_uncertain": outcome_uncertain,
        "duration_seconds": _duration_seconds(
            started_at
        ),
        "message": message,
    }


def _build_worker_command(args) -> list[str]:

    command = [
        sys.executable,
        "-m",
        "app.integrations.sync_reports",
        "--period",
        args.period,
    ]

    command.append(
        "--live" if args.live else "--dry-run"
    )

    if args.scheduled:
        command.append("--scheduled")

    return command


def _execution_is_blocked(args) -> bool:

    if args.live:

        if settings.GRAPH_SYNC_LIVE_ENABLED is not True:
            return True

        if (
            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
            is not True
        ):
            return True

    if (
        args.scheduled
        and settings.GRAPH_SYNC_SCHEDULED_ENABLED
        is not True
    ):
        return True

    return False


def _remaining_seconds(
    deadline: float,
    command: list[str],
    timeout: float,
) -> float:

    remaining = deadline - monotonic()

    if remaining <= 0:

        raise subprocess.TimeoutExpired(
            cmd=command,
            timeout=timeout,
        )

    return remaining


def _read_worker_stdout(
    stream,
    result_queue: queue.Queue,
) -> None:

    output = bytearray()

    try:

        while True:

            remaining_capacity = (
                _MAX_WORKER_OUTPUT_LENGTH
                - len(output)
            )

            read_size = min(
                _WORKER_READ_CHUNK_SIZE,
                remaining_capacity + 1,
            )

            chunk = stream.read(read_size)

            if not chunk:

                result_queue.put_nowait(
                    ("success", bytes(output))
                )

                return

            if not isinstance(chunk, bytes):

                result_queue.put_nowait(
                    ("read_error", None)
                )

                return

            if len(chunk) > remaining_capacity:

                result_queue.put_nowait(
                    ("output_limit", None)
                )

                return

            output.extend(chunk)

    except Exception:

        result_queue.put_nowait(
            ("read_error", None)
        )


def _terminate_worker(
    process: subprocess.Popen,
) -> bool:

    try:

        if process.poll() is None:

            try:

                process.kill()

            except ProcessLookupError:

                pass

        process.wait(
            timeout=_WORKER_CLEANUP_TIMEOUT_SECONDS
        )

        return process.poll() is not None

    except Exception:

        logger.error(
            "Synchronization worker termination "
            "could not be confirmed."
        )

        return False


def _run_worker(
    command: list[str],
    *,
    timeout: float,
) -> subprocess.CompletedProcess:

    if (
        type(timeout) not in (int, float)
        or not math.isfinite(timeout)
        or timeout <= 0
    ):

        raise WorkerExecutionError(
            "Invalid worker execution deadline."
        )

    deadline = monotonic() + timeout

    process = None
    reader_thread = None

    result_queue = queue.Queue(maxsize=1)

    try:

        process = subprocess.Popen(
            command,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            shell=False,
            close_fds=True,
            bufsize=0,
        )

        if process.stdout is None:

            raise WorkerExecutionError(
                "Worker output stream is unavailable."
            )

        reader_thread = threading.Thread(
            target=_read_worker_stdout,
            args=(
                process.stdout,
                result_queue,
            ),
            name="graph-sync-output-reader",
            daemon=True,
        )

        reader_thread.start()

        try:

            read_status, output = result_queue.get(
                timeout=_remaining_seconds(
                    deadline,
                    command,
                    timeout,
                )
            )

        except queue.Empty:

            raise subprocess.TimeoutExpired(
                cmd=command,
                timeout=timeout,
            ) from None

        if read_status == "output_limit":

            raise WorkerOutputLimitExceeded(
                "Worker output exceeds permitted size."
            )

        if (
            read_status != "success"
            or not isinstance(output, bytes)
        ):

            raise WorkerExecutionError(
                "Worker output could not be read."
            )

        returncode = process.wait(
            timeout=_remaining_seconds(
                deadline,
                command,
                timeout,
            )
        )

        decoded_output = output.decode(
            "utf-8",
            errors="strict",
        )

        return subprocess.CompletedProcess(
            args=command,
            returncode=returncode,
            stdout=decoded_output,
            stderr=None,
        )

    finally:

        if process is not None:

            termination_confirmed = (
                _terminate_worker(process)
            )

            if reader_thread is not None:

                reader_thread.join(
                    timeout=(
                        _WORKER_CLEANUP_TIMEOUT_SECONDS
                    )
                )

            reader_finished = (
                reader_thread is None
                or not reader_thread.is_alive()
            )

            if (
                reader_finished
                and process.stdout is not None
            ):

                try:

                    process.stdout.close()

                except OSError:

                    logger.error(
                        "Worker output stream cleanup "
                        "could not be confirmed."
                    )

            if not termination_confirmed:

                logger.error(
                    "Worker termination remains "
                    "unconfirmed. Review synchronization "
                    "history before retrying."
                )

            if not reader_finished:

                logger.error(
                    "Worker output reader did not "
                    "finish during cleanup."
                )


def _is_valid_integer(
    value,
    *,
    minimum: int = 0,
) -> bool:

    return (
        type(value) is int
        and minimum <= value <= 9223372036854775807
    )


def _is_valid_duration(value) -> bool:

    if type(value) not in (int, float):
        return False

    if not 0 <= value <= 86400:
        return False

    return math.isfinite(value)


def _reject_duplicate_keys(pairs) -> dict:

    result = {}

    for key, value in pairs:

        if key in result:

            raise ValueError(
                "Duplicate worker response field."
            )

        result[key] = value

    return result


def _reject_json_constant(value):

    raise ValueError(
        "Invalid JSON numeric constant."
    )


def _validate_worker_result(
    payload,
    *,
    exit_code: int,
    live: bool,
) -> bool:

    if not isinstance(payload, dict):
        return False

    if (
        type(exit_code) is not int
        or exit_code not in _ALLOWED_WORKER_EXIT_CODES
    ):
        return False

    if payload.get("status") != (
        _EXPECTED_STATUSES[exit_code]
    ):
        return False

    expected_mode = (
        "live" if live else "dry_run"
    )

    if payload.get("execution_mode") != expected_mode:
        return False

    if "analytics_committed" not in payload:
        return False

    uncertain = payload.get("outcome_uncertain")

    if type(uncertain) is not bool:
        return False

    committed = payload["analytics_committed"]

    if "duration_seconds" in payload:

        if not _is_valid_duration(
            payload["duration_seconds"]
        ):
            return False

    if "history_id" in payload:

        if not _is_valid_integer(
            payload["history_id"],
            minimum=1,
        ):
            return False

    if "recovered_interrupted_runs" in payload:

        if not _is_valid_integer(
            payload["recovered_interrupted_runs"]
        ):
            return False

    if exit_code == _EXIT_SUCCESS:

        if "error_code" in payload:
            return False

        return (
            uncertain is False
            and committed is live
        )

    error_code = payload.get("error_code")

    if (
        not isinstance(error_code, str)
        or error_code not in _ALLOWED_ERROR_CODES
    ):
        return False

    if exit_code == _EXIT_BLOCKED:

        if error_code != "execution_blocked":
            return False

    elif exit_code == _EXIT_ALREADY_RUNNING:

        if error_code != "concurrent_execution":
            return False

    elif exit_code == _EXIT_INTERRUPTED:

        if error_code != "interrupted":
            return False

    elif error_code in {
        "execution_blocked",
        "concurrent_execution",
        "interrupted",
    }:
        return False

    if exit_code == _EXIT_OUTCOME_UNCERTAIN:

        if uncertain is not True:
            return False

    elif exit_code != _EXIT_INTERRUPTED:

        if uncertain is not False:
            return False

    if uncertain and live:
        return committed is None

    return committed is False


def _sanitize_worker_result(
    payload: dict,
    *,
    args,
    exit_code: int,
    started_at: float,
) -> dict:

    expected_trigger = (
        "scheduled"
        if args.scheduled
        else "manual"
    )

    if (
        "trigger_type" in payload
        and payload["trigger_type"] != expected_trigger
    ):

        raise ValueError(
            "Worker trigger type mismatch."
        )

    sanitized = {
        "status": _EXPECTED_STATUSES[exit_code],
        "execution_mode": (
            "live" if args.live else "dry_run"
        ),
        "trigger_type": expected_trigger,
        "analytics_committed": (
            payload["analytics_committed"]
        ),
        "outcome_uncertain": (
            payload["outcome_uncertain"]
        ),
        "duration_seconds": (
            payload.get(
                "duration_seconds",
                _duration_seconds(started_at),
            )
        ),
    }

    if exit_code == _EXIT_SUCCESS:

        for field in (
            "history_id",
            "recovered_interrupted_runs",
        ):

            if field in payload:

                sanitized[field] = payload[field]

    else:

        error_code = payload["error_code"]

        sanitized["error_code"] = error_code

        message = _ERROR_MESSAGES[error_code]

        if payload["outcome_uncertain"]:

            message += (
                " Review durable synchronization "
                "history before retrying."
            )

        sanitized["message"] = message

    return sanitized


def main(
    argv: list[str] | None = None,
) -> int:

    args = _build_parser().parse_args(argv)

    started_at = monotonic()

    if _execution_is_blocked(args):

        _write_result(
            _failure_payload(
                args=args,
                started_at=started_at,
                status="blocked",
                error_code="execution_blocked",
                message=(
                    "Synchronization is disabled "
                    "by the current configuration."
                ),
                outcome_uncertain=False,
            )
        )

        return _EXIT_BLOCKED

    command = _build_worker_command(args)

    try:

        completed = _run_worker(
            command,
            timeout=(
                settings.GRAPH_SYNC_MAX_DURATION_SECONDS
            ),
        )

    except subprocess.TimeoutExpired:

        # A timeout does not prove that a database
        # transaction failed to commit.
        # Never automatically retry the worker.

        logger.error(
            "Graph synchronization exceeded "
            "its execution deadline."
        )

        _write_result(
            _failure_payload(
                args=args,
                started_at=started_at,
                status="outcome_uncertain",
                error_code="timeout",
                message=(
                    "The synchronization worker exceeded "
                    "its execution deadline. Review durable "
                    "synchronization history before retrying."
                ),
                outcome_uncertain=True,
            )
        )

        return _EXIT_OUTCOME_UNCERTAIN

    except WorkerOutputLimitExceeded:

        logger.error(
            "Synchronization worker exceeded "
            "its permitted output size."
        )

        _write_result(
            _failure_payload(
                args=args,
                started_at=started_at,
                status="outcome_uncertain",
                error_code="unexpected_error",
                message=(
                    "Worker output exceeded its permitted "
                    "size. Review synchronization history "
                    "before retrying."
                ),
                outcome_uncertain=True,
            )
        )

        return _EXIT_OUTCOME_UNCERTAIN

    except KeyboardInterrupt:

        _write_result(
            _failure_payload(
                args=args,
                started_at=started_at,
                status="interrupted",
                error_code="interrupted",
                message=(
                    "Synchronization supervision was "
                    "interrupted. Review synchronization "
                    "history before retrying."
                ),
                outcome_uncertain=True,
            )
        )

        return _EXIT_INTERRUPTED

    except Exception:

        logger.error(
            "Unable to confirm synchronization "
            "worker execution."
        )

        _write_result(
            _failure_payload(
                args=args,
                started_at=started_at,
                status="outcome_uncertain",
                error_code="unexpected_error",
                message=(
                    "Worker execution could not be "
                    "confirmed. Review synchronization "
                    "history before retrying."
                ),
                outcome_uncertain=True,
            )
        )

        return _EXIT_OUTCOME_UNCERTAIN

    try:

        if not isinstance(completed.stdout, str):

            raise ValueError(
                "Invalid worker output type."
            )

        if (
            len(completed.stdout.encode("utf-8"))
            > _MAX_WORKER_OUTPUT_LENGTH
        ):

            raise ValueError(
                "Worker output exceeds permitted size."
            )

        payload = json.loads(
            completed.stdout,
            object_pairs_hook=_reject_duplicate_keys,
            parse_constant=_reject_json_constant,
        )

        if not _validate_worker_result(
            payload,
            exit_code=completed.returncode,
            live=args.live,
        ):

            raise ValueError(
                "Invalid synchronization worker result."
            )

        sanitized_payload = _sanitize_worker_result(
            payload,
            args=args,
            exit_code=completed.returncode,
            started_at=started_at,
        )

    except (
        ValueError,
        TypeError,
        OverflowError,
        RecursionError,
    ):

        logger.error(
            "Synchronization worker returned "
            "an invalid execution result."
        )

        _write_result(
            _failure_payload(
                args=args,
                started_at=started_at,
                status="outcome_uncertain",
                error_code="unexpected_error",
                message=(
                    "Worker completion could not be "
                    "verified. Review synchronization "
                    "history before retrying."
                ),
                outcome_uncertain=True,
            )
        )

        return _EXIT_OUTCOME_UNCERTAIN

    _write_result(sanitized_payload)

    return completed.returncode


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

    raise SystemExit(main())
