
from datetime import datetime, timedelta, timezone

import pytest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import (
    CopilotUsageAggregate,
    LicenseInventory,
    Tool,
    User,
    UsageDaily,
)
from app.services.recommendations import (
    build_recommendation_report,
)

from tests.test_security import token_factory


ENDPOINT = "/api/v1/recommendations"


# ---------------------------------------------------------
# Isolated test database
# ---------------------------------------------------------

@pytest.fixture
def recommendation_db(monkeypatch):

    # Synthetic analytics release approval.
    # This applies only to this test fixture.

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
        connect_args={
            "check_same_thread": False,
        },
        poolclass=StaticPool,
        hide_parameters=True,
    )

    Base.metadata.create_all(bind=engine)

    TestingSession = sessionmaker(
        bind=engine,
        autoflush=False,
    )

    try:
        with TestingSession() as db:
            yield db
    finally:
        engine.dispose()


@pytest.fixture
def client(recommendation_db):

    previous_overrides = dict(
        app.dependency_overrides
    )

    def override_get_db():
        yield recommendation_db

    app.dependency_overrides[get_db] = (
        override_get_db
    )

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()

        app.dependency_overrides.update(
            previous_overrides
        )


@pytest.fixture
def reader_headers(token_factory):

    token = token_factory(
        roles=["Analytics.Reader"]
    )

    return {
        "Authorization": f"Bearer {token}"
    }


@pytest.fixture
def admin_headers(token_factory):

    token = token_factory(
        roles=["Analytics.Admin"]
    )

    return {
        "Authorization": f"Bearer {token}"
    }


# ---------------------------------------------------------
# Synthetic aggregate data helpers
# ---------------------------------------------------------

def today():
    return datetime.now(timezone.utc).date()


def create_aggregate(
    db,
    reported_users=100,
    active_users=70,
    refresh_date=None,
    scope="organization",
    scope_key="organization",
):

    aggregate = CopilotUsageAggregate(
        scope=scope,
        scope_key=scope_key,
        period_code="D90",
        report_refresh_date=(
            refresh_date or today()
        ),
        reported_users=reported_users,
        active_users=active_users,
        prompts_all_apps=None,
        prompts_chat_work=None,
        prompts_chat_web=None,
        total_active_days=None,
        app_active_users={},
    )

    db.add(aggregate)
    db.commit()

    return aggregate


def create_tool(
    db,
    name="Microsoft 365 Copilot",
    category="paid_copilot",
    sku_id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    is_active=True,
):

    tool = Tool(
        name=name,
        vendor="Microsoft",
        product_category=category,
        graph_sku_id=sku_id,
        is_active=is_active,
    )

    db.add(tool)
    db.commit()
    db.refresh(tool)

    return tool


def create_inventory(
    db,
    tool,
    enabled=100,
    consumed=80,
    snapshot_date=None,
):

    inventory = LicenseInventory(
        tool_id=tool.id,
        snapshot_date=(
            snapshot_date or today()
        ),
        purchased_seats=enabled,
        consumed_seats=consumed,
    )

    db.add(inventory)
    db.commit()

    return inventory


def get_report(client, headers):

    response = client.get(
        ENDPOINT,
        headers=headers,
    )

    assert response.status_code == 200, response.text

    return response.json()


def find_recommendation(report, code):

    return next(
        (
            item
            for item in report["recommendations"]
            if item["code"] == code
        ),
        None,
    )


# ---------------------------------------------------------
# API registration and empty database
# ---------------------------------------------------------

def test_recommendations_endpoint_registered():

    assert ENDPOINT in app.openapi()["paths"]


def test_recommendations_empty_database(
    client,
    reader_headers,
):

    report = get_report(
        client,
        reader_headers,
    )

    assert report["data_available"] is False
    assert report["period_code"] == "D90"
    assert report["report_refresh_date"] is None
    assert report["license_snapshot_date"] is None
    assert report["recommendations"] == []
    assert report["source_limitations"]


# ---------------------------------------------------------
# Organization-level adoption recommendations
# ---------------------------------------------------------

