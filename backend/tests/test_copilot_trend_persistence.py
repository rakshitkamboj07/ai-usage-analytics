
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
            "teams_active_users": None,
            "word_active_users": None,
            "excel_active_users": None,
            "powerpoint_active_users": None,
            "outlook_active_users": None,
            "onenote_active_users": None,
            "loop_active_users": None,
            "edge_active_users": None,
            "microsoft_365_app_active_users": None,
            "copilot_chat_active_users": None,
            "copilot_chat_work_active_users": None,
            "copilot_chat_web_active_users": None,
        })

    return records


def count_records(db: Session) -> int:

    return db.scalar(
        select(func.count())
        .select_from(CopilotUsageTrend)
    )



@pytest.fixture
def approved_snapshot_persistence(monkeypatch):
    """
    Simulate historical persistence approval
    for selected database tests only.
    """
    from app.core.config import settings

    controls = (
        "GRAPH_SYNC_LIVE_ENABLED",
        "GRAPH_HISTORICAL_SYNC_ENABLED",
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
    )

    for control in controls:
        monkeypatch.setattr(
            settings,
            control,
            True,
        )


@pytest.mark.usefixtures("approved_snapshot_persistence")
def test_insert_historical_snapshot(trend_engine):

    with Session(bind=trend_engine) as db:

        with db.begin():

            persisted = _replace_snapshot(
                db,
                make_records(),
            )

            assert persisted == 90

        assert count_records(db) == 90


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


@pytest.mark.usefixtures("approved_snapshot_persistence")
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
    monkeypatch,
):

    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
        False,
    )

    records = make_records()

    records[0]["prompts_submitted"] = 1000

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="prompt|not yet approved",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    records,
                )

        assert count_records(db) == 0


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


@pytest.mark.usefixtures("approved_snapshot_persistence")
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


def test_live_persistence_remains_disabled(monkeypatch):

    from app.services.copilot_trend_persistence import settings

    monkeypatch.setattr(
        settings,
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        False,
    )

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

# ============================================================
# HISTORICAL PROMPT PERSISTENCE TESTS
# ============================================================


@pytest.fixture
def approved_historical_prompts(monkeypatch):

    from app.core.config import settings

    controls = (
        "GRAPH_SYNC_LIVE_ENABLED",
        "GRAPH_HISTORICAL_SYNC_ENABLED",
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
    )

    for control in controls:

        monkeypatch.setattr(
            settings,
            control,
            True,
        )

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED",
        False,
    )

    return settings


def make_prompt_records(
    refresh_date: date = REFRESH_DATE,
    prompts: int = 1200,
    active_users: int = 60,
) -> list[dict]:

    records = make_records(
        refresh_date=refresh_date,
        active_users=active_users,
    )

    for record in records:

        record["prompts_submitted"] = prompts

        for field in record:

            if field.endswith("_active_users"):
                record[field] = None

    return records


def test_approved_historical_prompts_are_persisted(
    trend_engine,
    approved_historical_prompts,
):

    records = make_prompt_records(
        prompts=1200,
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            persisted = _replace_snapshot(
                db,
                records,
            )

            assert persisted == 90

            values = db.scalars(
                select(
                    CopilotUsageTrend.prompts_submitted
                )
            ).all()

            assert len(values) == 90
            assert set(values) == {1200}


def test_zero_historical_prompts_are_preserved(
    trend_engine,
    approved_historical_prompts,
):

    records = make_prompt_records(
        prompts=0,
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                records,
            )

            values = db.scalars(
                select(
                    CopilotUsageTrend.prompts_submitted
                )
            ).all()

            assert len(values) == 90
            assert set(values) == {0}


def test_missing_historical_prompts_remain_null(
    trend_engine,
    approved_historical_prompts,
):

    records = make_prompt_records()

    records[0]["prompts_submitted"] = None

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                records,
            )

            values = db.scalars(
                select(
                    CopilotUsageTrend.prompts_submitted
                ).order_by(
                    CopilotUsageTrend.report_date
                )
            ).all()

            assert len(values) == 90
            assert values[0] is None
            assert values[1:] == [1200] * 89


@pytest.mark.parametrize(
    "invalid_prompts",
    [
        -1,
        True,
        False,
        12.5,
        "1200",
        9_223_372_036_854_775_808,
    ],
)
def test_invalid_historical_prompt_counts_are_rejected(
    trend_engine,
    approved_historical_prompts,
    invalid_prompts,
):

    records = make_prompt_records()

    records[0]["prompts_submitted"] = (
        invalid_prompts
    )

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="Invalid historical prompt count",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    records,
                )

        assert count_records(db) == 0


@pytest.mark.parametrize(
    "active_users",
    [
        None,
        0,
        1,
        9,
        91,
        99,
    ],
)
def test_ineligible_prompt_populations_are_rejected(
    trend_engine,
    approved_historical_prompts,
    active_users,
):

    records = make_prompt_records()

    records[0]["active_users"] = active_users

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="population",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    records,
                )

        assert count_records(db) == 0


def test_historical_prompts_support_big_integer(
    trend_engine,
    approved_historical_prompts,
):

    prompt_count = 3_000_000_000

    records = make_prompt_records(
        prompts=prompt_count,
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                records,
            )

            values = db.scalars(
                select(
                    CopilotUsageTrend.prompts_submitted
                )
            ).all()

            assert len(values) == 90
            assert set(values) == {prompt_count}


