
import os
import secrets
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass, field

import uvicorn

from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    Request,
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

from app.services.dashboard import (
    get_dashboard_overview,
    get_dashboard_trends,
    get_department_breakdown,
    get_department_adoption_detail,
    get_department_license_breakdown,
    get_department_license_detail,
)

from fastapi import Query, Response
from app.schemas.license_history import LicenseHistoryReport
from app.services.license_history import get_license_history


# ==========================================
# Local preview configuration
# ==========================================

HOST = "127.0.0.1"
PORT = 8001

SESSION_DURATION_SECONDS = 30 * 60

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

bearer_scheme = HTTPBearer(auto_error=False)


# ==========================================
# Local preview session
# ==========================================

@dataclass(frozen=True, slots=True)
class PreviewSession:

    token: str = field(repr=False)
    expires_at: float

    def is_expired(self) -> bool:

        return time.monotonic() >= self.expires_at


def create_preview_session() -> PreviewSession:

    return PreviewSession(
        token=secrets.token_urlsafe(48),
        expires_at=(
            time.monotonic()
            + SESSION_DURATION_SECONDS
        ),
    )


# ==========================================
# Environment and privacy checks
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    if settings.ENVIRONMENT != "development":
        raise RuntimeError(
            "Local preview requires development mode."
        )

    if settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is not True:
        raise RuntimeError(
            "Live analytics release is not approved."
        )

    session = create_preview_session()

    app.state.preview_session = session

    try:

        print("\nLocal analytics preview is running.")
        print("Access is restricted to localhost.")
        print("Keep this session token private.")
        print("Session validity: 30 minutes.")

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

        print(f"Session token: {session.token}\n")

        yield

    finally:

        app.state.preview_session = None


# ==========================================
# Separate local application
# ==========================================

app = FastAPI(
    title="AI Usage Pulse - Local Preview",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["Authorization"],
)


# ==========================================
# Response security
# ==========================================

@app.middleware("http")
async def security_headers(
    request: Request,
    call_next,
):

    response = await call_next(request)

    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"

    return response


# ==========================================
# Local session authorization
# ==========================================

def require_preview_access(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
) -> None:

    if settings.ENVIRONMENT != "development":
        raise HTTPException(status_code=403)

    if settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is not True:
        raise HTTPException(status_code=503)

    if request.client is None:
        raise HTTPException(status_code=403)

    if request.client.host != HOST:
        raise HTTPException(status_code=403)

    if request.headers.get("host") != f"{HOST}:{PORT}":
        raise HTTPException(status_code=403)

    origin = request.headers.get("origin")

    if origin is not None and origin not in ALLOWED_ORIGINS:
        raise HTTPException(status_code=403)

    session = getattr(
        request.app.state,
        "preview_session",
        None,
    )

    if (
        not isinstance(session, PreviewSession)
        or session.is_expired()
        or credentials is None
        or not secrets.compare_digest(
            credentials.credentials.encode("utf-8"),
            session.token.encode("utf-8"),
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid, missing or expired preview session.",
            headers={
                "WWW-Authenticate": "Bearer",
            },
        )


# ==========================================
# Detailed inventory preview approval
# ==========================================

def department_detail_preview_approved() -> bool:

    return (
        settings.ENVIRONMENT == "development"
        and os.environ.get(
            "LOCAL_PREVIEW_DEPARTMENT_DETAIL_APPROVED"
        ) == "true"
        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is True
        and settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED is True
        and settings.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED is True
        and settings.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED is True
    )


# ==========================================
# Restricted department adoption approval
#
# This is a separate local preview policy.
#
# Existing license preview approval does
# not authorize department adoption.
#
# Disabled by default.
# ==========================================

def department_adoption_preview_approved() -> bool:

    return (
        settings.ENVIRONMENT == "development"

        and os.environ.get(
            "LOCAL_PREVIEW_DEPARTMENT_ADOPTION_APPROVED"
        ) == "true"

        and settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED is True

        and settings.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED is True

        and settings.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED is True

        and settings.PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED is True
    )


# ==========================================
# Restricted adoption preview authorization
#
# Requires a valid local session and
# explicit department adoption approval.
#
# Does not grant Analytics.Admin or bypass
# production Entra authorization.
# ==========================================

def require_department_adoption_preview_access(
    _: None = Depends(require_preview_access),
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


# ==========================================
# Approved aggregate endpoints
# ==========================================

@app.get(
    "/api/v1/dashboard/overview",
    response_model=DashboardOverview,
    dependencies=[Depends(require_preview_access)],
)
def dashboard_overview(
    db: Session = Depends(get_db),
) -> DashboardOverview:

    return get_dashboard_overview(db)


@app.get(
    "/api/v1/dashboard/trends",
    response_model=DashboardTrends,
    dependencies=[Depends(require_preview_access)],
)
def dashboard_trends(
    db: Session = Depends(get_db),
) -> DashboardTrends:

    return get_dashboard_trends(db)


# ==========================================
# Data Sources - Operational Monitoring
# ==========================================


from app.schemas.data_sources import (
    DataSourcesReport,
)

from app.services.data_sources import (
    get_data_sources,
)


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

    response.headers["Cache-Control"] = "no-store"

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


# ==========================================
# Seat Optimization History
# ==========================================


from app.schemas.seat_optimization_history import (
    SeatOptimizationHistoryReport,
)

from app.services.seat_optimization_history import (
    get_seat_optimization_history,
)


@app.get(
    "/api/v1/dashboard/seat-optimization/history",
    response_model=SeatOptimizationHistoryReport,
    dependencies=[Depends(require_preview_access)],
)
def dashboard_seat_optimization_history(
    response: Response,
    days: int = Query(default=90, ge=1, le=90),
    db: Session = Depends(get_db),
) -> SeatOptimizationHistoryReport:

    response.headers["Cache-Control"] = "no-store"

    return get_seat_optimization_history(
        db,
        days=days,
    )


@app.get(
    "/api/v1/dashboard/license-history",
    response_model=LicenseHistoryReport,
    dependencies=[Depends(require_preview_access)],
)
def dashboard_license_history(
    response: Response,
    days: int = Query(default=90, ge=1, le=90),
    db: Session = Depends(get_db),
) -> LicenseHistoryReport:
    response.headers["Cache-Control"] = "no-store"

    return get_license_history(db, days=days)


# ==========================================
# Protected department usage
#
# Always uses the standard privacy-
# protected department service.
# ==========================================

@app.get(
    "/api/v1/dashboard/departments",
    response_model=DepartmentBreakdown,
    dependencies=[Depends(require_preview_access)],
)
def dashboard_departments(
    db: Session = Depends(get_db),
) -> DepartmentBreakdown:

    return get_department_breakdown(db)


# ==========================================
# Restricted department adoption preview
#
# Separate endpoint for Chart 6.
#
# Returns only released department adoption
# counts from the dedicated backend service.
#
# No employee-level records.
# No department prompt metrics.
# No department application activity.
# No automatic fallback.
# ==========================================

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


# ==========================================
# Existing department license preview
# ==========================================

@app.get(
    "/api/v1/dashboard/department-licenses",
    response_model=DepartmentLicenseBreakdown,
    dependencies=[Depends(require_preview_access)],
)
def dashboard_department_licenses(
    db: Session = Depends(get_db),
) -> DepartmentLicenseBreakdown:

    if department_detail_preview_approved():

        return get_department_license_detail(db)

    return get_department_license_breakdown(db)


# ==========================================
# Local execution only
# ==========================================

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
