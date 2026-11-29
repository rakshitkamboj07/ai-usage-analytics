
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db

from app.schemas.dashboard import (
    DashboardOverview,
    DashboardTrends,
    DepartmentBreakdown,
    DepartmentLicenseBreakdown,
    DashboardTopUsers,
)

from app.services.dashboard import (
    get_dashboard_overview,
    get_dashboard_trends,
    get_department_breakdown,
    get_department_license_breakdown,
    get_dashboard_top_users,
)


router = APIRouter(
    prefix="/dashboard",
    tags=["dashboard"],
)


@router.get(
    "/overview",
    response_model=DashboardOverview,
)
def dashboard_overview(
    db: Session = Depends(get_db),
) -> DashboardOverview:

    return get_dashboard_overview(db)


@router.get(
    "/trends",
    response_model=DashboardTrends,
)
def dashboard_trends(
    db: Session = Depends(get_db),
) -> DashboardTrends:

    return get_dashboard_trends(db)


@router.get(
    "/departments",
    response_model=DepartmentBreakdown,
)
def dashboard_departments(
    db: Session = Depends(get_db),
) -> DepartmentBreakdown:

    return get_department_breakdown(db)


@router.get(
    "/department-licenses",
    response_model=DepartmentLicenseBreakdown,
)
def dashboard_department_licenses(
    db: Session = Depends(get_db),
) -> DepartmentLicenseBreakdown:

    return get_department_license_breakdown(db)


@router.get(
    "/top-users",
    response_model=DashboardTopUsers,
)
def dashboard_top_users(
    limit: int = Query(
        default=10,
        ge=1,
        le=50,
    ),
    db: Session = Depends(get_db),
) -> DashboardTopUsers:

    return get_dashboard_top_users(
        db=db,
        limit=limit,
    )
