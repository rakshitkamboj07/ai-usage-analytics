from datetime import timedelta
from unittest.mock import Mock
from uuid import UUID

import base64

import pytest

from fastapi.testclient import TestClient

from app.main import app

from app.core.config import settings
from app.core.security import get_current_claims

from app.db.session import get_db

from app.api.v1 import report_exports as report_api

from app.schemas.report_exports import (
    ReportExportRequest,
)

from app.services.report_storage import (
    ReportStorage,
    ReportUnavailable,
)

from app.services.report_export_history import (
    ReportExportNotFoundError,
)


# ============================================================
# SECTION 01 - Test Constants
# ============================================================

BASE_PATH = "/api/v1/report-exports"

TENANT_ID = "11111111-1111-4111-8111-111111111111"

OWNER_ID = "22222222-2222-4222-8222-222222222222"

OTHER_OWNER_ID = "44444444-4444-4444-8444-444444444444"

EXPORT_ID = UUID(
    "33333333-3333-4333-8333-333333333333"
)

OWNER_SCOPE = f"{TENANT_ID}:{OWNER_ID}"

OTHER_OWNER_SCOPE = f"{TENANT_ID}:{OTHER_OWNER_ID}"

VALID_CONFIGURATION = {
    "template": "executive_summary",
    "product": "all",
    "period_code": "D90",
    "format": "pdf",
    "include_charts": True,
    "include_recommendations": False,
    "include_methodology": True,
}


# ============================================================
# SECTION 02 - Isolated Functional Test Environment
# ============================================================

@pytest.fixture
def functional_environment(monkeypatch, tmp_path):

    from pydantic import SecretStr
    from cryptography.hazmat.primitives.ciphers.aead import (
        AESGCM,
    )

    previous_overrides = dict(
        app.dependency_overrides
    )

    controls = {
        "REPORT_EXPORT_ENABLED": True,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED": True,
        "PRIVACY_REPORT_EXPORT_RETENTION_APPROVED": True,
        "AUTH_READER_ROLE": "Analytics.Reader",
        "AUTH_ADMIN_ROLE": "Analytics.Admin",
        "REPORT_EXPORT_RETENTION_HOURS": 24,
        "REPORT_EXPORT_STORAGE_DIR": (
            tmp_path / "private-reports"
        ),
        "REPORT_EXPORT_ENCRYPTION_KEY": SecretStr(
            base64.b64encode(
                AESGCM.generate_key(bit_length=256)
            ).decode("ascii")
        ),
    }

    for name, value in controls.items():

        monkeypatch.setattr(
            settings,
            name,
            value,
        )

    db = Mock()

    identity = {
        "tid": TENANT_ID,
        "oid": OWNER_ID,
        "roles": ["Analytics.Admin"],
    }

    def override_claims():

        return dict(identity)

    def override_db():

        yield db

    app.dependency_overrides[
        get_current_claims
    ] = override_claims

    app.dependency_overrides[
        get_db
    ] = override_db

    try:

        with TestClient(app) as client:

            yield client, db, identity

    finally:

        app.dependency_overrides.clear()

        app.dependency_overrides.update(
            previous_overrides
        )


# ============================================================
# SECTION 03 - Request Validation
# ============================================================

@pytest.mark.parametrize(
    "endpoint",
    ["preview", "generate"],
)
@pytest.mark.parametrize(
    "changes",
    [
        {"template": "invalid_template"},
        {"format": "invalid_format"},
        {"product": "invalid_product"},
        {"period_code": "invalid_period"},
        {"format": "csv"},
    ],
)
def test_invalid_report_configuration(
    functional_environment,
    monkeypatch,
    endpoint,
    changes,
):

    client, db, _ = functional_environment

    collect = Mock()
    generate = Mock()

    monkeypatch.setattr(
        report_api,
        "collect_report_data",
        collect,
    )

    monkeypatch.setattr(
        report_api,
        "run_report_export",
        generate,
    )

    configuration = {
        **VALID_CONFIGURATION,
        **changes,
    }

    response = client.post(
        f"{BASE_PATH}/{endpoint}",
        json=configuration,
    )

    assert response.status_code == 422

    collect.assert_not_called()
    generate.assert_not_called()
    db.commit.assert_not_called()


# ============================================================
# SECTION 04 - Invalid Export Identifiers
# ============================================================

@pytest.mark.parametrize(
    "suffix",
    ["", "/download"],
)
def test_invalid_export_identifier(
    functional_environment,
    suffix,
):

    client, _, _ = functional_environment

    response = client.get(
        f"{BASE_PATH}/invalid-uuid{suffix}"
    )

    assert response.status_code == 422


