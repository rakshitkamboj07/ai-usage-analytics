
from datetime import datetime, timedelta, timezone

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
    Department,
)


client = TestClient(app)


# ============================================================
# TEST DATABASE FIXTURE
# ============================================================

@pytest.fixture(autouse=True)
def use_test_database(monkeypatch):

    # Approval applies only to synthetic test data.
    # Production configuration remains unchanged.

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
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

        db = test_session()

        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    app.dependency_overrides[
        require_analytics_reader
    ] = lambda: {
        "roles": ["Analytics.Reader"]
    }

    try:
        yield

    finally:
        app.dependency_overrides.clear()

        app.dependency_overrides.update(
            previous_overrides
        )

        engine.dispose()


@pytest.fixture
def usage_db(monkeypatch):

    monkeypatch.setattr(
        settings,
        "PRIVACY_MIN_GROUP_SIZE",
        10,
    )

    generator = app.dependency_overrides[get_db]()

    try:
        yield next(generator)

    finally:
        generator.close()


# ============================================================
# GENERAL API TESTS
# ============================================================

def test_root_returns_api_message() -> None:

    response = client.get("/")

    assert response.status_code == 200

    assert response.json() == {
        "message": "AI Usage Analytics API Running"
    }


def test_legacy_health_endpoint_remains_available() -> None:

    response = client.get("/health")

    assert response.status_code == 200

    assert response.json() == {
        "status": "healthy"
    }


def test_versioned_health_endpoint_is_available() -> None:

    response = client.get("/api/v1/health")

    assert response.status_code == 200

    assert response.json() == {
        "status": "healthy"
    }


def test_swagger_docs_remain_available() -> None:

    response = client.get("/docs")

    assert response.status_code == 200

    assert "swagger-ui" in response.text


def test_usage_endpoints_are_documented() -> None:

    response = client.get("/openapi.json")

    assert response.status_code == 200

    openapi = response.json()

    assert "/api/v1/usage/daily" in openapi["paths"]

    assert "/api/v1/usage/summary" in openapi["paths"]

    assert "/api/v1/recommendations" in openapi["paths"]

    assert (
        "UsageDailyRecord"
        in openapi["components"]["schemas"]
    )

    assert (
        "UsageSummary"
        in openapi["components"]["schemas"]
    )

    assert (
        openapi["paths"]["/api/v1/usage/daily"]["get"][
            "deprecated"
        ]
        is True
    )


# ============================================================
# USAGE TEST DATA HELPERS
# ============================================================

