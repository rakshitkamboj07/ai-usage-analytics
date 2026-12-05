import pytest

from app.core.config import settings

from app.models import (
    Department,
    DepartmentLicenseDetail,
    DepartmentLicenseAggregate,
)

from tests.test_security import token_factory

from tests.test_cost import (
    cost_db,
    client,
    admin_headers,
    create_tool,
    create_inventory,
    TODAY,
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
def approved_department_access(
    cost_db,
    monkeypatch,
):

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
def seeded_department_inventory(
    cost_db,
    approved_department_access,
):

    tool = create_tool(cost_db)

    create_inventory(
        cost_db,
        tool,
        enabled=100,
        consumed=80,
    )

    small_department = Department(
        name="Small Test Department"
    )

    large_department = Department(
        name="Large Test Department"
    )

    cost_db.add_all(
        [
            small_department,
            large_department,
        ]
    )

    cost_db.flush()

    cost_db.add_all(
        [
            DepartmentLicenseDetail(
                department_id=small_department.id,
                tool_id=tool.id,
                snapshot_date=TODAY,
                directory_users=5,
                assigned_seats=2,
            ),
            DepartmentLicenseDetail(
                department_id=large_department.id,
                tool_id=tool.id,
                snapshot_date=TODAY,
                directory_users=30,
                assigned_seats=20,
            ),
            DepartmentLicenseAggregate(
                department_id=large_department.id,
                tool_id=tool.id,
                snapshot_date=TODAY,
                directory_users=30,
                assigned_seats=20,
            ),
        ]
    )

    cost_db.commit()


def authorization_headers(token):

    return {
        "Authorization": f"Bearer {token}"
    }


def assert_no_restricted_data(response):

    payload = response.json()

    assert "departments" not in payload
    assert "assigned_seats" not in payload
    assert "directory_users" not in payload

    assert "Small Test Department" not in response.text
    assert "Large Test Department" not in response.text


# ============================================================
# TEST 1: Missing authentication
# ============================================================

def test_detail_requires_authentication(
    client,
    seeded_department_inventory,
):

    response = client.get(DETAIL_ENDPOINT)

    assert response.status_code == 401

    assert_no_restricted_data(response)


# ============================================================
# TEST 2: Invalid tokens
# ============================================================

@pytest.mark.parametrize(
    "token",
    [
        "invalid-token",
        "invalid.jwt.signature",
        "not-a-valid-access-token",
    ],
)
def test_detail_rejects_invalid_token(
    client,
    seeded_department_inventory,
    token,
):

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 401

    assert_no_restricted_data(response)


# ============================================================
# TEST 3: Reader cannot access administrator endpoint
# ============================================================

def test_detail_rejects_reader(
    client,
    token_factory,
    seeded_department_inventory,
):

    token = token_factory(
        roles=["Analytics.Reader"]
    )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 403

    assert_no_restricted_data(response)


# ============================================================
# TEST 4: Missing required role
# ============================================================

def test_detail_rejects_user_without_role(
    client,
    token_factory,
    seeded_department_inventory,
):

    token = token_factory(
        roles=[]
    )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 403

    assert_no_restricted_data(response)


# ============================================================
# TEST 5: Unrecognized roles
# ============================================================

@pytest.mark.parametrize(
    "roles",
    [
        ["Unknown.Role"],
        ["Analytics.Viewer"],
        ["Analytics.Reader", "Unknown.Role"],
    ],
)
def test_detail_rejects_unauthorized_roles(
    client,
    token_factory,
    seeded_department_inventory,
    roles,
):

    token = token_factory(
        roles=roles
    )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 403

    assert_no_restricted_data(response)


# ============================================================
# TEST 6: Unapproved client application
# ============================================================

def test_detail_rejects_unapproved_client(
    client,
    token_factory,
    seeded_department_inventory,
):

    token = token_factory(
        roles=["Analytics.Admin"],
        azp="66666666-6666-4666-8666-666666666666",
    )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 401

    assert_no_restricted_data(response)


# ============================================================
# TEST 7: Valid administrator token
# ============================================================

def test_detail_allows_admin(
    client,
    admin_headers,
    seeded_department_inventory,
):

    response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 2

    departments = {
        record["department"]: record
        for record in records
    }

    small = departments[
        "Small Test Department"
    ]

    large = departments[
        "Large Test Department"
    ]

    assert small["directory_users"] == 5
    assert small["assigned_seats"] == 2
    assert small["assignment_percent"] == 40.0

    assert large["directory_users"] == 30
    assert large["assigned_seats"] == 20
    assert large["assignment_percent"] == 66.7

    assert response.headers[
        "cache-control"
    ] == "no-store"


# ============================================================
# TEST 8: Administrator with both roles
# ============================================================

def test_detail_allows_admin_with_reader_role(
    client,
    token_factory,
    seeded_department_inventory,
):

    token = token_factory(
        roles=[
            "Analytics.Reader",
            "Analytics.Admin",
        ]
    )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 200

    assert len(
        response.json()["departments"]
    ) == 2


# ============================================================
# TEST 9: Privacy approval enforcement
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
def test_admin_blocked_without_privacy_approval(
    client,
    admin_headers,
    seeded_department_inventory,
    monkeypatch,
    control,
):

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 503

    assert_no_restricted_data(response)


# ============================================================
# TEST 10: Reader can access protected aggregate endpoint
# ============================================================

def test_reader_accesses_protected_aggregates(
    client,
    token_factory,
    seeded_department_inventory,
):

    token = token_factory(
        roles=["Analytics.Reader"]
    )

    response = client.get(
        READER_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    record = records[0]

    assert record["department"] == (
        "Large Test Department"
    )

    assert record["directory_users"] == 30
    assert record["assigned_seats"] == 20

    assert (
        "Small Test Department"
        not in response.text
    )


# ============================================================
# TEST 11: Administrator can access protected aggregates
# ============================================================

def test_admin_accesses_protected_aggregates(
    client,
    admin_headers,
    seeded_department_inventory,
):

    response = client.get(
        READER_ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 1

    assert records[0]["department"] == (
        "Large Test Department"
    )

    assert (
        "Small Test Department"
        not in response.text
    )


# ============================================================
# TEST 12: Reader remains restricted after admin access
# ============================================================

def test_admin_response_not_reused_for_reader(
    client,
    admin_headers,
    token_factory,
    seeded_department_inventory,
):

    admin_response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert admin_response.status_code == 200

    assert len(
        admin_response.json()["departments"]
    ) == 2

    reader_token = token_factory(
        roles=["Analytics.Reader"]
    )

    reader_response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(
            reader_token
        ),
    )

    assert reader_response.status_code == 403

    assert_no_restricted_data(reader_response)


# ============================================================
# TEST 13: Release revocation takes effect immediately
# ============================================================

def test_release_revocation_blocks_existing_admin(
    client,
    admin_headers,
    seeded_department_inventory,
    monkeypatch,
):

    first_response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert first_response.status_code == 200

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED",
        False,
    )

    second_response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert second_response.status_code == 503

    assert_no_restricted_data(second_response)


# ============================================================
# TEST 14: Anonymous reader endpoint access rejected
# ============================================================

def test_reader_endpoint_requires_authentication(
    client,
    seeded_department_inventory,
):

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 401

    assert_no_restricted_data(response)