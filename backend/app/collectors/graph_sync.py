
import logging

from dataclasses import asdict, dataclass

from sqlalchemy import select, text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import engine
from app.models import SyncHistory

from app.integrations.microsoft_graph_client import (
    GraphConfigurationError,
    GraphResponseError,
    MicrosoftGraphClient,
)

from app.integrations.copilot_trend_client import CopilotTrendClient
from app.services.copilot_trend_sync import sync_copilot_usage_trend

from app.services.microsoft_graph_sync import (
    sync_microsoft_graph,
)

from app.services.sync_history import (
    start_sync_history,
    complete_sync_history,
    fail_sync_history,
    recover_interrupted_syncs,
)


logger = logging.getLogger(__name__)


_GRAPH_SYNC_LOCK_ID = 7241938501

_ALLOWED_PERIODS = frozenset({
    "D7",
    "D90",
    "D180",
})


class SyncExecutionBlocked(RuntimeError):
    pass


class SyncAlreadyRunning(RuntimeError):
    pass


class SyncExecutionFailed(RuntimeError):

    def __init__(
        self,
        error_code: str,
        *,
        outcome_uncertain: bool = False,
    ):

        self.error_code = error_code
        self.outcome_uncertain = outcome_uncertain

        message = (
            "Microsoft Graph synchronization outcome "
            "could not be confirmed."
            if outcome_uncertain
            else "Microsoft Graph synchronization failed."
        )

        super().__init__(message)


@dataclass(frozen=True)
class GraphSyncOutcome:

    history_id: int
    execution_mode: str
    analytics_committed: bool
    recovered_interrupted_runs: int



