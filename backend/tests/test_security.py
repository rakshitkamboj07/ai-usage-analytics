
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch

import jwt
import pytest

from cryptography.hazmat.primitives.asymmetric import rsa

from fastapi import HTTPException
from fastapi.testclient import TestClient

from jwt.exceptions import (
    PyJWKClientConnectionError,
    PyJWKClientError,
)

from app.core import security
from app.core.security import (
    get_current_claims,
    require_analytics_reader,
    require_analytics_admin,
)
from app.main import app


TENANT_ID = "11111111-1111-4111-8111-111111111111"
AUDIENCE = "22222222-2222-4222-8222-222222222222"
USER_ID = "33333333-3333-4333-8333-333333333333"
CLIENT_ID = "55555555-5555-4555-8555-555555555555"
UNAPPROVED_CLIENT_ID = "66666666-6666-4666-8666-666666666666"

READER_ROLE = "Analytics.Reader"
ADMIN_ROLE = "Analytics.Admin"

TEST_SCOPE = "access_as_user"


# ---------------------------------------------------------
# Synthetic signed JWT fixture
# ---------------------------------------------------------


@pytest.fixture
def token_factory(monkeypatch):

    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
    )

    public_key = private_key.public_key()

    monkeypatch.setattr(
        security.settings,
        "AUTH_TENANT_ID",
        TENANT_ID,
    )

    monkeypatch.setattr(
        security.settings,
        "AUTH_AUDIENCE",
        AUDIENCE,
    )

    monkeypatch.setattr(
        security.settings,
        "AUTH_READER_ROLE",
        READER_ROLE,
    )

    monkeypatch.setattr(
        security.settings,
        "AUTH_ADMIN_ROLE",
        ADMIN_ROLE,
    )


    monkeypatch.setattr(
        security.settings,
        "AUTH_ALLOWED_CLIENT_IDS",
        CLIENT_ID,
    )

    monkeypatch.setattr(
        security.settings,
        "AUTH_REQUIRED_SCOPE",
        TEST_SCOPE,
    )


    class TestJWKSClient:

        def get_signing_key_from_jwt(self, token):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr(
        security,
        "_jwks_client",
        lambda tenant: TestJWKSClient(),
    )

    def create_token(
        *,
        remove_claims=(),
        token_headers=None,
        **overrides,
    ):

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
            "roles": [READER_ROLE],
            "azp": CLIENT_ID,
            "scp": TEST_SCOPE,
        }

        claims.update(overrides)

        for claim in remove_claims:
            claims.pop(claim, None)

        headers = {"kid": "local-test-key"}

        if token_headers is not None:
            headers.update(token_headers)

        return jwt.encode(
            claims,
            private_key,
            algorithm="RS256",
            headers=headers,
        )

    return create_token


# ---------------------------------------------------------
# Test helpers
# ---------------------------------------------------------


def assert_unauthorized(token):

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 401

    assert exc.value.detail == (
        "Invalid or missing access token"
    )

    assert exc.value.headers == {
        "WWW-Authenticate": "Bearer"
    }


def authorization_headers(token):

    return {
        "Authorization": f"Bearer {token}"
    }


# ---------------------------------------------------------
# JWT authentication tests
# ---------------------------------------------------------


def test_valid_token(token_factory):

    claims = security.validate_access_token(
        token_factory()
    )

    assert claims["oid"] == USER_ID
    assert claims["tid"] == TENANT_ID
    assert claims["aud"] == AUDIENCE
    assert claims["azp"] == CLIENT_ID
    assert claims["scp"] == TEST_SCOPE


def test_expired_token(token_factory):

    now = datetime.now(timezone.utc)

    token = token_factory(
        iat=now - timedelta(hours=2),
        nbf=now - timedelta(hours=2),
        exp=now - timedelta(hours=1),
    )

    assert_unauthorized(token)


def test_wrong_audience(token_factory):

    assert_unauthorized(
        token_factory(aud="invalid-audience")
    )


def test_multiple_audiences_rejected(token_factory):

    assert_unauthorized(
        token_factory(
            aud=[AUDIENCE, "another-audience"]
        )
    )


def test_wrong_tenant(token_factory):

    assert_unauthorized(
        token_factory(
            tid="44444444-4444-4444-8444-444444444444"
        )
    )


def test_wrong_issuer(token_factory):

    assert_unauthorized(
        token_factory(
            iss="https://untrusted.example.com"
        )
    )


