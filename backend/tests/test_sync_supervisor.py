
import io
import json
import subprocess
import sys

from time import monotonic

import pytest

from app.integrations import sync_supervisor


REAL_RUN_WORKER = sync_supervisor._run_worker
REAL_POPEN = subprocess.Popen


@pytest.fixture(autouse=True)
def configure_supervisor(monkeypatch):

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        False,
    )

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        False,
    )

    monkeypatch.setattr(
        sync_supervisor.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_MAX_DURATION_SECONDS",
        600,
    )

    def forbidden_worker(*args, **kwargs):

        pytest.fail(
            "Unexpected real synchronization worker execution."
        )

    monkeypatch.setattr(
        sync_supervisor,
        "_run_worker",
        forbidden_worker,
    )


def read_result(capsys):

    return json.loads(
        capsys.readouterr().out
    )


def enable_live(monkeypatch):

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    monkeypatch.setattr(
        sync_supervisor.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )


def success_payload(*, live=False):

    return {
        "status": "succeeded",
        "history_id": 1,
        "execution_mode": (
            "live" if live else "dry_run"
        ),
        "analytics_committed": live,
        "outcome_uncertain": False,
        "duration_seconds": 2.0,
        "recovered_interrupted_runs": 0,
    }


def install_raw_worker_result(
    monkeypatch,
    *,
    stdout,
    exit_code,
    stderr="",
):

    calls = []

    def fake_worker(command, **kwargs):

        calls.append({
            "command": command,
            **kwargs,
        })

        return subprocess.CompletedProcess(
            args=command,
            returncode=exit_code,
            stdout=stdout,
            stderr=stderr,
        )

    monkeypatch.setattr(
        sync_supervisor,
        "_run_worker",
        fake_worker,
    )

    return calls


def install_worker_result(
    monkeypatch,
    *,
    payload,
    exit_code,
):

    return install_raw_worker_result(
        monkeypatch,
        stdout=json.dumps(payload),
        exit_code=exit_code,
    )


def install_worker_failure(
    monkeypatch,
    failure,
):

    calls = []

    def failed_worker(command, **kwargs):

        calls.append(command)

        raise failure

    monkeypatch.setattr(
        sync_supervisor,
        "_run_worker",
        failed_worker,
    )

    return calls


# --------------------------------------------------
# Configuration and execution controls
# --------------------------------------------------


@pytest.mark.parametrize(
    "arguments",
    [
        ["--live"],
        ["--scheduled"],
        ["--scheduled", "--live"],
    ],
)
def test_execution_blocked(
    capsys,
    arguments,
):

    exit_code = sync_supervisor.main(
        arguments
    )

    payload = read_result(capsys)

    assert exit_code == 2
    assert payload["status"] == "blocked"
    assert payload["analytics_committed"] is False
    assert payload["outcome_uncertain"] is False
    assert payload["error_code"] == "execution_blocked"


@pytest.mark.parametrize(
    "live",
    [False, True],
)
def test_successful_worker(
    monkeypatch,
    capsys,
    live,
):

    if live:
        enable_live(monkeypatch)

    payload = success_payload(live=live)

    calls = install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    arguments = (
        ["--live"] if live else []
    )

    assert sync_supervisor.main(arguments) == 0

    assert read_result(capsys) == {
        **payload,
        "trigger_type": "manual",
    }

    assert len(calls) == 1
    assert calls[0]["timeout"] == 600

    assert calls[0]["command"] == [
        sys.executable,
        "-m",
        "app.integrations.sync_reports",
        "--period",
        "D90",
        "--live" if live else "--dry-run",
    ]


@pytest.mark.parametrize(
    "period",
    ["D7", "D90", "D180"],
)
def test_period_forwarding(
    monkeypatch,
    capsys,
    period,
):

    calls = install_worker_result(
        monkeypatch,
        payload=success_payload(),
        exit_code=0,
    )

    assert sync_supervisor.main([
        "--period",
        period,
    ]) == 0

    assert calls[0]["command"][4] == period

    assert read_result(capsys)["status"] == (
        "succeeded"
    )


