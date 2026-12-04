import pytest

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import CopilotUsageTrend

from app.services.copilot_trend_sync import (
    CopilotTrendSyncError,
)

from app.services.copilot_trend_persistence import (
    _replace_snapshot,
)

from tests.test_copilot_trend_persistence import (
    trend_engine,
    make_prompt_records,
    count_records,
)


# ============================================================
# APPROVAL CONTROLS
# ============================================================


REQUIRED_CONTROLS = (
    "GRAPH_SYNC_LIVE_ENABLED",
    "GRAPH_HISTORICAL_SYNC_ENABLED",
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
    "PRIVACY_HISTORICAL_RETENTION_APPROVED",
    "PRIVACY_HISTORICAL_RELEASE_APPROVED",
    "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
    "PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED",
    "PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED",
)


@pytest.fixture
def approved_independent_persistence(monkeypatch):

    for control in REQUIRED_CONTROLS:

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

    return settings


def make_independent_records(
    prompts=1200,
    active_users=None,
    enabled_users=100,
):

    records = make_prompt_records(
        prompts=prompts,
    )

    for record in records:

        record["active_users"] = active_users
        record["enabled_users"] = enabled_users

    return records


# ============================================================
# APPROVED INDEPENDENT PERSISTENCE
# ============================================================


@pytest.mark.parametrize(
    "enabled_users,active_users",
    [
        (100, None),
        (None, None),
        (100, 0),
    ],
)
def test_independent_prompt_persistence(
    trend_engine,
    approved_independent_persistence,
    enabled_users,
    active_users,
):

    records = make_independent_records(
        enabled_users=enabled_users,
        active_users=active_users,
    )

    with Session(bind=trend_engine) as db:

        with db.begin():

            persisted = _replace_snapshot(
                db,
                records,
            )

            assert persisted == 90

            rows = db.scalars(
                select(CopilotUsageTrend)
            ).all()

            assert len(rows) == 90

            for row in rows:

                assert row.prompts_submitted == 1200

                assert row.active_users == active_users

                assert row.enabled_users == enabled_users

                assert row.teams_active_users is None
                assert row.word_active_users is None
                assert row.excel_active_users is None
                assert row.outlook_active_users is None

                assert row.copilot_chat_active_users is None


# ============================================================
# MISSING APPROVAL CONTROLS
# ============================================================


@pytest.mark.parametrize(
    "control",
    REQUIRED_CONTROLS,
)
def test_missing_approval_blocks_independent_persistence(
    trend_engine,
    approved_independent_persistence,
    monkeypatch,
    control,
):

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    with Session(bind=trend_engine) as db:

        with pytest.raises(CopilotTrendSyncError):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_independent_records(),
                )

        assert count_records(db) == 0


# ============================================================
# PRESERVE NULL AND ZERO VALUES
# ============================================================


@pytest.mark.parametrize(
    "prompts",
    [
        None,
        0,
        1200,
        3_000_000_000,
        9_223_372_036_854_775_807,
    ],
)
def test_independent_prompt_values_are_preserved(
    trend_engine,
    approved_independent_persistence,
    prompts,
):

    records = make_independent_records(
        prompts=prompts,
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

            assert all(
                value == prompts
                for value in values
            )


# ============================================================
# INVALID PROMPT VALUES
# ============================================================


@pytest.mark.parametrize(
    "prompts",
    [
        -1,
        True,
        False,
        12.5,
        "1200",
        9_223_372_036_854_775_808,
    ],
)
def test_invalid_independent_prompt_values_are_rejected(
    trend_engine,
    approved_independent_persistence,
    prompts,
):

    records = make_independent_records()

    records[0]["prompts_submitted"] = prompts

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


# ============================================================
# ACTIVE-USER PRIVACY REMAINS ENFORCED
# ============================================================


@pytest.mark.parametrize(
    "active_users",
    [
        1,
        5,
        9,
        91,
        95,
        99,
        101,
    ],
)
def test_independent_prompts_do_not_bypass_active_privacy(
    trend_engine,
    approved_independent_persistence,
    active_users,
):

    records = make_independent_records(
        active_users=active_users,
    )

    with Session(bind=trend_engine) as db:

        with pytest.raises(CopilotTrendSyncError):

            with db.begin():

                _replace_snapshot(
                    db,
                    records,
                )

        assert count_records(db) == 0


def test_independent_prompts_preserve_configured_minimum(
    trend_engine,
    approved_independent_persistence,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        20,
    )

    records = make_independent_records(
        active_users=15,
    )

    with Session(bind=trend_engine) as db:

        with pytest.raises(CopilotTrendSyncError):

            with db.begin():

                _replace_snapshot(
                    db,
                    records,
                )

        assert count_records(db) == 0


# ============================================================
# SNAPSHOT UPDATE AND REVOCATION
# ============================================================


def test_independent_prompt_snapshot_is_idempotent(
    trend_engine,
    approved_independent_persistence,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_independent_records(),
            )

            _replace_snapshot(
                db,
                make_independent_records(),
            )

            assert count_records(db) == 90


def test_independent_prompt_snapshot_updates_values(
    trend_engine,
    approved_independent_persistence,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_independent_records(
                    prompts=1200,
                ),
            )

            _replace_snapshot(
                db,
                make_independent_records(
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


def test_revoked_independent_approval_rejects_new_values(
    trend_engine,
    approved_independent_persistence,
    monkeypatch,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_independent_records(),
            )

        monkeypatch.setattr(
            settings,
            "PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED",
            False,
        )

        with pytest.raises(CopilotTrendSyncError):

            with db.begin():

                _replace_snapshot(
                    db,
                    make_independent_records(
                        prompts=1500,
                    ),
                )

        values = db.scalars(
            select(
                CopilotUsageTrend.prompts_submitted
            )
        ).all()

        assert len(values) == 90

        assert set(values) == {1200}


def test_revoked_approval_allows_null_snapshot_cleanup(
    trend_engine,
    approved_independent_persistence,
    monkeypatch,
):

    with Session(bind=trend_engine) as db:

        with db.begin():

            _replace_snapshot(
                db,
                make_independent_records(),
            )

            monkeypatch.setattr(
                settings,
                "PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED",
                False,
            )

            _replace_snapshot(
                db,
                make_independent_records(
                    prompts=None,
                ),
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


# ============================================================
# TRANSACTION SAFETY
# ============================================================


def test_independent_prompt_transaction_rollback(
    trend_engine,
    approved_independent_persistence,
):

    with Session(bind=trend_engine) as db:

        transaction = db.begin()

        _replace_snapshot(
            db,
            make_independent_records(),
        )

        assert count_records(db) == 90

        transaction.rollback()

        assert count_records(db) == 0