
import os

from dataclasses import dataclass
from datetime import datetime, timezone

import pytest

from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.engine import Connection, make_url
from sqlalchemy.engine.base import RootTransaction
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.db.base import Base
from app.models import SyncHistory, Department
from app.collectors import graph_sync


_REPORT_METADATA_FIELDS = (
    "directory_users",
    "subscribed_skus",
    "copilot_usage_rows",
    "teams_activity_rows",
    "organization_aggregates",
    "department_aggregates",
    "department_license_aggregates",
    "unmatched_report_rows",
    "report_refresh_date",
)


@dataclass
class FakeSyncResult:

    period_code: str = "D90"
    directory_users: int = 40
    subscribed_skus: int = 2
    copilot_usage_rows: int = 40
    teams_activity_rows: int = 0
    organization_aggregates: int = 1
    department_aggregates: int = 2
    department_license_aggregates: int = 2
    unmatched_report_rows: int = 0


@pytest.fixture
def test_engine(monkeypatch):

    database_url = os.environ.get(
        "TEST_DATABASE_URL"
    )

    if not database_url:
        pytest.fail(
            "TEST_DATABASE_URL must be configured."
        )

    url = make_url(database_url)

    if (
        url.database != "ai_usage_analytics_test"
        or url.host not in {
            "localhost",
            "127.0.0.1",
            "::1",
        }
        or url.get_backend_name() != "postgresql"
        or url.query
    ):
        pytest.fail(
            "Unsafe test database configuration."
        )

    engine = create_engine(
        url,
        echo=False,
        hide_parameters=True,
        pool_pre_ping=True,
    )

    try:

        with engine.connect() as connection:

            database_name = connection.scalar(
                text("SELECT current_database()")
            )

            assert (
                database_name
                == "ai_usage_analytics_test"
            )

        if inspect(engine).get_table_names():

            pytest.fail(
                "Test database must be empty."
            )

        Base.metadata.create_all(engine)

        try:

            monkeypatch.setattr(
                graph_sync,
                "engine",
                engine,
            )

            monkeypatch.setattr(
                settings,
                "GRAPH_SYNC_LIVE_ENABLED",
                False,
            )

            monkeypatch.setattr(
                settings,
                "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
                False,
            )

            monkeypatch.setattr(
                settings,
                "GRAPH_SYNC_SCHEDULED_ENABLED",
                False,
            )

            def forbidden_graph_client():

                pytest.fail(
                    "Unexpected Graph client initialization."
                )

            monkeypatch.setattr(
                graph_sync,
                "MicrosoftGraphClient",
                forbidden_graph_client,
            )

            yield engine

        finally:

            Base.metadata.drop_all(engine)

    finally:

        engine.dispose()


def install_fake_sync(
    monkeypatch,
    *,
    failure=None,
    result=None,
    after_write=None,
):

    state = {
        "calls": 0,
    }

    monkeypatch.setattr(
        graph_sync,
        "MicrosoftGraphClient",
        lambda: object(),
    )

    def fake_sync(db, client, period):

        state["calls"] += 1

        with db.begin():

            db.add(
                Department(
                    name="Synthetic Test Department"
                )
            )

            db.flush()

        if after_write is not None:

            after_write()

        if failure is not None:

            raise failure

        if result is not None:

            return result

        return FakeSyncResult(
            period_code=period
        )

    monkeypatch.setattr(
        graph_sync,
        "sync_microsoft_graph",
        fake_sync,
    )

    return state


def get_history(engine):

    with Session(engine) as db:

        return db.scalars(
            select(SyncHistory)
            .order_by(SyncHistory.id)
        ).all()


def get_departments(engine):

    with Session(engine) as db:

        return db.scalars(
            select(Department)
        ).all()


def assert_report_metadata_cleared(history):

    for field in _REPORT_METADATA_FIELDS:

        assert getattr(history, field) is None, (
            f"Unexpected retained metadata: {field}"
        )


def assert_lock_available(engine):

    independent_engine = create_engine(
        engine.url,
        poolclass=NullPool,
        echo=False,
        hide_parameters=True,
    )

    try:

        with independent_engine.connect() as connection:

            acquired = connection.scalar(
                text(
                    "SELECT pg_try_advisory_lock(:lock_id)"
                ),
                {
                    "lock_id":
                        graph_sync._GRAPH_SYNC_LOCK_ID,
                },
            )

            try:

                assert acquired is True

            finally:

                if acquired:

                    released = connection.scalar(
                        text(
                            "SELECT pg_advisory_unlock(:lock_id)"
                        ),
                        {
                            "lock_id":
                                graph_sync._GRAPH_SYNC_LOCK_ID,
                        },
                    )

                    assert released is True

                connection.commit()

    finally:

        independent_engine.dispose()


