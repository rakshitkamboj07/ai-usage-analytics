from __future__ import annotations

import os
import secrets

from datetime import (
    datetime as _datetime,
    timezone as _timezone,
    timedelta as _delta,
)

from threading import Lock as _Lock

from argon2.exceptions import VerifyMismatchError

from sqlalchemy import (
    select as _select,
    update as _update,
)

from starlette.concurrency import run_in_threadpool

from admin_credentials import (
    admin_credentials as _admins,
    PASSWORD_HASHER as _hasher,
)
import time

from contextlib import asynccontextmanager
from dataclasses import dataclass, field

import uvicorn

from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    Query,
    Request,
    Response,
)

from fastapi.middleware.cors import CORSMiddleware

from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db

from app.schemas.dashboard import (
    DashboardOverview,
    DashboardTrends,
    DepartmentBreakdown,
    DepartmentLicenseBreakdown,
)

from app.schemas.license_history import (
    LicenseHistoryReport,
)

from app.schemas.data_sources import (
    DataSourcesReport,
)

from app.schemas.seat_optimization_history import (
    SeatOptimizationHistoryReport,
)

from app.schemas.report_exports import (
    ReportExportRequest,
    ReportPreviewResponse,
)

from app.services.dashboard import (
    get_dashboard_overview,
    get_dashboard_trends,
    get_department_breakdown,
    get_department_adoption_detail,
    get_department_license_breakdown,
    get_department_license_detail,
)

from app.services.license_history import (
    get_license_history,
)

from app.services.data_sources import (
    get_data_sources,
)

from app.services.seat_optimization_history import (
    get_seat_optimization_history,
)

from app.services.report_data_collection import (
    collect_report_data,
    build_report_preview,
    ReportDataUnavailableError,
    ReportDataValidationError,
)


# ============================================================
# SECTION 01 - Local Preview Configuration
# ============================================================

HOST = "127.0.0.1"

PORT = 8001

SESSION_DURATION_SECONDS = 30 * 60

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

bearer_scheme = HTTPBearer(
    auto_error=False,
)


# ============================================================
# SECTION 02 - Local Preview Session
# ============================================================

@dataclass(frozen=True, slots=True)
class PreviewSession:

    token: str = field(repr=False)

    expires_at: float

    def is_expired(self) -> bool:

        return (
            time.monotonic()
            >= self.expires_at
        )


def create_preview_session() -> PreviewSession:

    return PreviewSession(

        token=secrets.token_urlsafe(48),

        expires_at=(
            time.monotonic()
            + SESSION_DURATION_SECONDS
        ),
    )


# ============================================================
# SECTION 03 - Detailed Department License Approval
# ============================================================

def department_detail_preview_approved() -> bool:

    return (

        settings.ENVIRONMENT == "development"

        and os.environ.get(
            "LOCAL_PREVIEW_DEPARTMENT_DETAIL_APPROVED"
        ) == "true"

        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED
        is True
    )


# ============================================================
# SECTION 04 - Restricted Department Adoption Approval
# ============================================================

def department_adoption_preview_approved() -> bool:

    return (

        settings.ENVIRONMENT == "development"

        and os.environ.get(
            "LOCAL_PREVIEW_DEPARTMENT_ADOPTION_APPROVED"
        ) == "true"

        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED
        is True
    )


# ============================================================
# SECTION 05 - Restricted Report Preview Approval
#
# Separate local development approval.
#
# Does not authorize persistent report generation,
# administrator impersonation or file downloads.
# ============================================================

def report_preview_approved() -> bool:

    return (

        settings.ENVIRONMENT == "development"

        and os.environ.get(
            "LOCAL_PREVIEW_REPORT_EXPORTS_APPROVED"
        ) == "true"

        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is True
    )


# ============================================================
# SECTION 06 - Environment and Privacy Checks
# ============================================================

# Local report generation uses a fresh owner and key for each server session.
# No production role or employee identity is inferred from a preview token.
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import UUID, uuid4
import asyncio
from contextlib import suppress

from app.schemas.report_exports import (
    ReportExportHistory, ReportExportRecord, ReportExportStatus, ReportFormat,
)
from app.services import report_export_history as history
from app.services.report_export_manager import run_report_export, download_report_export
from app.services.report_storage import ReportStorage, ReportUnavailable, StorageError


