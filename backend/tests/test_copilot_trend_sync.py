from datetime import datetime, timedelta, timezone
from unittest.mock import Mock

import pytest

from sqlalchemy.orm import Session

from app.core.config import settings

from app.services.copilot_trend_sync import (
    _ACTIVITY_COLUMNS,
    CopilotTrendSyncError,
    prepare_copilot_trend_records,
    sync_copilot_usage_trend,
)


REFRESH_DATE = datetime.now(timezone.utc).date()

MAX_BIG_INTEGER = 9_223_372_036_854_775_807


# ============================================================
# TEST FIXTURES
# ============================================================


@pytest.fixture
def approved_prompt_preparation(monkeypatch):

    controls = (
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


def make_graph_rows(
    *,
    refresh_date=REFRESH_DATE,
    enabled_users="100",
    active_users="60",
    prompts="1200",
):

    rows = []

    for index in range(90):

        report_date = (
            refresh_date
            - timedelta(days=89 - index)
        )

        row = {
            "Report Date": report_date.isoformat(),
            "Report Refresh Date": refresh_date.isoformat(),
            "Report Period": "90",
            "Any App Enabled Users": enabled_users,
            "Any App Active Users": active_users,
            "Prompts Submitted": prompts,
        }

        for columns in _ACTIVITY_COLUMNS.values():

            enabled_column, active_column = columns

            row[enabled_column] = "100"
            row[active_column] = "20"

        rows.append(row)

    return rows


# ============================================================
# APPROVED PROMPT PREPARATION
# ============================================================


def test_approved_historical_prompts_are_prepared(
    approved_prompt_preparation,
):

    records = prepare_copilot_trend_records(
        make_graph_rows()
    )

    assert len(records) == 90

    for record in records:

        assert record["period_code"] == "D90"
        assert record["enabled_users"] == 100
        assert record["active_users"] == 60
        assert record["prompts_submitted"] == 1200

    assert records[0]["report_date"] == (
        REFRESH_DATE - timedelta(days=89)
    )

    assert records[-1]["report_date"] == REFRESH_DATE


@pytest.mark.parametrize(
    "control",
    [
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
    ],
)
def test_unapproved_historical_prompts_are_suppressed(
    approved_prompt_preparation,
    monkeypatch,
    control,
):

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    records = prepare_copilot_trend_records(
        make_graph_rows()
    )

    assert len(records) == 90

    for record in records:

        assert record["prompts_submitted"] is None
        assert record["active_users"] == 60


def test_missing_historical_prompts_remain_null(
    approved_prompt_preparation,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(prompts="")
    )

    assert all(
        record["prompts_submitted"] is None
        for record in records
    )


def test_zero_historical_prompts_are_preserved(
    approved_prompt_preparation,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(prompts="0")
    )

    assert all(
        record["prompts_submitted"] == 0
        for record in records
    )


@pytest.mark.parametrize(
    "prompts",
    [
        "3000000000",
        str(MAX_BIG_INTEGER),
    ],
)
def test_historical_prompts_support_big_integer(
    approved_prompt_preparation,
    prompts,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(prompts=prompts)
    )

    assert all(
        record["prompts_submitted"] == int(prompts)
        for record in records
    )


# ============================================================
# PRIVACY SUPPRESSION
# ============================================================


@pytest.mark.parametrize(
    "active_users",
    [
        "",
        "0",
        "1",
        "5",
        "9",
        "91",
        "95",
        "99",
    ],
)
def test_ineligible_active_populations_suppress_prompts(
    approved_prompt_preparation,
    active_users,
):

    rows = make_graph_rows()

    rows[0]["Any App Active Users"] = active_users

    records = prepare_copilot_trend_records(
        rows
    )

    assert records[0]["prompts_submitted"] is None

    assert records[1]["prompts_submitted"] == 1200


@pytest.mark.parametrize(
    "active_users",
    [
        "10",
        "60",
        "90",
        "100",
    ],
)
def test_eligible_active_populations_preserve_prompts(
    approved_prompt_preparation,
    active_users,
):

    rows = make_graph_rows()

    rows[0]["Any App Active Users"] = active_users

    # Avoid inconsistent application-level counts.
    for columns in _ACTIVITY_COLUMNS.values():

        _, active_column = columns

        rows[0][active_column] = "0"

    records = prepare_copilot_trend_records(
        rows
    )

    assert records[0]["active_users"] == int(
        active_users
    )

    assert records[0]["prompts_submitted"] == 1200


def test_small_enabled_population_suppresses_prompts(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Any App Enabled Users"] = "8"
    rows[0]["Any App Active Users"] = "8"

    records = prepare_copilot_trend_records(
        rows
    )

    assert records[0]["enabled_users"] is None
    assert records[0]["active_users"] is None
    assert records[0]["prompts_submitted"] is None


def test_missing_enabled_population_suppresses_prompts(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Any App Enabled Users"] = ""

    records = prepare_copilot_trend_records(
        rows
    )

    assert records[0]["enabled_users"] is None
    assert records[0]["active_users"] is None
    assert records[0]["prompts_submitted"] is None


def test_configured_minimum_population_is_enforced(
    approved_prompt_preparation,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        20,
    )

    rows = make_graph_rows()

    rows[0]["Any App Active Users"] = "15"

    records = prepare_copilot_trend_records(
        rows
    )

    assert records[0]["active_users"] is None
    assert records[0]["prompts_submitted"] is None


def test_invalid_privacy_minimum_is_rejected(
    approved_prompt_preparation,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        9,
    )

    with pytest.raises(
        CopilotTrendSyncError,
        match="Invalid privacy minimum group size",
    ):

        prepare_copilot_trend_records(
            make_graph_rows()
        )


# ============================================================
# INVALID GRAPH METRICS
# ============================================================


@pytest.mark.parametrize(
    "prompts",
    [
        "-1",
        "12.5",
        "invalid",
        "1,200",
        "1e3",
        "+100",
        "１２３",
    ],
)
def test_invalid_prompt_values_are_rejected(
    approved_prompt_preparation,
    prompts,
):

    rows = make_graph_rows()

    rows[0]["Prompts Submitted"] = prompts

    with pytest.raises(
        CopilotTrendSyncError,
        match="Invalid numeric metric",
    ):

        prepare_copilot_trend_records(rows)


@pytest.mark.parametrize(
    "prompts",
    [
        None,
        True,
        1200,
        12.5,
    ],
)
def test_invalid_prompt_types_are_rejected(
    approved_prompt_preparation,
    prompts,
):

    rows = make_graph_rows()

    rows[0]["Prompts Submitted"] = prompts

    with pytest.raises(
        CopilotTrendSyncError,
        match="Invalid metric type",
    ):

        prepare_copilot_trend_records(rows)


def test_prompt_integer_overflow_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Prompts Submitted"] = str(
        MAX_BIG_INTEGER + 1
    )

    with pytest.raises(
        CopilotTrendSyncError,
        match="Metric exceeds supported range",
    ):

        prepare_copilot_trend_records(rows)


def test_missing_prompt_column_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    del rows[0]["Prompts Submitted"]

    with pytest.raises(
        CopilotTrendSyncError,
        match="Missing report column: Prompts Submitted",
    ):

        prepare_copilot_trend_records(rows)


def test_active_count_exceeding_enabled_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Any App Active Users"] = "101"

    with pytest.raises(
        CopilotTrendSyncError,
        match="Active count exceeds enabled population",
    ):

        prepare_copilot_trend_records(rows)


# ============================================================
# REPORTING WINDOW VALIDATION
# ============================================================


@pytest.mark.parametrize(
    "record_count",
    [
        0,
        89,
        91,
    ],
)
def test_invalid_historical_record_count(
    approved_prompt_preparation,
    record_count,
):

    rows = make_graph_rows()

    if record_count == 91:

        rows.append(rows[0].copy())

    else:

        rows = rows[:record_count]

    with pytest.raises(
        CopilotTrendSyncError,
        match="Expected exactly 90 historical records",
    ):

        prepare_copilot_trend_records(rows)


def test_duplicate_reporting_date_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[1]["Report Date"] = rows[0]["Report Date"]

    with pytest.raises(
        CopilotTrendSyncError,
        match="Duplicate historical reporting date",
    ):

        prepare_copilot_trend_records(rows)


def test_reporting_date_gap_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Report Date"] = (
        REFRESH_DATE - timedelta(days=90)
    ).isoformat()

    with pytest.raises(
        CopilotTrendSyncError,
        match="Historical reporting dates contain gaps",
    ):

        prepare_copilot_trend_records(rows)


def test_inconsistent_refresh_dates_are_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Report Refresh Date"] = (
        REFRESH_DATE - timedelta(days=1)
    ).isoformat()

    with pytest.raises(
        CopilotTrendSyncError,
        match="Inconsistent historical refresh dates",
    ):

        prepare_copilot_trend_records(rows)