# ============================================================
# SECTION 05 - Invalid History Pagination
# ============================================================

@pytest.mark.parametrize(
    "params",
    [
        {"page": 0},
        {"page": -1},
        {"page_size": 0},
        {"page_size": 101},
        {"status": "invalid"},
        {"format": "invalid"},
    ],
)
def test_invalid_history_parameters(
    functional_environment,
    monkeypatch,
    params,
):

    client, _, _ = functional_environment

    history = Mock()

    monkeypatch.setattr(
        report_api,
        "get_report_export_history",
        history,
    )

    response = client.get(
        f"{BASE_PATH}/history",
        params=params,
    )

    assert response.status_code == 422

    history.assert_not_called()


# ============================================================
# SECTION 06 - Trusted Owner Identity
# ============================================================

def test_owner_scope_derived_from_claims():

    claims = {
        "tid": TENANT_ID,
        "oid": OWNER_ID,
        "roles": ["Analytics.Admin"],
    }

    assert (
        report_api._get_owner_scope(claims)
        == OWNER_SCOPE
    )


def test_different_users_have_different_owner_scopes():

    first = {
        "tid": TENANT_ID,
        "oid": OWNER_ID,
    }

    second = {
        "tid": TENANT_ID,
        "oid": OTHER_OWNER_ID,
    }

    assert (
        report_api._get_owner_scope(first)
        != report_api._get_owner_scope(second)
    )


@pytest.mark.parametrize(
    "claims",
    [
        {},
        {"tid": TENANT_ID},
        {"oid": OWNER_ID},
        {"tid": "invalid", "oid": OWNER_ID},
        {"tid": TENANT_ID, "oid": "invalid"},
    ],
)
def test_invalid_owner_identity_rejected(claims):

    from fastapi import HTTPException

    with pytest.raises(HTTPException) as error:

        report_api._get_owner_scope(claims)

    assert error.value.status_code == 403


# ============================================================
# SECTION 07 - Owner Scope Propagation
# ============================================================

@pytest.mark.parametrize(
    "owner_id",
    [OWNER_ID, OTHER_OWNER_ID],
)
def test_export_status_uses_authenticated_owner(
    functional_environment,
    monkeypatch,
    owner_id,
):

    client, db, identity = functional_environment

    identity["oid"] = owner_id

    service = Mock(
        side_effect=ReportExportNotFoundError(
            "Unavailable"
        )
    )

    monkeypatch.setattr(
        report_api,
        "get_report_export",
        service,
    )

    response = client.get(
        f"{BASE_PATH}/{EXPORT_ID}"
    )

    assert response.status_code == 404

    service.assert_called_once_with(
        db,
        owner_scope=f"{TENANT_ID}:{owner_id}",
        export_id=EXPORT_ID,
    )


# ============================================================
# SECTION 08 - Missing or Inaccessible Downloads
# ============================================================

@pytest.mark.parametrize(
    "owner_id",
    [OWNER_ID, OTHER_OWNER_ID],
)
def test_unavailable_download_returns_404(
    functional_environment,
    monkeypatch,
    owner_id,
):

    client, db, identity = functional_environment

    identity["oid"] = owner_id

    service = Mock(
        side_effect=ReportUnavailable()
    )

    monkeypatch.setattr(
        report_api,
        "download_report_export",
        service,
    )

    response = client.get(
        f"{BASE_PATH}/{EXPORT_ID}/download"
    )

    assert response.status_code == 404

    assert (
        response.headers["cache-control"]
        == "no-store"
    )

    service.assert_called_once()

    arguments = service.call_args.kwargs

    assert arguments["owner_scope"] == (
        f"{TENANT_ID}:{owner_id}"
    )

    assert arguments["export_id"] == EXPORT_ID

    assert isinstance(
        arguments["storage"],
        ReportStorage,
    )


# ============================================================
# SECTION 09 - Successful Download Responses
# ============================================================

