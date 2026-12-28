from datetime import timedelta
from uuid import UUID
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
    status,
)

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import require_analytics_admin

from app.db.session import get_db

from app.schemas.report_exports import (
    ReportExportRequest,
    ReportPreviewResponse,
    ReportExportRecord,
    ReportExportHistory,
    ReportExportStatus,
    ReportFormat,
)

from app.services.report_data_collection import (
    collect_report_data,
    build_report_preview,
    ReportDataUnavailableError,
    ReportDataValidationError,
)

from app.services.report_export_manager import (
    run_report_export,
    download_report_export,
)

from app.services.report_export_history import (
    get_report_export,
    get_report_export_history,
    clear_report_export_history,
    ReportExportNotFoundError,
)

from app.services.report_storage import (
    ReportStorage,
    ReportUnavailable,
    StorageError,
)


# ============================================================
# SECTION 01 - Router Configuration
# ============================================================


router = APIRouter(
    prefix="/report-exports",
    tags=["report-exports"],
)


_NO_STORE_HEADERS = {
    "Cache-Control": "no-store",
    "Pragma": "no-cache",
}


_CONTENT_TYPES = {
    "pdf": "application/pdf",
    "xlsx": (
        "application/vnd.openxmlformats-officedocument"
        ".spreadsheetml.sheet"
    ),
    "csv": "text/csv",
}


# ============================================================
# SECTION 02 - Safe HTTP Errors
# ============================================================


def _service_unavailable() -> HTTPException:

    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Report exports are currently unavailable.",
        headers=_NO_STORE_HEADERS,
    )


def _report_not_found() -> HTTPException:

    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Report export is unavailable.",
        headers=_NO_STORE_HEADERS,
    )


def _access_denied() -> HTTPException:

    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Report export access denied.",
        headers=_NO_STORE_HEADERS,
    )


def _internal_error() -> HTTPException:

    return HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="The report operation could not be completed.",
        headers=_NO_STORE_HEADERS,
    )


# ============================================================
# SECTION 03 - Report Export Availability
# ============================================================


def require_report_export_access(
    claims: dict[str, Any] = Depends(
        require_analytics_admin
    ),
) -> dict[str, Any]:

    required_controls = (
        settings.REPORT_EXPORT_ENABLED,
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_REPORT_EXPORT_RETENTION_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):

        raise _service_unavailable()

    return claims


# ============================================================
# SECTION 04 - Trusted Owner Identity
# ============================================================


def _get_owner_scope(
    claims: dict[str, Any],
) -> str:

    tenant_id = claims.get("tid")
    object_id = claims.get("oid")

    if (
        not isinstance(tenant_id, str)
        or not isinstance(object_id, str)
    ):

        raise _access_denied()

    try:

        tenant = UUID(tenant_id)
        owner = UUID(object_id)

        if tenant.int == 0 or owner.int == 0:

            raise ValueError(
                "Invalid authenticated identity."
            )

    except (
        ValueError,
        TypeError,
        AttributeError,
    ):

        raise _access_denied() from None

    # Ownership is derived exclusively from
    # validated backend authentication claims.

    return f"{tenant}:{owner}"


# ============================================================
# SECTION 05 - Recommendation Permissions
# ============================================================


def _allow_recommendations(
    claims: dict[str, Any],
) -> bool:

    roles = claims.get("roles")

    return (
        isinstance(roles, list)
        and settings.AUTH_ADMIN_ROLE in roles
    )


def _validate_recommendation_access(
    configuration: ReportExportRequest,
    claims: dict[str, Any],
) -> None:

    if (
        configuration.include_recommendations
        and not _allow_recommendations(claims)
    ):

        raise _access_denied()


# ============================================================
# SECTION 06 - Private Report Storage
# ============================================================


def _get_report_storage() -> ReportStorage:

    directory = settings.REPORT_EXPORT_STORAGE_DIR

    if directory is None:

        raise _service_unavailable()

    try:

        key = (
            settings.get_report_export_encryption_key()
        )

        return ReportStorage(
            root=directory,
            key=key,
        )

    except (
        ValueError,
        OSError,
        StorageError,
    ):

        raise _service_unavailable() from None