def test_future_refresh_date_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows(
        refresh_date=(
            REFRESH_DATE + timedelta(days=1)
        )
    )

    with pytest.raises(
        CopilotTrendSyncError,
        match="Invalid historical reporting window",
    ):

        prepare_copilot_trend_records(rows)


def test_report_date_after_refresh_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[-1]["Report Date"] = (
        REFRESH_DATE + timedelta(days=1)
    ).isoformat()

    with pytest.raises(
        CopilotTrendSyncError,
        match="Invalid historical reporting window",
    ):

        prepare_copilot_trend_records(rows)


def test_invalid_report_period_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Report Period"] = "30"

    with pytest.raises(
        CopilotTrendSyncError,
        match="Unexpected historical report period",
    ):

        prepare_copilot_trend_records(rows)


def test_invalid_report_date_is_rejected(
    approved_prompt_preparation,
):

    rows = make_graph_rows()

    rows[0]["Report Date"] = "invalid-date"

    with pytest.raises(
        CopilotTrendSyncError,
        match="Invalid date for Report Date",
    ):

        prepare_copilot_trend_records(rows)


def test_historical_records_are_sorted(
    approved_prompt_preparation,
):

    rows = list(
        reversed(make_graph_rows())
    )

    records = prepare_copilot_trend_records(
        rows
    )

    dates = [
        record["report_date"]
        for record in records
    ]

    assert dates == sorted(dates)
    assert len(dates) == 90


