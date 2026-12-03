
from datetime import datetime, timedelta, timezone
from unittest.mock import Mock

import pytest

from fastapi.testclient import TestClient

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.security import require_analytics_reader
from app.db.base import Base
from app.db.session import get_db
from app.main import app

from app.models import (
    CopilotUsageAggregate,
    CopilotUsagePeriod,
    Department,
    DepartmentLicenseAggregate,
    LicenseInventory,
    Tool,
    User,
)

from app.scripts import seed_demo_data as seed_demo_command


REFRESH_DATE = datetime.now(timezone.utc).date()

COPILOT_SKU = "11111111-1111-4111-8111-111111111111"
TEAMS_SKU = "22222222-2222-4222-8222-222222222222"


@pytest.fixture
def dashboard_client(monkeypatch):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
    )
    monkeypatch.setattr(
    settings,
    "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
    True,
    )
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        hide_parameters=True,
    )

    Base.metadata.create_all(bind=engine)

    test_session = sessionmaker(
        bind=engine,
        expire_on_commit=False,
    )

    previous_overrides = app.dependency_overrides.copy()

    def override_get_db():
        with test_session() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db

    app.dependency_overrides[
        require_analytics_reader
    ] = lambda: {
        "roles": ["Analytics.Reader"]
    }

    try:
        with TestClient(app) as client:
            yield client, test_session

    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
        engine.dispose()


def create_organization_aggregate(
    db,
    refresh_date=REFRESH_DATE,
    reported_users=40,
    active_users=40,
    prompts=1800,
):

    aggregate = CopilotUsageAggregate(
        scope="organization",
        scope_key="organization",
        period_code="D90",
        report_refresh_date=refresh_date,
        reported_users=reported_users,
        active_users=active_users,
        prompts_all_apps=prompts,
        prompts_chat_work=400,
        prompts_chat_web=120,
        total_active_days=800,
        app_active_users={"word": 40},
    )

    db.add(aggregate)
    return aggregate


def create_department(db, name="Engineering"):

    department = Department(name=name)
    db.add(department)
    db.flush()

    return department


def create_department_aggregate(
    db,
    department,
    reported_users=20,
    active_users=20,
    prompts=900,
    refresh_date=REFRESH_DATE,
):

    aggregate = CopilotUsageAggregate(
        scope="department",
        scope_key=str(department.id),
        period_code="D90",
        report_refresh_date=refresh_date,
        reported_users=reported_users,
        active_users=active_users,
        prompts_all_apps=prompts,
        prompts_chat_work=None,
        prompts_chat_web=None,
        total_active_days=None,
        app_active_users={},
    )

    db.add(aggregate)
    return aggregate


def create_license_inventory(
    db,
    purchased=50,
    consumed=40,
    snapshot_date=REFRESH_DATE,
    name="Microsoft 365 Copilot",
    category="paid_copilot",
    sku=COPILOT_SKU,
):

    tool = Tool(
        name=name,
        vendor="Microsoft",
        product_category=category,
        graph_sku_id=sku,
        is_active=True,
    )

    db.add(tool)
    db.flush()

    db.add(
        LicenseInventory(
            tool_id=tool.id,
            snapshot_date=snapshot_date,
            purchased_seats=purchased,
            consumed_seats=consumed,
        )
    )

    return tool


def create_top_user(
    db,
    *,
    index,
    name,
    department,
    prompts,
    work_prompts,
    web_prompts,
    active_days,
):

    user = User(
        aad_object_id=f"test-aad-user-{index}",
        display_name=name,
        email=f"test.user.{index}@example.test",
        department=department,
        job_title="Test Employee",
    )

    db.add(user)
    db.flush()

    db.add(
        CopilotUsagePeriod(
            user_id=user.id,
            period_code="D90",
            report_refresh_date=REFRESH_DATE,
            prompts_all_apps=prompts,
            prompts_chat_work=work_prompts,
            prompts_chat_web=web_prompts,
            active_days=active_days,
            last_activity_date=REFRESH_DATE,
            app_last_activity={},
        )
    )

    return user