def _validate_execution(
    *,
    period: str,
    live: bool,
    trigger_type: str,
) -> None:

    if period not in _ALLOWED_PERIODS:

        raise SyncExecutionBlocked(
            "Unsupported synchronization period."
        )

    if type(live) is not bool:

        raise SyncExecutionBlocked(
            "Invalid synchronization execution mode."
        )

    if trigger_type not in {
        "manual",
        "scheduled",
    }:

        raise SyncExecutionBlocked(
            "Unsupported synchronization trigger."
        )

    if (
        live
        and settings.GRAPH_SYNC_LIVE_ENABLED is not True
    ):

        raise SyncExecutionBlocked(
            "Permanent Graph synchronization is disabled."
        )

    if (
        live
        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise SyncExecutionBlocked(
            "Permanent Graph synchronization requires "
            "explicit privacy approval."
        )

    if (
        trigger_type == "scheduled"
        and settings.GRAPH_SYNC_SCHEDULED_ENABLED
        is not True
    ):

        raise SyncExecutionBlocked(
            "Scheduled Graph synchronization is disabled."
        )

    if engine.dialect.name != "postgresql":

        raise SyncExecutionBlocked(
            "Graph synchronization requires PostgreSQL."
        )



def _classify_error(
    error: BaseException,
) -> str:

    if isinstance(error, KeyboardInterrupt):
        return "interrupted"

    if isinstance(error, SyncExecutionFailed):
        return error.error_code

    if isinstance(error, GraphConfigurationError):
        return "configuration_error"

    if isinstance(error, GraphResponseError):
        return "graph_request_error"

    if isinstance(error, SQLAlchemyError):
        return "database_error"

    if isinstance(error, TimeoutError):
        return "timeout"

    if isinstance(error, ValueError):
        return "data_validation_error"

    return "unexpected_error"


def _initialize_graph_client():

    try:

        if settings.GRAPH_HISTORICAL_SYNC_ENABLED is True:
            return CopilotTrendClient()

        return MicrosoftGraphClient()

    except GraphConfigurationError:

        raise SyncExecutionFailed(
            "configuration_error"
        ) from None

    except Exception:

        raise SyncExecutionFailed(
            "credential_error"
        ) from None


def _invalidate_connection(
    connection: Connection,
) -> None:

    if not connection.invalidated:

        connection.invalidate()


def _rollback_connection(
    connection: Connection,
) -> None:

    try:

        if connection.in_transaction():

            connection.rollback()

    except BaseException:

        _invalidate_connection(connection)

        logger.error(
            "Graph synchronization connection "
            "invalidated after rollback failure."
        )


def _acquire_lock(
    connection: Connection,
) -> bool:

    try:

        acquired = connection.scalar(
            text(
                "SELECT pg_try_advisory_lock(:lock_id)"
            ),
            {
                "lock_id": _GRAPH_SYNC_LOCK_ID,
            },
        )

        if not isinstance(acquired, bool):

            raise RuntimeError(
                "Invalid advisory lock response."
            )

        connection.commit()

        return acquired

    except BaseException:

        # The server may have acquired the lock even
        # when the client did not receive confirmation.

        _invalidate_connection(connection)

        logger.error(
            "Graph synchronization lock acquisition "
            "could not be confirmed."
        )

        raise


def _release_lock(
    connection: Connection,
) -> None:

    if connection.invalidated:
        return

    try:

        if connection.in_transaction():

            connection.rollback()

        released = connection.scalar(
            text(
                "SELECT pg_advisory_unlock(:lock_id)"
            ),
            {
                "lock_id": _GRAPH_SYNC_LOCK_ID,
            },
        )

        connection.commit()

        if released is not True:

            _invalidate_connection(connection)

            logger.error(
                "Graph synchronization lock release "
                "was not confirmed."
            )

    except BaseException:

        _invalidate_connection(connection)

        logger.error(
            "Graph synchronization connection "
            "invalidated during lock cleanup."
        )


def _finalize_failed_execution(
    connection: Connection,
    *,
    history_id: int,
    error_code: str,
) -> None:

    if connection.invalidated:

        logger.error(
            "Graph synchronization connection lost. "
            "History recovery deferred. Run ID: %s",
            history_id,
        )

        return

    try:

        with Session(
            bind=connection,
            autoflush=False,
        ) as history_db:

            with history_db.begin():

                fail_sync_history(
                    history_db,
                    history_id=history_id,
                    error_code=error_code,
                    interrupted=(
                        error_code == "interrupted"
                    ),
                )

    except Exception:

        _rollback_connection(connection)

        logger.error(
            "Unable to finalize Graph synchronization "
            "history. Run ID: %s",
            history_id,
        )


def _reconcile_uncertain_commit(
    *,
    history_id: int,
    execution_mode: str,
    recovered_count: int,
) -> GraphSyncOutcome:

    # Reconciliation must use a new database connection
    # and reacquire the global synchronization lock.
    #
    # Never retry analytics writes automatically.

    try:

        with engine.connect() as connection:

            lock_acquired = False

            try:

                lock_acquired = _acquire_lock(
                    connection
                )

                if not lock_acquired:

                    raise SyncExecutionFailed(
                        "database_error",
                        outcome_uncertain=True,
                    )

                with Session(
                    bind=connection,
                    autoflush=False,
                ) as history_db:

                    with history_db.begin():

                        history = history_db.scalar(
                            select(SyncHistory)
                            .where(
                                SyncHistory.id == history_id,
                                SyncHistory.source
                                == "microsoft_graph",
                            )
                            .with_for_update()
                        )

                        if history is None:

                            raise SyncExecutionFailed(
                                "database_error",
                                outcome_uncertain=True,
                            )

                        if (
                            history.execution_mode
                            != execution_mode
                        ):

                            raise SyncExecutionFailed(
                                "database_error",
                                outcome_uncertain=True,
                            )

                        if history.status == "succeeded":

                            # For live executions, analytics
                            # and successful history were
                            # committed atomically.

                            outcome = GraphSyncOutcome(
                                history_id=history_id,
                                execution_mode=execution_mode,
                                analytics_committed=(
                                    execution_mode == "live"
                                ),
                                recovered_interrupted_runs=(
                                    recovered_count
                                ),
                            )

                        elif history.status == "running":

                            # The successful completion
                            # transaction did not persist.

                            fail_sync_history(
                                history_db,
                                history_id=history_id,
                                error_code="interrupted",
                                interrupted=True,
                            )

                            outcome = None

                        elif history.status in {
                            "failed",
                            "interrupted",
                        }:

                            outcome = None

                        else:

                            raise SyncExecutionFailed(
                                "database_error",
                                outcome_uncertain=True,
                            )

                if outcome is not None:

                    logger.info(
                        "Graph synchronization commit "
                        "confirmed through reconciliation. "
                        "Run ID: %s",
                        history_id,
                    )

                    return outcome

                logger.error(
                    "Graph synchronization completion "
                    "was not committed. Run ID: %s",
                    history_id,
                )

                raise SyncExecutionFailed(
                    "database_error"
                )

            finally:

                if lock_acquired:

                    _release_lock(connection)

    except SyncExecutionFailed:

        raise

    except (Exception, KeyboardInterrupt):

        logger.error(
            "Graph synchronization commit reconciliation "
            "could not be completed. Run ID: %s",
            history_id,
        )

        raise SyncExecutionFailed(
            "database_error",
            outcome_uncertain=True,
        ) from None


def _execute_sync(
    connection: Connection,
    *,
    history_id: int,
    period: str,
    live: bool,
    recovered_count: int,
) -> GraphSyncOutcome:

    execution_mode = (
        "live" if live else "dry_run"
    )

    commit_started = False

    try:

        client = _initialize_graph_client()

        transaction = connection.begin()

        with Session(
            bind=connection,
            autoflush=False,
            join_transaction_mode="create_savepoint",
        ) as sync_db:

            result = sync_microsoft_graph(
                sync_db,
                client,
                period,
            )

            if (
                live
                and period == "D90"
                and settings.GRAPH_HISTORICAL_SYNC_ENABLED is True
            ):
                with sync_db.begin():
                    sync_copilot_usage_trend(
                        sync_db,
                        client,
                        persist=True,
                    )

            result_data = asdict(result)

        if live:

            # Complete history inside the same outer
            # transaction as the analytics writes.

            with Session(
                bind=connection,
                autoflush=False,
                join_transaction_mode="create_savepoint",
            ) as history_db:

                with history_db.begin():

                    complete_sync_history(
                        history_db,
                        history_id=history_id,
                        result=result_data,
                    )

            # A failure after this point may indicate
            # that PostgreSQL committed successfully
            # but the acknowledgement was lost.

            commit_started = True

            transaction.commit()

            commit_started = False

        else:

            # Dry-run analytics must never persist.

            transaction.rollback()

            history_transaction = connection.begin()

            with Session(
                bind=connection,
                autoflush=False,
                join_transaction_mode="create_savepoint",
            ) as history_db:

                with history_db.begin():

                    complete_sync_history(
                        history_db,
                        history_id=history_id,
                        result=result_data,
                    )

            commit_started = True

            history_transaction.commit()

            commit_started = False

        logger.info(
            "Graph synchronization succeeded. "
            "Run ID: %s | Mode: %s",
            history_id,
            execution_mode,
        )

        return GraphSyncOutcome(
            history_id=history_id,
            execution_mode=execution_mode,
            analytics_committed=live,
            recovered_interrupted_runs=recovered_count,
        )

    except (Exception, KeyboardInterrupt) as error:

        if commit_started:

            # Do not attempt to mark the run as failed
            # until its actual commit outcome is known.

            _invalidate_connection(connection)

            _rollback_connection(connection)

            logger.error(
                "Graph synchronization commit outcome "
                "is uncertain. Run ID: %s",
                history_id,
            )

            return _reconcile_uncertain_commit(
                history_id=history_id,
                execution_mode=execution_mode,
                recovered_count=recovered_count,
            )

        error_code = _classify_error(error)

        _rollback_connection(connection)

        _finalize_failed_execution(
            connection,
            history_id=history_id,
            error_code=error_code,
        )

        logger.error(
            "Graph synchronization failed. "
            "Run ID: %s | Error code: %s",
            history_id,
            error_code,
        )

        raise SyncExecutionFailed(
            error_code
        ) from None


def run_graph_sync(
    *,
    period: str = "D90",
    live: bool = False,
    trigger_type: str = "manual",
) -> GraphSyncOutcome:

    _validate_execution(
        period=period,
        live=live,
        trigger_type=trigger_type,
    )

    execution_mode = (
        "live" if live else "dry_run"
    )

    history_id = None

    try:

        with engine.connect() as connection:

            lock_acquired = False

            try:

                lock_acquired = _acquire_lock(
                    connection
                )

                if not lock_acquired:

                    raise SyncAlreadyRunning(
                        "Another Graph synchronization "
                        "is running."
                    )

                with Session(
                    bind=connection,
                    autoflush=False,
                ) as history_db:

                    with history_db.begin():

                        recovered_count = (
                            recover_interrupted_syncs(
                                history_db
                            )
                        )

                        history_id = start_sync_history(
                            history_db,
                            period_code=period,
                            trigger_type=trigger_type,
                            execution_mode=execution_mode,
                        )

                logger.info(
                    "Graph synchronization started. "
                    "Run ID: %s | Mode: %s | Period: %s",
                    history_id,
                    execution_mode,
                    period,
                )

                return _execute_sync(
                    connection,
                    history_id=history_id,
                    period=period,
                    live=live,
                    recovered_count=recovered_count,
                )

            finally:

                if lock_acquired:

                    _release_lock(connection)

    except (
        SyncAlreadyRunning,
        SyncExecutionBlocked,
        SyncExecutionFailed,
    ):

        raise

    except (Exception, KeyboardInterrupt) as error:

        error_code = _classify_error(error)

        logger.error(
            "Graph synchronization initialization failed. "
            "Run ID: %s | Error code: %s",
            history_id,
            error_code,
        )

        raise SyncExecutionFailed(
            error_code
        ) from None
