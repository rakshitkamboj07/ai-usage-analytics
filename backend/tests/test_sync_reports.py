
import json

import pytest

from app.collectors.graph_sync import (
    GraphSyncOutcome,
    SyncAlreadyRunning,
    SyncExecutionBlocked,
    SyncExecutionFailed,
)

from app.integrations import sync_reports


def install_failure(monkeypatch, failure):

    def failed_sync(**kwargs):

        raise failure

    monkeypatch.setattr(
        sync_reports,
        "run_graph_sync",
        failed_sync,
    )


def read_output(capsys):

    captured = capsys.readouterr()

    return json.loads(captured.out)


@pytest.mark.parametrize(
    "arguments, expected_live, expected_trigger, expected_period",
    [
        ([], False, "manual", "D90"),
        (["--dry-run"], False, "manual", "D90"),
        (["--live"], True, "manual", "D90"),
        (["--scheduled"], False, "scheduled", "D90"),
        (
            ["--scheduled", "--live"],
            True,
            "scheduled",
            "D90",
        ),
        (
            ["--period", "D7"],
            False,
            "manual",
            "D7",
        ),
        (
            ["--period", "D180"],
            False,
            "manual",
            "D180",
        ),
    ],
)
def test_successful_execution(
    monkeypatch,
    capsys,
    arguments,
    expected_live,
    expected_trigger,
    expected_period,
):

    calls = []

    def fake_sync(
        *,
        period,
        live,
        trigger_type,
    ):

        calls.append({
            "period": period,
            "live": live,
            "trigger_type": trigger_type,
        })

        return GraphSyncOutcome(
            history_id=1,
            execution_mode=(
                "live" if live else "dry_run"
            ),
            analytics_committed=live,
            recovered_interrupted_runs=0,
        )

    monkeypatch.setattr(
        sync_reports,
        "run_graph_sync",
        fake_sync,
    )

    exit_code = sync_reports.main(
        arguments
    )

    payload = read_output(capsys)

    assert exit_code == 0

    assert payload["status"] == "succeeded"

    assert payload["history_id"] == 1

    assert payload["analytics_committed"] is expected_live

    assert payload["outcome_uncertain"] is False

    assert payload["duration_seconds"] >= 0

    assert payload["recovered_interrupted_runs"] == 0

    assert payload["execution_mode"] == (
        "live" if expected_live else "dry_run"
    )

    assert calls == [{
        "period": expected_period,
        "live": expected_live,
        "trigger_type": expected_trigger,
    }]


@pytest.mark.parametrize(
    "arguments",
    [
        ["--live"],
        ["--scheduled", "--dry-run"],
        ["--scheduled", "--live"],
    ],
)
def test_blocked_execution(
    monkeypatch,
    capsys,
    arguments,
):

    install_failure(
        monkeypatch,
        SyncExecutionBlocked(
            "Synthetic blocked execution"
        ),
    )

    exit_code = sync_reports.main(
        arguments
    )

    payload = read_output(capsys)

    assert exit_code == 2

    assert payload["status"] == "blocked"

    assert (
        payload["error_code"]
        == "execution_blocked"
    )

    assert payload["analytics_committed"] is False

    assert payload["outcome_uncertain"] is False

    assert payload["execution_mode"] == (
        "live" if "--live" in arguments
        else "dry_run"
    )

    assert payload["trigger_type"] == (
        "scheduled"
        if "--scheduled" in arguments
        else "manual"
    )


def test_concurrent_execution(
    monkeypatch,
    capsys,
):

    install_failure(
        monkeypatch,
        SyncAlreadyRunning(
            "Synthetic concurrent execution"
        ),
    )

    exit_code = sync_reports.main([])

    payload = read_output(capsys)

    assert exit_code == 3

    assert payload["status"] == "already_running"

    assert (
        payload["error_code"]
        == "concurrent_execution"
    )

    assert payload["analytics_committed"] is False

    assert payload["outcome_uncertain"] is False


@pytest.mark.parametrize(
    "error_code",
    [
        "configuration_error",
        "credential_error",
        "graph_request_error",
        "data_validation_error",
        "database_error",
        "timeout",
        "unexpected_error",
    ],
)
def test_confirmed_execution_failure(
    monkeypatch,
    capsys,
    error_code,
):

    install_failure(
        monkeypatch,
        SyncExecutionFailed(
            error_code
        ),
    )

    exit_code = sync_reports.main([])

    payload = read_output(capsys)

    assert exit_code == 1

    assert payload["status"] == "failed"

    assert payload["error_code"] == error_code

    assert payload["analytics_committed"] is False

    assert payload["outcome_uncertain"] is False


@pytest.mark.parametrize(
    "arguments, expected_committed",
    [
        (["--dry-run"], False),
        (["--live"], None),
    ],
)
def test_uncertain_execution_outcome(
    monkeypatch,
    capsys,
    arguments,
    expected_committed,
):

    install_failure(
        monkeypatch,
        SyncExecutionFailed(
            "database_error",
            outcome_uncertain=True,
        ),
    )

    exit_code = sync_reports.main(
        arguments
    )

    payload = read_output(capsys)

    assert exit_code == 4

    assert payload["status"] == "outcome_uncertain"

    assert payload["error_code"] == "database_error"

    assert payload["outcome_uncertain"] is True

    assert (
        payload["analytics_committed"]
        is expected_committed
    )

    assert "history" in payload["message"].lower()

    assert "retrying" in payload["message"].lower()


