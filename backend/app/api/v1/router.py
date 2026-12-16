from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)

from app.core.config import settings

from app.core.security import (
    require_analytics_reader,
    require_analytics_admin,
)

from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.graph import router as graph_router
from app.api.v1.recommendations import (
    router as recommendations_router,
)
from app.api.v1.usage import router as usage_router
from app.api.v1.cost import router as cost_router
from app.api.v1.report_exports import (
    router as report_exports_router,
)


# ============================================================
# SECTION 01 - Main API Router
# ============================================================

router = APIRouter()


# ============================================================
# SECTION 02 - Privacy Release Approval
# ============================================================

def require_privacy_release_approval() -> None:

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Analytics data release is not available.",
        )


# ============================================================
# SECTION 03 - Authorization Dependencies
# ============================================================

reader_access = [
    Depends(require_analytics_reader),
]

admin_access = [
    Depends(require_analytics_admin),
]

reader_analytics_access = [
    Depends(require_analytics_reader),
    Depends(require_privacy_release_approval),
]

admin_analytics_access = [
    Depends(require_analytics_admin),
    Depends(require_privacy_release_approval),
]


# ============================================================
# SECTION 04 - Dashboard Router
# ============================================================

router.include_router(
    dashboard_router,
    dependencies=reader_analytics_access,
)


# ============================================================
# SECTION 05 - Usage Router
# ============================================================

router.include_router(
    usage_router,
    dependencies=reader_analytics_access,
)


# ============================================================
# SECTION 06 - Recommendations Router
# ============================================================

router.include_router(
    recommendations_router,
    dependencies=reader_analytics_access,
)


# ============================================================
# SECTION 07 - Microsoft Graph Router
# ============================================================

router.include_router(
    graph_router,
    dependencies=reader_access,
)


# ============================================================
# SECTION 08 - Cost Analytics Router
# ============================================================

router.include_router(
    cost_router,
    dependencies=admin_analytics_access,
)


# ============================================================
# SECTION 09 - Report Exports Router
# ============================================================

router.include_router(
    report_exports_router,
    dependencies=admin_analytics_access,
)


# ============================================================
# SECTION 10 - API Health Endpoint
# ============================================================

@router.get("/health", tags=["health"])
async def versioned_health() -> dict[str, str]:

    return {"status": "healthy"}


# ============================================================
# SECURITY NOTES
# ============================================================
#
# - Existing router permissions preserved.
# - Report exports require administrator authorization.
# - Analytics privacy release approval remains mandatory.
# - Report-specific enablement and retention controls
#   are enforced inside the Report Exports router.
# - Export ownership is derived from authenticated claims.
# - No authentication or privacy bypasses introduced.
#
# ============================================================