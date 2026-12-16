"""Caller verifies access, supplies trusted owner scope and owns the transaction."""

from datetime import timedelta
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.report_export import ReportExport
from app.schemas.report_exports import (
    ReportExportErrorCode as Code,
    ReportExportRecord,
    ReportExportRequest,
    ReportExportStatus,
)
from app.services import report_export_history as history
from app.services.report_data_collection import (
    ReportDataUnavailableError,
    ReportDataValidationError,
)
from app.services.report_generation import (
    ReportGenerationError,
    generate_report,
)
from app.services.report_storage import (
    ReportStorage,
    ReportUnavailable,
    StorageError,
)


# ============================================================
# SECTION 01 - Privacy Release Validation
# ============================================================


def _require_release() -> None:

    if settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is not True:

        raise ReportDataUnavailableError(
            "Analytics release unavailable."
        )


# ============================================================
# SECTION 02 - Owner-Scoped Database Retrieval
# ============================================================


def _owned_row(
    db: Session,
    owner_scope: str,
    export_id: UUID,
) -> ReportExport:

    row = db.scalar(
        select(ReportExport)
        .where(
            ReportExport.owner_scope == owner_scope,
            ReportExport.export_id == export_id,
        )
        .execution_options(
            populate_existing=True
        )
    )

    if row is None:

        raise ReportUnavailable()

    return row


# ============================================================
# SECTION 03 - Report Export Execution
# ============================================================


def run_report_export(
    db: Session,
    *,
    owner_scope: str,
    configuration: ReportExportRequest,
    storage: ReportStorage,
    retention: timedelta,
    allow_recommendations: bool = False,
) -> ReportExportRecord:

    _require_release()

    # --------------------------------------------------------
    # Validate retention configuration
    # --------------------------------------------------------

    if (
        not isinstance(retention, timedelta)
        or retention <= timedelta(0)
    ):

        raise ValueError(
            "Positive retention required."
        )

    # --------------------------------------------------------
    # Revalidate report configuration
    # --------------------------------------------------------

    request = ReportExportRequest.model_validate(
        configuration.model_dump()
    )

    if (
        request.include_recommendations
        and allow_recommendations is not True
    ):

        raise PermissionError(
            "Recommendation export access required."
        )

    # --------------------------------------------------------
    # Create processing record
    # --------------------------------------------------------

    pending = history.create_report_export(
        db,
        owner_scope=owner_scope,
        configuration=request,
    )

    export_id = pending.export_id

    try:

        with db.begin_nested():

            # ------------------------------------------------
            # Generate report content
            # ------------------------------------------------

            content = generate_report(
                db,
                configuration=request,
                allow_recommendations=(
                    allow_recommendations is True
                ),
            )

            # ------------------------------------------------
            # Recheck privacy release
            # ------------------------------------------------

            _require_release()

            # ------------------------------------------------
            # Retrieve private export metadata
            # ------------------------------------------------

            row = _owned_row(
                db,
                owner_scope,
                export_id,
            )

            # ------------------------------------------------
            # Encrypt and save generated report
            # ------------------------------------------------

            size = storage.save(
                row,
                owner_scope=owner_scope,
                content=content,
            )

            if size != len(content):

                raise StorageError(
                    "Incorrect stored size."
                )

            # ------------------------------------------------
            # Complete export metadata
            # ------------------------------------------------

            result = history.complete_report_export(
                db,
                owner_scope=owner_scope,
                export_id=export_id,
                file_size_bytes=size,
                retention=retention,
            )

            if result.expires_at is None:

                raise StorageError(
                    "Missing expiration."
                )

            return result.model_copy(
                update={
                    "download_available": True,
                }
            )

    # --------------------------------------------------------
    # Controlled failure handling
    # --------------------------------------------------------

    except ReportDataUnavailableError:

        code = Code.DATA_UNAVAILABLE

    except (
        ReportDataValidationError,
        ValidationError,
    ):

        code = Code.DATA_VALIDATION_ERROR

    except ReportGenerationError:

        code = Code.GENERATION_ERROR

    except TimeoutError:

        code = Code.EXPORT_TIMEOUT

    except StorageError:

        code = Code.STORAGE_ERROR

    # --------------------------------------------------------
    # Record failed report execution
    # --------------------------------------------------------

    return history.fail_report_export(
        db,
        owner_scope=owner_scope,
        export_id=export_id,
        error_code=code,
    )


# ============================================================
# SECTION 04 - Authorized Report Download
# ============================================================


def download_report_export(
    db: Session,
    *,
    owner_scope: str,
    export_id: UUID,
    storage: ReportStorage,
    allow_recommendations: bool = False,
) -> tuple[ReportExportRecord, bytes]:

    _require_release()

    # --------------------------------------------------------
    # Retrieve owner-scoped export history
    # --------------------------------------------------------

    try:

        record = history.get_report_export(
            db,
            owner_scope=owner_scope,
            export_id=export_id,
        )

    except history.ReportExportNotFoundError:

        raise ReportUnavailable() from None

    # --------------------------------------------------------
    # Validate export lifecycle
    # --------------------------------------------------------

    if (
        record.status != ReportExportStatus.COMPLETED
        or not record.expires_at
    ):

        raise ReportUnavailable()

    # --------------------------------------------------------
    # Revalidate recommendation permissions
    # --------------------------------------------------------

    if (
        record.configuration.include_recommendations
        and allow_recommendations is not True
    ):

        raise ReportUnavailable()

    # --------------------------------------------------------
    # Retrieve private storage metadata
    # --------------------------------------------------------

    row = _owned_row(
        db,
        owner_scope,
        export_id,
    )

    # --------------------------------------------------------
    # Read and decrypt report
    # --------------------------------------------------------

    content = storage.read(
        row,
        owner_scope=owner_scope,
    )

    return (
        record.model_copy(
            update={
                "download_available": True,
            }
        ),
        content,
    )


# ============================================================
# TRANSACTION AND SECURITY NOTES
# ============================================================
#
# - The caller manages database commits and rollbacks.
# - Owner scopes must originate from trusted backend identity.
# - Export identifiers alone cannot authorize downloads.
# - Analytics release approval is checked during execution.
# - Recommendations require explicit authorization.
# - File storage remains private and encrypted.
# - Public responses exclude internal file paths.
# - Expiration is checked by the history and storage services.
# - Controlled failures use approved error codes.
# - Unexpected database errors propagate to the caller.
# - Physical file cleanup is handled separately.
# - No individual employee information is collected here.
#
# ============================================================