# ============================================================
# SECTION 07 - Report Retention
# ============================================================


def _get_report_retention() -> timedelta:

    hours = settings.REPORT_EXPORT_RETENTION_HOURS

    if (
        type(hours) is not int
        or hours <= 0
    ):

        raise _service_unavailable()

    try:

        return timedelta(hours=hours)

    except (
        ValueError,
        OverflowError,
    ):

        raise _service_unavailable() from None


# ============================================================
# SECTION 08 - Report Preview Endpoint
# ============================================================


@router.post(
    "/preview",
    response_model=ReportPreviewResponse,
)
def preview_report(
    configuration: ReportExportRequest,
    response: Response,
    claims: dict[str, Any] = Depends(
        require_report_export_access
    ),
    db: Session = Depends(get_db),
) -> ReportPreviewResponse:

    response.headers.update(
        _NO_STORE_HEADERS
    )

    _validate_recommendation_access(
        configuration,
        claims,
    )

    try:

        report = collect_report_data(
            db,
            configuration=configuration,
            allow_recommendations=(
                _allow_recommendations(claims)
            ),
        )

        return build_report_preview(report)

    except ReportDataUnavailableError:

        raise _service_unavailable() from None

    except ReportDataValidationError:

        raise _internal_error() from None

    except PermissionError:

        raise _access_denied() from None


# ============================================================
# SECTION 09 - Report Generation Endpoint
# ============================================================


@router.post(
    "/generate",
    response_model=ReportExportRecord,
    status_code=status.HTTP_201_CREATED,
)
def generate_report_export(
    configuration: ReportExportRequest,
    response: Response,
    claims: dict[str, Any] = Depends(
        require_report_export_access
    ),
    db: Session = Depends(get_db),
) -> ReportExportRecord:

    response.headers.update(
        _NO_STORE_HEADERS
    )

    owner_scope = _get_owner_scope(
        claims
    )

    _validate_recommendation_access(
        configuration,
        claims,
    )

    storage = _get_report_storage()

    retention = _get_report_retention()

    try:

        record = run_report_export(
            db,
            owner_scope=owner_scope,
            configuration=configuration,
            storage=storage,
            retention=retention,
            allow_recommendations=(
                _allow_recommendations(claims)
            ),
        )

        # Persist the resulting export lifecycle
        # record, including controlled failures.

        db.commit()

        return record

    except ReportDataUnavailableError:

        db.rollback()

        raise _service_unavailable() from None

    except PermissionError:

        db.rollback()

        raise _access_denied() from None

    except StorageError:

        db.rollback()

        raise _service_unavailable() from None

    except Exception:

        db.rollback()

        raise _internal_error() from None


# ============================================================
# SECTION 10 - Export History Endpoint
# ============================================================


@router.get(
    "/history",
    response_model=ReportExportHistory,
)
def report_export_history(
    response: Response,

    page: int = Query(
        default=1,
        ge=1,
        le=10000,
    ),

    page_size: int = Query(
        default=10,
        ge=1,
        le=100,
    ),

    search: str | None = Query(
        default=None,
        max_length=150,
    ),

    export_status: ReportExportStatus | None = Query(
        default=None,
        alias="status",
    ),

    export_format: ReportFormat | None = Query(
        default=None,
        alias="format",
    ),

    claims: dict[str, Any] = Depends(
        require_report_export_access
    ),

    db: Session = Depends(get_db),

) -> ReportExportHistory:

    response.headers.update(
        _NO_STORE_HEADERS
    )

    owner_scope = _get_owner_scope(
        claims
    )

    try:

        return get_report_export_history(
            db,
            owner_scope=owner_scope,
            page=page,
            page_size=page_size,
            search=search,
            status=export_status,
            export_format=export_format,
        )

    except ValueError:

        raise HTTPException(
            status_code=422,
            detail="Invalid export history parameters.",
            headers=_NO_STORE_HEADERS,
        ) from None


# ============================================================
# SECTION 10A - Clear Report Export History
# ============================================================