def test_future_token(token_factory):

    future = (
        datetime.now(timezone.utc)
        + timedelta(hours=1)
    )

    token = token_factory(
        iat=future,
        nbf=future,
        exp=future + timedelta(hours=1),
    )

    assert_unauthorized(token)


def test_future_not_before_rejected(token_factory):

    future = (
        datetime.now(timezone.utc)
        + timedelta(minutes=10)
    )

    assert_unauthorized(
        token_factory(nbf=future)
    )


def test_future_issued_at_rejected(token_factory):

    future = (
        datetime.now(timezone.utc)
        + timedelta(minutes=10)
    )

    assert_unauthorized(
        token_factory(iat=future)
    )


def test_app_only_token_rejected(token_factory):

    assert_unauthorized(
        token_factory(idtyp="app")
    )


def test_app_only_token_without_idtyp_rejected(
    token_factory,
):

    token = token_factory(
        remove_claims=("scp", "idtyp"),
        roles=[ADMIN_ROLE],
    )

    assert_unauthorized(token)


def test_missing_user_id_rejected(token_factory):

    assert_unauthorized(
        token_factory(oid=None)
    )


@pytest.mark.parametrize(
    "user_id",
    [
        "",
        "invalid-user-id",
        123,
        [],
        "00000000-0000-0000-0000-000000000000",
    ],
)
def test_invalid_user_id_rejected(
    token_factory,
    user_id,
):

    assert_unauthorized(
        token_factory(oid=user_id)
    )


@pytest.mark.parametrize(
    "claim",
    [
        "exp",
        "iat",
        "nbf",
        "iss",
        "aud",
        "tid",
        "oid",
        "azp",
        "ver",
        "scp",
    ],
)
def test_required_claim_missing(
    token_factory,
    claim,
):

    assert_unauthorized(
        token_factory(remove_claims=(claim,))
    )


@pytest.mark.parametrize(
    "scope",
    [
        None,
        "",
        " ",
        "\t",
        [],
        ["access_as_user"],
        123,
        {},
    ],
)
def test_invalid_delegated_scope_rejected(
    token_factory,
    scope,
):

    assert_unauthorized(
        token_factory(scp=scope)
    )


@pytest.mark.parametrize(
    "version",
    [
        "1.0",
        "3.0",
        "",
        None,
        2,
    ],
)
def test_invalid_token_version_rejected(
    token_factory,
    version,
):

    assert_unauthorized(
        token_factory(ver=version)
    )


def test_invalid_signature_rejected(token_factory):

    valid_token = token_factory()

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

    assert_unauthorized(forged_token)


def test_missing_authorized_client_rejected(
    token_factory,
):

    assert_unauthorized(
        token_factory(azp=None)
    )


def test_unapproved_client_rejected(token_factory):

    assert_unauthorized(
        token_factory(
            azp=UNAPPROVED_CLIENT_ID
        )
    )


@pytest.mark.parametrize(
    "client_id",
    [
        "",
        "invalid-client",
        123,
        [],
        "00000000-0000-0000-0000-000000000000",
    ],
)
def test_invalid_authorized_client_rejected(
    token_factory,
    client_id,
):

    assert_unauthorized(
        token_factory(azp=client_id)
    )


# ---------------------------------------------------------
# JWT structure and algorithm validation
# ---------------------------------------------------------


@pytest.mark.parametrize(
    "token",
    [
        "",
        "invalid-token",
        "one.two",
        "one.two.three.four",
        "one.two.three",
        None,
        123,
    ],
)
def test_malformed_token_rejected(
    token_factory,
    token,
):

    assert_unauthorized(token)


def test_oversized_token_rejected(
    token_factory,
    monkeypatch,
):

    def forbidden_jwks_lookup(tenant):

        pytest.fail(
            "Oversized token reached JWKS lookup"
        )

    monkeypatch.setattr(
        security,
        "_jwks_client",
        forbidden_jwks_lookup,
    )

    token = (
        "a" * security._MAX_TOKEN_LENGTH
        + ".b.c"
    )

    assert_unauthorized(token)