@pytest.mark.parametrize(
    "template,product,export_format,content_type",
    [
        (
            "executive_summary",
            "all",
            "pdf",
            "application/pdf",
        ),
        (
            "executive_summary",
            "all",
            "xlsx",
            "application/vnd.openxmlformats-officedocument"
            ".spreadsheetml.sheet",
        ),
        (
            "copilot_adoption",
            "paid_copilot",
            "csv",
            "text/csv",
        ),
    ],
)
def test_successful_download_response(
    functional_environment,
    monkeypatch,
    template,
    product,
    export_format,
    content_type,
):

    client, db, _ = functional_environment

    configuration = ReportExportRequest.model_validate({
        **VALID_CONFIGURATION,
        "template": template,
        "product": product,
        "format": export_format,
        "include_charts": False,
        "include_recommendations": False,
        "include_methodology": False,
    })

    record = Mock()

    record.configuration = configuration

    # Synthetic bytes used only to verify HTTP delivery.
    # Actual file generation is tested separately.

    content = b"synthetic-report-content"

    service = Mock(
        return_value=(record, content)
    )

    monkeypatch.setattr(
        report_api,
        "download_report_export",
        service,
    )

    response = client.get(
        f"{BASE_PATH}/{EXPORT_ID}/download"
    )

    assert response.status_code == 200

    assert response.content == content

    assert response.headers[
        "content-type"
    ].startswith(content_type)

    assert response.headers[
        "cache-control"
    ] == "no-store"

    assert response.headers[
        "x-content-type-options"
    ] == "nosniff"

    assert response.headers[
        "content-length"
    ] == str(len(content))

    assert response.headers[
        "content-disposition"
    ] == (
        f'attachment; filename="analytics-report-'
        f'{EXPORT_ID.hex}.{export_format}"'
    )

    service.assert_called_once()

    assert (
        service.call_args.kwargs["owner_scope"]
        == OWNER_SCOPE
    )


# ============================================================
# SECTION 10 - Generation Permission Failure
# ============================================================

def test_generation_permission_failure_rolls_back(
    functional_environment,
    monkeypatch,
):

    client, db, _ = functional_environment

    service = Mock(
        side_effect=PermissionError()
    )

    monkeypatch.setattr(
        report_api,
        "run_report_export",
        service,
    )

    response = client.post(
        f"{BASE_PATH}/generate",
        json=VALID_CONFIGURATION,
    )

    assert response.status_code == 403

    db.rollback.assert_called_once()

    db.commit.assert_not_called()

    assert (
        service.call_args.kwargs["owner_scope"]
        == OWNER_SCOPE
    )


# ============================================================
# SECTION 11 - Unexpected Generation Failure
# ============================================================

def test_generation_failure_returns_safe_error(
    functional_environment,
    monkeypatch,
):

    client, db, _ = functional_environment

    service = Mock(
        side_effect=RuntimeError(
            "private-internal-error-details"
        )
    )

    monkeypatch.setattr(
        report_api,
        "run_report_export",
        service,
    )

    response = client.post(
        f"{BASE_PATH}/generate",
        json=VALID_CONFIGURATION,
    )

    assert response.status_code == 500

    assert (
        "private-internal-error-details"
        not in response.text
    )

    db.rollback.assert_called_once()

    db.commit.assert_not_called()


# ============================================================
# SECTION 12 - Storage Configuration
# ============================================================

def test_private_storage_initialization(
    functional_environment,
):

    storage = report_api._get_report_storage()

    assert isinstance(
        storage,
        ReportStorage,
    )

    assert storage.root.is_dir()

    assert storage.root == (
        settings.REPORT_EXPORT_STORAGE_DIR.resolve()
    )


def test_report_retention_configuration(
    functional_environment,
):

    assert (
        report_api._get_report_retention()
        == timedelta(hours=24)
    )


# ============================================================
# SECTION 13 - Approval Revocation
# ============================================================

@pytest.mark.parametrize(
    "control",
    [
        "REPORT_EXPORT_ENABLED",
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED",
        "PRIVACY_REPORT_EXPORT_RETENTION_APPROVED",
    ],
)
def test_revoked_approval_blocks_download(
    functional_environment,
    monkeypatch,
    control,
):

    client, _, _ = functional_environment

    service = Mock()

    monkeypatch.setattr(
        report_api,
        "download_report_export",
        service,
    )

    monkeypatch.setattr(
        settings,
        control,
        False,
    )

    response = client.get(
        f"{BASE_PATH}/{EXPORT_ID}/download"
    )

    assert response.status_code == 503

    service.assert_not_called()


# ============================================================
# TEST IMPLEMENTATION NOTES
# ============================================================
#
# - Isolated API contract tests.
# - Synthetic authenticated administrator identity.
# - Request validation.
# - Trusted owner scope propagation.
# - Safe unavailable-report responses.
# - Download content types and headers.
# - Transaction rollback verification.
# - Safe internal error responses.
# - Private temporary storage initialization.
# - Random test-only AES-256 encryption key.
# - Test-only retention duration.
# - Approval revocation enforcement.
# - No production database access.
# - No live Microsoft Graph calls.
# - No permanent application configuration changes.
#
# ============================================================