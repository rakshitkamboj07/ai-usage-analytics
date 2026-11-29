
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.cost import (
    CostOverview,
    DepartmentCostBreakdown,
)
from app.services.cost import (
    get_cost_overview,
    get_department_cost_breakdown,
)


router = APIRouter(
    prefix="/cost",
    tags=["cost"],
)


@router.get(
    "/overview",
    response_model=CostOverview,
)
def cost_overview(
    db: Session = Depends(get_db),
) -> CostOverview:
    return get_cost_overview(db)


@router.get(
    "/departments",
    response_model=DepartmentCostBreakdown,
)
def department_cost_breakdown(
    db: Session = Depends(get_db),
) -> DepartmentCostBreakdown:
    return get_department_cost_breakdown(db)
