
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

from app.core import security


TENANT_ID = "11111111-1111-4111-8111-111111111111"
AUDIENCE = "22222222-2222-4222-8222-222222222222"
USER_ID = "33333333-3333-4333-8333-333333333333"
CLIENT_ID = "55555555-5555-4555-8555-555555555555"


@pytest.fixture
def token_factory(monkeypatch):
    # Generate an isolated signing key for this test.
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
    )
    public_key = private_key.public_key()

    monkeypatch.setattr(
        security.settings, "AUTH_TENANT_ID", TENANT_ID
    )
    monkeypatch.setattr(
        security.settings, "AUTH_AUDIENCE", AUDIENCE
    )
    monkeypatch.setattr(
        security.settings,
        "AUTH_READER_ROLE",
        "Analytics.Reader",
        raising=False,
    )
    monkeypatch.setattr(
        security.settings,
        "AUTH_ADMIN_ROLE",
        "Analytics.Admin",
        raising=False,
    )
    monkeypatch.setattr(
    security.settings,
    "AUTH_ALLOWED_CLIENT_IDS",
    CLIENT_ID,
)

    # Replace Microsoft's public-key lookup only in tests.
    class TestJWKSClient:
        def get_signing_key_from_jwt(self, token):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr(
        security,
        "_jwks_client",
        lambda tenant: TestJWKSClient(),
    )

    def create_token(**overrides):
        now = datetime.now(timezone.utc)

        claims = {
            "iss": (
                "https://login.microsoftonline.com/"
                f"{TENANT_ID}/v2.0"
            ),
            "aud": AUDIENCE,
            "tid": TENANT_ID,
            "oid": USER_ID,
            "ver": "2.0",
            "iat": now,
            "nbf": now,
            "exp": now + timedelta(minutes=30),
            "roles": ["Analytics.Reader"],
            "azp": CLIENT_ID,
        }

        claims.update(overrides)

        return jwt.encode(
            claims,
            private_key,
            algorithm="RS256",
            headers={"kid": "local-test-key"},
        )

    return create_token


def test_valid_token(token_factory):
    token = token_factory()

    claims = security.validate_access_token(token)

    assert claims["oid"] == USER_ID
    assert claims["tid"] == TENANT_ID