@pytest.mark.parametrize(
    "algorithm",
    ["HS256", "none"],
)
def test_unsupported_algorithm_rejected(
    token_factory,
    monkeypatch,
    algorithm,
):

    def forbidden_jwks_lookup(tenant):

        pytest.fail(
            "Unsupported algorithm reached JWKS lookup"
        )

    monkeypatch.setattr(
        security,
        "_jwks_client",
        forbidden_jwks_lookup,
    )

    claims = jwt.decode(
        token_factory(),
        options={"verify_signature": False},
    )

    key = (
        "synthetic-test-signing-key-only-123456789"
        if algorithm == "HS256"
        else ""
    )

    token = jwt.encode(
        claims,
        key,
        algorithm=algorithm,
        headers={"kid": "local-test-key"},
    )

    assert_unauthorized(token)


@pytest.mark.parametrize(
    "key_id",
    [
        None,
        "",
        "a" * 257,
    ],
)
def test_invalid_signing_key_id_rejected(
    token_factory,
    monkeypatch,
    key_id,
):

    def forbidden_jwks_lookup(tenant):

        pytest.fail(
            "Invalid key ID reached JWKS lookup"
        )

    monkeypatch.setattr(
        security,
        "_jwks_client",
        forbidden_jwks_lookup,
    )

    if key_id is None:
        import base64
        import json

        valid_token = token_factory()

        _, payload, signature = valid_token.split(".")

        malformed_header = {
            "alg": "RS256",
            "typ": "JWT",
            "kid": None,
        }

        encoded_header = (
            base64.urlsafe_b64encode(
                json.dumps(
                    malformed_header
                ).encode("utf-8")
            )
            .rstrip(b"=")
            .decode("ascii")
        )

        token = (
            f"{encoded_header}.{payload}.{signature}"
        )

    else:
        token = token_factory(
            token_headers={"kid": key_id}
        )

    assert_unauthorized(token)



# ---------------------------------------------------------
# Authentication configuration tests
# ---------------------------------------------------------


