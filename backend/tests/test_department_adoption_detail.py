
from datetime import timedelta

import pytest

from app.core.config import settings
from app.core.security import (
    require_analytics_reader,
    require_analytics_admin,
)
from app.main import app

from app.models import (
    DepartmentAdoptionDetail,
    CopilotUsageAggregate,
)

from app.services.dashboard import (
    get_department_adoption_detail,
)

from tests.test_dashboard import (
    dashboard_client,
    create_department,
    REFRESH_DATE,
)


DETAIL_ENDPOINT = (
    "/api/v1/dashboard/department-adoption/detail"
)

READER_ENDPOINT = (
    "/api/v1/dashboard/departments"
)

APPROVAL_CONTROLS = (
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED",
    "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
)


# ============================================================
# FIXTURES
# ============================================================

@pytest.fixture
def approved_department_adoption(monkeypatch):

    for control in APPROVAL_CONTROLS:

        monkeypatch.setattr(
            settings,
            control,
            True,
        )

    monkeypatch.setattr(
        settings,
        "GRAPH_SYNC_LIVE_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
    )

    return settings


@pytest.fixture
def admin_client(
    dashboard_client,
    approved_department_adoption,
):

    app.dependency_overrides[
        require_analytics_reader
    ] = lambda: {
        "roles": ["Analytics.Admin"]
    }

    app.dependency_overrides[
        require_analytics_admin
    ] = lambda: {
        "roles": ["Analytics.Admin"]
    }

    return dashboard_client


# ============================================================
# HELPERS
# ============================================================

def create_organization(
    db,
    reported_users=100,
    active_users=80,
    refresh_date=REFRESH_DATE,
):

    record = CopilotUsageAggregate(
        scope="organization",
        scope_key="organization",
        period_code="D90",
        report_refresh_date=refresh_date,
        reported_users=reported_users,
        active_users=active_users,
        app_active_users={},
    )

    db.add(record)

    return record


def create_detail(
    db,
    department,
    reported_users,
    active_users,
    refresh_date=REFRESH_DATE,
):

    record = DepartmentAdoptionDetail(
        department_id=department.id,
        period_code="D90",
        report_refresh_date=refresh_date,
        reported_users=reported_users,
        active_users=active_users,
    )

    db.add(record)

    return record


def create_reader_aggregate(
    db,
    department,
    reported_users,
    active_users=None,
):

    record = CopilotUsageAggregate(
        scope="department",
        scope_key=str(department.id),
        period_code="D90",
        report_refresh_date=REFRESH_DATE,
        reported_users=reported_users,
        active_users=active_users,
        app_active_users={},
    )

    db.add(record)

    return record


# ============================================================
# TEST 1: Detailed department adoption
# ============================================================

