
import os

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from fastapi.testclient import TestClient

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import LicenseInventory, LicensePricing, Tool

from tests.test_security import token_factory


TODAY = datetime.now(timezone.utc).date()

COST_ENDPOINTS = [
    "/api/v1/cost/overview",
    "/api/v1/cost/departments",
]

TEST_TENANT_ID = "11111111-1111-4111-8111-111111111111"
TEST_AUDIENCE = "22222222-2222-4222-8222-222222222222"
TEST_CLIENT_ID = "55555555-5555-4555-8555-555555555555"


# ---------------------------------------------------------
# Isolated PostgreSQL test database
# ---------------------------------------------------------

@pytest.fixture
def cost_db(monkeypatch):

    # Synthetic analytics release approval.
    # This applies only during isolated tests.

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    # Synthetic Entra authentication configuration.
    # Never copy these values into production settings.

    monkeypatch.setattr(
        settings,
        "AUTH_TENANT_ID",
        TEST_TENANT_ID,
    )

    monkeypatch.setattr(
        settings,
        "AUTH_AUDIENCE",
        TEST_AUDIENCE,
    )

    monkeypatch.setattr(
        settings,
        "AUTH_ALLOWED_CLIENT_IDS",
        TEST_CLIENT_ID,
    )

    monkeypatch.setattr(
        settings,
        "AUTH_REQUIRED_SCOPE",
        "access_as_user",
    )

    monkeypatch.setattr(
        settings,
        "AUTH_READER_ROLE",
        "Analytics.Reader",
    )

    monkeypatch.setattr(
        settings,
        "AUTH_ADMIN_ROLE",
        "Analytics.Admin",
    )

    database_url = os.getenv("TEST_DATABASE_URL")

    if not database_url:
        pytest.fail(
            "TEST_DATABASE_URL is not configured."
        )

    url = make_url(database_url)

    if (
        url.drivername != "postgresql+psycopg"
        or url.database != "ai_usage_analytics_test"
        or url.host not in ("localhost", "127.0.0.1")
        or url.query
    ):
        pytest.fail(
            "Cost tests require the dedicated local "
            "PostgreSQL test database."
        )

    engine = create_engine(
        url,
        echo=False,
        hide_parameters=True,
        pool_pre_ping=True,
    )

    try:

        with engine.connect() as connection:

            database_name = connection.scalar(
                text("SELECT current_database()")
            )

            if database_name != "ai_usage_analytics_test":
                pytest.fail(
                    "Unsafe test database detected."
                )

        if inspect(engine).get_table_names():
            pytest.fail(
                "Test database is not empty. "
                "Refusing to modify existing tables."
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
            Base.metadata.drop_all(bind=engine)

    finally:
        engine.dispose()


# ---------------------------------------------------------
# API client fixture
# ---------------------------------------------------------

@pytest.fixture
def client(cost_db):

    previous_overrides = dict(
        app.dependency_overrides
    )

    def override_get_db():
        yield cost_db

    app.dependency_overrides[get_db] = override_get_db

    try:

        with TestClient(app) as test_client:
            yield test_client

    finally:

        app.dependency_overrides.clear()

        app.dependency_overrides.update(
            previous_overrides
        )


@pytest.fixture
def admin_headers(token_factory):

    token = token_factory(
        roles=["Analytics.Admin"]
    )

    return {
        "Authorization": f"Bearer {token}"
    }


# ---------------------------------------------------------
# Synthetic test data helpers
# ---------------------------------------------------------

def create_tool(
    db,
    name="Microsoft 365 Copilot",
    category="paid_copilot",
    sku_id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
):

    tool = Tool(
        name=name,
        vendor="Microsoft",
        product_category=category,
        graph_sku_id=sku_id,
        is_active=True,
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
    snapshot_date=TODAY,
):

    inventory = LicenseInventory(
        tool_id=tool.id,
        snapshot_date=snapshot_date,
        purchased_seats=enabled,
        consumed_seats=consumed,
    )

    db.add(inventory)
    db.commit()

    return inventory


def create_pricing(
    db,
    tool,
    unit_price="30.00",
    currency="USD",
    billing_period="monthly",
    billable_seats=100,
    effective_from=None,
    effective_to=None,
    verified_at=None,
):

    pricing = LicensePricing(
        tool_id=tool.id,
        unit_price=Decimal(unit_price),
        currency=currency,
        billing_period=billing_period,
        billable_seats=billable_seats,
        effective_from=(
            effective_from
            if effective_from is not None
            else TODAY - timedelta(days=30)
        ),
        effective_to=effective_to,
        renewal_date=None,
        verified_at=(
            verified_at
            if verified_at is not None
            else datetime.now(timezone.utc)
            - timedelta(days=1)
        ),
        pricing_source="Synthetic test pricing only",
    )

    db.add(pricing)
    db.commit()

    return pricing


def get_overview(client, admin_headers):

    response = client.get(
        "/api/v1/cost/overview",
        headers=admin_headers,
    )

    assert response.status_code == 200, response.text

    return response.json()


# ---------------------------------------------------------
# API registration and empty database
# ---------------------------------------------------------

def test_cost_endpoints_registered():

    paths = app.openapi()["paths"]

    for endpoint in COST_ENDPOINTS:
        assert endpoint in paths


def test_empty_cost_overview(client, admin_headers):

    data = get_overview(
        client,
        admin_headers,
    )

    assert data["total_tools"] == 0
    assert data["priced_tools"] == 0
    assert data["unpriced_tools"] == 0
    assert data["pricing_available"] is False
    assert data["pricing_complete"] is False
    assert data["data_available"] is False
    assert data["currency_totals"] == []
    assert data["licenses"] == []


# ---------------------------------------------------------
# Financial calculation tests
# ---------------------------------------------------------

def test_monthly_license_cost(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(cost_db, tool)
    create_pricing(cost_db, tool)

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert data["pricing_complete"] is True
    assert record["pricing_available"] is True

    assert Decimal(record["billing_period_cost"]) == Decimal("3000")
    assert Decimal(record["monthly_equivalent_cost"]) == Decimal("3000")
    assert Decimal(record["annual_projected_cost"]) == Decimal("36000")

    assert record["billable_seats"] == 100
    assert record["enabled_seats"] == 100
    assert record["consumed_seats"] == 80


def test_annual_license_cost(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        unit_price="360",
        billing_period="annual",
        billable_seats=100,
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert Decimal(record["billing_period_cost"]) == Decimal("36000")
    assert Decimal(record["monthly_equivalent_cost"]) == Decimal("3000")
    assert Decimal(record["annual_projected_cost"]) == Decimal("36000")


def test_multiple_currencies_are_separate(
    cost_db,
    client,
    admin_headers,
):

    copilot = create_tool(cost_db)

    teams = create_tool(
        cost_db,
        name="Microsoft Teams Premium",
        category="teams_premium",
        sku_id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    )

    create_pricing(
        cost_db,
        copilot,
        currency="USD",
        unit_price="30",
    )

    create_pricing(
        cost_db,
        teams,
        currency="INR",
        unit_price="1000",
        billable_seats=50,
    )

    data = get_overview(client, admin_headers)

    totals = {
        item["currency"]: item
        for item in data["currency_totals"]
    }

    assert len(totals) == 2

    assert Decimal(
        totals["USD"]["monthly_equivalent_cost"]
    ) == Decimal("3000")

    assert Decimal(
        totals["INR"]["monthly_equivalent_cost"]
    ) == Decimal("50000")


def test_same_currency_totals(
    cost_db,
    client,
    admin_headers,
):

    copilot = create_tool(cost_db)

    teams = create_tool(
        cost_db,
        name="Microsoft Teams Premium",
        category="teams_premium",
        sku_id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    )

    create_pricing(cost_db, copilot)

    create_pricing(
        cost_db,
        teams,
        unit_price="10",
        billable_seats=50,
    )

    data = get_overview(client, admin_headers)

    assert len(data["currency_totals"]) == 1

    total = data["currency_totals"][0]

    assert total["priced_tools"] == 2

    assert Decimal(
        total["monthly_equivalent_cost"]
    ) == Decimal("3500")

    assert Decimal(
        total["annual_projected_cost"]
    ) == Decimal("42000")


def test_missing_pricing(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(cost_db, tool)

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert data["data_available"] is True
    assert data["pricing_available"] is False
    assert data["pricing_complete"] is False
    assert data["unpriced_tools"] == 1

    assert record["unit_price"] is None
    assert record["billing_period_cost"] is None
    assert record["monthly_equivalent_cost"] is None
    assert record["annual_projected_cost"] is None


def test_partial_pricing(
    cost_db,
    client,
    admin_headers,
):

    copilot = create_tool(cost_db)

    create_tool(
        cost_db,
        name="Microsoft Teams Premium",
        category="teams_premium",
        sku_id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    )

    create_pricing(cost_db, copilot)

    data = get_overview(client, admin_headers)

    assert data["total_tools"] == 2
    assert data["priced_tools"] == 1
    assert data["unpriced_tools"] == 1
    assert data["pricing_available"] is True
    assert data["pricing_complete"] is False


def test_expired_pricing(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        effective_from=TODAY - timedelta(days=60),
        effective_to=TODAY - timedelta(days=1),
    )

    data = get_overview(client, admin_headers)

    assert data["pricing_available"] is False


def test_future_pricing(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        effective_from=TODAY + timedelta(days=1),
    )

    data = get_overview(client, admin_headers)

    assert data["pricing_available"] is False


def test_overlapping_pricing_rejected(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        effective_from=TODAY - timedelta(days=60),
    )

    create_pricing(
        cost_db,
        tool,
        effective_from=TODAY - timedelta(days=30),
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["pricing_available"] is False
    assert record["billing_period_cost"] is None

    assert (
        "Overlapping pricing periods detected."
        in record["source_limitations"]
    )


def test_future_verification_rejected(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        verified_at=(
            datetime.now(timezone.utc)
            + timedelta(days=1)
        ),
    )

    data = get_overview(client, admin_headers)

    assert data["pricing_available"] is False


def test_invalid_currency_format_rejected(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        currency="123",
    )

    data = get_overview(client, admin_headers)

    assert data["pricing_available"] is False


def test_zero_billable_seats(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_pricing(
        cost_db,
        tool,
        billable_seats=0,
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["pricing_available"] is True

    assert Decimal(record["billing_period_cost"]) == Decimal("0")
    assert Decimal(record["monthly_equivalent_cost"]) == Decimal("0")
    assert Decimal(record["annual_projected_cost"]) == Decimal("0")


def test_billable_seats_independent_of_enabled_seats(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(
        cost_db,
        tool,
        enabled=100,
        consumed=80,
    )

    create_pricing(
        cost_db,
        tool,
        billable_seats=120,
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["enabled_seats"] == 100
    assert record["billable_seats"] == 120

    assert Decimal(
        record["billing_period_cost"]
    ) == Decimal("3600")


# ---------------------------------------------------------
# Inventory and utilization tests
# ---------------------------------------------------------

def test_license_utilization(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(
        cost_db,
        tool,
        enabled=100,
        consumed=80,
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert Decimal(record["utilization_percent"]) == Decimal("80")
    assert record["available_seats"] == 20
    assert record["overallocated_seats"] == 0


def test_overallocated_licenses(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(
        cost_db,
        tool,
        enabled=100,
        consumed=120,
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["available_seats"] == 0
    assert record["overallocated_seats"] == 20

    assert Decimal(
        record["utilization_percent"]
    ) == Decimal("120")


def test_zero_enabled_seats(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(
        cost_db,
        tool,
        enabled=0,
        consumed=0,
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["utilization_percent"] is None
    assert record["available_seats"] == 0
    assert record["overallocated_seats"] == 0


def test_latest_inventory_selected(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(
        cost_db,
        tool,
        enabled=50,
        consumed=30,
        snapshot_date=TODAY - timedelta(days=1),
    )

    create_inventory(
        cost_db,
        tool,
        enabled=100,
        consumed=80,
        snapshot_date=TODAY,
    )

    create_inventory(
        cost_db,
        tool,
        enabled=200,
        consumed=150,
        snapshot_date=TODAY + timedelta(days=1),
    )

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["enabled_seats"] == 100
    assert record["consumed_seats"] == 80
    assert record["snapshot_date"] == TODAY.isoformat()


def test_unsupported_tools_excluded(
    cost_db,
    client,
    admin_headers,
):

    create_tool(
        cost_db,
        name="Unsupported Tool",
        category="other",
    )

    data = get_overview(client, admin_headers)

    assert data["total_tools"] == 0
    assert data["licenses"] == []


# ---------------------------------------------------------
# Financial accuracy and privacy tests
# ---------------------------------------------------------

def test_no_fabricated_savings(
    cost_db,
    client,
    admin_headers,
):

    tool = create_tool(cost_db)

    create_inventory(cost_db, tool)
    create_pricing(cost_db, tool)

    data = get_overview(client, admin_headers)
    record = data["licenses"][0]

    assert record["potential_monthly_savings"] is None
    assert record["potential_annual_savings"] is None
    assert record["realized_savings"] is None

    assert record["assigned_license_cost"] is None
    assert record["unassigned_license_cost"] is None

    assert record["active_users"] is None
    assert record["cost_per_active_user"] is None

    total = data["currency_totals"][0]

    assert total["potential_monthly_savings"] is None
    assert total["potential_annual_savings"] is None


def test_department_cost_restricted(
    client,
    admin_headers,
):

    response = client.get(
        "/api/v1/cost/departments",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["data_available"] is False
    assert data["departments"] == []
    assert data["source_limitations"]


# ---------------------------------------------------------
# Authentication and authorization tests
# ---------------------------------------------------------

@pytest.mark.parametrize(
    "endpoint",
    COST_ENDPOINTS,
)
def test_cost_requires_authentication(
    client,
    endpoint,
):

    response = client.get(endpoint)

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    COST_ENDPOINTS,
)
def test_cost_rejects_invalid_token(
    client,
    endpoint,
):

    response = client.get(
        endpoint,
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    COST_ENDPOINTS,
)
def test_cost_rejects_reader(
    client,
    endpoint,
    token_factory,
):

    token = token_factory(
        roles=["Analytics.Reader"]
    )

    response = client.get(
        endpoint,
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "endpoint",
    COST_ENDPOINTS,
)
def test_cost_rejects_user_without_role(
    client,
    endpoint,
    token_factory,
):

    token = token_factory(
        roles=[]
    )

    response = client.get(
        endpoint,
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "endpoint",
    COST_ENDPOINTS,
)
def test_cost_rejects_unapproved_client(
    client,
    endpoint,
    token_factory,
):

    token = token_factory(
        roles=["Analytics.Admin"],
        azp="66666666-6666-4666-8666-666666666666",
    )

    response = client.get(
        endpoint,
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    COST_ENDPOINTS,
)
def test_cost_allows_admin(
    client,
    endpoint,
    admin_headers,
):

    response = client.get(
        endpoint,
        headers=admin_headers,
    )

    assert response.status_code == 200
