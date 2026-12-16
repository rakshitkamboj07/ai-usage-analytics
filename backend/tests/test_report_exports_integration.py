import base64

from datetime import timedelta
from unittest.mock import Mock
from uuid import uuid4

import pytest

from cryptography.hazmat.primitives.ciphers.aead import (
    AESGCM,
)

from pydantic import SecretStr

from sqlalchemy import select

from app.core.config import settings

from app.models.report_export import ReportExport

from app.schemas.report_exports import (
    ReportExportRequest,
    ReportExportStatus,
)

from app.services import (
    report_export_manager as manager,
)

from app.services.report_export_history import (
    get_report_export,
    get_report_export_history,
    ReportExportNotFoundError,
)

from app.services.report_storage import (
    ReportStorage,
    ReportUnavailable,
)

from tests.test_cost import cost_db


# ============================================================
# SECTION 01 - Test Constants
# ============================================================

OWNER_SCOPE = (
    "11111111-1111-4111-8111-111111111111:"
    "22222222-2222-4222-8222-222222222222"
)

OTHER_OWNER_SCOPE = (
    "11111111-1111-4111-8111-111111111111:"
    "44444444-4444-4444-8444-444444444444"
)

REPORT_CONTENT = (
    b"%PDF-1.4\n"
    b"Synthetic report integration test content\n"
    b"%%EOF"
)

RETENTION = timedelta(hours=24)


# ============================================================
# SECTION 02 - Integration Fixture
# ============================================================

@pytest.fixture
def export_environment(
    cost_db,
    monkeypatch,
    tmp_path,
):

    key = AESGCM.generate_key(
        bit_length=256
    )

    directory = tmp_path / "private-reports"

    controls = {
        "REPORT_EXPORT_ENABLED": True,
        "PRIVACY_LIVE_DATA_RELEASE_APPROVED": True,
        "PRIVACY_REPORT_EXPORT_RETENTION_APPROVED": True,
        "REPORT_EXPORT_STORAGE_DIR": directory,
        "REPORT_EXPORT_RETENTION_HOURS": 24,
        "REPORT_EXPORT_ENCRYPTION_KEY": SecretStr(
            base64.b64encode(key).decode("ascii")
        ),
    }

    for name, value in controls.items():

        monkeypatch.setattr(
            settings,
            name,
            value,
        )

    storage = ReportStorage(
        root=directory,
        key=key,
    )

    configuration = ReportExportRequest(
        template="executive_summary",
        product="all",
        period_code="D90",
        format="pdf",
        include_charts=True,
        include_recommendations=False,
        include_methodology=True,
    )

    generator = Mock(
        return_value=REPORT_CONTENT
    )

    monkeypatch.setattr(
        manager,
        "generate_report",
        generator,
    )

    return (
        cost_db,
        storage,
        configuration,
        generator,
    )


# ============================================================
# SECTION 03 - Export Creation Helper
# ============================================================

def create_export(
    environment,
    owner_scope=OWNER_SCOPE,
    retention=RETENTION,
):

    db, storage, configuration, _ = environment

    record = manager.run_report_export(
        db,
        owner_scope=owner_scope,
        configuration=configuration,
        storage=storage,
        retention=retention,
        allow_recommendations=False,
    )

    db.commit()

    return record


# ============================================================
# SECTION 04 - Export Persistence
# ============================================================

def test_export_is_persisted(
    export_environment,
):

    db, _, _, _ = export_environment

    record = create_export(
        export_environment
    )

    assert (
        record.status
        == ReportExportStatus.COMPLETED
    )

    assert record.file_size_bytes == len(
        REPORT_CONTENT
    )

    row = db.scalar(
        select(ReportExport).where(
            ReportExport.export_id
            == record.export_id
        )
    )

    assert row is not None

    assert row.owner_scope == OWNER_SCOPE

    assert row.status == "completed"


# ============================================================
# SECTION 05 - Encrypted File Persistence
# ============================================================

def test_report_is_encrypted_on_disk(
    export_environment,
):

    _, storage, _, _ = export_environment

    record = create_export(
        export_environment
    )

    path = storage.root / (
        record.export_id.hex + ".enc"
    )

    assert path.is_file()

    encrypted = path.read_bytes()

    assert encrypted != REPORT_CONTENT

    assert REPORT_CONTENT not in encrypted

    assert len(encrypted) == (
        len(REPORT_CONTENT) + 28
    )


# ============================================================
# SECTION 06 - Successful Decryption
# ============================================================

def test_owner_can_download_report(
    export_environment,
):

    db, storage, _, _ = export_environment

    record = create_export(
        export_environment
    )

    downloaded, content = (
        manager.download_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            export_id=record.export_id,
            storage=storage,
            allow_recommendations=False,
        )
    )

    assert downloaded.export_id == (
        record.export_id
    )

    assert downloaded.download_available is True

    assert content == REPORT_CONTENT


# ============================================================
# SECTION 07 - Cross-User Download Protection
# ============================================================

def test_other_owner_cannot_download(
    export_environment,
):

    db, storage, _, _ = export_environment

    record = create_export(
        export_environment
    )

    with pytest.raises(ReportUnavailable):

        manager.download_report_export(
            db,
            owner_scope=OTHER_OWNER_SCOPE,
            export_id=record.export_id,
            storage=storage,
            allow_recommendations=False,
        )


