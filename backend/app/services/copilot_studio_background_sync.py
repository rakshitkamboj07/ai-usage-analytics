from __future__ import annotations

import logging
import time

from datetime import datetime, timezone
from threading import Event, Lock, Thread
from typing import Callable

from sqlalchemy import text

from app.core.config import settings
from app.db.session import SessionLocal

from app.services.copilot_studio_sync import (
    sync_copilot_studio_analytics,
)


logger = logging.getLogger(__name__)


DEFAULT_SYNC_INTERVAL_SECONDS = 600

DEFAULT_REPORTING_DAYS = 28

DEFAULT_ENVIRONMENT = None

DEFAULT_MODE = "business"

# PostgreSQL advisory lock reserved for Studio synchronization.
SYNC_LOCK_ID = 724281031


class CopilotStudioBackgroundSync:

    def __init__(
        self,
        *,
        interval_seconds: int = DEFAULT_SYNC_INTERVAL_SECONDS,
        sync_function: Callable | None = None,
    ) -> None:

        if (
            type(interval_seconds) is not int
            or interval_seconds < 1
        ):
            raise ValueError(
                "Synchronization interval must be positive."
            )

        self._interval_seconds = interval_seconds

        self._sync_function = (
            sync_function or self._execute_sync
        )

        self._stop_event = Event()
        self._state_lock = Lock()
        self._execution_lock = Lock()

        self._thread: Thread | None = None

        self._statistics = {
            "attempts": 0,
            "successful_runs": 0,
            "failed_runs": 0,
            "skipped_runs": 0,
            "last_started_at": None,
            "last_completed_at": None,
            "last_duration_seconds": None,
            "last_status": "idle",
        }

    @staticmethod
    def _execute_sync() -> bool:

        if (
            settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
            is not True
        ):
            return False

        from app.api.v1.copilot_studio_dashboard import (
            _get_cost_configuration,
            DEFAULT_COST_PER_TOKEN_USD,
        )

        rate, rate_date = _get_cost_configuration()

        # Use a dedicated connection for the advisory lock.
        # The synchronization service uses its own DB session.

        with SessionLocal() as lock_db:

            engine = lock_db.get_bind()

            with engine.connect() as connection:

                acquired = connection.execute(
                    text(
                        "SELECT pg_try_advisory_lock(:lock_id)"
                    ),
                    {"lock_id": SYNC_LOCK_ID},
                ).scalar_one()

                connection.commit()

                if not acquired:
                    return False

                try:

                    if (
                        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
                        is not True
                    ):
                        return False

                    with SessionLocal() as db:

                        result = sync_copilot_studio_analytics(
                            db,
                            usd_to_inr_rate=rate,
                            exchange_rate_date=rate_date,
                            cost_per_token_usd=(
                                DEFAULT_COST_PER_TOKEN_USD
                            ),
                            environment=DEFAULT_ENVIRONMENT,
                            days=DEFAULT_REPORTING_DAYS,
                            mode=DEFAULT_MODE,
                        )

                        if result.status != "completed":

                            raise RuntimeError(
                                "Synchronization incomplete."
                            )

                    return True

                finally:

                    try:

                        connection.execute(
                            text(
                                "SELECT pg_advisory_unlock(:lock_id)"
                            ),
                            {"lock_id": SYNC_LOCK_ID},
                        )

                        connection.commit()

                    except Exception:

                        connection.invalidate()

                        raise

    def run_once(self) -> bool:

        if not self._execution_lock.acquire(
            blocking=False
        ):

            with self._state_lock:

                self._statistics["skipped_runs"] += 1

            return False

        started = time.perf_counter()

        try:

            with self._state_lock:

                self._statistics["attempts"] += 1

                self._statistics["last_status"] = "running"

                self._statistics["last_started_at"] = (
                    datetime.now(timezone.utc).isoformat()
                )

            completed = self._sync_function()

            with self._state_lock:

                if completed:

                    self._statistics["successful_runs"] += 1

                    self._statistics["last_status"] = (
                        "completed"
                    )

                    self._statistics["last_completed_at"] = (
                        datetime.now(timezone.utc).isoformat()
                    )

                else:

                    self._statistics["skipped_runs"] += 1

                    self._statistics["last_status"] = "skipped"

            return bool(completed)

        except Exception as error:

            with self._state_lock:

                self._statistics["failed_runs"] += 1

                self._statistics["last_status"] = "failed"

            logger.warning(
                "Copilot Studio background synchronization "
                "failed: %s",
                type(error).__name__,
            )

            return False

        finally:

            with self._state_lock:

                self._statistics["last_duration_seconds"] = (
                    round(
                        time.perf_counter() - started,
                        3,
                    )
                )

            self._execution_lock.release()

    def _run_loop(self) -> None:

        while not self._stop_event.is_set():

            started = time.monotonic()

            self.run_once()

            elapsed = time.monotonic() - started

            remaining = max(
                1.0,
                self._interval_seconds - elapsed,
            )

            if self._stop_event.wait(remaining):

                break

    def start(self) -> bool:

        with self._state_lock:

            if (
                self._thread is not None
                and self._thread.is_alive()
            ):
                return False

            self._stop_event.clear()

            self._thread = Thread(
                target=self._run_loop,
                name="copilot-studio-background-sync",
                daemon=True,
            )

            self._thread.start()

            return True

    def stop(
        self,
        timeout_seconds: float = 5.0,
    ) -> bool:

        with self._state_lock:

            self._stop_event.set()

            thread = self._thread

        if thread is None:

            return True

        thread.join(timeout=timeout_seconds)

        return not thread.is_alive()

    def statistics(self) -> dict:

        with self._state_lock:

            return {
                **self._statistics,
                "interval_seconds": self._interval_seconds,
                "worker_running": (
                    self._thread is not None
                    and self._thread.is_alive()
                ),
                "reporting_days": DEFAULT_REPORTING_DAYS,
                "mode": DEFAULT_MODE,
            }


copilot_studio_background_sync = (
    CopilotStudioBackgroundSync()
)


def start_copilot_studio_background_sync() -> bool:

    return copilot_studio_background_sync.start()


def stop_copilot_studio_background_sync() -> bool:

    return copilot_studio_background_sync.stop()


def get_copilot_studio_background_sync_statistics() -> dict:

    return copilot_studio_background_sync.statistics()