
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
from app.api.v1.cost_centres import build_cost_centres_router


router = APIRouter()


def require_privacy_release_approval() -> None:

    if (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED
        is not True
    ):

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Analytics data release is not available.",
        )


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


router.include_router(
    dashboard_router,
    dependencies=reader_analytics_access,
)

router.include_router(
    usage_router,
    dependencies=reader_analytics_access,
)

router.include_router(
    recommendations_router,
    dependencies=reader_analytics_access,
)

router.include_router(
    graph_router,
    dependencies=reader_access,
)

router.include_router(
    cost_router,
    dependencies=admin_analytics_access,
)



# ==========================================
# Cost Centres - Administrator Analytics
# ==========================================

router.include_router(
    build_cost_centres_router(
        require_analytics_admin,
        preview=False,
    ),
    dependencies=[
        Depends(require_privacy_release_approval),
    ],
)


@router.get("/health", tags=["health"])
async def versioned_health() -> dict[str, str]:

    return {"status": "healthy"}