def test_scheduled_argument_forwarding(
    monkeypatch,
    capsys,
):

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        True,
    )

    calls = install_worker_result(
        monkeypatch,
        payload=success_payload(),
        exit_code=0,
    )

    assert sync_supervisor.main([
        "--scheduled",
    ]) == 0

    assert "--scheduled" in calls[0]["command"]

    result = read_result(capsys)

    assert result["status"] == "succeeded"
    assert result["trigger_type"] == "scheduled"


@pytest.mark.parametrize(
    "live",
    [False, True],
)
def test_execution_timeout(
    monkeypatch,
    capsys,
    live,
):

    if live:
        enable_live(monkeypatch)

    calls = install_worker_failure(
        monkeypatch,
        subprocess.TimeoutExpired(
            cmd=["synthetic-worker"],
            timeout=600,
        ),
    )

    exit_code = sync_supervisor.main(
        ["--live"] if live else []
    )

    payload = read_result(capsys)

    assert exit_code == 4
    assert payload["status"] == "outcome_uncertain"
    assert payload["error_code"] == "timeout"
    assert payload["outcome_uncertain"] is True

    assert payload["analytics_committed"] is (
        None if live else False
    )

    assert len(calls) == 1


@pytest.mark.parametrize(
    "live",
    [False, True],
)
def test_worker_interruption(
    monkeypatch,
    capsys,
    live,
):

    if live:
        enable_live(monkeypatch)

    calls = install_worker_failure(
        monkeypatch,
        KeyboardInterrupt(),
    )

    exit_code = sync_supervisor.main(
        ["--live"] if live else []
    )

    payload = read_result(capsys)

    assert exit_code == 130
    assert payload["status"] == "interrupted"
    assert payload["outcome_uncertain"] is True

    assert payload["analytics_committed"] is (
        None if live else False
    )

    assert len(calls) == 1


def test_worker_failure_is_sanitized(
    monkeypatch,
    capsys,
    caplog,
):

    marker = "SYNTHETIC_SECRET_MUST_NOT_LEAK"

    install_worker_failure(
        monkeypatch,
        RuntimeError(marker),
    )

    assert sync_supervisor.main([]) == 4

    captured = capsys.readouterr()

    payload = json.loads(captured.out)

    assert payload["outcome_uncertain"] is True

    assert marker not in captured.out
    assert marker not in captured.err
    assert marker not in caplog.text


@pytest.mark.parametrize(
    "exit_code,status,uncertain,error_code",
    [
        (1, "failed", False, "database_error"),
        (2, "blocked", False, "execution_blocked"),
        (3, "already_running", False, "concurrent_execution"),
        (4, "outcome_uncertain", True, "unexpected_error"),
        (130, "interrupted", False, "interrupted"),
        (130, "interrupted", True, "interrupted"),
    ],
)
def test_worker_exit_code_forwarding(
    monkeypatch,
    capsys,
    exit_code,
    status,
    uncertain,
    error_code,
):

    payload = {
        "status": status,
        "execution_mode": "dry_run",
        "trigger_type": "manual",
        "analytics_committed": False,
        "outcome_uncertain": uncertain,
        "error_code": error_code,
        "duration_seconds": 2.0,
        "message": "Original worker message.",
    }

    calls = install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=exit_code,
    )

    assert sync_supervisor.main([]) == exit_code

    result = read_result(capsys)

    assert result["status"] == status
    assert result["execution_mode"] == "dry_run"
    assert result["trigger_type"] == "manual"
    assert result["analytics_committed"] is False
    assert result["outcome_uncertain"] is uncertain
    assert result["error_code"] == error_code
    assert result["duration_seconds"] == 2.0

    assert result["message"] != payload["message"]

    if uncertain:
        assert "before retrying" in result["message"]

    assert len(calls) == 1


