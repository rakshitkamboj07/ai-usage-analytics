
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
    get_department_adoption_detail,
    get_department_license_breakdown,
    get_department_license_detail,
    get_dashboard_top_users,
)


router = APIRouter(
    prefix="/dashboard",
    tags=["dashboard"],
)


def require_department_license_release() -> None:

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_DEPARTMENT_LICENSE_POLICY_APPROVED,
        settings.PRIVACY_DEPARTMENT_LICENSE_PERSISTENCE_APPROVED,
        settings.PRIVACY_DEPARTMENT_LICENSE_RELEASE_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Detailed department license "
                "inventory is not available."
            ),
        )


def require_department_adoption_release() -> None:

    required_controls = (
        settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,
        settings.PRIVACY_DEPARTMENT_ADOPTION_POLICY_APPROVED,
        settings.PRIVACY_DEPARTMENT_ADOPTION_PERSISTENCE_APPROVED,
        settings.PRIVACY_DEPARTMENT_ADOPTION_RELEASE_APPROVED,
    )

    if not all(
        control is True
        for control in required_controls
    ):

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Detailed department adoption "
                "is not available."
            ),
            headers={
                "Cache-Control": "no-store",
            },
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
    "/department-adoption/detail",
    response_model=DepartmentBreakdown,
    dependencies=[
        Depends(require_analytics_admin),
        Depends(require_department_adoption_release),
    ],
)
def dashboard_department_adoption_detail(
    response: Response,
    db: Session = Depends(get_db),
) -> DepartmentBreakdown:

    response.headers["Cache-Control"] = "no-store"

    return get_department_adoption_detail(db)


@router.get(
    "/department-licenses",
    response_model=DepartmentLicenseBreakdown,
)
def dashboard_department_licenses(
    db: Session = Depends(get_db),
) -> DepartmentLicenseBreakdown:

    return get_department_license_breakdown(db)


@router.get(
    "/department-licenses/detail",
    response_model=DepartmentLicenseBreakdown,
    dependencies=[
        Depends(require_analytics_admin),
        Depends(require_department_license_release),
    ],
)
def dashboard_department_license_detail(
    response: Response,
    db: Session = Depends(get_db),
) -> DepartmentLicenseBreakdown:

    response.headers["Cache-Control"] = "no-store"

    return get_department_license_detail(db)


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