def generation_approved() -> bool:
    return (
        report_preview_approved()
        and settings.REPORT_EXPORT_ENABLED is True
        and settings.PRIVACY_REPORT_EXPORT_RETENTION_APPROVED is True
        and os.getenv("LOCAL_PREVIEW_REPORT_GENERATION_ENABLED") == "true"
    )


@dataclass(frozen=True)
class LocalExports:
    owner: str
    storage: ReportStorage
    session: PreviewSession
    deadline: datetime
    ready: set[UUID] = field(default_factory=set)


async def expire_local_files(app: FastAPI, session: PreviewSession, folder):
    await asyncio.sleep(max(0, session.expires_at - time.monotonic()))
    app.state.local_exports = None
    await asyncio.to_thread(folder.cleanup)


def check_exports(request: Request, context: LocalExports) -> None:
    if (context.session is not request.app.state.preview_session
            or context.session.is_expired()):
        raise HTTPException(401, "Preview session expired.")
    if not generation_approved() or request.app.state.local_exports is not context:
        raise HTTPException(503, "Local report generation is unavailable.")


@asynccontextmanager
async def lifespan(app: FastAPI):

    if settings.ENVIRONMENT != "development":

        raise RuntimeError(
            "Local preview requires development mode."
        )

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise RuntimeError(
            "Live analytics release is not approved."
        )

    global _grant

    from contextlib import closing

    # Automatic administrator authentication is restricted
    # to approved local Windows development environments.

    if (

        settings.ENVIRONMENT != "development"

        or HOST != "127.0.0.1"

        or os.name != "nt"

        or not admin_overview_preview_approved()

    ):

        raise RuntimeError(
            "Local administrator authentication is unavailable."
        )

    try:

        from keyring.backends.Windows import WinVaultKeyring

        vault = WinVaultKeyring()

        password = vault.get_password(
            "AIUsagePulse.LocalAdmin",
            "admin",
        )

    except Exception:

        raise RuntimeError(
            "Windows administrator credential unavailable."
        ) from None

    if not password:

        raise RuntimeError(
            "Administrator credential setup is required."
        )

    session = create_preview_session()

    app.state.preview_session = session
    app.state.local_exports = None
    folder = None
    cleanup = None
    try:
        try:

            with closing(get_db()) as dependency:

                issued = _authenticate_admin(
                    password,
                    session,
                    next(dependency),
                )

        finally:

            del password

        if generation_approved():
            folder = TemporaryDirectory(prefix="AIUsagePulse-", ignore_cleanup_errors=True)
            directory = Path(folder.name).resolve()
            app.state.local_exports = LocalExports(
                "preview:" + uuid4().hex, ReportStorage(root=directory, key=secrets.token_bytes(32)),
                session, datetime.now(UTC) + timedelta(seconds=max(0, session.expires_at - time.monotonic())),
            )
            cleanup = asyncio.create_task(expire_local_files(app, session, folder))


        print(
            "\nLocal analytics preview is running."
        )

        print(
            "Access is restricted to localhost."
        )

        print(
            "Keep this session token private."
        )

        print(
            "Session validity: 30 minutes."
        )

        print(
            "Detailed department license preview: "
            + (
                "enabled"
                if department_detail_preview_approved()
                else "disabled"
            )
        )

        print(
            "Restricted department adoption preview: "
            + (
                "enabled"
                if department_adoption_preview_approved()
                else "disabled"
            )
        )

        print(
            "Restricted report preview: "
            + (
                "enabled"
                if report_preview_approved()
                else "disabled"
            )
        )

        print(
            "Local report generation: " + (
                "enabled for this session" if app.state.local_exports else "disabled"
            )
        )

        print(
            "Report recommendations: disabled"
        )

        if os.name == "nt":

            with open(
                "CONOUT$",
                "w",
            ) as console_output:

                print(
                    f"Session token: {issued['token']}\n",
                    file=console_output,
                    flush=True,
                )

        else:

            print(
                f"Session token: {issued['token']}\n",
                flush=True,
            )

        del issued

        yield

    finally:

        app.state.preview_session = None

        with _grant_lock:

            if (
                _grant is not None
                and _grant[0] is session
            ):

                previous, _grant = _grant, None

                previous[3].close()
        app.state.local_exports = None
        if cleanup is not None:
            cleanup.cancel()
            with suppress(asyncio.CancelledError):
                await cleanup
        if folder is not None:
            folder.cleanup()


# ============================================================
# SECTION 07 - Separate Local FastAPI Application
# ============================================================

app = FastAPI(

    title="AI Usage Pulse - Local Preview",

    docs_url=None,

    redoc_url=None,

    openapi_url=None,

    lifespan=lifespan,
)