def test_missing_trusted_client_configuration(
    token_factory,
    monkeypatch,
):

    token = token_factory()

    monkeypatch.setattr(
        security.settings,
        "AUTH_ALLOWED_CLIENT_IDS",
        None,
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 503

    assert exc.value.detail == (
        "Authentication is not configured"
    )


@pytest.mark.parametrize(
    "setting_name,value",
    [
        ("AUTH_TENANT_ID", None),
        ("AUTH_TENANT_ID", ""),
        ("AUTH_TENANT_ID", "invalid-tenant"),
        ("AUTH_AUDIENCE", None),
        ("AUTH_AUDIENCE", ""),
        ("AUTH_AUDIENCE", " "),
        ("AUTH_ALLOWED_CLIENT_IDS", ""),
        ("AUTH_ALLOWED_CLIENT_IDS", "invalid-client"),
        (
            "AUTH_ALLOWED_CLIENT_IDS",
            CLIENT_ID + ",invalid-client",
        ),
    ],
)
def test_invalid_authentication_configuration(
    token_factory,
    monkeypatch,
    setting_name,
    value,
):

    token = token_factory()

    monkeypatch.setattr(
        security.settings,
        setting_name,
        value,
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 503


def test_multiple_trusted_clients_supported(
    token_factory,
    monkeypatch,
):

    monkeypatch.setattr(
        security.settings,
        "AUTH_ALLOWED_CLIENT_IDS",
        f"{CLIENT_ID}, {UNAPPROVED_CLIENT_ID}",
    )

    token = token_factory(
        azp=UNAPPROVED_CLIENT_ID
    )

    claims = security.validate_access_token(token)

    assert claims["azp"] == UNAPPROVED_CLIENT_ID


# ---------------------------------------------------------
# JWKS error handling
# ---------------------------------------------------------


def test_jwks_connection_failure(
    token_factory,
    monkeypatch,
):

    token = token_factory()

    class UnavailableJWKSClient:

        def get_signing_key_from_jwt(self, token):

            raise PyJWKClientConnectionError(
                "Synthetic internal connection error"
            )

    monkeypatch.setattr(
        security,
        "_jwks_client",
        lambda tenant: UnavailableJWKSClient(),
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 503

    assert exc.value.detail == (
        "Token verification temporarily unavailable"
    )


def test_unknown_signing_key_rejected(
    token_factory,
    monkeypatch,
):

    token = token_factory()

    class UnknownKeyJWKSClient:

        def get_signing_key_from_jwt(self, token):

            raise PyJWKClientError(
                "Synthetic unknown signing key"
            )

    monkeypatch.setattr(
        security,
        "_jwks_client",
        lambda tenant: UnknownKeyJWKSClient(),
    )

    assert_unauthorized(token)


def test_unexpected_jwks_error_is_sanitized(
    token_factory,
    monkeypatch,
):

    token = token_factory()

    class BrokenJWKSClient:

        def get_signing_key_from_jwt(self, token):

            raise RuntimeError(
                "Synthetic sensitive internal detail"
            )

    monkeypatch.setattr(
        security,
        "_jwks_client",
        lambda tenant: BrokenJWKSClient(),
    )

    with pytest.raises(HTTPException) as exc:
        security.validate_access_token(token)

    assert exc.value.status_code == 503

    assert exc.value.detail == (
        "Token verification temporarily unavailable"
    )


# ---------------------------------------------------------
# Role authorization tests
# ---------------------------------------------------------


@pytest.fixture
def role_settings():

    with patch(
        "app.core.security.settings"
    ) as mock_settings:

        mock_settings.AUTH_READER_ROLE = READER_ROLE
        mock_settings.AUTH_ADMIN_ROLE = ADMIN_ROLE

        yield mock_settings


def test_reader_role_can_access_dashboard(
    role_settings,
):

    claims = {"roles": [READER_ROLE]}

    assert require_analytics_reader(claims) == claims


def test_admin_role_can_access_dashboard(
    role_settings,
):

    claims = {"roles": [ADMIN_ROLE]}

    assert require_analytics_reader(claims) == claims


def test_user_without_role_cannot_access_dashboard(
    role_settings,
):

    with pytest.raises(HTTPException) as exc:
        require_analytics_reader({"roles": []})

    assert exc.value.status_code == 403


def test_reader_cannot_access_admin_operations(
    role_settings,
):

    with pytest.raises(HTTPException) as exc:
        require_analytics_admin(
            {"roles": [READER_ROLE]}
        )

    assert exc.value.status_code == 403


def test_admin_can_access_admin_operations(
    role_settings,
):

    claims = {"roles": [ADMIN_ROLE]}

    assert require_analytics_admin(claims) == claims


@pytest.mark.parametrize(
    "roles",
    [
        None,
        READER_ROLE,
        {},
        123,
        [123],
        [None],
        [[]],
        [{}],
        [READER_ROLE, {}],
        [ADMIN_ROLE, 123],
    ],
)
def test_malformed_role_claim_rejected(
    role_settings,
    roles,
):

    with pytest.raises(HTTPException) as exc:
        require_analytics_reader(
            {"roles": roles}
        )

    assert exc.value.status_code == 403


def test_missing_roles_rejected(role_settings):

    with pytest.raises(HTTPException) as exc:
        require_analytics_reader({})

    assert exc.value.status_code == 403


def test_unknown_role_rejected(role_settings):

    with pytest.raises(HTTPException) as exc:
        require_analytics_reader(
            {"roles": ["Unapproved.Role"]}
        )

    assert exc.value.status_code == 403


@pytest.mark.parametrize(
    "reader_role,admin_role",
    [
        ("", ADMIN_ROLE),
        (READER_ROLE, ""),
        (None, ADMIN_ROLE),
        (READER_ROLE, None),
        (READER_ROLE, READER_ROLE),
    ],
)
def test_invalid_role_configuration(
    role_settings,
    reader_role,
    admin_role,
):

    role_settings.AUTH_READER_ROLE = reader_role
    role_settings.AUTH_ADMIN_ROLE = admin_role

    with pytest.raises(HTTPException) as exc:
        require_analytics_reader(
            {"roles": [READER_ROLE]}
        )

    assert exc.value.status_code == 503


# ---------------------------------------------------------
# Graph health authorization
# ---------------------------------------------------------


def test_graph_health_requires_authentication():

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/graph/health"
        )

    assert response.status_code == 401


def test_graph_health_allows_reader():

    app.dependency_overrides[
        get_current_claims
    ] = lambda: {
        "roles": [READER_ROLE]
    }

    try:

        with TestClient(app) as client:

            response = client.get(
                "/api/v1/graph/health"
            )

        assert response.status_code == 200

        assert response.json()["status"] == (
            "graph module ready"
        )

    finally:

        app.dependency_overrides.pop(
            get_current_claims,
            None,
        )


def test_graph_health_denies_user_without_role():

    app.dependency_overrides[
        get_current_claims
    ] = lambda: {
        "roles": []
    }

    try:

        with TestClient(app) as client:

            response = client.get(
                "/api/v1/graph/health"
            )

        assert response.status_code == 403

    finally:

        app.dependency_overrides.pop(
            get_current_claims,
            None,
        )


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_graph_health_accepts_signed_user_token(
    token_factory,
    role,
):

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/graph/health",
            headers=authorization_headers(token),
        )

    assert response.status_code == 200


# ---------------------------------------------------------
# Database health authorization
# ---------------------------------------------------------


def test_db_check_requires_authentication():

    with TestClient(app) as client:
        response = client.get("/db-check")

    assert response.status_code == 401


def test_db_check_rejects_reader_token(
    token_factory,
):

    token = token_factory(
        roles=[READER_ROLE]
    )

    with TestClient(app) as client:

        response = client.get(
            "/db-check",
            headers=authorization_headers(token),
        )

    assert response.status_code == 403


def test_db_check_rejects_user_without_role(
    token_factory,
):

    token = token_factory(roles=[])

    with TestClient(app) as client:

        response = client.get(
            "/db-check",
            headers=authorization_headers(token),
        )

    assert response.status_code == 403


# ---------------------------------------------------------
# CORS security
# ---------------------------------------------------------


def test_cors_allows_trusted_frontend():

    with TestClient(app) as client:

        response = client.options(
            "/api/v1/dashboard/overview",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": (
                    "authorization"
                ),
            },
        )

    assert response.status_code == 200

    assert (
        response.headers.get(
            "access-control-allow-origin"
        )
        == "http://localhost:5173"
    )

    assert (
        "Authorization"
        in response.headers.get(
            "access-control-allow-headers",
            "",
        )
    )

    assert (
        response.headers.get(
            "access-control-allow-credentials"
        )
        is None
    )


