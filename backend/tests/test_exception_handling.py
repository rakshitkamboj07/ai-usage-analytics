
import re

import pytest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.main import app


SECRET_MARKER = "SYNTHETIC_SECRET_MUST_NOT_LEAK"


@pytest.fixture
def client():

    original_routes = list(app.router.routes)

    @app.get("/__test__/unexpected-error")
    def unexpected_error():
        raise RuntimeError(SECRET_MARKER)

    @app.get("/__test__/database-error")
    def database_error():
        raise SQLAlchemyError(SECRET_MARKER)

    @app.get("/__test__/validation")
    def validation_error(value: int):
        return {"value": value}

    try:

        with TestClient(
            app,
            raise_server_exceptions=True,
        ) as test_client:

            yield test_client

    finally:

        app.router.routes[:] = original_routes


def assert_security_headers(response):

    assert response.headers[
        "X-Content-Type-Options"
    ] == "nosniff"

    assert response.headers[
        "X-Frame-Options"
    ] == "DENY"

    assert response.headers[
        "Referrer-Policy"
    ] == "no-referrer"

    assert response.headers[
        "Cache-Control"
    ] == "no-store"

    assert response.headers[
        "Permissions-Policy"
    ] == (
        "camera=(), microphone=(), geolocation=()"
    )

    assert "default-src 'none'" in (
        response.headers["Content-Security-Policy"]
    )

    assert re.fullmatch(
        r"[0-9a-f]{32}",
        response.headers["X-Request-ID"],
    )


def test_unexpected_exception_sanitized(
    client,
    caplog,
):

    response = client.get(
        "/__test__/unexpected-error"
    )

    assert response.status_code == 500

    assert response.json() == {
        "detail": "Internal server error.",
        "request_id": response.headers["X-Request-ID"],
    }

    assert SECRET_MARKER not in response.text
    assert SECRET_MARKER not in caplog.text

    assert "Unhandled application error" in caplog.text

    assert response.headers["X-Request-ID"] in caplog.text

    assert_security_headers(response)


def test_database_exception_sanitized(
    client,
    caplog,
):

    response = client.get(
        "/__test__/database-error"
    )

    assert response.status_code == 503

    assert response.json() == {
        "detail": "Database unavailable.",
        "request_id": response.headers["X-Request-ID"],
    }

    assert SECRET_MARKER not in response.text
    assert SECRET_MARKER not in caplog.text

    assert "Database operation failed" in caplog.text

    assert response.headers["X-Request-ID"] in caplog.text

    assert_security_headers(response)


def test_validation_error_sanitized(
    client,
    caplog,
):

    response = client.get(
        "/__test__/validation",
        params={"value": SECRET_MARKER},
    )

    assert response.status_code == 422

    assert response.json() == {
        "detail": "Request validation failed."
    }

    assert SECRET_MARKER not in response.text
    assert SECRET_MARKER not in caplog.text

    assert_security_headers(response)


def test_missing_required_parameter(client):

    response = client.get(
        "/__test__/validation"
    )

    assert response.status_code == 422

    assert response.json() == {
        "detail": "Request validation failed."
    }

    assert_security_headers(response)


def test_valid_request_preserved(client):

    response = client.get(
        "/__test__/validation",
        params={"value": 10},
    )

    assert response.status_code == 200

    assert response.json() == {
        "value": 10
    }

    assert_security_headers(response)


def test_request_ids_are_unique(client):

    first = client.get("/health")
    second = client.get("/health")

    assert first.status_code == 200
    assert second.status_code == 200

    assert first.headers["X-Request-ID"] != (
        second.headers["X-Request-ID"]
    )


def test_client_request_id_not_trusted(client):

    response = client.get(
        "/health",
        headers={
            "X-Request-ID": SECRET_MARKER,
        },
    )

    assert response.status_code == 200

    assert response.headers["X-Request-ID"] != (
        SECRET_MARKER
    )

    assert_security_headers(response)


@pytest.mark.parametrize(
    "path,expected_status",
    [
        ("/", 200),
        ("/health", 200),
        ("/api/v1/health", 200),
        ("/__test__/nonexistent", 404),
        ("/__test__/unexpected-error", 500),
        ("/__test__/database-error", 503),
        ("/__test__/validation", 422),
    ],
)
def test_security_headers_on_responses(
    client,
    path,
    expected_status,
):

    response = client.get(path)

    assert response.status_code == expected_status

    assert_security_headers(response)


@pytest.mark.parametrize(
    "path",
    [
        "/db-check",
        "/api/v1/dashboard/overview",
        "/api/v1/cost/overview",
    ],
)
def test_authentication_errors_preserved(
    client,
    path,
):

    response = client.get(path)

    assert response.status_code == 401

    assert response.headers[
        "WWW-Authenticate"
    ] == "Bearer"

    assert_security_headers(response)


@pytest.mark.parametrize(
    "path,expected_status",
    [
        ("/health", 200),
        ("/__test__/unexpected-error", 500),
        ("/__test__/database-error", 503),
        ("/__test__/validation", 422),
    ],
)
def test_cors_on_application_responses(
    client,
    path,
    expected_status,
):

    response = client.get(
        path,
        headers={
            "Origin": "http://localhost:5173",
        },
    )

    assert response.status_code == expected_status

    assert response.headers[
        "Access-Control-Allow-Origin"
    ] == "http://localhost:5173"

    assert "x-request-id" in response.headers[
        "Access-Control-Expose-Headers"
    ].lower()

    assert_security_headers(response)


def test_untrusted_cors_origin_rejected(client):

    response = client.get(
        "/health",
        headers={
            "Origin": "https://untrusted.example",
        },
    )

    assert response.status_code == 200

    assert "Access-Control-Allow-Origin" not in (
        response.headers
    )

    assert_security_headers(response)


def test_cors_preflight_security_headers(client):

    response = client.options(
        "/api/v1/dashboard/overview",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": (
                "Authorization"
            ),
        },
    )

    assert response.status_code == 200

    assert response.headers[
        "Access-Control-Allow-Origin"
    ] == "http://localhost:5173"

    assert_security_headers(response)


def test_untrusted_cors_preflight_rejected(client):

    response = client.options(
        "/api/v1/dashboard/overview",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 400

    assert "Access-Control-Allow-Origin" not in (
        response.headers
    )

    assert_security_headers(response)


def test_method_not_allowed_preserved(client):

    response = client.post("/health")

    assert response.status_code == 405

    assert "GET" in response.headers["Allow"]

    assert_security_headers(response)


def test_debug_mode_disabled():

    assert isinstance(app, FastAPI)

    assert app.debug is False