def debug_response(response):
    print("DEBUG HTTP STATUS:", response.status_code)
    print("DEBUG RESPONSE BODY:", response.text)


# ============================================================
# TEST 1: Organization overview
# ============================================================

def test_dashboard_overview_organization_metrics(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:
        create_organization_aggregate(db)
        create_license_inventory(db)

    response = client.get("/api/v1/dashboard/overview")
    debug_response(response)

    assert response.status_code == 200

    payload = response.json()

    assert payload["period_code"] == "D90"
    assert payload["report_refresh_date"] == REFRESH_DATE.isoformat()
    assert payload["period_start"] == (
        REFRESH_DATE - timedelta(days=89)
    ).isoformat()

    assert payload["reported_users"] == 40
    assert payload["active_users"] == 40
    assert payload["total_prompts"] == 1800
    assert payload["prompts_chat_work"] == 400
    assert payload["prompts_chat_web"] == 120
    assert payload["total_active_days"] == 800

    assert payload["headcount"] is None
    assert payload["total_meetings"] is None
    assert payload["data_available"] is True
    assert payload["app_active_users"]["word"] == 40


# ============================================================
# TEST 2: Empty database
# ============================================================

def test_dashboard_overview_empty_database(dashboard_client):

    client, _ = dashboard_client

    response = client.get("/api/v1/dashboard/overview")
    debug_response(response)

    assert response.status_code == 200

    payload = response.json()

    assert payload["headcount"] is None
    assert payload["reported_users"] is None
    assert payload["active_users"] is None
    assert payload["total_prompts"] is None
    assert payload["total_meetings"] is None
    assert payload["license_utilization"] == []
    assert payload["data_available"] is False


# ============================================================
# TEST 3: Latest report
# ============================================================

def test_dashboard_selects_latest_report(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization_aggregate(
            db,
            refresh_date=REFRESH_DATE - timedelta(days=1),
            prompts=1000,
        )

        create_organization_aggregate(db, prompts=1800)

    response = client.get("/api/v1/dashboard/overview")
    debug_response(response)

    assert response.status_code == 200
    assert response.json()["total_prompts"] == 1800


# ============================================================
# TEST 4: License utilization
# ============================================================

def test_dashboard_license_utilization(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:
        create_license_inventory(db, purchased=50, consumed=40)

    response = client.get("/api/v1/dashboard/overview")
    debug_response(response)

    assert response.status_code == 200

    license_data = response.json()["license_utilization"][0]

    assert license_data["purchased_seats"] == 50
    assert license_data["consumed_seats"] == 40
    assert license_data["available_seats"] == 10
    assert license_data["overallocated_seats"] == 0
    assert license_data["utilization_percent"] == 80.0


# ============================================================
# TEST 5: License overallocation
# ============================================================

def test_dashboard_license_overallocation(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:
        create_license_inventory(db, purchased=4, consumed=5)

    response = client.get("/api/v1/dashboard/overview")
    debug_response(response)

    assert response.status_code == 200

    license_data = response.json()["license_utilization"][0]

    assert license_data["utilization_percent"] == 125.0
    assert license_data["available_seats"] == 0
    assert license_data["overallocated_seats"] == 1


# ============================================================
# TEST 6: Zero enabled licenses
# ============================================================

def test_dashboard_zero_enabled_licenses(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:
        create_license_inventory(db, purchased=0, consumed=0)

    response = client.get("/api/v1/dashboard/overview")
    debug_response(response)

    assert response.status_code == 200

    license_data = response.json()["license_utilization"][0]

    assert license_data["utilization_percent"] is None
    assert license_data["available_seats"] == 0


# ============================================================
# TEST 7: Trends
# ============================================================

def test_dashboard_trends_no_fabricated_daily_data(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:
        create_organization_aggregate(db)

    response = client.get("/api/v1/dashboard/trends")
    debug_response(response)

    assert response.status_code == 200

    payload = response.json()

    assert payload["daily_prompts"] == []
    assert payload["copilot_d90"]["prompts"] == 1800
    assert payload["copilot_d90"]["active_users"] == 40

    assert any(
        "not daily history" in limitation
        for limitation in payload["source_limitations"]
    )


# ============================================================
# TEST 8: Department aggregates
# ============================================================

def test_dashboard_department_aggregates(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization_aggregate(db)

        department = create_department(db)

        create_department_aggregate(db, department)

    response = client.get("/api/v1/dashboard/departments")
    debug_response(response)

    assert response.status_code == 200

    departments = response.json()["departments"]

    assert len(departments) == 1

    department = departments[0]

    assert department["department"] == "Engineering"
    assert department["reported_users"] == 20
    assert department["copilot_active_users"] == 20
    assert department["copilot_prompts"] == 900
    assert department["total_prompts"] == 900
    assert department["headcount"] is None
    assert department["daily_prompts"] is None


# ============================================================
# TEST 9: Small department suppression
# ============================================================

def test_dashboard_excludes_small_departments(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization_aggregate(db)

        department = create_department(
            db,
            name="Small Department",
        )

        create_department_aggregate(
            db,
            department,
            reported_users=5,
            active_users=None,
            prompts=None,
        )

    response = client.get("/api/v1/dashboard/departments")
    debug_response(response)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 10: Suppressed metrics
# ============================================================

def test_dashboard_preserves_suppressed_metrics(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_organization_aggregate(db)

        department = create_department(db)

        create_department_aggregate(
            db,
            department,
            active_users=None,
            prompts=None,
        )

    response = client.get("/api/v1/dashboard/departments")
    debug_response(response)

    assert response.status_code == 200

    department = response.json()["departments"][0]

    assert department["copilot_active_users"] is None
    assert department["copilot_prompts"] is None
    assert department["total_prompts"] is None


# ============================================================
# TEST 11: Department license allocation
# ============================================================

def test_dashboard_department_license_allocation(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        department = create_department(db)
        tool = create_license_inventory(db)

        db.add(
            DepartmentLicenseAggregate(
                department_id=department.id,
                tool_id=tool.id,
                snapshot_date=REFRESH_DATE,
                directory_users=30,
                assigned_seats=20,
            )
        )

    response = client.get("/api/v1/dashboard/department-licenses")
    debug_response(response)

    assert response.status_code == 200

    departments = response.json()["departments"]

    assert len(departments) == 1

    department = departments[0]

    assert department["department"] == "Engineering"
    assert department["directory_users"] == 30
    assert department["assigned_seats"] == 20
    assert department["assignment_percent"] == 66.7


# ============================================================
# TEST 12: No stale department usage
# ============================================================

def test_dashboard_no_stale_department_usage(dashboard_client):

    client, test_session = dashboard_client

    older_date = REFRESH_DATE - timedelta(days=1)

    with test_session.begin() as db:

        create_organization_aggregate(
            db,
            refresh_date=older_date,
        )

        create_organization_aggregate(db)

        department = create_department(db)

        create_department_aggregate(
            db,
            department,
            refresh_date=older_date,
        )

    response = client.get("/api/v1/dashboard/departments")
    debug_response(response)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 13: No stale department licenses
# ============================================================

def test_dashboard_no_stale_department_licenses(dashboard_client):

    client, test_session = dashboard_client

    older_date = REFRESH_DATE - timedelta(days=1)

    with test_session.begin() as db:

        department = create_department(db)

        tool = create_license_inventory(
            db,
            snapshot_date=older_date,
        )

        db.add(
            DepartmentLicenseAggregate(
                department_id=department.id,
                tool_id=tool.id,
                snapshot_date=older_date,
                directory_users=30,
                assigned_seats=20,
            )
        )

        db.add(
            LicenseInventory(
                tool_id=tool.id,
                snapshot_date=REFRESH_DATE,
                purchased_seats=50,
                consumed_seats=40,
            )
        )

    response = client.get("/api/v1/dashboard/department-licenses")
    debug_response(response)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 14: Top Users endpoint
# ============================================================

def test_dashboard_top_users_available(dashboard_client):

    client, _ = dashboard_client

    response = client.get("/api/v1/dashboard/top-users")
    debug_response(response)

    assert response.status_code == 200

    payload = response.json()

    assert payload["period_code"] == "D90"
    assert payload["limit"] == 10
    assert payload["users"] == []


# ============================================================
# TEST 15: Top Users ranking and priority
# ============================================================

def test_dashboard_top_users_privacy_restriction(dashboard_client):

    client, test_session = dashboard_client

    with test_session.begin() as db:
        create_organization_aggregate(
            db,
            reported_users=40,
            active_users=40,
            prompts=1800,
        )

        create_top_user(
            db,
            index=1,
            name="Employee A",
            department="Engineering",
            prompts=245,
            work_prompts=200,
            web_prompts=45,
            active_days=45,
        )

        create_top_user(
            db,
            index=2,
            name="Employee B",
            department="Finance",
            prompts=150,
            work_prompts=120,
            web_prompts=30,
            active_days=35,
        )

        create_top_user(
            db,
            index=3,
            name="Employee C",
            department="Operations",
            prompts=80,
            work_prompts=60,
            web_prompts=20,
            active_days=15,
        )

    response = client.get("/api/v1/dashboard/top-users?limit=10")
    debug_response(response)

    assert response.status_code == 200

    users = response.json()["users"]

    assert users == []

    payload = response.json()

    assert payload["report_refresh_date"] is None
    assert payload["limit"] == 10

    assert any(
        "Individual employee usage rankings are disabled" in limitation
        for limitation in payload["source_limitations"]
    )

    for name in ("Employee A", "Employee B", "Employee C"):
        assert name not in response.text


# ============================================================
# TEST 16: Top Users invalid limit
# ============================================================

@pytest.mark.parametrize("limit", [0, 51, -1])
def test_dashboard_top_users_invalid_limit(
    dashboard_client,
    limit,
):

    client, _ = dashboard_client

    response = client.get(
        f"/api/v1/dashboard/top-users?limit={limit}"
    )

    assert response.status_code == 422


# ============================================================
# TEST 17: Top Users OpenAPI visibility
# ============================================================

def test_dashboard_top_users_visible_in_openapi(dashboard_client):

    client, _ = dashboard_client

    response = client.get("/openapi.json")

    assert response.status_code == 200

    paths = response.json()["paths"]

    assert "/api/v1/dashboard/top-users" in paths
    assert "/api/v1/dashboard/department-licenses" in paths


# ============================================================
# TEST 18: Authentication required
# ============================================================

@pytest.mark.parametrize(
    "endpoint",
    [
        "/overview",
        "/trends",
        "/departments",
        "/department-licenses",
        "/top-users",
    ],
)
def test_dashboard_requires_authentication(
    dashboard_client,
    endpoint,
):

    client, _ = dashboard_client

    app.dependency_overrides.pop(
        require_analytics_reader,
        None,
    )

    response = client.get(
        f"/api/v1/dashboard{endpoint}"
    )

    assert response.status_code == 401


# ============================================================
# TEST 19: Demo seeding blocked in production
# ============================================================

def test_demo_seed_command_refuses_production(monkeypatch):

    session_factory = Mock()

    monkeypatch.setattr(
        seed_demo_command.settings,
        "ENVIRONMENT",
        "production",
    )

    monkeypatch.setattr(
        seed_demo_command,
        "SessionLocal",
        session_factory,
    )

    with pytest.raises(
        RuntimeError,
        match="cannot be seeded",
    ):

        seed_demo_command.main()

    session_factory.begin.assert_not_called()



@pytest.mark.parametrize("approved", [False, True])
def test_observed_application_api_release(
    dashboard_client,
    monkeypatch,
    approved,
):
    client, test_session = dashboard_client

    monkeypatch.setattr(
        settings,
        "PRIVACY_OBSERVED_APPLICATION_RELEASE_APPROVED",
        approved,
    )

    with test_session() as db:

        aggregate = create_organization_aggregate(db)

        aggregate.observed_app_active_users = {
            "word_copilot": 25,
            "excel_copilot": 20,
            "powerpoint_copilot": None,
        }

        db.commit()

    response = client.get(
        "/api/v1/dashboard/overview"
    )

    assert response.status_code == 200

    payload = response.json()

    assert payload["data_available"] is True

    if approved:

        assert payload["observed_app_active_users"] == {
            "word_copilot": 25,
            "excel_copilot": 20,
            "powerpoint_copilot": None,
        }

    else:

        assert payload["observed_app_active_users"] == {}
# ============================================================
# HISTORICAL COPILOT ENGAGEMENT INTENSITY TESTS
# ============================================================


@pytest.fixture
def approved_historical_dashboard(monkeypatch):

    controls = (
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED",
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

    return settings


def create_historical_snapshot(
    db,
    *,
    refresh_date=REFRESH_DATE,
    enabled_users=100,
    active_users=60,
    prompts=1200,
    record_count=90,
    overrides=None,
):

    from app.models import CopilotUsageTrend

    overrides = overrides or {}

    for index in range(record_count):

        values = {
            "period_code": "D90",
            "report_date": (
                refresh_date
                - timedelta(days=89 - index)
            ),
            "report_refresh_date": refresh_date,
            "enabled_users": enabled_users,
            "active_users": active_users,
            "prompts_submitted": prompts,
        }

        values.update(
            overrides.get(index, {})
        )

        db.add(
            CopilotUsageTrend(**values)
        )


def get_historical_dashboard_payload(client):

    response = client.get(
        "/api/v1/dashboard/trends"
    )

    assert response.status_code == 200

    return response.json()[
        "historical_copilot_trend"
    ]


def test_dashboard_historical_engagement_intensity(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(db)

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is True
    assert payload["prompts_data_available"] is True
    assert payload["engagement_intensity_available"] is True

    assert payload["period_code"] == "D90"

    assert payload["report_refresh_date"] == (
        REFRESH_DATE.isoformat()
    )

    assert payload["period_start"] == (
        REFRESH_DATE - timedelta(days=89)
    ).isoformat()

    assert payload["period_end"] == (
        REFRESH_DATE.isoformat()
    )

    observations = payload["observations"]

    assert len(observations) == 90

    for observation in observations:

        assert observation["active_users"] == 60
        assert observation["adoption_rate"] == 60.0
        assert observation["prompts_submitted"] == 1200
        assert observation["engagement_intensity"] == 20.0


def test_dashboard_engagement_intensity_rounding(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            prompts=1000,
            active_users=60,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["observations"][0][
        "engagement_intensity"
    ] == 16.67


@pytest.mark.parametrize(
    "control",
    [
        "PRIVACY_HISTORICAL_PROMPTS_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_PROMPTS_RELEASE_APPROVED",
    ],
)
def test_dashboard_historical_prompt_release_disabled(
    dashboard_client,
    approved_historical_dashboard,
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

    # Existing adoption history remains available.
    assert payload["data_available"] is True

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    assert len(payload["observations"]) == 90

    for observation in payload["observations"]:

        assert observation["active_users"] == 60
        assert observation["adoption_rate"] == 60.0

        assert observation["prompts_submitted"] is None

        assert observation[
            "engagement_intensity"
        ] is None


@pytest.mark.parametrize(
    "control",
    [
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
    ],
)
def test_dashboard_historical_release_disabled(
    dashboard_client,
    approved_historical_dashboard,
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

    assert payload["data_available"] is False

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    assert payload["observations"] == []


def test_dashboard_missing_historical_prompts(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            prompts=None,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is True

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    for observation in payload["observations"]:

        assert observation["active_users"] == 60
        assert observation["prompts_submitted"] is None

        assert observation[
            "engagement_intensity"
        ] is None


def test_dashboard_zero_historical_prompts(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            prompts=0,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["prompts_data_available"] is True

    assert payload[
        "engagement_intensity_available"
    ] is True

    for observation in payload["observations"]:

        assert observation["prompts_submitted"] == 0

        assert observation[
            "engagement_intensity"
        ] == 0.0


def test_dashboard_zero_active_users(
    dashboard_client,
    approved_historical_dashboard,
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

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    for observation in payload["observations"]:

        assert observation["active_users"] == 0
        assert observation["adoption_rate"] == 0.0

        assert observation["prompts_submitted"] is None

        assert observation[
            "engagement_intensity"
        ] is None


@pytest.mark.parametrize(
    "control",
    [
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_PERSISTENCE_APPROVED",
        "PRIVACY_HISTORICAL_RELEASE_APPROVED",
        "PRIVACY_HISTORICAL_RETENTION_APPROVED",
    ],
)
def test_dashboard_historical_release_disabled(
    dashboard_client,
    approved_historical_dashboard,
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

    response = client.get(
        "/api/v1/dashboard/trends"
    )

    # Global live data release restriction.
    if control == "PRIVACY_LIVE_DATA_RELEASE_APPROVED":

        assert response.status_code == 503

        assert "observations" not in response.json()
        assert "prompts_submitted" not in response.text
        assert "engagement_intensity" not in response.text

        return

    # Historical-specific release restrictions.
    assert response.status_code == 200

    payload = response.json()[
        "historical_copilot_trend"
    ]

    assert payload["data_available"] is False

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    assert payload["observations"] == []


def test_dashboard_historical_small_enabled_population(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            overrides={
                0: {
                    "enabled_users": 8,
                    "active_users": 8,
                },
            },
        )

    payload = get_historical_dashboard_payload(
        client
    )

    observation = payload["observations"][0]

    assert observation["active_users"] is None
    assert observation["adoption_rate"] is None
    assert observation["prompts_submitted"] is None
    assert observation["engagement_intensity"] is None


def test_dashboard_historical_partial_prompt_availability(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            overrides={
                0: {
                    "prompts_submitted": None,
                },
                1: {
                    "prompts_submitted": 0,
                },
                2: {
                    "prompts_submitted": 1500,
                },
            },
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["prompts_data_available"] is True

    assert payload[
        "engagement_intensity_available"
    ] is True

    observations = payload["observations"]

    assert observations[0]["prompts_submitted"] is None

    assert observations[0][
        "engagement_intensity"
    ] is None

    assert observations[1]["prompts_submitted"] == 0

    assert observations[1][
        "engagement_intensity"
    ] == 0.0

    assert observations[2]["prompts_submitted"] == 1500

    assert observations[2][
        "engagement_intensity"
    ] == 25.0


def test_dashboard_incomplete_historical_snapshot(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            record_count=89,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is False

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    assert payload["observations"] == []


def test_dashboard_empty_historical_snapshot(
    dashboard_client,
    approved_historical_dashboard,
):

    client, _ = dashboard_client

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is False

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    assert payload["observations"] == []


def test_dashboard_historical_all_observations_suppressed(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            active_users=5,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    assert payload["data_available"] is False

    assert payload["prompts_data_available"] is False

    assert payload[
        "engagement_intensity_available"
    ] is False

    assert payload["observations"] == []


def test_dashboard_historical_big_integer_prompts(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(
            db,
            prompts=3_000_000_000,
        )

    payload = get_historical_dashboard_payload(
        client
    )

    observation = payload["observations"][0]

    assert observation["prompts_submitted"] == (
        3_000_000_000
    )

    assert observation["engagement_intensity"] == (
        50_000_000.0
    )


def test_dashboard_historical_authentication_required(
    dashboard_client,
    approved_historical_dashboard,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        create_historical_snapshot(db)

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
def test_dashboard_historical_privacy_suppression(
    dashboard_client,
    approved_historical_dashboard,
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

    observations = payload["observations"]

    suppressed = observations[0]

    assert suppressed["active_users"] is None
    assert suppressed["adoption_rate"] is None
    assert suppressed["prompts_submitted"] is None

    assert suppressed[
        "engagement_intensity"
    ] is None

    # Other eligible observations remain available.
    assert observations[1]["active_users"] == 60

    assert observations[1][
        "engagement_intensity"
    ] == 20.0    