def test_cors_rejects_untrusted_origin():

    with TestClient(app) as client:

        response = client.options(
            "/api/v1/dashboard/overview",
            headers={
                "Origin": "https://untrusted.example.com",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": (
                    "authorization"
                ),
            },
        )

    assert response.status_code == 400

    assert (
        response.headers.get(
            "access-control-allow-origin"
        )
        is None
    )


# ---------------------------------------------------------
# HTTP security headers
# ---------------------------------------------------------


@pytest.mark.parametrize(
    "endpoint,expected_status",
    [
        ("/", 200),
        ("/health", 200),
        ("/api/v1/health", 200),
        ("/db-check", 401),
        ("/api/v1/dashboard/overview", 401),
        ("/nonexistent-security-test-route", 404),
    ],
)
def test_security_response_headers(
    endpoint,
    expected_status,
):

    with TestClient(app) as client:
        response = client.get(endpoint)

    assert response.status_code == expected_status

    assert (
        response.headers["X-Content-Type-Options"]
        == "nosniff"
    )

    assert (
        response.headers["X-Frame-Options"]
        == "DENY"
    )

    assert (
        response.headers["Referrer-Policy"]
        == "no-referrer"
    )

    assert (
        response.headers["Cache-Control"]
        == "no-store"
    )

    assert (
        response.headers["Permissions-Policy"]
        == "camera=(), microphone=(), geolocation=()"
    )

    assert (
        response.headers["Content-Security-Policy"]
        == (
            "default-src 'none'; "
            "frame-ancestors 'none'; "
            "base-uri 'none'; "
            "form-action 'none'"
        )
    )


# ---------------------------------------------------------
# API-wide authorization regression tests
# ---------------------------------------------------------


READER_ENDPOINTS = [
    "/api/v1/dashboard/overview",
    "/api/v1/dashboard/trends",
    "/api/v1/dashboard/departments",
    "/api/v1/dashboard/department-licenses",
    "/api/v1/dashboard/top-users",
    "/api/v1/usage/daily",
    "/api/v1/usage/summary",
    "/api/v1/recommendations",
    "/api/v1/graph/health",
]


ADMIN_ENDPOINTS = [
    "/api/v1/cost/overview",
    "/api/v1/cost/departments",
]


@pytest.mark.parametrize(
    "endpoint",
    READER_ENDPOINTS,
)
def test_reader_endpoints_reject_missing_token(
    endpoint,
):

    with TestClient(app) as client:
        response = client.get(endpoint)

    assert response.status_code == 401

    assert (
        response.headers["WWW-Authenticate"]
        == "Bearer"
    )


