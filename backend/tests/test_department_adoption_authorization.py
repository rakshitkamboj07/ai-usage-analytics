
import pytest

from app.core.config import settings
from app.api.v1 import dashboard as dashboard_api

from app.models import (
    Department,
    DepartmentAdoptionDetail,
    CopilotUsageAggregate,
)

from tests.test_security import token_factory

from tests.test_cost import (
    cost_db,
    client,
    admin_headers,
    TODAY,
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
def approved_department_access(
    cost_db,
    monkeypatch,
):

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
def seeded_department_adoption(
    cost_db,
    approved_department_access,
):

    first_department = Department(
        name="First Adoption Test Department"
    )

    second_department = Department(
        name="Second Adoption Test Department"
    )

    cost_db.add_all(
        [
            first_department,
            second_department,
        ]
    )

    cost_db.flush()

    cost_db.add_all(
        [
            CopilotUsageAggregate(
                scope="organization",
                scope_key="organization",
                period_code="D90",
                report_refresh_date=TODAY,
                reported_users=100,
                active_users=80,
                app_active_users={},
            ),
            CopilotUsageAggregate(
                scope="department",
                scope_key=str(first_department.id),
                period_code="D90",
                report_refresh_date=TODAY,
                reported_users=18,
                active_users=None,
                app_active_users={},
            ),
            CopilotUsageAggregate(
                scope="department",
                scope_key=str(second_department.id),
                period_code="D90",
                report_refresh_date=TODAY,
                reported_users=16,
                active_users=None,
                app_active_users={},
            ),
            DepartmentAdoptionDetail(
                department_id=first_department.id,
                period_code="D90",
                report_refresh_date=TODAY,
                reported_users=18,
                active_users=16,
            ),
            DepartmentAdoptionDetail(
                department_id=second_department.id,
                period_code="D90",
                report_refresh_date=TODAY,
                reported_users=16,
                active_users=14,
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
    assert "reported_users" not in payload
    assert "copilot_active_users" not in payload

    assert (
        "First Adoption Test Department"
        not in response.text
    )

    assert (
        "Second Adoption Test Department"
        not in response.text
    )


# ============================================================
# TEST 1: Missing authentication
# ============================================================

def test_detail_requires_authentication(
    client,
    seeded_department_adoption,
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
    seeded_department_adoption,
    token,
):

    response = client.get(
        DETAIL_ENDPOINT,
        headers=authorization_headers(token),
    )

    assert response.status_code == 401

    assert_no_restricted_data(response)


# ============================================================
# TEST 3: Reader cannot access restricted data
# ============================================================

def test_detail_rejects_reader(
    client,
    token_factory,
    seeded_department_adoption,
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
    seeded_department_adoption,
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
# TEST 5: Unauthorized roles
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
    seeded_department_adoption,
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
    seeded_department_adoption,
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
# TEST 7: Valid administrator access
# ============================================================

def test_detail_allows_admin(
    client,
    admin_headers,
    seeded_department_adoption,
):

    response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 200

    payload = response.json()

    assert payload["report_refresh_date"] == (
        TODAY.isoformat()
    )

    records = payload["departments"]

    assert len(records) == 2

    departments = {
        record["department"]: record
        for record in records
    }

    first = departments[
        "First Adoption Test Department"
    ]

    second = departments[
        "Second Adoption Test Department"
    ]

    assert first["reported_users"] == 18
    assert first["copilot_active_users"] == 16

    assert second["reported_users"] == 16
    assert second["copilot_active_users"] == 14

    assert response.headers[
        "cache-control"
    ] == "no-store"


# ============================================================
# TEST 8: Administrator with both roles
# ============================================================

def test_detail_allows_admin_with_reader_role(
    client,
    token_factory,
    seeded_department_adoption,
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
    APPROVAL_CONTROLS,
)
def test_admin_blocked_without_privacy_approval(
    client,
    admin_headers,
    seeded_department_adoption,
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
# TEST 10: Reader endpoint preserves suppression
# ============================================================

def test_reader_accesses_protected_aggregates(
    client,
    token_factory,
    seeded_department_adoption,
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

    assert len(records) == 2

    for record in records:

        assert record["reported_users"] in (18, 16)

        assert record["copilot_active_users"] is None

        assert record["copilot_prompts"] is None


# ============================================================
# TEST 11: Admin standard endpoint remains protected
# ============================================================

def test_admin_accesses_protected_aggregates(
    client,
    admin_headers,
    seeded_department_adoption,
):

    response = client.get(
        READER_ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 2

    for record in records:

        assert record["copilot_active_users"] is None


# ============================================================
# TEST 12: Reader remains restricted after admin access
# ============================================================

def test_admin_response_not_reused_for_reader(
    client,
    admin_headers,
    token_factory,
    seeded_department_adoption,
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
# TEST 13: Immediate release revocation
# ============================================================

def test_release_revocation_blocks_existing_admin(
    client,
    admin_headers,
    seeded_department_adoption,
    monkeypatch,
):

    first_response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert first_response.status_code == 200

    monkeypatch.setattr(
        settings,
        "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
        False,
    )

    second_response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert second_response.status_code == 503

    assert_no_restricted_data(second_response)


# ============================================================
# TEST 14: Anonymous reader endpoint access
# ============================================================

def test_reader_endpoint_requires_authentication(
    client,
    seeded_department_adoption,
):

    response = client.get(READER_ENDPOINT)

    assert response.status_code == 401

    assert_no_restricted_data(response)


# ============================================================
# TEST 15: Restricted response excludes unrelated metrics
# ============================================================

def test_detail_excludes_unapproved_metrics(
    client,
    admin_headers,
    seeded_department_adoption,
):

    response = client.get(
        DETAIL_ENDPOINT,
        headers=admin_headers,
    )

    assert response.status_code == 200

    records = response.json()["departments"]

    assert len(records) == 2

    for record in records:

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
# TEST 16: Unauthorized requests cannot execute service
# ============================================================

@pytest.mark.parametrize(
    "access_type, expected_status",
    [
        ("anonymous", 401),
        ("reader", 403),
        ("unapproved_admin", 503),
    ],
)
def test_blocked_request_does_not_execute_service(
    client,
    token_factory,
    admin_headers,
    seeded_department_adoption,
    monkeypatch,
    access_type,
    expected_status,
):

    service_calls = []

    def forbidden_service(*args, **kwargs):

        service_calls.append(True)

        raise AssertionError(
            "Restricted service must not execute."
        )

    monkeypatch.setattr(
        dashboard_api,
        "get_department_adoption_detail",
        forbidden_service,
    )

    headers = {}

    if access_type == "reader":

        headers = authorization_headers(
            token_factory(
                roles=["Analytics.Reader"]
            )
        )

    elif access_type == "unapproved_admin":

        headers = admin_headers

        monkeypatch.setattr(
            settings,
            "PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED",
            False,
        )

    response = client.get(
        DETAIL_ENDPOINT,
        headers=headers,
    )

    assert response.status_code == expected_status

    assert service_calls == []

    assert_no_restricted_data(response)
