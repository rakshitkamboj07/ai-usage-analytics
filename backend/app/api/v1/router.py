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

from app.api.v1.dashboard import (
    router as dashboard_router,
)

from app.api.v1.graph import (
    router as graph_router,
)

from app.api.v1.recommendations import (
    router as recommendations_router,
)

from app.api.v1.usage import (
    router as usage_router,
)

from app.api.v1.cost import (
    router as cost_router,
)

from app.api.v1.report_exports import (
    router as report_exports_router,
)

from app.api.v1.cost_centres import (
    build_cost_centres_router,
)

from app.api.v1.admin import (
    router as admin_router,
)

from app.api.v1.copilot_studio import (
    build_copilot_studio_router,
)

from app.api.v1.studio_members import (
    studio_members,
)


# ============================================================
# SECTION 01 - Main API Router
# ============================================================

router = APIRouter()


# ============================================================
# Azure App Service Administrator Authorization
# ============================================================
#
# Apply administrator authorization before registering
# application endpoints in Azure SSO environments.
#
# Existing development authentication remains independent.
# Existing endpoint-specific privacy controls are preserved.
#
# ============================================================

from app.core.config import settings as _azure_settings

if _azure_settings.azure_sso_enabled:

    from fastapi import Depends as _AzureDepends

    from app.core.azure_admin import (

        require_azure_admin as _azure_admin_guard,

    )

    router.dependencies.insert(

        0,

        _AzureDepends(_azure_admin_guard),

    )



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
# SECTION 10 - Cost Centres Authorization
#
# Requires administrator authorization, approved live
# analytics release and department license controls.
# ============================================================

def require_cost_centres_admin_access(
    _admin=Depends(require_analytics_admin),
    _release=Depends(require_privacy_release_approval),
) -> None:

    if not (

        settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED
        is True

        and settings.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED
        is True

    ):

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cost Centres analytics are unavailable.",
            headers={
                "Cache-Control": "no-store",
            },
        )


# ============================================================
# SECTION 11 - Cost Centres and Employee Directory Router
# ============================================================

router.include_router(
    build_cost_centres_router(
        require_cost_centres_admin_access,
        preview=False,
    ),
)


# ============================================================
# SECTION 12 - Administration Router
#
# Administrator authorization is enforced directly
# by the Administration router.
# ============================================================

router.include_router(
    admin_router,
)


# ============================================================
# SECTION 13 - Copilot Studio License Analytics
#
# Administrator authorization and approved live
# analytics release are required.
# ============================================================

router.include_router(
    build_copilot_studio_router(
        require_analytics_admin,
    ),
    dependencies=[
        Depends(require_privacy_release_approval),
    ],
)


# ============================================================
# SECTION 14 - Copilot Studio Licensed Employee Directory
#
# Employee-level information requires administrator
# authorization and approved analytics release.
# ============================================================

router.add_api_route(
    "/copilot-studio/members",
    studio_members,
    methods=["GET"],
    dependencies=admin_analytics_access,
    tags=["Copilot Studio"],
)


# ============================================================
# SECTION 15 - API Health Endpoint
# ============================================================

@router.get(
    "/health",
    tags=["health"],
)
async def versioned_health() -> dict[str, str]:

    return {
        "status": "healthy",
    }


# ============================================================
# SECURITY AND IMPLEMENTATION NOTES
# ============================================================
#
# - Dashboard and usage analytics require reader access.
# - Microsoft Graph authorization remains independent.
# - Cost analytics require administrator authorization.
# - Report exports require administrator authorization.
# - Department license privacy controls remain enforced.
# - Cost Centres router is registered only once.
# - Copilot Studio analytics require administrator access.
# - Copilot Studio employee information is protected.
# - Export ownership remains controlled by the backend.
# - Local preview authorization remains independent.
# - No database schema modifications are performed here.
#
# ============================================================


# ============================================================
# GitHub Copilot Enterprise Analytics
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


router.include_router(

    build_github_copilot_router(
        require_analytics_admin,
    ),

    dependencies=[
        Depends(require_privacy_release_approval),
    ],

)


# ============================================================
# GitHub Copilot - Users and Activity
#
# Developer dashboard and individual developer profiles.
# Uses the existing GitHub administrator authorization.
# ============================================================

router.include_router(

    build_github_copilot_users_router(
        require_analytics_admin,
    ),

    dependencies=[
        Depends(require_privacy_release_approval),
    ],

)


# GitHub Copilot App and Surface Usage
router.include_router(

    build_github_copilot_surfaces_router(
        require_analytics_admin,
    ),

    dependencies=[
        Depends(require_privacy_release_approval),
    ],

)


# ============================================================
# GitHub Copilot - License Utilization
# Existing administrator authorization requirements
# ============================================================

router.include_router(

    build_github_copilot_license_utilization_router(
        require_analytics_admin,
    ),

    dependencies=[
        Depends(require_privacy_release_approval),
    ],

)


# Copilot Studio administrator analytics

from app.api.v1.copilot_studio_dashboard import (
    build_copilot_studio_dashboard_router,
)

router.include_router(

    build_copilot_studio_dashboard_router(
        require_analytics_admin,
    ),

    dependencies=[
        Depends(require_privacy_release_approval),
    ],

)