def enable_live_sync(monkeypatch):

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )


def assert_final_history(
    engine,
    *,
    status,
    error_code=None,
    execution_mode="dry_run",
):

    records = get_history(engine)

    assert len(records) == 1

    history = records[0]

    assert history.status == status
    assert history.error_code == error_code
    assert history.execution_mode == execution_mode
    assert history.completed_at is not None
    assert history.duration_seconds >= 0

    assert_report_metadata_cleared(history)

    return history


def test_live_disabled_by_default(test_engine):

    with pytest.raises(
        graph_sync.SyncExecutionBlocked
    ):

        graph_sync.run_graph_sync(
            live=True
        )

    assert get_history(test_engine) == []
    assert get_departments(test_engine) == []


def test_scheduled_disabled_by_default(test_engine):

    with pytest.raises(
        graph_sync.SyncExecutionBlocked
    ):

        graph_sync.run_graph_sync(
            trigger_type="scheduled"
        )

    assert get_history(test_engine) == []


def test_invalid_period_rejected(test_engine):

    with pytest.raises(
        graph_sync.SyncExecutionBlocked
    ):

        graph_sync.run_graph_sync(
            period="D30"
        )

    assert get_history(test_engine) == []


def test_invalid_trigger_rejected(test_engine):

    with pytest.raises(
        graph_sync.SyncExecutionBlocked
    ):

        graph_sync.run_graph_sync(
            trigger_type="unknown"
        )

    assert get_history(test_engine) == []


def test_concurrent_execution_rejected(test_engine):

    with test_engine.connect() as connection:

        acquired = connection.scalar(
            text(
                "SELECT pg_try_advisory_lock(:lock_id)"
            ),
            {
                "lock_id":
                    graph_sync._GRAPH_SYNC_LOCK_ID,
            },
        )

        connection.commit()

        assert acquired is True

        try:

            with pytest.raises(
                graph_sync.SyncAlreadyRunning
            ):

                graph_sync.run_graph_sync()

        finally:

            released = connection.scalar(
                text(
                    "SELECT pg_advisory_unlock(:lock_id)"
                ),
                {
                    "lock_id":
                        graph_sync._GRAPH_SYNC_LOCK_ID,
                },
            )

            assert released is True

            connection.commit()

    assert get_history(test_engine) == []

    assert_lock_available(test_engine)