@pytest.mark.parametrize(
    "endpoint",
    READER_ENDPOINTS,
)
def test_reader_endpoints_reject_user_without_role(
    endpoint,
    token_factory,
):

    token = token_factory(roles=[])

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "endpoint",
    READER_ENDPOINTS,
)
def test_reader_endpoints_reject_unapproved_client(
    endpoint,
    token_factory,
):

    token = token_factory(
        azp=UNAPPROVED_CLIENT_ID
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    READER_ENDPOINTS + ADMIN_ENDPOINTS,
)
def test_analytics_endpoints_reject_app_only_token(
    endpoint,
    token_factory,
):

    token = token_factory(
        remove_claims=("scp", "idtyp"),
        roles=[ADMIN_ROLE],
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    ADMIN_ENDPOINTS,
)
def test_admin_endpoints_reject_missing_token(
    endpoint,
):

    with TestClient(app) as client:
        response = client.get(endpoint)

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    ADMIN_ENDPOINTS,
)
def test_admin_endpoints_reject_reader(
    endpoint,
    token_factory,
):

    token = token_factory(
        roles=[READER_ROLE]
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "endpoint",
    ADMIN_ENDPOINTS,
)
def test_admin_endpoints_reject_user_without_role(
    endpoint,
    token_factory,
):

    token = token_factory(roles=[])

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "endpoint",
    ADMIN_ENDPOINTS,
)
def test_admin_endpoints_reject_unapproved_client(
    endpoint,
    token_factory,
):

    token = token_factory(
        roles=[ADMIN_ROLE],
        azp=UNAPPROVED_CLIENT_ID,
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 401


# ---------------------------------------------------------
# Employee privacy and unsupported metrics
# ---------------------------------------------------------


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_individual_employee_rankings_disabled(
    token_factory,
    role,
):

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/dashboard/top-users",
            headers=authorization_headers(token),
        )

    assert response.status_code == 410


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_unsupported_daily_usage_disabled(
    token_factory,
    role,
):

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/usage/daily",
            headers=authorization_headers(token),
        )

    assert response.status_code == 501


# ---------------------------------------------------------
# Employee privacy and unsupported metrics
# ---------------------------------------------------------


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_individual_employee_rankings_disabled(
    token_factory,
    monkeypatch,
    role,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/dashboard/top-users",
            headers=authorization_headers(token),
        )

    assert response.status_code == 200, response.text

    payload = response.json()

    assert isinstance(payload, dict)
    assert payload.get("users") == []


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_unsupported_daily_usage_disabled(
    token_factory,
    monkeypatch,
    role,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        True,
    )

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/usage/daily",
            headers=authorization_headers(token),
        )

    assert response.status_code == 501, response.text


# ---------------------------------------------------------
# Analytics privacy release gate
# ---------------------------------------------------------


PRIVACY_READER_ENDPOINTS = [
    endpoint
    for endpoint in READER_ENDPOINTS
    if endpoint != "/api/v1/graph/health"
]


