
from fastapi import APIRouter, Depends

from app.core.security import require_analytics_reader

from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.graph import router as graph_router
from app.api.v1.recommendations import (
    router as recommendations_router,
)
from app.api.v1.usage import router as usage_router


router = APIRouter()

reader_access = [Depends(require_analytics_reader)]

router.include_router(
    dashboard_router,
    dependencies=reader_access,
)

router.include_router(
    usage_router,
    dependencies=reader_access,
)

router.include_router(
    recommendations_router,
    dependencies=reader_access,
)

router.include_router(
    graph_router,
    dependencies=[Depends(require_analytics_reader)],
)


@router.get("/health", tags=["health"])
async def versioned_health() -> dict[str, str]:
    return {"status": "healthy"}
