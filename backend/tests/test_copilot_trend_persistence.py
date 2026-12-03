
import os

from datetime import date, timedelta
from unittest.mock import Mock

import pytest

from sqlalchemy import (
    create_engine,
    func,
    inspect,
    select,
    text,
)
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.models import CopilotUsageTrend

from app.services.copilot_trend_sync import (
    CopilotTrendSyncError,
)

from app.services.copilot_trend_persistence import (
    _replace_snapshot,
    persist_copilot_trend,
)


TEST_DATABASE_NAME = "ai_usage_analytics_test"

REFRESH_DATE = date(2026, 11, 16)

LOCK_ID = 7241938501


@pytest.fixture
def trend_engine():

    database_url = os.environ.get(
        "TEST_DATABASE_URL"
    )

    if not database_url:

        pytest.fail(
            "TEST_DATABASE_URL is not configured."
        )

    url = make_url(database_url)

    if (
        url.get_backend_name() != "postgresql"
        or url.database != TEST_DATABASE_NAME
        or url.host not in {
            "localhost",
            "127.0.0.1",
            "::1",
        }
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

            actual_database = connection.scalar(
                text("SELECT current_database()")
            )

            assert actual_database == TEST_DATABASE_NAME

            acquired = connection.scalar(
                text(
                    "SELECT pg_try_advisory_lock(:lock_id)"
                ),
                {"lock_id": LOCK_ID},
            )

            assert acquired is True

            connection.commit()

            try:

                if inspect(connection).get_table_names():

                    pytest.fail(
                        "Test database must be empty."
                    )

                connection.rollback()

                CopilotUsageTrend.__table__.create(
                    connection
                )

                connection.commit()

                try:

                    yield connection

                finally:

                    if connection.in_transaction():
                        connection.rollback()

                    CopilotUsageTrend.__table__.drop(
                        connection
                    )

                    connection.commit()

            finally:

                if connection.in_transaction():
                    connection.rollback()

                released = connection.scalar(
                    text(
                        "SELECT pg_advisory_unlock(:lock_id)"
                    ),
                    {"lock_id": LOCK_ID},
                )

                connection.commit()

                assert released is True

    finally:

        engine.dispose()


def make_records(
    refresh_date: date = REFRESH_DATE,
    active_users: int = 60,
) -> list[dict]:

    records = []

    for index in range(90):

        report_date = (
            refresh_date
            - timedelta(days=89 - index)
        )

        records.append({
            "period_code": "D90",
            "report_date": report_date,
            "report_refresh_date": refresh_date,
            "enabled_users": 100,
            "active_users": active_users,
            "prompts_submitted": None,
            "teams_active_users": 30,
            "word_active_users": 20,
            "excel_active_users": 20,
            "powerpoint_active_users": None,
            "outlook_active_users": 30,
            "onenote_active_users": None,
            "loop_active_users": None,
            "edge_active_users": 20,
            "microsoft_365_app_active_users": 30,
            "copilot_chat_active_users": 40,
            "copilot_chat_work_active_users": 30,
            "copilot_chat_web_active_users": 20,
        })

    return records


def count_records(db: Session) -> int:

    return db.scalar(
        select(func.count())
        .select_from(CopilotUsageTrend)
    )


def test_insert_historical_snapshot(trend_engine):

    with Session(bind=trend_engine) as db:

        with db.begin():

            persisted = _replace_snapshot(
                db,
                make_records(),
            )

            assert persisted == 90

        assert count_records(db) == 90


def test_duplicate_snapshot_is_idempotent(
    trend_engine,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_records(),
            )

            _replace_snapshot(
                db,
                make_records(),
            )

            assert count_records(db) == 90


def test_existing_snapshot_is_updated(
    trend_engine,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_records(active_users=60),
            )

            _replace_snapshot(
                db,
                make_records(active_users=70),
            )

            values = db.scalars(
                select(
                    CopilotUsageTrend.active_users
                )
            ).all()

            assert len(values) == 90
            assert set(values) == {70}


def test_new_snapshot_replaces_old_snapshot(
    trend_engine,
):

    new_refresh = (
        REFRESH_DATE + timedelta(days=1)
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_records(),
            )

            _replace_snapshot(
                db,
                make_records(
                    refresh_date=new_refresh
                ),
            )

            assert count_records(db) == 90

            dates = db.scalars(
                select(
                    CopilotUsageTrend.report_refresh_date
                ).distinct()
            ).all()

            assert dates == [new_refresh]


def test_older_snapshot_is_rejected(
    trend_engine,
):

    old_refresh = (
        REFRESH_DATE - timedelta(days=1)
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_records(),
            )

        with pytest.raises(
            CopilotTrendSyncError,
            match="older",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_records(
                        refresh_date=old_refresh
                    ),
                )

        assert count_records(db) == 90


def test_transaction_rollback(trend_engine):

    with Session(bind=trend_engine) as db:

        transaction = db.begin()

        _replace_snapshot(
            db,
            make_records(),
        )

        assert count_records(db) == 90

        transaction.rollback()

        assert count_records(db) == 0


def test_outer_transaction_rollback(
    trend_engine,
):

    outer_transaction = trend_engine.begin()

    try:

        with Session(
            bind=trend_engine,
            join_transaction_mode="create_savepoint",
        ) as db:

            with db.begin():

                _replace_snapshot(
                    db,
                    make_records(),
                )

        count = trend_engine.scalar(
            select(func.count())
            .select_from(CopilotUsageTrend)
        )

        assert count == 90

    finally:

        outer_transaction.rollback()

    with Session(bind=trend_engine) as db:

        assert count_records(db) == 0


def test_prompt_persistence_is_rejected(
    trend_engine,
):

    records = make_records()

    records[0]["prompts_submitted"] = 1000

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="prompt",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    records,
                )

        assert count_records(db) == 0


def test_missing_values_remain_null(
    trend_engine,
):

    records = make_records()

    records[0]["active_users"] = None

    for field in records[0]:

        if field.endswith("_active_users"):
            records[0][field] = None

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                records,
            )

            record = db.scalar(
                select(CopilotUsageTrend)
                .where(
                    CopilotUsageTrend.report_date
                    == records[0]["report_date"]
                )
            )

            assert record is not None
            assert record.active_users is None
            assert record.prompts_submitted is None
            assert record.teams_active_users is None


def test_invalid_snapshot_size_is_rejected(
    trend_engine,
):

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="snapshot size",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_records()[:-1],
                )

        assert count_records(db) == 0


def test_active_transaction_is_required(
    trend_engine,
):

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="active database transaction",
        ):

            _replace_snapshot(
                db,
                make_records(),
            )


def test_live_persistence_remains_disabled():

    db = Mock(spec=Session)

    with pytest.raises(
        CopilotTrendSyncError,
        match="not yet approved",
    ):

        persist_copilot_trend(
            db,
            [],
        )

    assert db.mock_calls == []