def test_default_execution_is_dry_run(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync()

    assert outcome.execution_mode == "dry_run"
    assert outcome.analytics_committed is False


def test_dry_run_rolls_back_analytics(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    graph_sync.run_graph_sync(
        live=False
    )

    assert get_departments(test_engine) == []


def test_dry_run_history_persisted(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync()

    history = assert_final_history(
        test_engine,
        status="succeeded",
    )

    assert history.id == outcome.history_id
    assert history.period_code == "D90"


def test_successful_live_commit(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    enable_live_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync(
        live=True
    )

    assert outcome.analytics_committed is True
    assert outcome.execution_mode == "live"

    assert len(
        get_departments(test_engine)
    ) == 1

    assert_final_history(
        test_engine,
        status="succeeded",
        execution_mode="live",
    )


def test_failed_live_run_rolls_back(
    test_engine,
    monkeypatch,
):

    install_fake_sync(
        monkeypatch,
        failure=ValueError(
            "Synthetic validation failure"
        ),
    )

    enable_live_sync(monkeypatch)

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync(
            live=True
        )

    assert (
        error.value.error_code
        == "data_validation_error"
    )

    assert get_departments(test_engine) == []

    assert_final_history(
        test_engine,
        status="failed",
        error_code="data_validation_error",
        execution_mode="live",
    )


def test_failed_dry_run_rolls_back(
    test_engine,
    monkeypatch,
):

    install_fake_sync(
        monkeypatch,
        failure=RuntimeError(
            "Synthetic execution failure"
        ),
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ):

        graph_sync.run_graph_sync()

    assert get_departments(test_engine) == []

    assert_final_history(
        test_engine,
        status="failed",
        error_code="unexpected_error",
    )


def test_keyboard_interrupt_handling(
    test_engine,
    monkeypatch,
):

    install_fake_sync(
        monkeypatch,
        failure=KeyboardInterrupt(),
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync()

    assert error.value.error_code == "interrupted"

    assert get_departments(test_engine) == []

    assert_final_history(
        test_engine,
        status="interrupted",
        error_code="interrupted",
    )


def test_interrupted_history_recovery(
    test_engine,
    monkeypatch,
):

    with Session(test_engine) as db:

        with db.begin():

            db.add(
                SyncHistory(
                    source="microsoft_graph",
                    period_code="D90",
                    status="running",
                    trigger_type="manual",
                    execution_mode="dry_run",
                    started_at=datetime.now(
                        timezone.utc
                    ),
                )
            )

    install_fake_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync()

    assert outcome.recovered_interrupted_runs == 1

    records = get_history(test_engine)

    assert len(records) == 2
    assert records[0].status == "interrupted"
    assert records[0].error_code == "interrupted"
    assert records[1].status == "succeeded"

    for record in records:

        assert_report_metadata_cleared(record)


def test_lock_released_after_success(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    graph_sync.run_graph_sync()

    assert_lock_available(test_engine)


def test_lock_released_after_failure(
    test_engine,
    monkeypatch,
):

    install_fake_sync(
        monkeypatch,
        failure=RuntimeError(
            "Synthetic failure"
        ),
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ):

        graph_sync.run_graph_sync()

    assert_lock_available(test_engine)


def test_lock_released_after_interrupt(
    test_engine,
    monkeypatch,
):

    install_fake_sync(
        monkeypatch,
        failure=KeyboardInterrupt(),
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ):

        graph_sync.run_graph_sync()

    assert_lock_available(test_engine)


def test_sensitive_error_not_logged(
    test_engine,
    monkeypatch,
    caplog,
):

    sensitive_marker = (
        "SYNTHETIC_SECRET_MUST_NOT_BE_LOGGED"
    )

    install_fake_sync(
        monkeypatch,
        failure=RuntimeError(
            sensitive_marker
        ),
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync()

    assert sensitive_marker not in caplog.text
    assert sensitive_marker not in str(error.value)

    assert_final_history(
        test_engine,
        status="failed",
        error_code="unexpected_error",
    )


def test_scheduled_execution_when_enabled(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        True,
    )

    outcome = graph_sync.run_graph_sync(
        trigger_type="scheduled"
    )

    assert outcome.analytics_committed is False

    history = assert_final_history(
        test_engine,
        status="succeeded",
    )

    assert history.trigger_type == "scheduled"


def test_scheduled_live_requires_both_flags(
    test_engine,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        True,
    )

    with pytest.raises(
        graph_sync.SyncExecutionBlocked
    ):

        graph_sync.run_graph_sync(
            live=True,
            trigger_type="scheduled",
        )

    assert get_history(test_engine) == []


def test_graph_initialization_failure(
    test_engine,
    monkeypatch,
):

    def failed_client():

        raise RuntimeError(
            "Synthetic credential failure"
        )

    monkeypatch.setattr(
        graph_sync,
        "MicrosoftGraphClient",
        failed_client,
    )

    monkeypatch.setattr(
        graph_sync,
        "CopilotTrendClient",
        failed_client,
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync()

    assert error.value.error_code == "credential_error"

    assert_final_history(
        test_engine,
        status="failed",
        error_code="credential_error",
    )

    assert get_departments(test_engine) == []

    assert_lock_available(test_engine)


def test_invalid_result_rolls_back_live_run(
    test_engine,
    monkeypatch,
):

    enable_live_sync(monkeypatch)

    install_fake_sync(
        monkeypatch,
        result=FakeSyncResult(
            directory_users=-1,
        ),
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync(
            live=True
        )

    assert (
        error.value.error_code
        == "data_validation_error"
    )

    assert get_departments(test_engine) == []

    assert_final_history(
        test_engine,
        status="failed",
        error_code="data_validation_error",
        execution_mode="live",
    )

    assert_lock_available(test_engine)


def test_history_counters_not_retained(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    graph_sync.run_graph_sync()

    assert_final_history(
        test_engine,
        status="succeeded",
    )


def test_sequential_runs(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    first = graph_sync.run_graph_sync()
    second = graph_sync.run_graph_sync()

    assert first.history_id != second.history_id

    records = get_history(test_engine)

    assert len(records) == 2

    for record in records:

        assert record.status == "succeeded"

        assert_report_metadata_cleared(record)

    assert get_departments(test_engine) == []

    assert_lock_available(test_engine)


@pytest.mark.parametrize(
    "failure",
    [
        None,
        RuntimeError("Synthetic execution failure"),
        KeyboardInterrupt(),
    ],
    ids=[
        "success",
        "failure",
        "interruption",
    ],
)
def test_lock_released_across_physical_connections(
    test_engine,
    monkeypatch,
    failure,
):

    install_fake_sync(
        monkeypatch,
        failure=failure,
    )

    independent_engine = create_engine(
        test_engine.url,
        poolclass=NullPool,
        echo=False,
        hide_parameters=True,
    )

    try:

        with independent_engine.connect() as connection:

            observer_pid = connection.scalar(
                text("SELECT pg_backend_pid()")
            )

            connection.commit()

            if failure is None:

                graph_sync.run_graph_sync()

            else:

                with pytest.raises(
                    graph_sync.SyncExecutionFailed
                ):

                    graph_sync.run_graph_sync()

            acquired = connection.scalar(
                text(
                    "SELECT pg_try_advisory_lock(:lock_id)"
                ),
                {
                    "lock_id":
                        graph_sync._GRAPH_SYNC_LOCK_ID,
                },
            )

            try:

                assert acquired is True

                assert connection.scalar(
                    text("SELECT pg_backend_pid()")
                ) == observer_pid

            finally:

                if acquired:

                    released = connection.scalar(
                        text(
                            "SELECT pg_advisory_unlock(:lock_id)"
                        ),
                        {
                            "lock_id":
                                graph_sync._GRAPH_SYNC_LOCK_ID,
                        },
                    )

                    assert released is True

                connection.commit()

    finally:

        independent_engine.dispose()


def test_live_history_counters_not_retained(
    test_engine,
    monkeypatch,
):

    install_fake_sync(monkeypatch)

    enable_live_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync(
        live=True
    )

    assert outcome.analytics_committed is True

    assert_final_history(
        test_engine,
        status="succeeded",
        execution_mode="live",
    )

    assert len(
        get_departments(test_engine)
    ) == 1


def test_recovery_clears_existing_report_metadata(
    test_engine,
    monkeypatch,
):

    with Session(test_engine) as db:

        with db.begin():

            db.add(
                SyncHistory(
                    source="microsoft_graph",
                    period_code="D90",
                    status="running",
                    trigger_type="manual",
                    execution_mode="dry_run",
                    started_at=datetime.now(
                        timezone.utc
                    ),
                    directory_users=40,
                    subscribed_skus=2,
                    copilot_usage_rows=40,
                    teams_activity_rows=0,
                    organization_aggregates=1,
                    department_aggregates=2,
                    department_license_aggregates=2,
                    unmatched_report_rows=0,
                )
            )

    install_fake_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync()

    assert outcome.recovered_interrupted_runs == 1

    records = get_history(test_engine)

    assert len(records) == 2

    assert records[0].status == "interrupted"
    assert records[0].error_code == "interrupted"
    assert records[0].completed_at is not None

    for record in records:

        assert_report_metadata_cleared(record)


@pytest.mark.parametrize(
    "failure",
    [
        RuntimeError("Synthetic lost lock response"),
        KeyboardInterrupt(),
    ],
    ids=[
        "lost-response",
        "interrupted-response",
    ],
)
def test_uncertain_lock_acquisition_invalidates_connection(
    test_engine,
    monkeypatch,
    failure,
):

    original_scalar = Connection.scalar

    state = {
        "lock_acquired": False,
    }

    def interrupted_scalar(
        connection,
        statement,
        *args,
        **kwargs,
    ):

        result = original_scalar(
            connection,
            statement,
            *args,
            **kwargs,
        )

        if (
            connection.engine is test_engine
            and "pg_try_advisory_lock"
            in str(statement)
            and not state["lock_acquired"]
        ):

            assert result is True

            state["lock_acquired"] = True

            raise failure

        return result

    monkeypatch.setattr(
        Connection,
        "scalar",
        interrupted_scalar,
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync()

    assert state["lock_acquired"] is True

    expected_error = (
        "interrupted"
        if isinstance(failure, KeyboardInterrupt)
        else "unexpected_error"
    )

    assert error.value.error_code == expected_error

    assert get_history(test_engine) == []
    assert get_departments(test_engine) == []

    assert_lock_available(test_engine)


# =========================================================
# Database connection-loss and commit reconciliation tests
# =========================================================


def install_commit_fault(
    monkeypatch,
    test_engine,
    *,
    commit_succeeds,
):

    original_commit = RootTransaction.commit

    state = {
        "armed": False,
        "injected": False,
    }

    def arm():

        state["armed"] = True

    def faulty_commit(transaction):

        if (
            transaction.connection.engine
            is test_engine
            and state["armed"]
            and not state["injected"]
        ):

            state["injected"] = True

            if commit_succeeds:

                # PostgreSQL commits successfully, but
                # the application loses confirmation.

                original_commit(transaction)

            # If commit_succeeds is False, the outer
            # transaction remains uncommitted until
            # the coordinator invalidates the connection.

            raise OperationalError(
                None,
                None,
                RuntimeError(
                    "Synthetic commit connection failure"
                ),
                connection_invalidated=True,
            )

        return original_commit(transaction)

    monkeypatch.setattr(
        RootTransaction,
        "commit",
        faulty_commit,
    )

    return state, arm


@pytest.mark.parametrize(
    "live",
    [False, True],
    ids=["dry-run", "live"],
)
def test_commit_succeeded_but_acknowledgement_lost(
    test_engine,
    monkeypatch,
    live,
):

    if live:

        enable_live_sync(monkeypatch)

    fault, arm = install_commit_fault(
        monkeypatch,
        test_engine,
        commit_succeeds=True,
    )

    sync_state = install_fake_sync(
        monkeypatch,
        after_write=arm,
    )

    outcome = graph_sync.run_graph_sync(
        live=live
    )

    assert fault["injected"] is True

    assert sync_state["calls"] == 1

    assert outcome.analytics_committed is live

    mode = "live" if live else "dry_run"

    history = assert_final_history(
        test_engine,
        status="succeeded",
        execution_mode=mode,
    )

    assert history.id == outcome.history_id

    assert len(
        get_departments(test_engine)
    ) == (1 if live else 0)

    assert_lock_available(test_engine)


@pytest.mark.parametrize(
    "live",
    [False, True],
    ids=["dry-run", "live"],
)
def test_commit_not_persisted(
    test_engine,
    monkeypatch,
    live,
):

    if live:

        enable_live_sync(monkeypatch)

    fault, arm = install_commit_fault(
        monkeypatch,
        test_engine,
        commit_succeeds=False,
    )

    sync_state = install_fake_sync(
        monkeypatch,
        after_write=arm,
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync(
            live=live
        )

    assert fault["injected"] is True

    assert error.value.error_code == "database_error"

    assert error.value.outcome_uncertain is False

    assert sync_state["calls"] == 1

    assert get_departments(test_engine) == []

    assert_final_history(
        test_engine,
        status="interrupted",
        error_code="interrupted",
        execution_mode=(
            "live" if live else "dry_run"
        ),
    )

    assert_lock_available(test_engine)


def test_connection_invalidated_before_commit(
    test_engine,
    monkeypatch,
):

    enable_live_sync(monkeypatch)

    state = {
        "calls": 0,
    }

    monkeypatch.setattr(
        graph_sync,
        "MicrosoftGraphClient",
        lambda: object(),
    )

    def disconnected_sync(db, client, period):

        state["calls"] += 1

        with db.begin():

            db.add(
                Department(
                    name="Synthetic Disconnected Run"
                )
            )

            db.flush()

        # Invalidate the physical connection while
        # the outer analytics transaction is active.

        db.bind.invalidate()

        raise OperationalError(
            None,
            None,
            RuntimeError(
                "Synthetic database disconnection"
            ),
            connection_invalidated=True,
        )

    monkeypatch.setattr(
        graph_sync,
        "sync_microsoft_graph",
        disconnected_sync,
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync(
            live=True
        )

    assert error.value.error_code == "database_error"

    assert state["calls"] == 1

    assert get_departments(test_engine) == []

    records = get_history(test_engine)

    assert len(records) == 1

    assert records[0].status == "running"

    assert_report_metadata_cleared(records[0])

    assert_lock_available(test_engine)

    # The next execution must safely recover the
    # abandoned operational history.

    install_fake_sync(monkeypatch)

    outcome = graph_sync.run_graph_sync()

    assert outcome.recovered_interrupted_runs == 1

    records = get_history(test_engine)

    assert len(records) == 2

    assert records[0].status == "interrupted"
    assert records[1].status == "succeeded"

    assert get_departments(test_engine) == []


@pytest.mark.parametrize(
    "commit_succeeds",
    [False, True],
    ids=[
        "commit-not-persisted",
        "commit-persisted",
    ],
)
def test_reconciliation_database_unavailable(
    test_engine,
    monkeypatch,
    commit_succeeds,
):

    enable_live_sync(monkeypatch)

    fault, arm = install_commit_fault(
        monkeypatch,
        test_engine,
        commit_succeeds=commit_succeeds,
    )

    sync_state = install_fake_sync(
        monkeypatch,
        after_write=arm,
    )

    original_connect = test_engine.connect

    state = {
        "reconciliation_attempted": False,
    }

    def unavailable_connect(*args, **kwargs):

        if (
            fault["injected"]
            and not state["reconciliation_attempted"]
        ):

            state["reconciliation_attempted"] = True

            raise OperationalError(
                None,
                None,
                RuntimeError(
                    "Synthetic reconciliation outage"
                ),
                connection_invalidated=True,
            )

        return original_connect(
            *args,
            **kwargs,
        )

    monkeypatch.setattr(
        test_engine,
        "connect",
        unavailable_connect,
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync(
            live=True
        )

    assert fault["injected"] is True

    assert state["reconciliation_attempted"] is True

    assert error.value.error_code == "database_error"

    assert error.value.outcome_uncertain is True

    assert sync_state["calls"] == 1

    records = get_history(test_engine)

    assert len(records) == 1

    expected_status = (
        "succeeded"
        if commit_succeeds
        else "running"
    )

    assert records[0].status == expected_status

    assert_report_metadata_cleared(records[0])

    assert len(
        get_departments(test_engine)
    ) == (1 if commit_succeeds else 0)

    assert_lock_available(test_engine)


def test_initial_database_connection_failure(
    test_engine,
    monkeypatch,
    caplog,
):

    original_connect = test_engine.connect

    sensitive_marker = (
        "SYNTHETIC_DATABASE_SECRET"
    )

    def failed_connect(*args, **kwargs):

        raise OperationalError(
            None,
            None,
            RuntimeError(sensitive_marker),
            connection_invalidated=True,
        )

    monkeypatch.setattr(
        test_engine,
        "connect",
        failed_connect,
    )

    with pytest.raises(
        graph_sync.SyncExecutionFailed
    ) as error:

        graph_sync.run_graph_sync()

    assert error.value.error_code == "database_error"

    assert error.value.outcome_uncertain is False

    assert sensitive_marker not in str(error.value)

    assert sensitive_marker not in caplog.text

    monkeypatch.setattr(
        test_engine,
        "connect",
        original_connect,
    )

    assert get_history(test_engine) == []
    assert get_departments(test_engine) == []

    assert_lock_available(test_engine)


def test_reconciliation_does_not_retry_analytics(
    test_engine,
    monkeypatch,
):

    enable_live_sync(monkeypatch)

    fault, arm = install_commit_fault(
        monkeypatch,
        test_engine,
        commit_succeeds=True,
    )

    sync_state = install_fake_sync(
        monkeypatch,
        after_write=arm,
    )

    outcome = graph_sync.run_graph_sync(
        live=True
    )

    assert fault["injected"] is True

    assert outcome.analytics_committed is True

    assert sync_state["calls"] == 1

    assert len(
        get_departments(test_engine)
    ) == 1

    assert len(
        get_history(test_engine)
    ) == 1

    assert_lock_available(test_engine)


def test_live_sync_requires_privacy_approval(
    test_engine,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_SCHEDULED_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    for trigger_type in ("manual", "scheduled"):

        with pytest.raises(
            graph_sync.SyncExecutionBlocked
        ):

            graph_sync.run_graph_sync(
                live=True,
                trigger_type=trigger_type,
            )

    assert get_history(test_engine) == []
    assert get_departments(test_engine) == []

    assert_lock_available(test_engine)