# ============================================================
# SECTION 08 - Local CORS Configuration
#
# POST is permitted for report preview and generation.
# Individual endpoints enforce authorization.
# ============================================================

app.add_middleware(

    CORSMiddleware,

    allow_origins=ALLOWED_ORIGINS,

    allow_credentials=False,

    allow_methods=[
        "GET",
        "POST",
    ],

    allow_headers=[
        "Authorization",
        "Content-Type",
    ],
)


# ============================================================
# SECTION 09 - Response Security Headers
# ============================================================

@app.middleware("http")
async def security_headers(
    request: Request,
    call_next,
):

    response = await call_next(request)

    response.headers[
        "Cache-Control"
    ] = "no-store"

    response.headers[
        "Pragma"
    ] = "no-cache"

    response.headers[
        "X-Content-Type-Options"
    ] = "nosniff"

    response.headers[
        "X-Frame-Options"
    ] = "DENY"

    response.headers[
        "Referrer-Policy"
    ] = "no-referrer"

    return response


# ============================================================
# SECTION 10 - Local Session Authorization
# ============================================================

def require_preview_access(

    request: Request,

    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),

) -> None:

    if settings.ENVIRONMENT != "development":

        raise HTTPException(
            status_code=403,
        )

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise HTTPException(
            status_code=503,
        )

    if request.client is None:

        raise HTTPException(
            status_code=403,
        )

    if request.client.host != HOST:

        raise HTTPException(
            status_code=403,
        )

    if (
        request.headers.get("host")
        != f"{HOST}:{PORT}"
    ):

        raise HTTPException(
            status_code=403,
        )

    origin = request.headers.get(
        "origin"
    )

    if (
        origin is not None
        and origin not in ALLOWED_ORIGINS
    ):

        raise HTTPException(
            status_code=403,
        )

    session = getattr(

        request.app.state,

        "preview_session",

        None,
    )

    if (

        not isinstance(
            session,
            PreviewSession,
        )

        or session.is_expired()

        or credentials is None

        or credentials.scheme.lower() != "bearer"

        or not _valid_preview_bearer(
            request,
            session,
            credentials.credentials,
        )
    ):

        raise HTTPException(

            status_code=401,

            detail=(
                "Invalid, missing or expired "
                "preview session."
            ),

            headers={
                "WWW-Authenticate": "Bearer",
            },
        )


# ============================================================
# SECTION 11 - Restricted Department Adoption Authorization
# ============================================================



# ============================================================
# LOCAL ADMINISTRATOR AUTHENTICATION
# ============================================================

# This implementation is for a single-process local preview.
# A new administrator login supersedes the previous grant.

from app.services.employee_directory_cache import (
    EmployeeDirectoryCache,
)

_grant_lock = _Lock()

_grant = None


# ============================================================
# Administrator Access Validation
# ============================================================

def _valid_preview_bearer(
    request,
    session,
    supplied,
):

    # Every local analytics endpoint requires
    # a verified administrator session.

    if (
        not admin_overview_preview_approved()
        or session.is_expired()
    ):

        return False

    with _grant_lock:

        grant = _grant

        if (

            grant is None

            or grant[0] is not session

            or time.monotonic() >= grant[2]

            or not secrets.compare_digest(
                supplied.encode(),
                grant[1].encode(),
            )

        ):

            return False

        # Preserve administrator-scoped employee caching.

        if request.scope["path"].startswith(
            "/api/v1/cost-centres/departments/"
        ):

            request.state.employee_cache = grant[3]

        # Expose only the verified expiration deadline
        # to the current request.

        request.state.admin_deadline = min(
            grant[2],
            session.expires_at,
        )

    return True


# ============================================================
# Administrator Password Verification
# ============================================================