def test_admin_department_adoption_detail(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(
            db,
            name="Data Engineering",
        )

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    payload = response.json()

    assert payload["report_refresh_date"] == (
        REFRESH_DATE.isoformat()
    )

    assert payload["period_end"] == (
        REFRESH_DATE.isoformat()
    )

    assert payload["period_start"] == (
        REFRESH_DATE - timedelta(days=89)
    ).isoformat()

    records = payload["departments"]

    assert len(records) == 1

    record = records[0]

    assert record["department"] == "Data Engineering"
    assert record["reported_users"] == 18
    assert record["copilot_active_users"] == 16


# ============================================================
# TEST 2: Exact approved activity counts
# ============================================================

@pytest.mark.parametrize(
    "population,active",
    [
        (10, 0),
        (10, 1),
        (10, 9),
        (10, 10),
        (16, 14),
        (18, 16),
        (20, 5),
        (20, 19),
    ],
)
def test_exact_department_adoption_counts(
    admin_client,
    population,
    active,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=population + 40,
            active_users=active + 20,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=population,
            active_users=active,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["reported_users"] == population

    assert records[0]["copilot_active_users"] == active


# ============================================================
# TEST 3: Genuine zero activity
# ============================================================

def test_zero_activity_preserved(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=50,
            active_users=20,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=10,
            active_users=0,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["copilot_active_users"] == 0


# ============================================================
# TEST 4: Multiple departments
# ============================================================

def test_multiple_department_adoption_details(
    admin_client,
):

    client, test_session = admin_client

    names = [
        "Data Engineering",
        "Data Practice",
        "Enterprise",
        "Enterprise AI Practice",
        "Retail and Consumer",
    ]

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=150,
            active_users=100,
        )

        for name in names:

            department = create_department(
                db,
                name=name,
            )

            create_detail(
                db,
                department,
                reported_users=20,
                active_users=16,
            )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 5

    assert {
        record["department"]
        for record in records
    } == set(names)


# ============================================================
# TEST 5: Empty database
# ============================================================

def test_empty_department_adoption_detail(
    admin_client,
):

    client, _ = admin_client

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 6: Release approval enforcement
# ============================================================

@pytest.mark.parametrize(
    "control",
    APPROVAL_CONTROLS,
)
def test_department_adoption_release_disabled(
    admin_client,
    monkeypatch,
    control,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 503

    assert "departments" not in response.json()

    # None deliberately verifies that the service
    # returns before accessing the database.

    result = get_department_adoption_detail(None)

    assert result.departments == []


# ============================================================
# TEST 7: Missing organization snapshot
# ============================================================

def test_missing_organization_snapshot(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 8: Missing organization activity
# ============================================================

def test_missing_organization_activity(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            active_users=None,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 9: Reader endpoint remains isolated
# ============================================================

def test_reader_cannot_retrieve_detailed_records(
    dashboard_client,
    approved_department_adoption,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 10: Reader suppression preserved
# ============================================================

def test_existing_reader_suppression_preserved(
    dashboard_client,
    approved_department_adoption,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_reader_aggregate(
            db,
            department,
            reported_users=18,
            active_users=None,
        )

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["reported_users"] == 18

    assert records[0]["copilot_active_users"] is None


# ============================================================
# TEST 11: Existing eligible reader data preserved
# ============================================================

def test_existing_reader_aggregate_preserved(
    dashboard_client,
    approved_department_adoption,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_reader_aggregate(
            db,
            department,
            reported_users=30,
            active_users=20,
        )

        create_detail(
            db,
            department,
            reported_users=30,
            active_users=20,
        )

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["reported_users"] == 30

    assert records[0]["copilot_active_users"] == 20


# ============================================================
# TEST 12: Stale snapshots excluded
# ============================================================

def test_stale_department_detail_excluded(
    admin_client,
):

    client, test_session = admin_client

    older_date = REFRESH_DATE - timedelta(days=1)

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
            refresh_date=older_date,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 13: Future snapshots excluded
# ============================================================

def test_future_department_detail_excluded(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
            refresh_date=(
                REFRESH_DATE + timedelta(days=1)
            ),
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 14: Latest matching snapshot only
# ============================================================

def test_latest_matching_snapshot_only(
    admin_client,
):

    client, test_session = admin_client

    older_date = REFRESH_DATE - timedelta(days=1)

    with test_session.begin() as db:

        create_organization(
            db,
            refresh_date=older_date,
        )

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=14,
            refresh_date=older_date,
        )

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["copilot_active_users"] == 16


# ============================================================
# TEST 15: Residual population protection
# ============================================================

@pytest.mark.parametrize(
    "residual_population",
    [1, 5, 9],
)
def test_small_residual_population_suppressed(
    admin_client,
    residual_population,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=20 + residual_population,
            active_users=10 + residual_population,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=20,
            active_users=10,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 16: Residual activity protection
# ============================================================

@pytest.mark.parametrize(
    "residual_active",
    [1, 9, 11, 19],
)
def test_small_residual_activity_suppressed(
    admin_client,
    residual_active,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=40,
            active_users=10 + residual_active,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=20,
            active_users=10,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 17: Eligible residual groups
# ============================================================

@pytest.mark.parametrize(
    "residual_active",
    [0, 10, 20],
)
def test_eligible_residual_activity(
    admin_client,
    residual_active,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=40,
            active_users=10 + residual_active,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=20,
            active_users=10,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert len(
        response.json()["departments"]
    ) == 1


# ============================================================
# TEST 18: Inconsistent aggregate populations
# ============================================================

def test_inconsistent_department_population(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=20,
            active_users=10,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=30,
            active_users=10,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 19: Inconsistent active-user counts
# ============================================================

def test_inconsistent_department_activity(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(
            db,
            reported_users=100,
            active_users=20,
        )

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=30,
            active_users=25,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 20: Higher privacy threshold
# ============================================================

def test_higher_minimum_group_size(
    admin_client,
    monkeypatch,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        20,
    )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.json()["departments"] == []


# ============================================================
# TEST 21: Unapproved metrics excluded
# ============================================================

def test_unapproved_metrics_excluded(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        create_organization(db)

        department = create_department(db)

        create_detail(
            db,
            department,
            reported_users=18,
            active_users=16,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    record = records[0]

    for field in (
        "headcount",
        "daily_active_users",
        "daily_prompts",
        "copilot_prompts",
        "total_prompts",
        "total_active_days",
    ):

        assert record[field] is None


# ============================================================
# TEST 22: Restricted responses cannot be cached
# ============================================================

def test_department_adoption_no_store(
    admin_client,
):

    client, _ = admin_client

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    assert response.headers["cache-control"] == (
        "no-store"
    )


# ============================================================
# TEST 23: OpenAPI registration
# ============================================================

def test_department_adoption_registered(
    admin_client,
):

    client, _ = admin_client

    response = client.get("/openapi.json")

    assert response.status_code == 200

    paths = response.json()["paths"]

    assert DETAIL_ENDPOINT in paths

    assert READER_ENDPOINT in paths
