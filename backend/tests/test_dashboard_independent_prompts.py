import pytest

from app.core.config import settings
from app.core.security import require_analytics_reader
from app.main import app

from tests.test_dashboard import (
    dashboard_client,
    approved_historical_dashboard,
    create_historical_snapshot,
    get_historical_dashboard_payload,
)


# ============================================================
# INDEPENDENT RELEASE APPROVAL
# ============================================================


@pytest.fixture
def approved_independent_dashboard(
    approved_historical_dashboard,
    monkeypatch,
):

    monkeypatch.setattr(
        settings,
        "PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED",
        True,
    )

    return settings


# ============================================================
# INDEPENDENT PROMPT RELEASE
# ============================================================


@pytest.mark.parametrize(
    "active_users",
    [
        None,
        1,
        5,
        9,
        91,
        95,
        99,
    ],
)
def test_independent_prompt_release_preserves_privacy(
    dashboard_client,
    approved_independent_dashboard,
    active_users,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            overrides={
                0: {
                    "active_users": active_users,
                },
            },
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is True
    assert payload["prompts_data_available"] is True

    assert len(payload["observations"]) == 90

    observation = payload["observations"][0]

    assert observation["prompts_submitted"] == 1200

    assert observation["active_users"] is None
    assert observation["adoption_rate"] is None
    assert observation["engagement_intensity"] is None

    eligible = payload["observations"][1]

    assert eligible["active_users"] == 60
    assert eligible["adoption_rate"] == 60.0
    assert eligible["prompts_submitted"] == 1200
    assert eligible["engagement_intensity"] == 20.0


# ============================================================
# UNAVAILABLE ENABLED POPULATION
# ============================================================


@pytest.mark.parametrize(
    "enabled_users,active_users",
    [
        (None, None),
        (8, 8),
    ],
)
def test_independent_prompts_with_unavailable_population(
    dashboard_client,
    approved_independent_dashboard,
    enabled_users,
    active_users,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            overrides={
                0: {
                    "enabled_users": enabled_users,
                    "active_users": active_users,
                },
            },
        )

    payload = get_historical_dashboard_payload(
        client
    )

    observation = payload["observations"][0]

    assert observation["prompts_submitted"] == 1200
    assert observation["active_users"] is None
    assert observation["adoption_rate"] is None
    assert observation["engagement_intensity"] is None


# ============================================================
# PROMPT-ONLY HISTORICAL SNAPSHOT
# ============================================================


def test_prompt_only_snapshot_is_available(
    dashboard_client,
    approved_independent_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=None,
            prompts=1200,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is True
    assert payload["prompts_data_available"] is True

    assert (
        payload["engagement_intensity_available"]
        is False
    )

    assert len(payload["observations"]) == 90

    for observation in payload["observations"]:

        assert observation["prompts_submitted"] == 1200
        assert observation["active_users"] is None
        assert observation["adoption_rate"] is None
        assert observation["engagement_intensity"] is None


# ============================================================
# NULL AND ZERO PROMPT VALUES
# ============================================================


@pytest.mark.parametrize(
    "prompts",
    [
        None,
        0,
        1200,
        3_000_000_000,
    ],
)
def test_independent_prompt_values_are_preserved(
    dashboard_client,
    approved_independent_dashboard,
    prompts,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            overrides={
                0: {
                    "active_users": None,
                    "prompts_submitted": prompts,
                },
            },
        )

    payload = get_historical_dashboard_payload(
        client
    )

    observation = payload["observations"][0]

    assert observation["prompts_submitted"] == prompts

    assert observation["active_users"] is None
    assert observation["adoption_rate"] is None
    assert observation["engagement_intensity"] is None


def test_zero_active_users_do_not_produce_intensity(
    dashboard_client,
    approved_independent_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=0,
            prompts=0,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is True
    assert payload["prompts_data_available"] is True

    assert (
        payload["engagement_intensity_available"]
        is False
    )

    for observation in payload["observations"]:

        assert observation["active_users"] == 0
        assert observation["adoption_rate"] == 0.0
        assert observation["prompts_submitted"] == 0
        assert observation["engagement_intensity"] is None


def test_all_missing_observations_remain_unavailable(
    dashboard_client,
    approved_independent_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=None,
            prompts=None,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is False
    assert payload["prompts_data_available"] is False

    assert (
        payload["engagement_intensity_available"]
        is False
    )

    assert payload["observations"] == []


# ============================================================
# APPROVAL REVOCATION
# ============================================================


def test_revoking_independent_release_restores_suppression(
    dashboard_client,
    approved_independent_dashboard,
    monkeypatch,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            overrides={
                0: {
                    "active_users": None,
                },
            },
        )

    approved_payload = (
        get_historical_dashboard_payload(client)
    )

    assert (
        approved_payload["observations"][0]
        ["prompts_submitted"] == 1200
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_HISTORICAL_PROMPTS_INDEPENDENT_RELEASE_APPROVED",
        False,
    )

    revoked_payload = (
        get_historical_dashboard_payload(client)
    )

    suppressed = revoked_payload["observations"][0]

    assert suppressed["prompts_submitted"] is None
    assert suppressed["active_users"] is None
    assert suppressed["adoption_rate"] is None
    assert suppressed["engagement_intensity"] is None

    eligible = revoked_payload["observations"][1]

    assert eligible["prompts_submitted"] == 1200
    assert eligible["active_users"] == 60
    assert eligible["engagement_intensity"] == 20.0


@pytest.mark.parametrize(
    "control",
    [
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED",
    ],
)
def test_missing_prompt_approval_blocks_release(
    dashboard_client,
    approved_independent_dashboard,
    monkeypatch,
    control,
):

    client, test_session = dashboard_client

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    with test_session.begin() as db:

        create_historical_snapshot(db)

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is True
    assert payload["prompts_data_available"] is False

    assert (
        payload["engagement_intensity_available"]
        is False
    )

    for observation in payload["observations"]:

        assert observation["active_users"] == 60
        assert observation["adoption_rate"] == 60.0

        assert observation["prompts_submitted"] is None
        assert observation["engagement_intensity"] is None


@pytest.mark.parametrize(
    "control",
    [
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
    ],
)
def test_missing_historical_approval_blocks_release(
    dashboard_client,
    approved_independent_dashboard,
    monkeypatch,
    control,
):

    client, test_session = dashboard_client

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=None,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is False
    assert payload["prompts_data_available"] is False

    assert (
        payload["engagement_intensity_available"]
        is False
    )

    assert payload["observations"] == []


def test_global_release_restriction_remains_enforced(
    dashboard_client,
    approved_independent_dashboard,
    monkeypatch,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=None,
        )

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    response = client.get(
        "/api/v1/dashboard/trends"
    )

    assert response.status_code == 503

    assert "prompts_submitted" not in response.text
    assert "engagement_intensity" not in response.text


# ============================================================
# REPORTING WINDOW VALIDATION
# ============================================================


@pytest.mark.parametrize(
    "record_count",
    [
        0,
        89,
    ],
)
def test_independent_release_requires_complete_snapshot(
    dashboard_client,
    approved_independent_dashboard,
    record_count,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=None,
            record_count=record_count,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is False
    assert payload["prompts_data_available"] is False
    assert payload["observations"] == []


# ============================================================
# CONFIGURED PRIVACY MINIMUM
# ============================================================


def test_independent_release_preserves_privacy_minimum(
    dashboard_client,
    approved_independent_dashboard,
    monkeypatch,
):

    client, test_session = dashboard_client

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        20,
    )

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=15,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["prompts_data_available"] is True

    for observation in payload["observations"]:

        assert observation["prompts_submitted"] == 1200
        assert observation["active_users"] is None
        assert observation["adoption_rate"] is None
        assert observation["engagement_intensity"] is None


# ============================================================
# AUTHENTICATION
# ============================================================


def test_independent_release_requires_authentication(
    dashboard_client,
    approved_independent_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=None,
        )

    app.dependency_overrides.pop(
        require_analytics_reader,
        None,
    )

    response = client.get(
        "/api/v1/dashboard/trends"
    )

    assert response.status_code == 401

    assert "prompts_submitted" not in response.text
    assert "engagement_intensity" not in response.text