@pytest.mark.parametrize(
    "endpoint",
    PRIVACY_READER_ENDPOINTS,
)
@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_reader_analytics_blocked_without_privacy_approval(
    token_factory,
    monkeypatch,
    endpoint,
    role,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 503, response.text

    assert response.json()["detail"] == (
        "Analytics data release is not available."
    )


@pytest.mark.parametrize(
    "endpoint",
    ADMIN_ENDPOINTS,
)
def test_admin_analytics_blocked_without_privacy_approval(
    token_factory,
    monkeypatch,
    endpoint,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    token = token_factory(
        roles=[ADMIN_ROLE]
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 503, response.text

    assert response.json()["detail"] == (
        "Analytics data release is not available."
    )


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_graph_health_available_without_privacy_approval(
    token_factory,
    monkeypatch,
    role,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    token = token_factory(roles=[role])

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/graph/health",
            headers=authorization_headers(token),
        )

    assert response.status_code == 200, response.text

    assert response.json()["status"] == (
        "graph module ready"
    )


@pytest.mark.parametrize(
    "endpoint",
    PRIVACY_READER_ENDPOINTS + ADMIN_ENDPOINTS,
)
def test_privacy_gate_does_not_bypass_authentication(
    monkeypatch,
    endpoint,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    with TestClient(app) as client:

        response = client.get(endpoint)

    assert response.status_code == 401

    assert response.headers["WWW-Authenticate"] == (
        "Bearer"
    )


@pytest.mark.parametrize(
    "endpoint",
    ADMIN_ENDPOINTS,
)
def test_privacy_gate_does_not_bypass_admin_role(
    token_factory,
    monkeypatch,
    endpoint,
):

    monkeypatch.setattr(
        security.settings,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        False,
    )

    token = token_factory(
        roles=[READER_ROLE]
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 403



# ---------------------------------------------------------
# Strict JWT timestamp validation
# ---------------------------------------------------------


@pytest.mark.parametrize(
    "claim_name",
    ["iat", "nbf", "exp"],
)
@pytest.mark.parametrize(
    "invalid_value",
    [
        None,
        True,
        False,
        "",
        "invalid-timestamp",
        [],
        {},
        0,
        -1,
        253402300800,
    ],
)
def test_invalid_timestamp_claim_rejected(
    token_factory,
    claim_name,
    invalid_value,
):

    assert_unauthorized(
        token_factory(
            **{claim_name: invalid_value}
        )
    )


@pytest.mark.parametrize(
    "claim_name",
    ["iat", "nbf", "exp"],
)
@pytest.mark.parametrize(
    "value_type",
    [str, float],
)
def test_coercible_timestamp_rejected(
    token_factory,
    claim_name,
    value_type,
):

    now = int(
        datetime.now(timezone.utc).timestamp()
    )

    timestamp = (
        now + 1800
        if claim_name == "exp"
        else now - 10
    )

    invalid_value = value_type(timestamp)

    assert_unauthorized(
        token_factory(
            **{claim_name: invalid_value}
        )
    )


@pytest.mark.parametrize(
    "invalid_order",
    [
        "expiration_equals_issued_at",
        "expiration_before_issued_at",
        "expiration_equals_not_before",
        "expiration_before_not_before",
    ],
)
def test_invalid_timestamp_order_rejected(
    token_factory,
    invalid_order,
):

    now = int(
        datetime.now(timezone.utc).timestamp()
    )

    timestamps = {
        "iat": now - 20,
        "nbf": now - 20,
        "exp": now + 1800,
    }

    if invalid_order == "expiration_equals_issued_at":

        timestamps["iat"] = now + 10
        timestamps["exp"] = now + 10

    elif invalid_order == "expiration_before_issued_at":

        timestamps["iat"] = now + 20
        timestamps["exp"] = now + 10

    elif invalid_order == "expiration_equals_not_before":

        timestamps["nbf"] = now + 10
        timestamps["exp"] = now + 10

    elif invalid_order == "expiration_before_not_before":

        timestamps["nbf"] = now + 20
        timestamps["exp"] = now + 10

    assert_unauthorized(
        token_factory(**timestamps)
    )


def test_valid_integer_timestamps_accepted(
    token_factory,
):

    now = int(
        datetime.now(timezone.utc).timestamp()
    )

    claims = security.validate_access_token(
        token_factory(
            iat=now - 10,
            nbf=now - 10,
            exp=now + 1800,
        )
    )

    assert type(claims["iat"]) is int
    assert type(claims["nbf"]) is int
    assert type(claims["exp"]) is int


# ---------------------------------------------------------
# API-wide delegated scope authorization
# ---------------------------------------------------------


@pytest.mark.parametrize(
    "endpoint",
    READER_ENDPOINTS
    + ADMIN_ENDPOINTS
    + ["/db-check"],
)
def test_protected_endpoints_reject_incorrect_scope(
    token_factory,
    endpoint,
):

    token = token_factory(
        roles=[ADMIN_ROLE],
        scp="Unapproved.Permission",
    )

    with TestClient(app) as client:

        response = client.get(
            endpoint,
            headers=authorization_headers(token),
        )

    assert response.status_code == 403

    assert response.json()["detail"] == (
        "Required delegated permission missing"
    )

    assert response.headers["WWW-Authenticate"] == (
        'Bearer error="insufficient_scope"'
    )


@pytest.mark.parametrize(
    "role",
    [READER_ROLE, ADMIN_ROLE],
)
def test_graph_health_accepts_multiple_valid_scopes(
    token_factory,
    role,
):

    token = token_factory(
        roles=[role],
        scp=f"another_permission {TEST_SCOPE}",
    )

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/graph/health",
            headers=authorization_headers(token),
        )

    assert response.status_code == 200