def test_confirmed_interruption(
    monkeypatch,
    capsys,
):

    install_failure(
        monkeypatch,
        SyncExecutionFailed(
            "interrupted"
        ),
    )

    exit_code = sync_reports.main([])

    payload = read_output(capsys)

    assert exit_code == 130

    assert payload["status"] == "interrupted"

    assert payload["error_code"] == "interrupted"

    assert payload["analytics_committed"] is False

    assert payload["outcome_uncertain"] is False


@pytest.mark.parametrize(
    "arguments, expected_committed",
    [
        (["--dry-run"], False),
        (["--live"], None),
    ],
)
def test_unhandled_keyboard_interrupt(
    monkeypatch,
    capsys,
    arguments,
    expected_committed,
):

    install_failure(
        monkeypatch,
        KeyboardInterrupt(),
    )

    exit_code = sync_reports.main(
        arguments
    )

    payload = read_output(capsys)

    assert exit_code == 130

    assert payload["status"] == "interrupted"

    assert payload["outcome_uncertain"] is True

    assert (
        payload["analytics_committed"]
        is expected_committed
    )


@pytest.mark.parametrize(
    "arguments, expected_committed",
    [
        (["--dry-run"], False),
        (["--live"], None),
    ],
)
def test_unexpected_failure_is_sanitized(
    monkeypatch,
    capsys,
    caplog,
    arguments,
    expected_committed,
):

    sensitive_marker = (
        "SYNTHETIC_SECRET_MUST_NOT_BE_EXPOSED"
    )

    install_failure(
        monkeypatch,
        RuntimeError(
            sensitive_marker
        ),
    )

    exit_code = sync_reports.main(
        arguments
    )

    captured = capsys.readouterr()

    payload = json.loads(
        captured.out
    )

    assert exit_code == 4

    assert payload["status"] == "outcome_uncertain"

    assert payload["error_code"] == "unexpected_error"

    assert payload["outcome_uncertain"] is True

    assert (
        payload["analytics_committed"]
        is expected_committed
    )

    assert sensitive_marker not in captured.out

    assert sensitive_marker not in captured.err

    assert sensitive_marker not in caplog.text


@pytest.mark.parametrize(
    "arguments",
    [
        ["--period", "D30"],
        ["--live", "--dry-run"],
        ["--unknown"],
        ["--period"],
    ],
)
def test_invalid_arguments(
    monkeypatch,
    capsys,
    arguments,
):

    def forbidden_sync(**kwargs):

        pytest.fail(
            "Invalid CLI arguments must not "
            "start synchronization."
        )

    monkeypatch.setattr(
        sync_reports,
        "run_graph_sync",
        forbidden_sync,
    )

    with pytest.raises(SystemExit) as error:

        sync_reports.main(arguments)

    assert error.value.code == 2

    captured = capsys.readouterr()

    assert "error:" in captured.err.lower()


def test_help_does_not_start_synchronization(
    monkeypatch,
    capsys,
):

    def forbidden_sync(**kwargs):

        pytest.fail(
            "CLI help must not start synchronization."
        )

    monkeypatch.setattr(
        sync_reports,
        "run_graph_sync",
        forbidden_sync,
    )

    with pytest.raises(SystemExit) as error:

        sync_reports.main(
            ["--help"]
        )

    assert error.value.code == 0

    captured = capsys.readouterr()

    assert "--period" in captured.out
    assert "--dry-run" in captured.out
    assert "--live" in captured.out
    assert "--scheduled" in captured.out


def test_uncertain_outcome_is_not_retried(
    monkeypatch,
    capsys,
):

    calls = []

    def uncertain_sync(**kwargs):

        calls.append(kwargs)

        raise SyncExecutionFailed(
            "database_error",
            outcome_uncertain=True,
        )

    monkeypatch.setattr(
        sync_reports,
        "run_graph_sync",
        uncertain_sync,
    )

    exit_code = sync_reports.main(
        ["--live"]
    )

    payload = read_output(capsys)

    assert exit_code == 4

    assert len(calls) == 1

    assert payload["outcome_uncertain"] is True

    assert payload["analytics_committed"] is None


def test_success_response_contains_no_report_metadata(
    monkeypatch,
    capsys,
):

    def fake_sync(**kwargs):

        return GraphSyncOutcome(
            history_id=1,
            execution_mode="dry_run",
            analytics_committed=False,
            recovered_interrupted_runs=0,
        )

    monkeypatch.setattr(
        sync_reports,
        "run_graph_sync",
        fake_sync,
    )

    exit_code = sync_reports.main([])

    payload = read_output(capsys)

    assert exit_code == 0

    allowed_fields = {
        "status",
        "duration_seconds",
        "outcome_uncertain",
        "history_id",
        "execution_mode",
        "analytics_committed",
        "recovered_interrupted_runs",
    }

    assert set(payload) == allowed_fields