# ============================================================
# SYNCHRONIZATION SAFETY
# ============================================================


def test_validation_only_sync_does_not_write_database(
    approved_prompt_preparation,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "ENVIRONMENT",
        "development",
    )

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    db = Mock(spec=Session)

    client = Mock()

    client.get_copilot_usage_trend.return_value = (
        make_graph_rows()
    )

    result = sync_copilot_usage_trend(
        db,
        client,
    )

    assert result.period_code == "D90"
    assert result.records_processed == 90
    assert result.records_persisted == 0

    client.get_copilot_usage_trend.assert_called_once_with(
        "D90"
    )

    assert db.mock_calls == []


def test_disabled_live_graph_access_blocks_sync(
    approved_prompt_preparation,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "ENVIRONMENT",
        "development",
    )

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        False,
    )

    db = Mock(spec=Session)
    client = Mock()

    with pytest.raises(
        CopilotTrendSyncError,
        match="Live Graph access is disabled",
    ):

        sync_copilot_usage_trend(
            db,
            client,
        )

    assert client.mock_calls == []
    assert db.mock_calls == []


def test_unapproved_historical_sync_blocks_persistence(
    approved_prompt_preparation,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "ENVIRONMENT",
        "development",
    )

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "GRAPH_HISTORICAL_SYNC_ENABLED",
        False,
    )

    db = Mock(spec=Session)
    client = Mock()

    with pytest.raises(
        CopilotTrendSyncError,
        match="Historical persistence is not yet approved",
    ):

        sync_copilot_usage_trend(
            db,
            client,
            persist=True,
        )

    assert client.mock_calls == []
    assert db.mock_calls == []