# ============================================================
# SECTION 08 - Cross-User Metadata Protection
# ============================================================

def test_other_owner_cannot_read_metadata(
    export_environment,
):

    db, _, _, _ = export_environment

    record = create_export(
        export_environment
    )

    with pytest.raises(
        ReportExportNotFoundError
    ):

        get_report_export(
            db,
            owner_scope=OTHER_OWNER_SCOPE,
            export_id=record.export_id,
        )


# ============================================================
# SECTION 09 - Owner-Scoped History
# ============================================================

def test_history_is_owner_scoped(
    export_environment,
):

    db, _, _, _ = export_environment

    first = create_export(
        export_environment,
        owner_scope=OWNER_SCOPE,
    )

    second = create_export(
        export_environment,
        owner_scope=OTHER_OWNER_SCOPE,
    )

    history = get_report_export_history(
        db,
        owner_scope=OWNER_SCOPE,
        page=1,
        page_size=10,
    )

    identifiers = {
        record.export_id
        for record in history.records
    }

    assert first.export_id in identifiers

    assert second.export_id not in identifiers

    assert history.total_records == 1


# ============================================================
# SECTION 10 - History Pagination
# ============================================================

def test_history_pagination(
    export_environment,
):

    db, _, _, _ = export_environment

    for _ in range(3):

        create_export(
            export_environment
        )

    first = get_report_export_history(
        db,
        owner_scope=OWNER_SCOPE,
        page=1,
        page_size=2,
    )

    second = get_report_export_history(
        db,
        owner_scope=OWNER_SCOPE,
        page=2,
        page_size=2,
    )

    assert first.total_records == 3

    assert len(first.records) == 2

    assert len(second.records) == 1

    first_ids = {
        record.export_id
        for record in first.records
    }

    second_ids = {
        record.export_id
        for record in second.records
    }

    assert first_ids.isdisjoint(second_ids)


# ============================================================
# SECTION 11 - Missing Export
# ============================================================

def test_missing_export_cannot_be_downloaded(
    export_environment,
):

    db, storage, _, _ = export_environment

    with pytest.raises(ReportUnavailable):

        manager.download_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            export_id=uuid4(),
            storage=storage,
            allow_recommendations=False,
        )


# ============================================================
# SECTION 12 - Encrypted File Tampering
# ============================================================

def test_tampered_report_is_rejected(
    export_environment,
):

    db, storage, _, _ = export_environment

    record = create_export(
        export_environment
    )

    path = storage.root / (
        record.export_id.hex + ".enc"
    )

    encrypted = bytearray(
        path.read_bytes()
    )

    encrypted[-1] ^= 1

    path.write_bytes(encrypted)

    with pytest.raises(ReportUnavailable):

        manager.download_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            export_id=record.export_id,
            storage=storage,
            allow_recommendations=False,
        )


# ============================================================
# SECTION 13 - Incorrect Encryption Key
# ============================================================

def test_incorrect_encryption_key_is_rejected(
    export_environment,
):

    db, storage, _, _ = export_environment

    record = create_export(
        export_environment
    )

    incorrect_storage = ReportStorage(
        root=storage.root,
        key=AESGCM.generate_key(
            bit_length=256
        ),
    )

    with pytest.raises(ReportUnavailable):

        manager.download_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            export_id=record.export_id,
            storage=incorrect_storage,
            allow_recommendations=False,
        )


# ============================================================
# SECTION 14 - Missing Encrypted File
# ============================================================

def test_missing_encrypted_file_is_rejected(
    export_environment,
):

    db, storage, _, _ = export_environment

    record = create_export(
        export_environment
    )

    path = storage.root / (
        record.export_id.hex + ".enc"
    )

    path.unlink()

    with pytest.raises(ReportUnavailable):

        manager.download_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            export_id=record.export_id,
            storage=storage,
            allow_recommendations=False,
        )


# ============================================================
# SECTION 15 - Invalid Retention
# ============================================================

def test_invalid_retention_is_rejected(
    export_environment,
):

    db, storage, configuration, generator = (
        export_environment
    )

    with pytest.raises(ValueError):

        manager.run_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            configuration=configuration,
            storage=storage,
            retention=timedelta(0),
            allow_recommendations=False,
        )

    generator.assert_not_called()


# ============================================================
# SECTION 16 - Unauthorized Recommendations
# ============================================================

def test_unauthorized_recommendations_rejected(
    export_environment,
):

    db, storage, _, generator = (
        export_environment
    )

    configuration = ReportExportRequest(
        template="executive_summary",
        product="all",
        period_code="D90",
        format="pdf",
        include_charts=True,
        include_recommendations=True,
        include_methodology=True,
    )

    with pytest.raises(PermissionError):

        manager.run_report_export(
            db,
            owner_scope=OWNER_SCOPE,
            configuration=configuration,
            storage=storage,
            retention=RETENTION,
            allow_recommendations=False,
        )

    generator.assert_not_called()


# ============================================================
# END OF INTEGRATION TESTS
# ============================================================