@router.post(
    "/history/clear",
    response_model=dict[str, int],
    status_code=status.HTTP_200_OK,
    summary="Clear report export history",
)
def clear_export_history(

    response: Response,

    claims: dict[str, Any] = Depends(
        require_report_export_access
    ),

    db: Session = Depends(get_db),

) -> dict[str, int]:

    """
    Clear visible report history for the authenticated owner.

    Existing export records, storage metadata and retention
    requirements remain unchanged.

    Ownership is derived exclusively from authenticated claims.
    """

    # Prevent caching of the operation response.

    response.headers.update(
        _NO_STORE_HEADERS
    )

    # Resolve the authenticated report owner.

    owner_scope = _get_owner_scope(
        claims
    )

    try:

        cleared_count = clear_report_export_history(
            db,
            owner_scope=owner_scope,
        )

        db.commit()

    except Exception:

        db.rollback()

        raise _internal_error() from None

    return {
        "cleared_count": cleared_count,
    }


# ============================================================
# SECTION 11 - Individual Export Status
# ============================================================


@router.get(
    "/{export_id}",
    response_model=ReportExportRecord,
)
def report_export_status(
    export_id: UUID,
    response: Response,
    claims: dict[str, Any] = Depends(
        require_report_export_access
    ),
    db: Session = Depends(get_db),
) -> ReportExportRecord:

    response.headers.update(
        _NO_STORE_HEADERS
    )

    owner_scope = _get_owner_scope(
        claims
    )

    try:

        return get_report_export(
            db,
            owner_scope=owner_scope,
            export_id=export_id,
        )

    except ReportExportNotFoundError:

        raise _report_not_found() from None


# ============================================================
# SECTION 12 - Authenticated File Download
# ============================================================


@router.get(
    "/{export_id}/download",
    response_class=Response,
)
def download_export(
    export_id: UUID,
    claims: dict[str, Any] = Depends(
        require_report_export_access
    ),
    db: Session = Depends(get_db),
) -> Response:

    owner_scope = _get_owner_scope(
        claims
    )

    storage = _get_report_storage()

    try:

        record, content = download_report_export(
            db,
            owner_scope=owner_scope,
            export_id=export_id,
            storage=storage,
            allow_recommendations=(
                _allow_recommendations(claims)
            ),
        )

    except (
        ReportUnavailable,
        ReportExportNotFoundError,
    ):

        raise _report_not_found() from None

    except ReportDataUnavailableError:

        raise _service_unavailable() from None

    except StorageError:

        raise _service_unavailable() from None

    export_format = record.configuration.format.value

    content_type = _CONTENT_TYPES.get(
        export_format
    )

    if content_type is None:

        raise _internal_error()

    if (
        not isinstance(content, bytes)
        or not content
    ):

        raise _report_not_found()

    # Use a server-generated filename rather than
    # trusting user-supplied filenames or paths.

    filename = (
        f"analytics-report-{export_id.hex}"
        f".{export_format}"
    )

    headers = {
        **_NO_STORE_HEADERS,

        "Content-Disposition": (
            f'attachment; filename="{filename}"'
        ),

        "X-Content-Type-Options": "nosniff",

        "Content-Length": str(
            len(content)
        ),
    }

    return Response(
        content=content,
        media_type=content_type,
        headers=headers,
    )


# ============================================================
# SECURITY AND IMPLEMENTATION NOTES
# ============================================================
#
# - Administrator-only report access initially.
# - Existing Entra ID authentication reused.
# - Explicit report export enablement required.
# - Privacy release approval required.
# - Retention approval required.
# - Owner scope derived from authenticated claims.
# - No frontend-supplied owner identity.
# - Owner-scoped export history.
# - Server-side pagination and filtering.
# - Existing encrypted storage service reused.
# - Download permissions revalidated.
# - Expired reports rejected by storage services.
# - No public download URLs.
# - No internal storage paths exposed.
# - No hardcoded encryption credentials.
# - No hardcoded retention duration.
# - Sensitive responses marked no-store.
# - Database transactions explicitly managed.
#
# ============================================================