from datetime import timedelta

import pytest

from app.core.config import settings
from app.core.security import (
    require_analytics_reader,
    require_analytics_admin,
)
from app.main import app

from app.models import (
    DepartmentLicenseDetail,
    DepartmentLicenseAggregate,
    LicenseInventory,
)

from app.services.dashboard import (
    get_department_license_detail,
)

from tests.test_dashboard import (
    dashboard_client,
    create_department,
    create_license_inventory,
    REFRESH_DATE,
)


DETAIL_ENDPOINT = (
    "/api/v1/dashboard/department-licenses/detail"
)

READER_ENDPOINT = (
    "/api/v1/dashboard/department-licenses"
)


# ============================================================
# FIXTURES
# ============================================================

@pytest.fixture
def approved_department_license(monkeypatch):

    controls = (
        "GRAPH_SYNC_LIVE_ENABLED",
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED",
        "PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED",
        "PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED",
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


@pytest.fixture
def admin_client(
    dashboard_client,
    approved_department_license,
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


def create_detail(
    db,
    department,
    tool,
    directory_users,
    assigned_seats,
    snapshot_date=REFRESH_DATE,
):

    record = DepartmentLicenseDetail(
        department_id=department.id,
        tool_id=tool.id,
        snapshot_date=snapshot_date,
        directory_users=directory_users,
        assigned_seats=assigned_seats,
    )

    db.add(record)

    return record


# ============================================================
# TEST 1: Detailed license allocation
# ============================================================

def test_admin_department_license_detail(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(
            db,
            name="Data Engineering",
        )

        tool = create_license_inventory(db)

        create_detail(
            db,
            department,
            tool,
            directory_users=8,
            assigned_seats=3,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    departments = response.json()["departments"]

    assert len(departments) == 1

    record = departments[0]

    assert record["department"] == "Data Engineering"
    assert record["directory_users"] == 8
    assert record["assigned_seats"] == 3
    assert record["assignment_percent"] == 37.5


# ============================================================
# TEST 2: Small department counts
# ============================================================

@pytest.mark.parametrize(
    "population,assigned",
    [
        (1, 1),
        (3, 1),
        (5, 2),
        (9, 4),
        (20, 1),
        (20, 9),
        (20, 19),
        (20, 20),
    ],
)
def test_exact_department_license_counts(
    admin_client,
    population,
    assigned,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(db)
        tool = create_license_inventory(db)

        create_detail(
            db,
            department,
            tool,
            directory_users=population,
            assigned_seats=assigned,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["directory_users"] == population
    assert records[0]["assigned_seats"] == assigned

    assert records[0]["assignment_percent"] == round(
        assigned * 100 / population,
        1,
    )


# ============================================================
# TEST 3: Preserve genuine zero assignments
# ============================================================

def test_zero_license_assignments(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(db)
        tool = create_license_inventory(db)

        create_detail(
            db,
            department,
            tool,
            directory_users=5,
            assigned_seats=0,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200

    record = response.json()["departments"][0]

    assert record["assigned_seats"] == 0
    assert record["assignment_percent"] == 0.0


# ============================================================
# TEST 4: Multiple departments
# ============================================================

def test_multiple_department_license_details(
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

        tool = create_license_inventory(db)

        for index, name in enumerate(names):

            department = create_department(
                db,
                name=name,
            )

            create_detail(
                db,
                department,
                tool,
                directory_users=10,
                assigned_seats=index + 1,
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

def test_empty_department_license_detail(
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
    [
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED",
        "PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED",
        "PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED",
    ],
)
def test_department_license_release_disabled(
    admin_client,
    monkeypatch,
    control,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(db)
        tool = create_license_inventory(db)

        create_detail(
            db,
            department,
            tool,
            directory_users=5,
            assigned_seats=2,
        )

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 503
    assert "assigned_seats" not in response.json()
    assert "departments" not in response.json()

    with test_session() as db:

        result = get_department_license_detail(db)

        assert result.departments == []


# ============================================================
# TEST 7: Authentication required
# ============================================================

def test_department_detail_requires_authentication(
    dashboard_client,
    approved_department_license,
):

    client, _ = dashboard_client

    app.dependency_overrides.pop(
        require_analytics_reader,
        None,
    )

    app.dependency_overrides.pop(
        require_analytics_admin,
        None,
    )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 401


# ============================================================
# TEST 8: Reader cannot bypass administrator authorization
# ============================================================

def test_reader_override_cannot_bypass_admin(
    dashboard_client,
    approved_department_license,
):

    client, _ = dashboard_client

    app.dependency_overrides.pop(
        require_analytics_admin,
        None,
    )

    response = client.get(DETAIL_ENDPOINT)

    # Reader access is recognized, but the Reader
    # does not have administrator permissions.
    assert response.status_code == 403

    assert "departments" not in response.json()
    assert "assigned_seats" not in response.json()


# ============================================================
# TEST 9: Reader endpoint remains isolated
# ============================================================

def test_reader_cannot_retrieve_detailed_records(
    dashboard_client,
    approved_department_license,
):

    client, test_session = dashboard_client

    with test_session.begin() as db:

        department = create_department(
            db,
            name="Small Department",
        )

        tool = create_license_inventory(db)

        create_detail(
            db,
            department,
            tool,
            directory_users=5,
            assigned_seats=2,
        )

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 10: Existing reader aggregates remain available
# ============================================================

def test_existing_reader_aggregate_preserved(
    dashboard_client,
    approved_department_license,
):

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

        create_detail(
            db,
            department,
            tool,
            directory_users=30,
            assigned_seats=20,
        )

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1
    assert records[0]["assigned_seats"] == 20
    assert records[0]["directory_users"] == 30


# ============================================================
# TEST 11: Stale snapshots are not released
# ============================================================

def test_stale_department_detail_excluded(
    admin_client,
):

    client, test_session = admin_client

    older_date = REFRESH_DATE - timedelta(days=1)

    with test_session.begin() as db:

        department = create_department(db)

        tool = create_license_inventory(
            db,
            snapshot_date=older_date,
        )

        create_detail(
            db,
            department,
            tool,
            directory_users=8,
            assigned_seats=3,
            snapshot_date=older_date,
        )

        db.add(
            LicenseInventory(
                tool_id=tool.id,
                snapshot_date=REFRESH_DATE,
                purchased_seats=50,
                consumed_seats=40,
            )
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 12: Unsupported products are excluded
# ============================================================

def test_unsupported_product_excluded(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(db)

        tool = create_license_inventory(
            db,
            name="Unsupported Product",
            category="other",
        )

        create_detail(
            db,
            department,
            tool,
            directory_users=8,
            assigned_seats=3,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 13: Inactive products are excluded
# ============================================================

def test_inactive_product_excluded(
    admin_client,
):

    client, test_session = admin_client

    with test_session.begin() as db:

        department = create_department(db)
        tool = create_license_inventory(db)

        tool.is_active = False

        create_detail(
            db,
            department,
            tool,
            directory_users=8,
            assigned_seats=3,
        )

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200
    assert response.json()["departments"] == []


# ============================================================
# TEST 14: Restricted responses cannot be cached
# ============================================================

def test_department_detail_no_store(
    admin_client,
):

    client, _ = admin_client

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"


# ============================================================
# TEST 15: OpenAPI registration
# ============================================================

def test_department_detail_registered(
    admin_client,
):

    client, _ = admin_client

    response = client.get("/openapi.json")

    assert response.status_code == 200

    paths = response.json()["paths"]

    assert DETAIL_ENDPOINT in paths
    assert READER_ENDPOINT in paths