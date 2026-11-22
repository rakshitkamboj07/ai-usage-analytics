from fastapi import APIRouter

router = APIRouter(
    prefix="/graph",
    tags=["graph"],
)


@router.get("/health")
async def graph_health():
    return {
        "status": "graph module ready"
    }