def _authenticate_admin(
    password,
    session,
    db,
):

    global _grant

    try:

        row = db.execute(

            _select(_admins)

            .where(
                _admins.c.username == "admin"
            )

            .with_for_update()

        ).mappings().one_or_none()

        now = _datetime.now(_timezone.utc)

        if not row or not row["is_active"]:

            raise HTTPException(
                403,
                "Admin sign-in failed.",
            )

        locked = row["locked_until"]

        if locked and locked > now:

            raise HTTPException(
                429,
                "Try again after the lockout.",
            )

        update = _update(_admins).where(
            _admins.c.id == row["id"]
        )

        try:

            _hasher.verify(
                row["password_hash"],
                password,
            )

        except VerifyMismatchError:

            count = (
                0 if locked
                else row["failed_attempts"]
            ) + 1

            db.execute(

                update.values(

                    failed_attempts=count,

                    locked_until=(
                        now + _delta(minutes=15)
                        if count >= 5
                        else None
                    ),
                )
            )

            db.commit()

            raise HTTPException(
                429 if count >= 5 else 403,
                "Admin sign-in failed.",
            ) from None

        db.execute(

            update.values(

                failed_attempts=0,

                locked_until=None,

                last_login_at=now,
            )
        )

        db.commit()

        with _grant_lock:

            deadline = min(
                session.expires_at,
                time.monotonic() + SESSION_DURATION_SECONDS,
            )

            seconds = int(
                deadline - time.monotonic()
            )

            if seconds < 1:

                raise HTTPException(
                    401,
                    "Preview expired.",
                )

            token = secrets.token_urlsafe(48)

            new_cache = EmployeeDirectoryCache(
                min(deadline, session.expires_at)
            )

            # Invalidate the preceding administrator cache.

            if _grant is not None:
                _grant[3].close()

            _grant = (
                session,
                token,
                deadline,
                new_cache,
            )

        return {
            "token": token,
            "expires_in": seconds,
        }

    except HTTPException:

        raise

    except Exception:

        db.rollback()

        raise HTTPException(
            503,
            "Admin verification unavailable.",
        ) from None


# ============================================================
# Administrator Login Endpoint
# ============================================================

@app.post(
    "/api/v1/preview-admin/session",
    dependencies=[
        Depends(require_preview_access)
    ],
)
def preview_admin_session(
    request: Request,
):

    from fastapi.responses import JSONResponse

    seconds = int(
        request.state.admin_deadline
        - time.monotonic()
    )

    if seconds < 1:

        raise HTTPException(
            status_code=401,
            detail="Administrator session expired.",
        )

    return JSONResponse(

        {

            "role": "admin",

            "expires_in": seconds,

        },

        headers={

            "Cache-Control": "private, no-store",

            "Pragma": "no-cache",

        },

    )


# ============================================================
# Administrator Logout Endpoint
# ============================================================

@app.post(
    "/api/v1/preview-admin/logout",
    dependencies=[
        Depends(require_preview_access)
    ],
)
def preview_admin_logout(
    request: Request,
):

    global _grant

    with _grant_lock:

        if _grant and secrets.compare_digest(

            request.headers[
                "authorization"
            ].split()[-1].encode(),

            _grant[1].encode(),
        ):

            _grant[3].close()

            _grant = None

    return {
        "active": False,
    }


def require_department_adoption_preview_access(

    _: None = Depends(
        require_preview_access
    ),

) -> None:

    if not department_adoption_preview_approved():

        raise HTTPException(

            status_code=503,

            detail=(
                "Restricted department adoption "
                "preview is not enabled or approved."
            ),

            headers={
                "Cache-Control": "no-store",
            },
        )


# ============================================================
# SECTION 12 - Restricted Report Preview Authorization
# ============================================================

def require_report_preview_access(

    _: None = Depends(
        require_preview_access
    ),

) -> None:

    if not report_preview_approved():

        raise HTTPException(

            status_code=503,

            detail=(
                "Local report preview is not "
                "enabled or approved."
            ),

            headers={
                "Cache-Control": "no-store",
            },
        )


# ============================================================
# SECTION 13 - Dashboard Overview
# ============================================================

