"""
Cost Centres API.

Provides department license summaries and
authorized employee-level Copilot analytics.
"""

import os

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Response,
)

from sqlalchemy.orm import Session

from app.db.session import get_db

from app.integrations.microsoft_graph_client import (
    GraphConfigurationError,
    GraphResponseError,
    MicrosoftGraphClient,
)

from app.schemas.cost_centres import (
    CostCentresOverview,
    DepartmentEmployees,
    Period,
)

from app.services.cost_centres import (
    get_cost_centres,
    get_department_employees,
)


# ============================================================
# SECTION 01 - Cost Centres Router
# ============================================================


def build_cost_centres_router(
    check_access,
    *,
    preview=False,
):

    router = APIRouter(

        prefix="/cost-centres",

        tags=["Cost Centres"],

        dependencies=[
            Depends(check_access),
        ],
    )

    # ========================================================
    # SECTION 02 - Department Overview
    # ========================================================

    @router.get(
        "/overview",
        response_model=CostCentresOverview,
    )
    def overview(

        response: Response,

        period: Period = "D90",

        db: Session = Depends(get_db),
    ):

        response.headers["Cache-Control"] = (
            "private, no-store"
        )

        return get_cost_centres(
            db,
            period=period,
            detailed=True,
        )

    # ========================================================
    # SECTION 03 - Department Employee Directory
    # ========================================================

    @router.get(
        "/departments/{department_id}/employees",
        response_model=DepartmentEmployees,
    )
    def employees(

        response: Response,

        department_id: int = Path(gt=0),

        period: Period = "D90",

        db: Session = Depends(get_db),
    ):

        response.headers["Cache-Control"] = (
            "private, no-store"
        )

        # Separate employee-level access configuration.

        flag = (
            "LOCAL_PREVIEW_COST_CENTRE_EMPLOYEES"
            if preview
            else "COST_CENTRE_EMPLOYEES_ENABLED"
        )

        if os.getenv(flag) != "true":

            raise HTTPException(
                status_code=403,
                detail="Employee access is disabled.",
            )

        # Resolve departments from the existing
        # approved detailed license inventory.

        inventory = get_cost_centres(
            db,
            period=period,
            detailed=True,
        )

        allowed = frozenset(
            department.department_id
            for department in inventory.departments
        )

        if department_id not in allowed:

            raise HTTPException(
                status_code=404,
                detail="Department unavailable.",
            )

        try:

            return get_department_employees(

                db,

                MicrosoftGraphClient(),

                department_id,

                allowed_department_ids=allowed,

                period=period,
            )

        except PermissionError:

            raise HTTPException(
                status_code=403,
                detail="Department unavailable.",
            ) from None

        except GraphConfigurationError:

            raise HTTPException(
                status_code=503,
                detail="Graph configuration unavailable.",
            ) from None

        except (
            GraphResponseError,
            ValueError,
        ):

            raise HTTPException(
                status_code=502,
                detail="Employee report unavailable.",
            ) from None

    return router