def test_organization_adoption_recommendation(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        reported_users=100,
        active_users=70,
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "improve_copilot_adoption",
    )

    assert report["data_available"] is True
    assert recommendation is not None

    assert recommendation["category"] == "adoption"
    assert recommendation["priority"] == "medium"
    assert recommendation["affected_count"] == 30

    evidence = recommendation["evidence"]

    assert evidence["reported_users"] == 100
    assert evidence["active_users"] == 70
    assert evidence["inactive_reported_users"] == 30
    assert evidence["adoption_percent"] == 70.0
    assert evidence["report_period"] == "D90"


def test_fully_active_population(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        reported_users=100,
        active_users=100,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert find_recommendation(
        report,
        "improve_copilot_adoption",
    ) is None


def test_zero_active_population(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        reported_users=100,
        active_users=0,
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "improve_copilot_adoption",
    )

    assert recommendation is not None
    assert recommendation["affected_count"] == 100

    assert (
        recommendation["evidence"]["adoption_percent"]
        == 0.0
    )


@pytest.mark.parametrize(
    "reported_users,active_users",
    [
        (5, 0),
        (100, 5),
        (100, 95),
        (10, 1),
    ],
)
def test_small_groups_are_suppressed(
    recommendation_db,
    client,
    reader_headers,
    reported_users,
    active_users,
):

    create_aggregate(
        recommendation_db,
        reported_users=reported_users,
        active_users=active_users,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert find_recommendation(
        report,
        "improve_copilot_adoption",
    ) is None


def test_missing_activity_is_not_treated_as_zero(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        active_users=None,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert report["data_available"] is True

    assert find_recommendation(
        report,
        "improve_copilot_adoption",
    ) is None

    assert any(
        "missing or privacy-suppressed" in item
        for item in report["source_limitations"]
    )


def test_latest_copilot_report_selected(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        active_users=40,
        refresh_date=today() - timedelta(days=1),
    )

    create_aggregate(
        recommendation_db,
        active_users=80,
        refresh_date=today(),
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "improve_copilot_adoption",
    )

    assert recommendation is not None
    assert recommendation["affected_count"] == 20

    assert (
        report["report_refresh_date"]
        == today().isoformat()
    )


def test_no_fallback_to_older_unsuppressed_report(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        active_users=70,
        refresh_date=today() - timedelta(days=1),
    )

    create_aggregate(
        recommendation_db,
        active_users=None,
        refresh_date=today(),
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert find_recommendation(
        report,
        "improve_copilot_adoption",
    ) is None


def test_future_copilot_report_excluded(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        refresh_date=today() + timedelta(days=1),
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert report["data_available"] is False
    assert report["recommendations"] == []


def test_department_data_not_used_for_recommendations(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(
        recommendation_db,
        scope="department",
        scope_key="1",
        reported_users=100,
        active_users=50,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert report["data_available"] is False
    assert report["recommendations"] == []


# ---------------------------------------------------------
# License optimization recommendations
# ---------------------------------------------------------

@pytest.mark.parametrize(
    "category",
    ["paid_copilot", "teams_premium"],
)
def test_available_license_recommendation(
    recommendation_db,
    client,
    reader_headers,
    category,
):

    tool = create_tool(
        recommendation_db,
        category=category,
    )

    create_inventory(
        recommendation_db,
        tool,
        enabled=100,
        consumed=80,
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "review_available_licenses",
    )

    assert recommendation is not None

    assert recommendation["priority"] == "medium"
    assert recommendation["affected_count"] == 20
    assert recommendation["tool_id"] == tool.id

    evidence = recommendation["evidence"]

    assert evidence["enabled_seats"] == 100
    assert evidence["consumed_seats"] == 80
    assert evidence["available_seats"] == 20
    assert evidence["overallocated_seats"] == 0
    assert evidence["utilization_percent"] == 80.0


def test_license_overallocation_warning(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
        enabled=100,
        consumed=120,
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "license_overallocation",
    )

    assert recommendation is not None
    assert recommendation["priority"] == "high"
    assert recommendation["affected_count"] == 20

    assert (
        recommendation["evidence"]["overallocated_seats"]
        == 20
    )

    assert find_recommendation(
        report,
        "review_available_licenses",
    ) is None


def test_fully_consumed_inventory(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
        enabled=100,
        consumed=100,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert find_recommendation(
        report,
        "review_available_licenses",
    ) is None

    assert find_recommendation(
        report,
        "license_overallocation",
    ) is None


def test_zero_enabled_seats(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
        enabled=0,
        consumed=5,
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "license_overallocation",
    )

    assert recommendation is not None
    assert recommendation["affected_count"] == 5

    assert (
        recommendation["evidence"]["utilization_percent"]
        is None
    )


@pytest.mark.parametrize(
    "category,sku_id,is_active",
    [
        ("other", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", True),
        ("free_chat", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", True),
        ("paid_copilot", None, True),
        ("paid_copilot", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", False),
    ],
)
def test_unsupported_inventory_excluded(
    recommendation_db,
    client,
    reader_headers,
    category,
    sku_id,
    is_active,
):

    tool = create_tool(
        recommendation_db,
        category=category,
        sku_id=sku_id,
        is_active=is_active,
    )

    create_inventory(
        recommendation_db,
        tool,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert report["data_available"] is False
    assert report["recommendations"] == []


def test_latest_inventory_selected(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
        enabled=100,
        consumed=40,
        snapshot_date=today() - timedelta(days=1),
    )

    create_inventory(
        recommendation_db,
        tool,
        enabled=100,
        consumed=80,
        snapshot_date=today(),
    )

    create_inventory(
        recommendation_db,
        tool,
        enabled=100,
        consumed=10,
        snapshot_date=today() + timedelta(days=1),
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendation = find_recommendation(
        report,
        "review_available_licenses",
    )

    assert recommendation is not None
    assert recommendation["affected_count"] == 20

    assert (
        report["license_snapshot_date"]
        == today().isoformat()
    )


# ---------------------------------------------------------
# Data availability and recommendation ordering
# ---------------------------------------------------------

def test_missing_copilot_report_warning(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
    )

    report = get_report(
        client,
        reader_headers,
    )

    assert find_recommendation(
        report,
        "copilot_report_unavailable",
    ) is not None


def test_missing_license_inventory_warning(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(recommendation_db)

    report = get_report(
        client,
        reader_headers,
    )

    assert find_recommendation(
        report,
        "license_inventory_unavailable",
    ) is not None


def test_recommendation_priority_order(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(recommendation_db)

    copilot = create_tool(recommendation_db)

    teams = create_tool(
        recommendation_db,
        name="Microsoft Teams Premium",
        category="teams_premium",
        sku_id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    )

    create_inventory(
        recommendation_db,
        copilot,
        enabled=100,
        consumed=80,
    )

    create_inventory(
        recommendation_db,
        teams,
        enabled=50,
        consumed=60,
    )

    report = get_report(
        client,
        reader_headers,
    )

    recommendations = report["recommendations"]

    assert recommendations[0]["code"] == (
        "license_overallocation"
    )

    priorities = {
        "high": 0,
        "medium": 1,
        "low": 2,
    }

    ordering = [
        (
            priorities[item["priority"]],
            item["code"],
            item["tool_name"] or "",
        )
        for item in recommendations
    ]

    assert ordering == sorted(ordering)


# ---------------------------------------------------------
# Privacy and financial safeguards
# ---------------------------------------------------------

def test_no_employee_identity_fields(
    recommendation_db,
    client,
    reader_headers,
):

    create_aggregate(recommendation_db)

    report = get_report(
        client,
        reader_headers,
    )

    assert report["recommendations"]

    forbidden_fields = {
        "affected_users",
        "user_id",
        "user_ids",
        "display_name",
        "email",
        "user_principal_name",
    }

    for recommendation in report["recommendations"]:

        assert forbidden_fields.isdisjoint(
            recommendation.keys()
        )

        assert forbidden_fields.isdisjoint(
            recommendation["evidence"].keys()
        )


def test_legacy_individual_usage_ignored(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    user = User(
        aad_object_id="synthetic-test-user",
        display_name="Synthetic Employee",
        email="synthetic@example.test",
    )

    recommendation_db.add(user)
    recommendation_db.flush()

    recommendation_db.add(
        UsageDaily(
            user_id=user.id,
            tool_id=tool.id,
            usage_date=today(),
            request_count=100,
            input_tokens=10,
            output_tokens=20,
            cost=0,
        )
    )

    recommendation_db.commit()

    response = client.get(
        ENDPOINT,
        headers=reader_headers,
    )

    assert response.status_code == 200

    report = response.json()

    assert report["data_available"] is False
    assert report["recommendations"] == []

    assert "Synthetic Employee" not in response.text
    assert "synthetic@example.test" not in response.text


def test_no_individual_or_pricing_table_queries(
    recommendation_db,
):

    create_aggregate(recommendation_db)

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
    )

    statements = []

    engine = recommendation_db.get_bind()

    def capture_sql(
        conn,
        cursor,
        statement,
        parameters,
        context,
        executemany,
    ):

        statements.append(statement.lower())

    event.listen(
        engine,
        "before_cursor_execute",
        capture_sql,
    )

    try:

        report = build_recommendation_report(
            recommendation_db
        )

    finally:

        event.remove(
            engine,
            "before_cursor_execute",
            capture_sql,
        )

    assert report.data_available is True
    assert statements

    forbidden_tables = (
        "users",
        "licenses",
        "usage_daily",
        "meeting_daily",
        "copilot_usage_period",
        "license_pricing",
    )

    import re

    for statement in statements:

        for table in forbidden_tables:

            pattern = (
                r'\b(?:from|join)\s+"?'
                + re.escape(table)
                + r'"?\b'
            )

            assert not re.search(
                pattern,
                statement,
            ), statement


def test_no_confidential_financial_metrics(
    recommendation_db,
    client,
    reader_headers,
):

    tool = create_tool(recommendation_db)

    create_inventory(
        recommendation_db,
        tool,
    )

    report = get_report(
        client,
        reader_headers,
    )

    forbidden_fields = {
        "unit_price",
        "currency",
        "billable_seats",
        "monthly_equivalent_cost",
        "annual_projected_cost",
        "potential_monthly_savings",
        "potential_annual_savings",
        "realized_savings",
        "cost_per_active_user",
    }

    assert report["recommendations"]

    for recommendation in report["recommendations"]:

        assert forbidden_fields.isdisjoint(
            recommendation.keys()
        )

        assert forbidden_fields.isdisjoint(
            recommendation["evidence"].keys()
        )


# ---------------------------------------------------------
# Unsupported date filters
# ---------------------------------------------------------

@pytest.mark.parametrize(
    "params",
    [
        {"start_date": "2026-01-01"},
        {"end_date": "2026-01-31"},
        {
            "start_date": "2026-01-01",
            "end_date": "2026-01-31",
        },
        {
            "start_date": "2026-01-31",
            "end_date": "2026-01-01",
        },
        {"start_date": "invalid-date"},
    ],
)
def test_custom_date_ranges_rejected(
    client,
    reader_headers,
    params,
):

    response = client.get(
        ENDPOINT,
        headers=reader_headers,
        params=params,
    )

    assert response.status_code == 422


def test_service_rejects_custom_date_ranges(
    recommendation_db,
):

    with pytest.raises(
        ValueError,
        match="Custom date ranges",
    ):

        build_recommendation_report(
            recommendation_db,
            start_date=today(),
        )


# ---------------------------------------------------------
# Real JWT validation and role enforcement
# ---------------------------------------------------------

def test_recommendations_requires_authentication(
    client,
):

    response = client.get(ENDPOINT)

    assert response.status_code == 401


def test_recommendations_rejects_invalid_token(
    client,
    token_factory,
):

    response = client.get(
        ENDPOINT,
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401, response.text


def test_recommendations_rejects_user_without_role(
    client,
    token_factory,
):

    token = token_factory(roles=[])

    response = client.get(
        ENDPOINT,
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 403


def test_recommendations_rejects_unapproved_client(
    client,
    token_factory,
):

    token = token_factory(
        roles=["Analytics.Reader"],
        azp="66666666-6666-4666-8666-666666666666",
    )

    response = client.get(
        ENDPOINT,
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 401


def test_recommendations_allows_reader(
    client,
    reader_headers,
):

    response = client.get(
        ENDPOINT,
        headers=reader_headers,
    )

    assert response.status_code == 200


def test_recommendations_allows_admin(
    client,
    admin_headers,
):

    response = client.get(
        ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 200