def test_expired_token(token_factory):
    now = datetime.now(timezone.utc)

    token = token_factory(
        iat=now - timedelta(hours=2),
        nbf=now - timedelta(hours=2),
        exp=now - timedelta(hours=1),
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_wrong_audience(token_factory):
    token = token_factory(aud="invalid-audience")

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_wrong_tenant(token_factory):
    token = token_factory(
        tid="44444444-4444-4444-8444-444444444444"
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_wrong_issuer(token_factory):
    token = token_factory(
        iss="https://untrusted.example.com"
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_future_token(token_factory):
    future = datetime.now(timezone.utc) + timedelta(hours=1)

    token = token_factory(
        iat=future,
        nbf=future,
        exp=future + timedelta(hours=1),
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_app_only_token_rejected(token_factory):
    token = token_factory(idtyp="app")

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_missing_user_id_rejected(token_factory):
    token = token_factory(oid=None)

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_invalid_signature_rejected(token_factory):
    valid_token = token_factory()

    # Create another key that the trusted test JWKS
    # client does not recognize.
    untrusted_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
    )

    claims = jwt.decode(
        valid_token,
        options={"verify_signature": False},
        algorithms=["RS256"],
    )

    forged_token = jwt.encode(
        claims,
        untrusted_key,
        algorithm="RS256",
        headers={"kid": "local-test-key"},
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(forged_token)

    assert exc.value.status_code == 401

from unittest.mock import patch

from fastapi import HTTPException

from app.core.security import (
    require_analytics_reader,
    require_analytics_admin,
)


def test_reader_role_can_access_dashboard():
    with patch("app.core.security.settings") as mock_settings:
        mock_settings.AUTH_READER_ROLE = "Analytics.Reader"
        mock_settings.AUTH_ADMIN_ROLE = "Analytics.Admin"

        claims = {"roles": ["Analytics.Reader"]}

        result = require_analytics_reader(claims)

        assert result == claims


def test_admin_role_can_access_dashboard():
    with patch("app.core.security.settings") as mock_settings:
        mock_settings.AUTH_READER_ROLE = "Analytics.Reader"
        mock_settings.AUTH_ADMIN_ROLE = "Analytics.Admin"

        claims = {"roles": ["Analytics.Admin"]}

        result = require_analytics_reader(claims)

        assert result == claims


def test_user_without_role_cannot_access_dashboard():
    with patch("app.core.security.settings") as mock_settings:
        mock_settings.AUTH_READER_ROLE = "Analytics.Reader"
        mock_settings.AUTH_ADMIN_ROLE = "Analytics.Admin"

        claims = {"roles": []}

        try:
            require_analytics_reader(claims)
            assert False, "Expected HTTPException"
        except HTTPException as exc:
            assert exc.status_code == 403


def test_reader_cannot_access_admin_operations():
    with patch("app.core.security.settings") as mock_settings:
        mock_settings.AUTH_READER_ROLE = "Analytics.Reader"
        mock_settings.AUTH_ADMIN_ROLE = "Analytics.Admin"

        claims = {"roles": ["Analytics.Reader"]}

        try:
            require_analytics_admin(claims)
            assert False, "Expected HTTPException"
        except HTTPException as exc:
            assert exc.status_code == 403


def test_admin_can_access_admin_operations():
    with patch("app.core.security.settings") as mock_settings:
        mock_settings.AUTH_READER_ROLE = "Analytics.Reader"
        mock_settings.AUTH_ADMIN_ROLE = "Analytics.Admin"

        claims = {"roles": ["Analytics.Admin"]}

        result = require_analytics_admin(claims)

        assert result == claims


from fastapi.testclient import TestClient

from app.main import app
from app.core.security import get_current_claims


def test_graph_health_requires_authentication():
    with TestClient(app) as client:
        response = client.get("/api/v1/graph/health")

    assert response.status_code == 401


def test_graph_health_allows_reader():
    app.dependency_overrides[get_current_claims] = lambda: {
        "roles": ["Analytics.Reader"]
    }

    try:
        with TestClient(app) as client:
            response = client.get("/api/v1/graph/health")

        assert response.status_code == 200
        assert response.json()["status"] == "graph module ready"
    finally:
        app.dependency_overrides.pop(get_current_claims, None)


def test_graph_health_denies_user_without_role():
    app.dependency_overrides[get_current_claims] = lambda: {
        "roles": []
    }

    try:
        with TestClient(app) as client:
            response = client.get("/api/v1/graph/health")

        assert response.status_code == 403
    finally:
        app.dependency_overrides.pop(get_current_claims, None)

def test_db_check_requires_authentication():
    with TestClient(app) as client:
        response = client.get("/db-check")

    assert response.status_code == 401


def test_missing_authorized_client_rejected(token_factory):
    token = token_factory(azp=None)

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_unapproved_client_rejected(token_factory):
    token = token_factory(
        azp="66666666-6666-4666-8666-666666666666"
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401


def test_missing_trusted_client_configuration(token_factory, monkeypatch):
    token = token_factory()

    monkeypatch.setattr(
        security.settings,
        "AUTH_ALLOWED_CLIENT_IDS",
        None,
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 503
    assert exc.value.detail == "Trusted client configuration is missing"

def test_cors_allows_trusted_frontend():
    """Verify that the trusted React frontend origin is allowed."""

    with TestClient(app) as client:
        response = client.options(
            "/api/v1/dashboard/overview",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "authorization",
            },
        )

    assert response.status_code == 200
    assert (
        response.headers.get("access-control-allow-origin")
        == "http://localhost:5173"
    )
    assert (
        "Authorization"
        in response.headers.get("access-control-allow-headers", "")
    )


def test_cors_rejects_untrusted_origin():
    """Verify that an untrusted website is rejected by CORS."""

    with TestClient(app) as client:
        response = client.options(
            "/api/v1/dashboard/overview",
            headers={
                "Origin": "https://untrusted.example.com",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "authorization",
            },
        )

    assert response.status_code == 400
    assert (
        response.headers.get("access-control-allow-origin")
        is None
    )
# ---------------------------------------------------------
# API-wide authorization regression tests
# ---------------------------------------------------------

READER_ENDPOINTS = [
    "/api/v1/dashboard/overview",
    "/api/v1/dashboard/trends",
    "/api/v1/dashboard/departments",
    "/api/v1/dashboard/top-users",
    "/api/v1/usage/daily",
    "/api/v1/usage/summary",
    "/api/v1/recommendations",
    "/api/v1/graph/health",
]


@pytest.mark.parametrize("endpoint", READER_ENDPOINTS)
def test_reader_endpoints_reject_missing_token(endpoint):
    with TestClient(app) as client:
        response = client.get(endpoint)

    assert response.status_code == 401


@pytest.mark.parametrize("endpoint", READER_ENDPOINTS)
def test_reader_endpoints_reject_user_without_role(
    endpoint, token_factory
):
    token = token_factory(roles=[])

    with TestClient(app) as client:
        response = client.get(
            endpoint,
            headers={"Authorization": f"Bearer {token}"},
        )

    assert response.status_code == 403


@pytest.mark.parametrize("endpoint", READER_ENDPOINTS)
def test_reader_endpoints_reject_unapproved_client(
    endpoint, token_factory
):
    token = token_factory(
        azp="66666666-6666-4666-8666-666666666666"
    )

    with TestClient(app) as client:
        response = client.get(
            endpoint,
            headers={"Authorization": f"Bearer {token}"},
        )

    assert response.status_code == 401


def test_db_check_rejects_reader_token(token_factory):
    token = token_factory(roles=["Analytics.Reader"])

    with TestClient(app) as client:
        response = client.get(
            "/db-check",
            headers={"Authorization": f"Bearer {token}"},
        )

    assert response.status_code == 403


def test_db_check_rejects_user_without_role(token_factory):
    token = token_factory(roles=[])

    with TestClient(app) as client:
        response = client.get(
            "/db-check",
            headers={"Authorization": f"Bearer {token}"},
        )

    assert response.status_code == 403