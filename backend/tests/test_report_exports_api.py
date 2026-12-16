from uuid import UUID

import pytest

from fastapi.testclient import TestClient

from app.main import app

from app.core.config import settings

from app.core.security import (
    get_current_claims,
)

from app.db.session import get_db


# ============================================================
# SECTION 01 - Test Constants
# ============================================================

BASE_PATH = "/api/v1/report-exports"

TENANT_ID = "11111111-1111-4111-8111-111111111111"

OWNER_ID = "22222222-2222-4222-8222-222222222222"

EXPORT_ID = UUID(
    "33333333-3333-4333-8333-333333333333"
)

VALID_CONFIGURATION = {
    "template": "executive_summary",
    "product": "all",
    "period_code": "D90",
    "format": "pdf",
    "include_charts": True,
    "include_recommendations": False,
    "include_methodology": True,
}

ENDPOINTS = [
    ("POST", f"{BASE_PATH}/preview"),
    ("POST", f"{BASE_PATH}/generate"),
    ("GET", f"{BASE_PATH}/history"),
    ("GET", f"{BASE_PATH}/{EXPORT_ID}"),
    ("GET", f"{BASE_PATH}/{EXPORT_ID}/download"),
]


# ============================================================
# SECTION 02 - Isolated Test Client
# ============================================================

@pytest.fixture
def client(monkeypatch):

    previous_overrides = (
        app.dependency_overrides.copy()
    )

    monkeypatch.setattr(
        settings,
        "REPORT_EXPORT_ENABLED",
        False,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_REPORT_EXPORT_RETENTION_APPROVED",
        False,
    )

    def blocked_database():

        pytest.fail(
            "Blocked report requests must not "
            "access the database."
        )

    app.dependency_overrides[get_db] = (
        blocked_database
    )

    try:

        with TestClient(app) as test_client:

            yield test_client

    finally:

        app.dependency_overrides.clear()

        app.dependency_overrides.update(
            previous_overrides
        )


# ============================================================
# SECTION 03 - Test Authentication Helpers
# ============================================================

def authenticate_as(role: str | None) -> None:

    def claims():

        return {
            "tid": TENANT_ID,
            "oid": OWNER_ID,
            "roles": (
                [role] if role else []
            ),
        }

    app.dependency_overrides[
        get_current_claims
    ] = claims


def send_request(
    client,
    method,
    path,
    headers=None,
):

    if method == "POST":

        return client.post(
            path,
            json=VALID_CONFIGURATION,
            headers=headers,
        )

    return client.get(
        path,
        headers=headers,
    )


# ============================================================
# SECTION 04 - Anonymous Access
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_requires_authentication(
    client,
    method,
    path,
):

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 401


# ============================================================
# SECTION 05 - Invalid Access Tokens
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_rejects_invalid_token(
    client,
    monkeypatch,
    method,
    path,
):

    # Synthetic authentication configuration.
    # Used exclusively inside this test.

    monkeypatch.setattr(
        settings,
        "AUTH_TENANT_ID",
        TENANT_ID,
    )

    monkeypatch.setattr(
        settings,
        "AUTH_AUDIENCE",
        "api://report-export-test",
    )

    monkeypatch.setattr(
        settings,
        "AUTH_REQUIRED_SCOPE",
        "Analytics.Read",
    )

    monkeypatch.setattr(
        settings,
        "AUTH_ALLOWED_CLIENT_IDS",
        OWNER_ID,
    )

    response = send_request(
        client,
        method,
        path,
        headers={
            "Authorization": "Bearer invalid-token",
        },
    )

    assert response.status_code == 401


# ============================================================
# SECTION 06 - Reader Authorization
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_rejects_reader(
    client,
    method,
    path,
):

    authenticate_as(
        settings.AUTH_READER_ROLE
    )

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 403


# ============================================================
# SECTION 07 - Missing Analytics Role
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_rejects_missing_role(
    client,
    method,
    path,
):

    authenticate_as(None)

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 403


# ============================================================
# SECTION 08 - Unauthorized Role
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_rejects_unknown_role(
    client,
    method,
    path,
):

    authenticate_as(
        "Unauthorized.Role"
    )

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 403


# ============================================================
# SECTION 09 - Disabled Report Exports
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_disabled_report_exports(
    client,
    monkeypatch,
    method,
    path,
):

    authenticate_as(
        settings.AUTH_ADMIN_ROLE
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_REPORT_EXPORT_RETENTION_APPROVED",
        True,
    )

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 503


# ============================================================
# SECTION 10 - Missing Privacy Approval
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_requires_privacy_approval(
    client,
    monkeypatch,
    method,
    path,
):

    authenticate_as(
        settings.AUTH_ADMIN_ROLE
    )

    monkeypatch.setattr(
        settings,
        "REPORT_EXPORT_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_REPORT_EXPORT_RETENTION_APPROVED",
        True,
    )

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 503


# ============================================================
# SECTION 11 - Missing Retention Approval
# ============================================================

@pytest.mark.parametrize(
    "method,path",
    ENDPOINTS,
)
def test_report_requires_retention_approval(
    client,
    monkeypatch,
    method,
    path,
):

    authenticate_as(
        settings.AUTH_ADMIN_ROLE
    )

    monkeypatch.setattr(
        settings,
        "REPORT_EXPORT_ENABLED",
        True,
    )

    monkeypatch.setattr(
        settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    response = send_request(
        client,
        method,
        path,
    )

    assert response.status_code == 503


# ============================================================
# TEST IMPLEMENTATION NOTES
# ============================================================
#
# - All five Report Export endpoints covered.
# - Anonymous requests rejected.
# - Invalid tokens rejected.
# - Reader access rejected.
# - Missing and unauthorized roles rejected.
# - Disabled report exports rejected.
# - Privacy approval enforced.
# - Retention approval enforced.
# - Blocked requests must not access the database.
# - Test settings restored automatically.
# - Authentication overrides exist only during tests.
# - No production credentials required.
# - No live analytics data required.
#
# ============================================================