def test_historical_prompt_snapshot_is_updated(
    trend_engine,
    approved_historical_prompts,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_prompt_records(
                    prompts=1200,
                ),
            )

            _replace_snapshot(
                db,
                make_prompt_records(
                    prompts=1500,
                ),
            )

            values = db.scalars(
                select(
                    CopilotUsageTrend.prompts_submitted
                )
            ).all()

            assert len(values) == 90
            assert set(values) == {1500}


def test_latest_prompt_snapshot_replaces_old_snapshot(
    trend_engine,
    approved_historical_prompts,
):

    new_refresh = (
        REFRESH_DATE + timedelta(days=1)
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_prompt_records(
                    prompts=1200,
                ),
            )

            _replace_snapshot(
                db,
                make_prompt_records(
                    refresh_date=new_refresh,
                    prompts=1800,
                ),
            )

            assert count_records(db) == 90

            rows = db.execute(
                select(
                    CopilotUsageTrend.report_refresh_date,
                    CopilotUsageTrend.prompts_submitted,
                )
            ).all()

            assert all(
                row.report_refresh_date == new_refresh
                and row.prompts_submitted == 1800
                for row in rows
            )


def test_prompt_approval_revocation_rejects_new_values(
    trend_engine,
    approved_historical_prompts,
    monkeypatch,
):

    monkeypatch.setattr(
        approved_historical_prompts,
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
        False,
    )

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="Historical prompt persistence is prohibited",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_prompt_records(),
                )

        assert count_records(db) == 0


def test_approved_null_snapshot_clears_previous_prompts(
    trend_engine,
    approved_historical_prompts,
    monkeypatch,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_prompt_records(),
            )

            monkeypatch.setattr(
                approved_historical_prompts,
                "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
                False,
            )

            records = make_prompt_records()

            for record in records:
                record["prompts_submitted"] = None

            _replace_snapshot(
                db,
                records,
            )

            values = db.scalars(
                select(
                    CopilotUsageTrend.prompts_submitted
                )
            ).all()

            assert len(values) == 90
            assert all(
                value is None
                for value in values
            )


def test_historical_prompt_transaction_rollback(
    trend_engine,
    approved_historical_prompts,
):

    with Session(bind=trend_engine) as db:

        transaction = db.begin()

        _replace_snapshot(
            db,
            make_prompt_records(),
        )

        assert count_records(db) == 90

        transaction.rollback()

        assert count_records(db) == 0    

# ============================================================
# EXACT HISTORICAL ORGANIZATION COUNTS
# ============================================================

@pytest.fixture
def approved_exact_counts(monkeypatch):

    from app.core.config import settings

    controls = (
        "GRAPH_SYNC_LIVE_ENABLED",
        "GRAPH_HISTORICAL_SYNC_ENABLED",
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
        "PRIVACY_HISTORICAL_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_EXACT_COUNTS_APPROVED",
    )

    for control in controls:
        monkeypatch.setattr(settings, control, True)

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
    )

    return settings


@pytest.mark.parametrize(
    "active_users",
    [0, 1, 5, 9, 91, 95, 99, 100],
)
def test_approved_exact_counts_are_persisted(
    trend_engine,
    approved_exact_counts,
    active_users,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            persisted = _replace_snapshot(
                db,
                make_records(active_users=active_users),
            )

            assert persisted == 90

            values = db.scalars(
                select(CopilotUsageTrend.active_users)
            ).all()

            assert len(values) == 90
            assert set(values) == {active_users}


@pytest.mark.parametrize(
    "active_users",
    [1, 5, 9, 91, 95, 99],
)
def test_exact_counts_require_approval(
    trend_engine,
    approved_exact_counts,
    monkeypatch,
    active_users,
):

    monkeypatch.setattr(
        approved_exact_counts,
        "PRIVACY_HISTORICAL_EXACT_COUNTS_APPROVED",
        False,
    )

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="population",
        ):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_records(active_users=active_users),
                )

        assert count_records(db) == 0


@pytest.mark.parametrize(
    "active_users",
    [-1, True, 101, 2_147_483_648],
)
def test_invalid_exact_counts_are_rejected(
    trend_engine,
    approved_exact_counts,
    active_users,
):

    with Session(bind=trend_engine) as db:

        with pytest.raises(CopilotTrendSyncError):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_records(active_users=active_users),
                )

        assert count_records(db) == 0


def test_application_persistence_remains_prohibited(
    trend_engine,
    approved_exact_counts,
):

    records = make_records(active_users=5)

    records[0]["teams_active_users"] = 3

    with Session(bind=trend_engine) as db:

        with pytest.raises(
            CopilotTrendSyncError,
            match="Historical application persistence is prohibited",
        ):

            with db.begin():

                _replace_snapshot(db, records)

        assert count_records(db) == 0



@pytest.mark.usefixtures("approved_snapshot_persistence")
def test_unchanged_historical_snapshot_preserves_row_versions(
    trend_engine,
):

    from sqlalchemy import text

    def capture_versions(db):
        return [
            tuple(row)
            for row in db.execute(
                text(
                    "SELECT id, xmin::text, ctid::text "
                    "FROM copilot_usage_trend "
                    "ORDER BY id"
                )
            ).all()
        ]

    with Session(bind=trend_engine) as db:

        with db.begin():

            first_count = _replace_snapshot(
                db,
                make_records(),
            )

            first_versions = capture_versions(db)

            second_count = _replace_snapshot(
                db,
                make_records(),
            )

            second_versions = capture_versions(db)

            assert first_count == 90
            assert second_count == 90

            assert len(first_versions) == 90

            assert first_versions == second_versions, (
                "Unchanged historical observations were rewritten."
            )