def create_usage_aggregate(
    db,
    scope="organization",
    scope_key="organization",
    reported_users=40,
    active_users=40,
    prompts=1800,
    refresh_date=None,
):

    aggregate = CopilotUsageAggregate(
        scope=scope,
        scope_key=scope_key,
        period_code="D90",
        report_refresh_date=(
            refresh_date
            or datetime.now(timezone.utc).date()
        ),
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


def seed_usage_department(
    db,
    reported_users=20,
    active_users=20,
    prompts=900,
    refresh_date=None,
):

    department = Department(
        name="Engineering"
    )

    db.add(department)

    db.flush()

    department_id = department.id

    create_usage_aggregate(db)

    create_usage_aggregate(
        db,
        scope="department",
        scope_key=str(department_id),
        reported_users=reported_users,
        active_users=active_users,
        prompts=prompts,
        refresh_date=refresh_date,
    )

    db.commit()

    return department_id


# ============================================================
# AGGREGATE USAGE API TESTS
# ============================================================

def test_usage_summary_empty_database():

    response = client.get(
        "/api/v1/usage/summary"
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is False

    assert report["period_code"] == "D90"

    for field in (
        "reported_users",
        "active_users",
        "request_count",
        "input_tokens",
        "output_tokens",
        "cost",
    ):

        assert report[field] is None


def test_usage_summary_organization(usage_db):

    create_usage_aggregate(usage_db)

    usage_db.commit()

    response = client.get(
        "/api/v1/usage/summary"
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is True

    assert report["scope"] == "organization"

    assert report["period_code"] == "D90"

    assert report["reported_users"] == 40

    assert report["active_users"] == 40

    assert report["request_count"] == 1800

    for field in (
        "input_tokens",
        "output_tokens",
        "cost",
    ):

        assert report[field] is None


def test_usage_summary_selects_latest_report(usage_db):

    today = datetime.now(timezone.utc).date()

    create_usage_aggregate(
        usage_db,
        prompts=1000,
        refresh_date=today - timedelta(days=1),
    )

    create_usage_aggregate(
        usage_db,
        prompts=1800,
        refresh_date=today,
    )

    usage_db.commit()

    response = client.get(
        "/api/v1/usage/summary"
    )

    assert response.status_code == 200

    report = response.json()

    assert report["request_count"] == 1800

    assert (
        report["report_refresh_date"]
        == today.isoformat()
    )


def test_usage_summary_department(usage_db):

    department_id = seed_usage_department(
        usage_db
    )

    response = client.get(
        "/api/v1/usage/summary",
        params={
            "department_id": department_id
        },
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is True

    assert report["scope"] == "department"

    assert report["department_id"] == department_id

    assert report["reported_users"] == 20

    assert report["active_users"] == 20

    assert report["request_count"] == 900


def test_usage_summary_excludes_small_departments(
    usage_db,
):

    department_id = seed_usage_department(
        usage_db,
        reported_users=5,
        active_users=None,
        prompts=None,
    )

    response = client.get(
        "/api/v1/usage/summary",
        params={
            "department_id": department_id
        },
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is False

    for field in (
        "reported_users",
        "active_users",
        "request_count",
    ):

        assert report[field] is None


def test_usage_summary_preserves_suppressed_metrics(
    usage_db,
):

    create_usage_aggregate(
        usage_db,
        active_users=None,
        prompts=None,
    )

    usage_db.commit()

    response = client.get(
        "/api/v1/usage/summary"
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is True

    assert report["reported_users"] == 40

    assert report["active_users"] is None

    assert report["request_count"] is None


def test_usage_summary_does_not_return_stale_department_data(
    usage_db,
):

    yesterday = (
        datetime.now(timezone.utc).date()
        - timedelta(days=1)
    )

    department_id = seed_usage_department(
        usage_db,
        refresh_date=yesterday,
    )

    response = client.get(
        "/api/v1/usage/summary",
        params={
            "department_id": department_id
        },
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is False

    assert report["request_count"] is None


# ============================================================
# DAILY USAGE AVAILABILITY
# ============================================================

def test_usage_daily_is_unavailable():

    response = client.get(
        "/api/v1/usage/daily"
    )

    assert response.status_code == 501

    assert (
        "not available"
        in response.json()["detail"]
    )


# ============================================================
# USAGE FILTER VALIDATION
# ============================================================

@pytest.mark.parametrize(
    "endpoint",
    [
        "/daily",
        "/summary",
    ],
)
@pytest.mark.parametrize(
    "params",
    [
        {
            "start_date": "2026-01-01"
        },
        {
            "end_date": "2026-01-31"
        },
        {
            "start_date": "2026-01-02",
            "end_date": "2026-01-01",
        },
        {
            "tool_id": 1
        },
        {
            "tool_id": 0
        },
        {
            "department_id": 0
        },
        {
            "department_id": -1
        },
    ],
)
def test_usage_rejects_unsupported_or_invalid_filters(
    endpoint,
    params,
):

    response = client.get(
        f"/api/v1/usage{endpoint}",
        params=params,
    )

    assert response.status_code == 422


# ============================================================
# USAGE AUTHENTICATION TESTS
# ============================================================

@pytest.mark.parametrize(
    "endpoint",
    [
        "/daily",
        "/summary",
    ],
)
def test_usage_requires_authentication(endpoint):

    app.dependency_overrides.pop(
        require_analytics_reader,
        None,
    )

    response = client.get(
        f"/api/v1/usage{endpoint}"
    )

    assert response.status_code == 401
