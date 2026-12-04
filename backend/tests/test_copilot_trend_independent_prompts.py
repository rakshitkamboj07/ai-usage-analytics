from datetime import datetime, timedelta, timezone

import pytest

from app.core.config import settings

from app.services.copilot_trend_sync import (
    _ACTIVITY_COLUMNS,
    _historical_prompt_independent_release_allowed,
    CopilotTrendSyncError,
    prepare_copilot_trend_records,
)


REFRESH_DATE = datetime.now(timezone.utc).date()

MAX_BIG_INTEGER = 9_223_372_036_854_775_807


# ============================================================
# APPROVAL CONTROLS
# ============================================================


REQUIRED_CONTROLS = (
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
    "PRIVACY_HISTORICAL_RETENTION_APPROVED",
    "PRIVACY_HISTORICAL_RELEASE_APPROVED",
    "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
    "PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED",
    "PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED",
)


@pytest.fixture
def approved_independent_prompts(monkeypatch):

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


# ============================================================
# SYNTHETIC TEST DATA
# ============================================================


def make_graph_rows(
    *,
    enabled_users="100",
    active_users="60",
    prompts="1200",
):

    rows = []

    for index in range(90):

        report_date = (
            REFRESH_DATE
            - timedelta(days=89 - index)
        )

        row = {
            "Report Date": report_date.isoformat(),
            "Report Refresh Date": REFRESH_DATE.isoformat(),
            "Report Period": "90",
            "Any App Enabled Users": enabled_users,
            "Any App Active Users": active_users,
            "Prompts Submitted": prompts,
        }

        for columns in _ACTIVITY_COLUMNS.values():

            enabled_column, active_column = columns

            row[enabled_column] = "100"
            row[active_column] = "0"

        rows.append(row)

    return rows


# ============================================================
# APPROVAL VALIDATION
# ============================================================


def test_all_independent_approvals_are_required(
    approved_independent_prompts,
):

    assert (
        _historical_prompt_independent_release_allowed()
        is True
    )


@pytest.mark.parametrize(
    "control",
    REQUIRED_CONTROLS,
)
def test_missing_approval_disables_independent_release(
    approved_independent_prompts,
    monkeypatch,
    control,
):

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    assert (
        _historical_prompt_independent_release_allowed()
        is False
    )

    records = prepare_copilot_trend_records(
        make_graph_rows(active_users="5")
    )

    assert all(
        record["prompts_submitted"] is None
        for record in records
    )


# ============================================================
# INDEPENDENT PROMPT PREPARATION
# ============================================================


@pytest.mark.parametrize(
    "active_users",
    [
        "",
        "1",
        "5",
        "9",
        "91",
        "95",
        "99",
    ],
)
def test_independent_prompts_preserve_active_user_suppression(
    approved_independent_prompts,
    active_users,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(
            active_users=active_users,
            prompts="1200",
        )
    )

    assert len(records) == 90

    for record in records:

        assert record["active_users"] is None

        assert record["prompts_submitted"] == 1200

        for field in _ACTIVITY_COLUMNS:

            assert record[field] is None


def test_independent_prompts_with_zero_active_users(
    approved_independent_prompts,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(
            active_users="0",
            prompts="0",
        )
    )

    assert all(
        record["active_users"] == 0
        and record["prompts_submitted"] == 0
        for record in records
    )


@pytest.mark.parametrize(
    "enabled_users,active_users",
    [
        ("8", "8"),
        ("", ""),
    ],
)
def test_independent_prompts_with_unavailable_population(
    approved_independent_prompts,
    enabled_users,
    active_users,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(
            enabled_users=enabled_users,
            active_users=active_users,
        )
    )

    for record in records:

        assert record["enabled_users"] is None

        assert record["active_users"] is None

        assert record["prompts_submitted"] == 1200


def test_independent_prompts_preserve_missing_values(
    approved_independent_prompts,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(
            active_users="5",
            prompts="",
        )
    )

    assert all(
        record["prompts_submitted"] is None
        for record in records
    )


def test_independent_prompts_preserve_confirmed_zero(
    approved_independent_prompts,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(
            active_users="5",
            prompts="0",
        )
    )

    assert all(
        record["prompts_submitted"] == 0
        and record["active_users"] is None
        for record in records
    )


def test_independent_prompts_support_big_integer(
    approved_independent_prompts,
):

    records = prepare_copilot_trend_records(
        make_graph_rows(
            active_users="5",
            prompts=str(MAX_BIG_INTEGER),
        )
    )

    assert all(
        record["prompts_submitted"] == MAX_BIG_INTEGER
        for record in records
    )


# ============================================================
# DATA INTEGRITY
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
    ],
)
def test_independent_release_rejects_invalid_prompts(
    approved_independent_prompts,
    prompts,
):

    with pytest.raises(CopilotTrendSyncError):

        prepare_copilot_trend_records(
            make_graph_rows(
                active_users="5",
                prompts=prompts,
            )
        )


def test_independent_release_rejects_integer_overflow(
    approved_independent_prompts,
):

    with pytest.raises(CopilotTrendSyncError):

        prepare_copilot_trend_records(
            make_graph_rows(
                active_users="5",
                prompts=str(MAX_BIG_INTEGER + 1),
            )
        )


def test_independent_release_rejects_invalid_population(
    approved_independent_prompts,
):

    with pytest.raises(
        CopilotTrendSyncError,
        match="Active count exceeds enabled population",
    ):

        prepare_copilot_trend_records(
            make_graph_rows(
                enabled_users="100",
                active_users="101",
            )
        )


def test_independent_release_preserves_reporting_dates(
    approved_independent_prompts,
):

    rows = make_graph_rows(active_users="5")

    records = prepare_copilot_trend_records(rows)

    assert len(records) == 90

    for index, record in enumerate(records):

        expected_date = (
            REFRESH_DATE
            - timedelta(days=89 - index)
        )

        assert record["report_date"] == expected_date

        assert record["report_refresh_date"] == REFRESH_DATE

        assert record["period_code"] == "D90"


# ============================================================
# PRIVACY CONFIGURATION
# ============================================================


def test_independent_release_preserves_configured_minimum(
    approved_independent_prompts,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        20,
    )

    records = prepare_copilot_trend_records(
        make_graph_rows(active_users="15")
    )

    assert all(
        record["active_users"] is None
        and record["prompts_submitted"] == 1200
        for record in records
    )


def test_independent_release_does_not_allow_invalid_minimum(
    approved_independent_prompts,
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