@app.get(

    "/api/v1/dashboard/overview",

    response_model=DashboardOverview,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_overview(

    db: Session = Depends(get_db),

) -> DashboardOverview:

    return get_dashboard_overview(db)


# ============================================================
# SECTION 14 - Dashboard Trends
# ============================================================

@app.get(

    "/api/v1/dashboard/trends",

    response_model=DashboardTrends,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_trends(

    db: Session = Depends(get_db),

) -> DashboardTrends:

    return get_dashboard_trends(db)


# ============================================================
# SECTION 15 - Data Sources and Operational Monitoring
# ============================================================

@app.get(

    "/api/v1/dashboard/data-sources",

    response_model=DataSourcesReport,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_data_sources(

    response: Response,

    db: Session = Depends(get_db),

) -> DataSourcesReport:

    """
    Retrieve approved operational monitoring
    information for the local analytics preview.

    This endpoint performs read-only operations
    and does not trigger synchronization.
    """

    response.headers[
        "Cache-Control"
    ] = "no-store"

    try:

        return get_data_sources(db)

    except PermissionError:

        raise HTTPException(

            status_code=503,

            detail=(
                "Analytics data release "
                "is not available."
            ),

            headers={
                "Cache-Control": "no-store",
            },

        ) from None


# ============================================================
# SECTION 16 - Seat Optimization History
# ============================================================

@app.get(

    "/api/v1/dashboard/seat-optimization/history",

    response_model=SeatOptimizationHistoryReport,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_seat_optimization_history(

    response: Response,

    days: int = Query(
        default=90,
        ge=1,
        le=90,
    ),

    db: Session = Depends(get_db),

) -> SeatOptimizationHistoryReport:

    response.headers[
        "Cache-Control"
    ] = "no-store"

    return get_seat_optimization_history(

        db,

        days=days,
    )


# ============================================================
# SECTION 17 - License Inventory History
# ============================================================

@app.get(

    "/api/v1/dashboard/license-history",

    response_model=LicenseHistoryReport,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_license_history(

    response: Response,

    days: int = Query(
        default=90,
        ge=1,
        le=90,
    ),

    db: Session = Depends(get_db),

) -> LicenseHistoryReport:

    response.headers[
        "Cache-Control"
    ] = "no-store"

    return get_license_history(

        db,

        days=days,
    )


# ============================================================
# SECTION 18 - Protected Department Usage
#
# Always uses the standard privacy-protected
# department analytics service.
# ============================================================

@app.get(

    "/api/v1/dashboard/departments",

    response_model=DepartmentBreakdown,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_departments(

    db: Session = Depends(get_db),

) -> DepartmentBreakdown:

    return get_department_breakdown(db)


# ============================================================
# SECTION 19 - Restricted Department Adoption Preview
#
# Separate endpoint for approved department adoption.
#
# No employee-level records.
# No department prompt metrics.
# No department application activity.
# ============================================================

@app.get(

    "/api/v1/dashboard/department-adoption/detail",

    response_model=DepartmentBreakdown,

    dependencies=[
        Depends(
            require_department_adoption_preview_access
        ),
    ],
)
def dashboard_department_adoption_detail(

    db: Session = Depends(get_db),

) -> DepartmentBreakdown:

    return get_department_adoption_detail(db)


# ============================================================
# SECTION 20 - Department License Preview
# ============================================================

@app.get(

    "/api/v1/dashboard/department-licenses",

    response_model=DepartmentLicenseBreakdown,

    dependencies=[
        Depends(require_preview_access),
    ],
)
def dashboard_department_licenses(

    db: Session = Depends(get_db),

) -> DepartmentLicenseBreakdown:

    if department_detail_preview_approved():

        return get_department_license_detail(db)

    return get_department_license_breakdown(db)


# ============================================================
# SECTION 21 - Restricted Real-Data Report Preview
#
# Reuses the existing report collection service.
#
# No fabricated analytics.
# No additional Microsoft Graph requests.
# No administrator-only report operations.
# No persistent file generation.
# ============================================================

@app.post(

    "/api/v1/report-exports/preview",

    response_model=ReportPreviewResponse,

    dependencies=[
        Depends(
            require_report_preview_access
        ),
    ],
)
def preview_report_export(

    configuration: ReportExportRequest,

    response: Response,

    db: Session = Depends(get_db),

) -> ReportPreviewResponse:

    """
    Build report preview metadata from approved
    analytics already stored in PostgreSQL.

    The local preview session does not grant
    production administrator permissions.
    """

    response.headers[
        "Cache-Control"
    ] = "no-store"

    # --------------------------------------------------------
    # Reject restricted recommendation requests.
    # --------------------------------------------------------

    if configuration.include_recommendations:

        raise HTTPException(

            status_code=403,

            detail=(
                "Recommendations are not available "
                "in the local report preview."
            ),

            headers={
                "Cache-Control": "no-store",
            },
        )

    # --------------------------------------------------------
    # Collect approved real analytics.
    # --------------------------------------------------------

    try:

        report = collect_report_data(

            db,

            configuration=configuration,

            allow_recommendations=False,
        )

        # ----------------------------------------------------
        # Revalidate approval before returning the preview.
        # ----------------------------------------------------

        if not report_preview_approved():

            raise HTTPException(

                status_code=503,

                detail=(
                    "Local report preview is "
                    "no longer approved."
                ),
            )

        # ----------------------------------------------------
        # Return the existing validated preview contract.
        # ----------------------------------------------------

        return build_report_preview(report)

    except (
        ReportDataUnavailableError,
        PermissionError,
    ):

        raise HTTPException(

            status_code=503,

            detail=(
                "Report analytics are unavailable."
            ),

            headers={
                "Cache-Control": "no-store",
            },

        ) from None

    except ReportDataValidationError:

        raise HTTPException(

            status_code=500,

            detail=(
                "Report data validation failed."
            ),

            headers={
                "Cache-Control": "no-store",
            },

        ) from None


# ============================================================
# SECTION 22 - Local report exports
# ============================================================

def export_context(
    request: Request, _: None = Depends(require_report_preview_access)
) -> LocalExports:
    context = getattr(request.app.state, "local_exports", None)
    if context is None:
        raise HTTPException(503, "Local report generation is unavailable.")
    check_exports(request, context)
    return context


def public_record(record: ReportExportRecord, ctx: LocalExports) -> ReportExportRecord:
    expiry = min(ctx.deadline, record.expires_at) if record.expires_at else None
    available = (
        record.status == ReportExportStatus.COMPLETED
        and not record.configuration.include_recommendations
        and expiry is not None and expiry > datetime.now(UTC)
        and record.export_id in ctx.ready
    )
    return record.model_copy(update={"download_available": available, "expires_at": expiry})


@app.post("/api/v1/report-exports/generate", status_code=201,
          response_model=ReportExportRecord)
def local_generate(
    request: Request, configuration: ReportExportRequest,
    ctx: LocalExports = Depends(export_context), db: Session = Depends(get_db),
):
    if configuration.include_recommendations:
        raise HTTPException(403, "Recommendations are unavailable in local preview.")
    try:
        record = run_report_export(
            db, owner_scope=ctx.owner, configuration=configuration,
            storage=ctx.storage, retention=timedelta(seconds=SESSION_DURATION_SECONDS),
            allow_recommendations=False,
        )
        check_exports(request, ctx)
        db.commit()
        if record.status == ReportExportStatus.COMPLETED and record.download_available:
            ctx.ready.add(record.export_id)
        return public_record(record, ctx)
    except HTTPException:
        db.rollback()
        raise
    except PermissionError:
        db.rollback()
        raise HTTPException(403, "Report access denied.") from None
    except Exception:
        db.rollback()
        raise HTTPException(503, "Could not complete the export.") from None


# ============================================================
# SECTION 22A - Clear Local Report Export History
# ============================================================


@app.post(
    "/api/v1/report-exports/history/clear",
    response_model=dict[str, int],
    status_code=200,
    summary="Clear local report export history",
)
def local_clear_history(

    request: Request,

    ctx: LocalExports = Depends(export_context),

    db: Session = Depends(get_db),

):

    """
    Clear report history for the current authorized
    local preview owner.

    Existing report records and storage retention
    policies remain unchanged.
    """

    try:

        # Ownership comes from the trusted preview context.

        count = history.clear_report_export_history(
            db,
            owner_scope=ctx.owner,
        )

        # Revalidate the session before committing.

        check_exports(request, ctx)

        db.commit()

    except HTTPException:

        db.rollback()

        raise

    except PermissionError:

        db.rollback()

        raise HTTPException(
            403,
            "Report access denied.",
        ) from None

    except Exception:

        db.rollback()

        raise HTTPException(
            503,
            "Could not clear report history.",
        ) from None

    return {
        "cleared_count": count,
    }


@app.get("/api/v1/report-exports/history", response_model=ReportExportHistory)
def local_history(
    request: Request,
    page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=50),
    search: str | None = None, status: ReportExportStatus | None = None,
    export_format: ReportFormat | None = None,
    format_filter: ReportFormat | None = Query(None, alias="format"),
    ctx: LocalExports = Depends(export_context), db: Session = Depends(get_db),
):
    if export_format and format_filter and export_format != format_filter:
        raise HTTPException(422, "Conflicting format filters.")
    try:
        data = history.get_report_export_history(
            db, owner_scope=ctx.owner, page=page, page_size=page_size,
            search=search or None, status=status, export_format=export_format or format_filter,
        )
    except ValueError:
        raise HTTPException(422, "Invalid history filters.") from None
    check_exports(request, ctx)
    return data.model_copy(update={
        "records": [public_record(item, ctx) for item in data.records],
    })


@app.get("/api/v1/report-exports/{export_id}", response_model=ReportExportRecord)
def local_status(
    request: Request, export_id: UUID,
    ctx: LocalExports = Depends(export_context), db: Session = Depends(get_db),
):
    try:
        record = history.get_report_export(db, owner_scope=ctx.owner, export_id=export_id)
    except history.ReportExportNotFoundError:
        raise HTTPException(404, "Report unavailable.") from None
    check_exports(request, ctx)
    return public_record(record, ctx)


@app.get("/api/v1/report-exports/{export_id}/download")
def local_download(
    request: Request, export_id: UUID,
    ctx: LocalExports = Depends(export_context), db: Session = Depends(get_db),
):
    try:
        record, content = download_report_export(
            db, owner_scope=ctx.owner, export_id=export_id,
            storage=ctx.storage, allow_recommendations=False,
        )
    except (history.ReportExportNotFoundError, ReportUnavailable, StorageError):
        ctx.ready.discard(export_id)
        raise HTTPException(404, "Report unavailable.") from None
    check_exports(request, ctx)
    extension = record.configuration.format.value
    mime = {
        "pdf": "application/pdf",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "csv": "text/csv",
    }[extension]
    return Response(content=content, headers={
        "Content-Type": mime,
        "Content-Disposition": f'attachment; filename="analytics-report-{export_id.hex}.{extension}"',
        "Cache-Control": "no-store",
    })


# SECTION 23 - Preview routers
# ============================================================


from app.api.v1.copilot_studio import build_copilot_studio_router
from app.api.v1.studio_members import studio_members

# ============================================================
# Recommendations Dashboard - Local Preview
#
# Uses the existing recommendation service and response model.
# Requires an authorized local preview session.
# Report export recommendation permissions remain unchanged.
# ============================================================

from app.api.v1.recommendations import (
    get_recommendations as get_preview_recommendations,
)

from app.schemas.recommendation import (
    RecommendationReport as PreviewRecommendationReport,
)


app.add_api_route(
    "/api/v1/recommendations",
    endpoint=get_preview_recommendations,
    methods=["GET"],
    response_model=PreviewRecommendationReport,
    dependencies=[
        Depends(require_preview_access),
    ],
    tags=["recommendations"],
    name="preview_recommendations",
)



# ============================================================
# Cost Centres Dashboard - Local Preview
#
# Requires a valid local preview session and existing
# department license release approvals.
#
# Employee-level access is independently checked by
# the imported Cost Centres API router.
# ============================================================

from app.api.v1.cost_centres import (
    build_cost_centres_router,
)


def require_cost_centres_preview_access(
    _: None = Depends(require_preview_access),
) -> None:

    if not department_detail_preview_approved():

        raise HTTPException(
            status_code=403,
            detail="Cost Centres preview is unavailable.",
            headers={
                "Cache-Control": "no-store",
            },
        )


app.include_router(
    build_cost_centres_router(
        require_cost_centres_preview_access,
        preview=True,
    ),
    prefix="/api/v1",
)



def require_studio_preview_access(
    _: None = Depends(require_preview_access),
) -> None:
    if not department_detail_preview_approved():
        raise HTTPException(
            status_code=403,
            detail="Studio preview disabled."
        )


app.include_router(
    build_copilot_studio_router(require_studio_preview_access),
    prefix="/api/v1",
)



app.add_api_route(
    "/api/v1/copilot-studio/members",
    endpoint=studio_members,
    methods=["GET"],
    dependencies=[Depends(require_studio_preview_access)],
    tags=["Copilot Studio"],
    name="preview_studio_members",
)


# ============================================================
# Administration Overview - Local Development Preview
#
# Read-only operational monitoring.
#
# Requires:
# - Development environment
# - Valid local preview session
# - Live analytics release approval
# - Explicit administration overview preview approval
#
# This preview does not grant production administrator
# privileges or enable administrative write operations.
# ============================================================

from sqlalchemy.exc import (
    SQLAlchemyError as AdminPreviewDatabaseError,
)

from app.schemas.admin import (
    AdminOverview,
)

from app.services.admin import (
    get_admin_overview,
)


# ============================================================
# Administration Overview Preview Configuration
# ============================================================

def admin_overview_preview_approved() -> bool:

    return (

        settings.ENVIRONMENT == "development"

        and os.environ.get(
            "LOCAL_PREVIEW_ADMIN_OVERVIEW_APPROVED"
        ) == "true"

        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is True

    )


# ============================================================
# Administration Overview Preview Authorization
# ============================================================

def require_admin_overview_preview_access(

    _: None = Depends(
        require_preview_access
    ),

) -> None:

    if not admin_overview_preview_approved():

        raise HTTPException(

            status_code=403,

            detail=(
                "Administration overview preview "
                "is unavailable."
            ),

            headers={

                "Cache-Control": "no-store",

                "Pragma": "no-cache",

            },

        )


# ============================================================
# GitHub Copilot - Local Administrator Preview
# ============================================================

from app.api.v1.github_copilot import (
    build_github_copilot_router,
)


from app.api.v1.github_copilot_users import (
    build_github_copilot_users_router,
)

from app.api.v1.github_copilot_surfaces import (
    build_github_copilot_surfaces_router,
)


from app.api.v1.github_copilot_license_utilization import (
    build_github_copilot_license_utilization_router,
)


app.include_router(

    build_github_copilot_router(
        require_admin_overview_preview_access,
    ),

    prefix="/api/v1",

)


# ============================================================
# GitHub Copilot - Users and Activity
#
# Developer dashboard and individual developer profiles.
# Uses the existing GitHub administrator authorization.
# ============================================================

app.include_router(

    build_github_copilot_users_router(
        require_admin_overview_preview_access,
    ),

    prefix="/api/v1",

)


# GitHub Copilot App and Surface Usage
app.include_router(

    build_github_copilot_surfaces_router(
        require_admin_overview_preview_access,
    ),

    prefix="/api/v1",

)


# ============================================================
# GitHub Copilot - License Utilization
# Existing administrator authorization requirements
# ============================================================

app.include_router(

    build_github_copilot_license_utilization_router(
        require_admin_overview_preview_access,
    ),

    prefix="/api/v1",

)


# Copilot Studio administrator analytics

from app.api.v1.copilot_studio_dashboard import (
    build_copilot_studio_dashboard_router,
)

app.include_router(

    build_copilot_studio_dashboard_router(
        require_admin_overview_preview_access,
    ),

    prefix="/api/v1",

)



# ============================================================
# Administration Overview Preview Endpoint
#
# GET /api/v1/admin/overview
# ============================================================

@app.get(

    "/api/v1/admin/overview",

    response_model=AdminOverview,

    dependencies=[

        Depends(
            require_admin_overview_preview_access
        ),

    ],

    tags=[
        "Administration Preview",
    ],

    summary=(
        "Retrieve the authorized administration "
        "overview development preview"
    ),

)
def preview_admin_overview(

    response: Response,

    db: Session = Depends(get_db),

) -> AdminOverview:

    """
    Retrieve validated operational monitoring information.

    No synchronization operations are initiated.

    No Microsoft Graph requests are performed.

    Existing analytics release approvals remain mandatory.
    """

    response.headers[
        "Cache-Control"
    ] = "no-store"

    response.headers[
        "Pragma"
    ] = "no-cache"

    try:

        return get_admin_overview(
            db
        )

    except PermissionError:

        raise HTTPException(

            status_code=503,

            detail=(
                "Administration analytics "
                "are unavailable."
            ),

            headers={

                "Cache-Control": "no-store",

                "Pragma": "no-cache",

            },

        ) from None

    except (

        AdminPreviewDatabaseError,

        ValueError,

        RuntimeError,

    ):

        raise HTTPException(

            status_code=503,

            detail=(
                "Administration overview is "
                "temporarily unavailable."
            ),

            headers={

                "Cache-Control": "no-store",

                "Pragma": "no-cache",

            },

        ) from None


# ============================================================
# End of Administration Overview Preview
# ============================================================

if __name__ == "__main__":

    uvicorn.run(

        app,

        host=HOST,

        port=PORT,

        reload=False,

        workers=1,

        access_log=False,

        proxy_headers=False,
    )


# ============================================================
# SECURITY AND IMPLEMENTATION NOTES
# ============================================================
#
# - Development environment only.
# - Fixed localhost network binding.
# - Explicit allowed browser origins.
# - Existing session token authorization preserved.
# - Thirty-minute backend session expiration.
# - Existing dashboard endpoints preserved.
# - Existing department privacy controls preserved.
# - Data Sources remains read-only.
# - Seat Optimization history remains read-only.
# - Report preview requires separate approval.
# - Report configuration validated by Pydantic.
# - Existing PostgreSQL analytics services reused.
# - No additional Microsoft Graph API requests.
# - No administrator impersonation.
# - No recommendation export authorization.
# - Only session-scoped report files are available.
# - Database history metadata is committed under a random preview owner.
# - The temporary encryption key is never saved.
