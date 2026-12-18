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

from app.schemas.license_history import (
    LicenseHistoryReport,
)

from app.schemas.seat_optimization_history import (
    SeatOptimizationHistoryReport,
)

from app.schemas.data_sources import (
    DataSourcesReport,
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

from app.services.license_history import (
    get_license_history,
)

from app.services.seat_optimization_history import (
    get_seat_optimization_history,
)

from app.services.data_sources import (
    get_data_sources,
)


router = APIRouter(
    prefix="/dashboard",
    tags=["dashboard"],
)


# =========================================
# SECTION 01 - Privacy Release Controls
# =========================================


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


# =========================================
# SECTION 02 - Dashboard Overview
# =========================================


@router.get(
    "/overview",
    response_model=DashboardOverview,
)
def dashboard_overview(
    db: Session = Depends(get_db),
) -> DashboardOverview:

    return get_dashboard_overview(db)


# =========================================
# SECTION 03 - Dashboard Trends
# =========================================


@router.get(
    "/trends",
    response_model=DashboardTrends,
)
def dashboard_trends(
    db: Session = Depends(get_db),
) -> DashboardTrends:

    return get_dashboard_trends(db)


# =========================================
# SECTION 04 - Seat Optimization History
# =========================================


@router.get(
    "/seat-optimization/history",
    response_model=SeatOptimizationHistoryReport,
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

    response.headers["Cache-Control"] = "no-store"

    return get_seat_optimization_history(
        db,
        days=days,
    )


# =========================================
# SECTION 05 - Historical License Inventory
# =========================================


@router.get(
    "/license-history",
    response_model=LicenseHistoryReport,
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

    response.headers["Cache-Control"] = "no-store"

    return get_license_history(
        db,
        days=days,
    )


# =========================================
# SECTION 06 - Department Usage
# =========================================


@router.get(
    "/departments",
    response_model=DepartmentBreakdown,
)
def dashboard_departments(
    db: Session = Depends(get_db),
) -> DepartmentBreakdown:

    return get_department_breakdown(db)


# =========================================
# SECTION 07 - Restricted Department Adoption
# =========================================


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


# =========================================
# SECTION 08 - Department License Inventory
# =========================================


@router.get(
    "/department-licenses",
    response_model=DepartmentLicenseBreakdown,
)
def dashboard_department_licenses(
    db: Session = Depends(get_db),
) -> DepartmentLicenseBreakdown:

    return get_department_license_breakdown(db)


# =========================================
# SECTION 09 - Restricted License Inventory
# =========================================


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


# =========================================
# SECTION 10 - Top Users
# =========================================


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


# =========================================
# SECTION 11 - Data Sources
# =========================================


@router.get(
    "/data-sources",
    response_model=DataSourcesReport,
    summary="Retrieve data source monitoring information",
)
def dashboard_data_sources(
    response: Response,
    db: Session = Depends(get_db),
) -> DataSourcesReport:
    """
    Retrieve operational monitoring information
    for the AI Usage Pulse Data Sources page.

    Includes:

    - Dataset reporting dates.
    - Latest successful live synchronization.
    - Recent synchronization attempts.
    - Live synchronization success rate.
    - Historical inventory coverage.
    - Data source limitations.

    Authentication and privacy approval are
    enforced through the parent API router.

    This endpoint performs read-only operations.
    """

    response.headers["Cache-Control"] = "no-store"

    try:

        return get_data_sources(db)

    except PermissionError:

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Analytics data release "
                "is not available."
            ),
            headers={
                "Cache-Control": "no-store",
            },
        ) from None


# =========================================
# SECURITY AND DATA INTEGRITY NOTES
# =========================================
#
# - Dashboard routes inherit reader access
#   and privacy release dependencies.
# - Restricted department endpoints require
#   additional administrator authorization.
# - Data Sources is read-only.
# - No Microsoft Graph synchronization is
#   triggered by the monitoring endpoint.
# - No raw database errors or credentials
#   are included in the response schema.
# - Existing synchronization schedules
#   remain unchanged.
#
# =========================================