@pytest.mark.parametrize(
    "payload,exit_code",
    [
        ({}, 0),
        ([], 0),
        (
            {
                "status": "succeeded",
                "execution_mode": "dry_run",
                "analytics_committed": True,
                "outcome_uncertain": False,
            },
            0,
        ),
        (success_payload(), 99),
        (
            {
                "status": "failed",
                "execution_mode": "dry_run",
                "analytics_committed": False,
                "outcome_uncertain": False,
            },
            0,
        ),
    ],
)
def test_invalid_worker_result(
    monkeypatch,
    capsys,
    payload,
    exit_code,
):

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=exit_code,
    )

    assert sync_supervisor.main([]) == 4

    result = read_result(capsys)

    assert result["outcome_uncertain"] is True
    assert result["status"] == "outcome_uncertain"


def test_invalid_worker_json(
    monkeypatch,
    capsys,
):

    install_raw_worker_result(
        monkeypatch,
        stdout="Invalid worker output",
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_custom_execution_deadline(
    monkeypatch,
    capsys,
):

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_MAX_DURATION_SECONDS",
        120,
    )

    calls = install_worker_result(
        monkeypatch,
        payload=success_payload(),
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 0
    assert calls[0]["timeout"] == 120

    read_result(capsys)


@pytest.mark.parametrize(
    "arguments",
    [
        ["--period", "D30"],
        ["--live", "--dry-run"],
        ["--unknown"],
    ],
)
def test_invalid_arguments(arguments):

    with pytest.raises(SystemExit) as error:
        sync_supervisor.main(arguments)

    assert error.value.code == 2


def test_help_does_not_start_worker(capsys):

    with pytest.raises(SystemExit) as error:
        sync_supervisor.main(["--help"])

    assert error.value.code == 0

    assert "--period" in (
        capsys.readouterr().out
    )


# --------------------------------------------------
# Worker output security regression
# --------------------------------------------------


def test_unexpected_sensitive_fields_removed(
    monkeypatch,
    capsys,
    caplog,
):

    marker = "SYNTHETIC_SECRET_MUST_NOT_LEAK"

    payload = {
        **success_payload(),
        "access_token": marker,
        "client_secret": marker,
        "employee_email": marker,
        "raw_response": {
            "private_data": marker,
        },
        "message": marker,
    }

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 0

    captured = capsys.readouterr()

    result = json.loads(captured.out)

    assert result == {
        **success_payload(),
        "trigger_type": "manual",
    }

    assert marker not in captured.out
    assert marker not in captured.err
    assert marker not in caplog.text


def test_raw_worker_error_message_removed(
    monkeypatch,
    capsys,
    caplog,
):

    marker = "SYNTHETIC_SECRET_MUST_NOT_LEAK"

    install_worker_result(
        monkeypatch,
        payload={
            "status": "failed",
            "execution_mode": "dry_run",
            "analytics_committed": False,
            "outcome_uncertain": False,
            "error_code": "database_error",
            "message": marker,
            "traceback": marker,
        },
        exit_code=1,
    )

    assert sync_supervisor.main([]) == 1

    captured = capsys.readouterr()

    result = json.loads(captured.out)

    assert result["error_code"] == "database_error"

    assert marker not in captured.out
    assert marker not in captured.err
    assert marker not in caplog.text


@pytest.mark.parametrize(
    "error_code",
    [
        None,
        "",
        "unknown_error",
        "SYNTHETIC_SECRET_MUST_NOT_LEAK",
        123,
        [],
        {},
    ],
)
def test_invalid_error_code_rejected(
    monkeypatch,
    capsys,
    error_code,
):

    install_worker_result(
        monkeypatch,
        payload={
            "status": "failed",
            "execution_mode": "dry_run",
            "analytics_committed": False,
            "outcome_uncertain": False,
            "error_code": error_code,
        },
        exit_code=1,
    )

    assert sync_supervisor.main([]) == 4

    result = read_result(capsys)

    assert result["error_code"] == "unexpected_error"
    assert result["outcome_uncertain"] is True


def test_missing_error_code_rejected(
    monkeypatch,
    capsys,
):

    install_worker_result(
        monkeypatch,
        payload={
            "status": "failed",
            "execution_mode": "dry_run",
            "analytics_committed": False,
            "outcome_uncertain": False,
        },
        exit_code=1,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_duplicate_json_keys_rejected(
    monkeypatch,
    capsys,
):

    raw_output = (
        '{"status":"succeeded",'
        '"status":"succeeded",'
        '"execution_mode":"dry_run",'
        '"analytics_committed":false,'
        '"outcome_uncertain":false}'
    )

    install_raw_worker_result(
        monkeypatch,
        stdout=raw_output,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_oversized_worker_output_rejected(
    monkeypatch,
    capsys,
):

    payload = {
        **success_payload(),
        "unexpected_data": "x" * 20000,
    }

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


@pytest.mark.parametrize(
    "duration",
    [
        -1,
        86401,
        True,
        "2.0",
        None,
        float("nan"),
        float("inf"),
        float("-inf"),
    ],
)
def test_invalid_duration_rejected(
    monkeypatch,
    capsys,
    duration,
):

    payload = {
        **success_payload(),
        "duration_seconds": duration,
    }

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


@pytest.mark.parametrize(
    "history_id",
    [
        0,
        -1,
        True,
        "1",
        None,
        9223372036854775808,
    ],
)
def test_invalid_history_id_rejected(
    monkeypatch,
    capsys,
    history_id,
):

    payload = {
        **success_payload(),
        "history_id": history_id,
    }

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


@pytest.mark.parametrize(
    "recovered_runs",
    [-1, True, "0", None],
)
def test_invalid_recovered_count_rejected(
    monkeypatch,
    capsys,
    recovered_runs,
):

    payload = {
        **success_payload(),
        "recovered_interrupted_runs": recovered_runs,
    }

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_trigger_type_mismatch_rejected(
    monkeypatch,
    capsys,
):

    install_worker_result(
        monkeypatch,
        payload={
            **success_payload(),
            "trigger_type": "scheduled",
        },
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_worker_stderr_not_exposed(
    monkeypatch,
    capsys,
    caplog,
):

    marker = "SYNTHETIC_SECRET_MUST_NOT_LEAK"

    install_raw_worker_result(
        monkeypatch,
        stdout=json.dumps(success_payload()),
        exit_code=0,
        stderr=marker,
    )

    assert sync_supervisor.main([]) == 0

    captured = capsys.readouterr()

    assert marker not in captured.out
    assert marker not in captured.err
    assert marker not in caplog.text


def test_missing_commit_state_rejected(
    monkeypatch,
    capsys,
):

    payload = success_payload()

    del payload["analytics_committed"]

    install_worker_result(
        monkeypatch,
        payload=payload,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_success_with_error_code_rejected(
    monkeypatch,
    capsys,
):

    install_worker_result(
        monkeypatch,
        payload={
            **success_payload(),
            "error_code": "database_error",
        },
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


def test_live_uncertain_commit_preserved(
    monkeypatch,
    capsys,
):

    enable_live(monkeypatch)

    calls = install_worker_result(
        monkeypatch,
        payload={
            "status": "outcome_uncertain",
            "execution_mode": "live",
            "trigger_type": "manual",
            "analytics_committed": None,
            "outcome_uncertain": True,
            "error_code": "database_error",
            "duration_seconds": 2.0,
        },
        exit_code=4,
    )

    assert sync_supervisor.main(["--live"]) == 4

    result = read_result(capsys)

    assert result["analytics_committed"] is None
    assert result["outcome_uncertain"] is True
    assert result["error_code"] == "database_error"

    assert len(calls) == 1


# --------------------------------------------------
# Privacy release enforcement
# --------------------------------------------------


@pytest.mark.parametrize(
    "scheduled",
    [False, True],
)
def test_live_worker_requires_privacy_approval(
    monkeypatch,
    capsys,
    scheduled,
):

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        True,
    )

    arguments = ["--live"]

    if scheduled:
        arguments.append("--scheduled")

    assert sync_supervisor.main(arguments) == 2

    result = read_result(capsys)

    assert result["status"] == "blocked"
    assert result["analytics_committed"] is False
    assert result["outcome_uncertain"] is False


def test_privacy_approval_does_not_enable_live_sync(
    monkeypatch,
    capsys,
):

    monkeypatch.setattr(
        sync_supervisor.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    assert sync_supervisor.main(["--live"]) == 2

    assert read_result(capsys)["status"] == "blocked"


def test_dry_run_allowed_without_privacy_approval(
    monkeypatch,
    capsys,
):

    calls = install_worker_result(
        monkeypatch,
        payload=success_payload(),
        exit_code=0,
    )

    assert sync_supervisor.main(["--dry-run"]) == 0

    result = read_result(capsys)

    assert result["analytics_committed"] is False
    assert result["execution_mode"] == "dry_run"
    assert len(calls) == 1


def test_scheduled_live_requires_scheduled_approval(
    monkeypatch,
    capsys,
):

    enable_live(monkeypatch)

    assert sync_supervisor.main([
        "--live",
        "--scheduled",
    ]) == 2

    assert read_result(capsys)["status"] == "blocked"


def test_scheduled_live_allowed_with_all_approvals(
    monkeypatch,
    capsys,
):

    enable_live(monkeypatch)

    monkeypatch.setattr(
        sync_supervisor.settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        True,
    )

    calls = install_worker_result(
        monkeypatch,
        payload=success_payload(live=True),
        exit_code=0,
    )

    assert sync_supervisor.main([
        "--live",
        "--scheduled",
    ]) == 0

    result = read_result(capsys)

    assert result["analytics_committed"] is True
    assert result["trigger_type"] == "scheduled"
    assert len(calls) == 1


# --------------------------------------------------
# Bounded worker output and uncertainty handling
# --------------------------------------------------


@pytest.mark.parametrize(
    "live",
    [False, True],
)
def test_worker_output_limit_failure(
    monkeypatch,
    capsys,
    caplog,
    live,
):

    if live:
        enable_live(monkeypatch)

    marker = "SYNTHETIC_PRIVATE_WORKER_OUTPUT"

    calls = install_worker_failure(
        monkeypatch,
        sync_supervisor.WorkerOutputLimitExceeded(
            marker
        ),
    )

    arguments = ["--live"] if live else []

    assert sync_supervisor.main(arguments) == 4

    captured = capsys.readouterr()

    result = json.loads(captured.out)

    assert result["status"] == "outcome_uncertain"
    assert result["error_code"] == "unexpected_error"
    assert result["outcome_uncertain"] is True

    assert result["analytics_committed"] is (
        None if live else False
    )

    assert len(calls) == 1

    assert marker not in captured.out
    assert marker not in captured.err
    assert marker not in caplog.text


def test_multibyte_output_limit_rejected(
    monkeypatch,
    capsys,
):

    payload = {
        **success_payload(),
        "unexpected_data": "\u00e9" * 10000,
    }

    raw_output = json.dumps(
        payload,
        ensure_ascii=False,
    )

    assert len(raw_output) < (
        sync_supervisor._MAX_WORKER_OUTPUT_LENGTH
    )

    assert len(raw_output.encode("utf-8")) > (
        sync_supervisor._MAX_WORKER_OUTPUT_LENGTH
    )

    install_raw_worker_result(
        monkeypatch,
        stdout=raw_output,
        exit_code=0,
    )

    assert sync_supervisor.main([]) == 4

    assert read_result(capsys)[
        "outcome_uncertain"
    ] is True


@pytest.mark.parametrize(
    "timeout",
    [
        0,
        -1,
        True,
        None,
        "10",
        float("nan"),
        float("inf"),
    ],
)
def test_invalid_worker_deadline_rejected(
    monkeypatch,
    timeout,
):

    def forbidden_popen(*args, **kwargs):

        pytest.fail(
            "Invalid deadline started a process."
        )

    monkeypatch.setattr(
        sync_supervisor.subprocess,
        "Popen",
        forbidden_popen,
    )

    with pytest.raises(
        sync_supervisor.WorkerExecutionError
    ):

        REAL_RUN_WORKER(
            [sys.executable, "-c", "pass"],
            timeout=timeout,
        )


# --------------------------------------------------
# Bounded stdout reader unit tests
# --------------------------------------------------


@pytest.mark.parametrize(
    "size",
    [
        0,
        1,
        4096,
        16383,
        16384,
    ],
)
def test_stdout_reader_accepts_permitted_sizes(size):

    result_queue = sync_supervisor.queue.Queue(
        maxsize=1
    )

    stream = io.BytesIO(
        b"x" * size
    )

    sync_supervisor._read_worker_stdout(
        stream,
        result_queue,
    )

    status, output = result_queue.get_nowait()

    assert status == "success"
    assert output == b"x" * size


@pytest.mark.parametrize(
    "size",
    [16385, 20000, 100000],
)
def test_stdout_reader_rejects_excessive_sizes(size):

    result_queue = sync_supervisor.queue.Queue(
        maxsize=1
    )

    stream = io.BytesIO(
        b"x" * size
    )

    sync_supervisor._read_worker_stdout(
        stream,
        result_queue,
    )

    status, output = result_queue.get_nowait()

    assert status == "output_limit"
    assert output is None

    assert stream.tell() <= (
        sync_supervisor._MAX_WORKER_OUTPUT_LENGTH + 1
    )


def test_stdout_reader_handles_read_failure():

    class BrokenStream:

        def read(self, size):

            raise OSError(
                "Synthetic private read failure"
            )

    result_queue = sync_supervisor.queue.Queue(
        maxsize=1
    )

    sync_supervisor._read_worker_stdout(
        BrokenStream(),
        result_queue,
    )

    assert result_queue.get_nowait() == (
        "read_error",
        None,
    )


def test_stdout_reader_rejects_nonbinary_stream():

    result_queue = sync_supervisor.queue.Queue(
        maxsize=1
    )

    sync_supervisor._read_worker_stdout(
        io.StringIO("invalid"),
        result_queue,
    )

    assert result_queue.get_nowait() == (
        "read_error",
        None,
    )


# --------------------------------------------------
# Real synthetic subprocess tests
#
# These tests do not execute sync_reports.
# They do not access Microsoft Graph, Key Vault,
# or the application database.
# --------------------------------------------------


@pytest.fixture
def tracked_processes(monkeypatch):

    processes = []

    def tracked_popen(*args, **kwargs):

        process = REAL_POPEN(
            *args,
            **kwargs,
        )

        processes.append(process)

        return process

    monkeypatch.setattr(
        sync_supervisor.subprocess,
        "Popen",
        tracked_popen,
    )

    try:

        yield processes

    finally:

        for process in processes:

            if process.poll() is None:

                process.kill()

                process.wait(timeout=10)

            if (
                process.stdout is not None
                and not process.stdout.closed
            ):

                process.stdout.close()


def test_real_worker_normal_output(
    tracked_processes,
):

    result = REAL_RUN_WORKER(
        [
            sys.executable,
            "-c",
            "print('worker-ok')",
        ],
        timeout=10,
    )

    assert result.returncode == 0
    assert result.stdout.strip() == "worker-ok"
    assert result.stderr is None

    assert len(tracked_processes) == 1

    process = tracked_processes[0]

    assert process.poll() == 0
    assert process.stdout.closed


def test_real_worker_exact_output_limit(
    tracked_processes,
):

    limit = (
        sync_supervisor._MAX_WORKER_OUTPUT_LENGTH
    )

    result = REAL_RUN_WORKER(
        [
            sys.executable,
            "-c",
            (
                "import sys; "
                f"sys.stdout.buffer.write(b'x' * {limit})"
            ),
        ],
        timeout=10,
    )

    assert result.returncode == 0

    assert len(
        result.stdout.encode("utf-8")
    ) == limit

    assert tracked_processes[0].stdout.closed


def test_real_worker_output_limit_terminates_process(
    tracked_processes,
):

    with pytest.raises(
        sync_supervisor.WorkerOutputLimitExceeded
    ):

        REAL_RUN_WORKER(
            [
                sys.executable,
                "-c",
                (
                    "import sys, time; "
                    "sys.stdout.buffer.write(b'x' * 1000000); "
                    "sys.stdout.flush(); "
                    "time.sleep(30)"
                ),
            ],
            timeout=10,
        )

    assert len(tracked_processes) == 1

    process = tracked_processes[0]

    assert process.poll() is not None
    assert process.stdout.closed


def test_real_worker_timeout_terminates_process(
    tracked_processes,
):

    started_at = monotonic()

    with pytest.raises(
        subprocess.TimeoutExpired
    ):

        REAL_RUN_WORKER(
            [
                sys.executable,
                "-c",
                "import time; time.sleep(30)",
            ],
            timeout=2,
        )

    elapsed = monotonic() - started_at

    assert elapsed < 15

    assert len(tracked_processes) == 1

    process = tracked_processes[0]

    assert process.poll() is not None
    assert process.stdout.closed


def test_real_worker_stderr_discarded(
    tracked_processes,
    capfd,
):

    marker = "SYNTHETIC_PRIVATE_STDERR"

    result = REAL_RUN_WORKER(
        [
            sys.executable,
            "-c",
            (
                "import sys; "
                f"sys.stderr.write('{marker}' * 100000); "
                "print('worker-ok')"
            ),
        ],
        timeout=10,
    )

    captured = capfd.readouterr()

    assert result.returncode == 0
    assert result.stdout.strip() == "worker-ok"
    assert result.stderr is None

    assert marker not in captured.out
    assert marker not in captured.err

    assert tracked_processes[0].stdout.closed


def test_real_worker_invalid_utf8_rejected(
    tracked_processes,
):

    with pytest.raises(UnicodeDecodeError):

        REAL_RUN_WORKER(
            [
                sys.executable,
                "-c",
                (
                    "import sys; "
                    "sys.stdout.buffer.write(bytes([255]))"
                ),
            ],
            timeout=10,
        )

    assert tracked_processes[0].poll() is not None
    assert tracked_processes[0].stdout.closed


def test_real_worker_nonzero_exit_preserved(
    tracked_processes,
):

    result = REAL_RUN_WORKER(
        [
            sys.executable,
            "-c",
            "import sys; sys.exit(7)",
        ],
        timeout=10,
    )

    assert result.returncode == 7
    assert result.stdout == ""
    assert tracked_processes[0].stdout.closed


def test_worker_launch_uses_secure_process_options(
    monkeypatch,
):

    calls = []

    def inspect_popen(command, **kwargs):

        calls.append(kwargs.copy())

        return REAL_POPEN(
            command,
            **kwargs,
        )

    monkeypatch.setattr(
        sync_supervisor.subprocess,
        "Popen",
        inspect_popen,
    )

    result = REAL_RUN_WORKER(
        [
            sys.executable,
            "-c",
            "print('ok')",
        ],
        timeout=10,
    )

    assert result.returncode == 0
    assert len(calls) == 1

    options = calls[0]

    assert options["shell"] is False
    assert options["close_fds"] is True
    assert options["stdin"] == subprocess.DEVNULL
    assert options["stdout"] == subprocess.PIPE
    assert options["stderr"] == subprocess.DEVNULL
    assert options["bufsize"] == 0


# --------------------------------------------------
# Worker termination and cleanup unit tests
# --------------------------------------------------


def test_terminate_worker_already_exited():

    class FinishedProcess:

        def poll(self):
            return 0

        def kill(self):

            pytest.fail(
                "Completed process must not be killed."
            )

        def wait(self, timeout):

            assert timeout == (
                sync_supervisor
                ._WORKER_CLEANUP_TIMEOUT_SECONDS
            )

            return 0

    assert sync_supervisor._terminate_worker(
        FinishedProcess()
    ) is True


def test_terminate_worker_running_process():

    class RunningProcess:

        def __init__(self):

            self.returncode = None
            self.kill_called = False
            self.wait_called = False

        def poll(self):

            return self.returncode

        def kill(self):

            self.kill_called = True
            self.returncode = -9

        def wait(self, timeout):

            self.wait_called = True

            assert timeout == (
                sync_supervisor
                ._WORKER_CLEANUP_TIMEOUT_SECONDS
            )

            return self.returncode

    process = RunningProcess()

    assert sync_supervisor._terminate_worker(
        process
    ) is True

    assert process.kill_called is True
    assert process.wait_called is True
    assert process.poll() is not None


def test_terminate_worker_failure_is_sanitized(
    caplog,
):

    marker = "SYNTHETIC_PRIVATE_TERMINATION_ERROR"

    class BrokenProcess:

        def poll(self):

            return None

        def kill(self):

            raise OSError(marker)

    assert sync_supervisor._terminate_worker(
        BrokenProcess()
    ) is False

    assert marker not in caplog.text


def test_terminate_worker_cleanup_timeout(
    caplog,
):

    class SlowProcess:

        def poll(self):

            return None

        def kill(self):

            pass

        def wait(self, timeout):

            raise subprocess.TimeoutExpired(
                cmd=["synthetic-worker"],
                timeout=timeout,
            )

    assert sync_supervisor._terminate_worker(
        SlowProcess()
    ) is False

    assert (
        "termination could not be confirmed"
        in caplog.text
    )


def test_worker_interruption_cleans_up_process(
    monkeypatch,
    tracked_processes,
):

    original_queue = sync_supervisor.queue.Queue

    class InterruptedQueue(original_queue):

        def get(self, *args, **kwargs):

            raise KeyboardInterrupt()

    monkeypatch.setattr(
        sync_supervisor.queue,
        "Queue",
        InterruptedQueue,
    )

    with pytest.raises(KeyboardInterrupt):

        REAL_RUN_WORKER(
            [
                sys.executable,
                "-c",
                "import time; time.sleep(30)",
            ],
            timeout=10,
        )

    assert len(tracked_processes) == 1

    process = tracked_processes[0]

    assert process.poll() is not None
    assert process.stdout.closed


def test_worker_process_launch_failure(
    monkeypatch,
):

    def failed_popen(*args, **kwargs):

        raise OSError(
            "Synthetic process creation failure"
        )

    monkeypatch.setattr(
        sync_supervisor.subprocess,
        "Popen",
        failed_popen,
    )

    with pytest.raises(OSError):

        REAL_RUN_WORKER(
            [sys.executable, "-c", "pass"],
            timeout=10,
        )


def test_expired_deadline_rejected():

    with pytest.raises(
        subprocess.TimeoutExpired
    ):

        sync_supervisor._remaining_seconds(
            monotonic() - 1,
            ["synthetic-worker"],
            10,
        )
