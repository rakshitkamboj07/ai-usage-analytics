"""
Cost Centres API.

Provides:
- Department license summaries
- Authorized employee directory
- Employee-level Copilot analytics
- Global employee search
"""

import os

from fastapi import (
    APIRouter,
    Query,
    Request,
    Depends,
    HTTPException,
    Path,
    Response,
)

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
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
    EmployeeSearchResponse,
    Period,
)

from app.services.cost_centres import (
    get_cost_centres,
    get_department_employees,
    search_cost_centre_employees,
)


# ============================================================
# SECTION 01 - Global Employee Search Request
# ============================================================

class EmployeeSearchRequest(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )

    query: str = Field(
        strict=True,
        min_length=2,
        max_length=100,
    )


# ============================================================
# SECTION 02 - Cost Centres Router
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
    # SECTION 03 - Employee Access Validation
    # ========================================================

    def verified_cache(http: Request):

        # Production authorization remains independent.

        if not preview:
            return None

        cache = getattr(
            http.state,
            "employee_cache",
            None,
        )

        if cache is None:

            raise HTTPException(
                status_code=403,
                detail="Administrator verification required.",
                headers={
                    "Cache-Control": "private, no-store",
                },
            )

        return cache


    def require_employee_access() -> None:

        flag = (
            "LOCAL_PREVIEW_COST_CENTRE_EMPLOYEES"
            if preview
            else "COST_CENTRE_EMPLOYEES_ENABLED"
        )

        if os.getenv(flag) != "true":

            raise HTTPException(
                status_code=403,
                detail="Employee access is disabled.",
                headers={
                    "Cache-Control": "private, no-store",
                },
            )


    # ========================================================
    # SECTION 04 - Authorized Department Inventory
    # ========================================================

    def authorized_departments(
        db: Session,
        period: Period,
    ) -> frozenset[int]:

        inventory = get_cost_centres(
            db,
            period=period,
            detailed=True,
        )

        return frozenset(
            department.department_id
            for department in inventory.departments
        )


    # ========================================================
    # SECTION 05 - Department Overview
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
    # SECTION 06 - Department Employee Directory
    # ========================================================

    @router.get(
        "/departments/{department_id}/employees",
        response_model=DepartmentEmployees,
    )
    def employees(
        http: Request,
        response: Response,
        department_id: int = Path(gt=0),

        employee_id: str | None = Query(
            None,
            min_length=1,
            max_length=128,
            pattern=r"^\S+$",
        ),
        period: Period = "D90",
        db: Session = Depends(get_db),
    ):

        response.headers["Cache-Control"] = (
            "private, no-store"
        )

        require_employee_access()

        cache = verified_cache(http)

        allowed = authorized_departments(
            db,
            period,
        )

        if department_id not in allowed:

            raise HTTPException(
                status_code=404,
                detail="Department unavailable.",
            )

        try:

            result = get_department_employees(
                db,
                MicrosoftGraphClient(),
                department_id,
                cache=cache,
                allowed_department_ids=allowed,
                period=period,
                employee_id=employee_id,
            )

            # Recheck cache expiry after retrieving data.

            if cache is not None:
                cache._check()

            # Prevent ambiguous or incorrect profile responses.

            if employee_id is not None and (
                len(result.employees) != 1
                or result.employees[0].employee_id != employee_id
            ):

                raise HTTPException(
                    status_code=404,
                    detail="Employee unavailable.",
                    headers={
                        "Cache-Control": "private, no-store",
                    },
                )

            return result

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


    # ========================================================
    # SECTION 07 - Global Employee Search
    # ========================================================

    @router.post(
        "/departments/employees/search",
        response_model=EmployeeSearchResponse,
        summary="Search authorized employees",
    )
    def search_employees(
        http: Request,
        request: EmployeeSearchRequest,
        response: Response,
        db: Session = Depends(get_db),
    ):

        response.headers["Cache-Control"] = (
            "private, no-store"
        )

        response.headers["Pragma"] = "no-cache"

        # Validate independent employee access.

        require_employee_access()

        cache = verified_cache(http)

        # Resolve authorized department inventory.

        allowed = authorized_departments(
            db,
            "D90",
        )

        if not allowed:

            return EmployeeSearchResponse(
                results=[],
                total_results=0,
            )

        try:

            results = search_cost_centre_employees(
                db,
                MicrosoftGraphClient(),
                request.query,
                cache=cache,
                allowed_department_ids=allowed,
                period="D90",
                limit=20,
            )

            if cache is not None:
                cache._check()

            return EmployeeSearchResponse(
                results=results,
                total_results=len(results),
            )

        except PermissionError:

            raise HTTPException(
                status_code=403,
                detail="Employee search is unavailable.",
                headers={
                    "Cache-Control": "private, no-store",
                },
            ) from None

        except GraphConfigurationError:

            raise HTTPException(
                status_code=503,
                detail="Employee directory is unavailable.",
                headers={
                    "Cache-Control": "private, no-store",
                },
            ) from None

        except (
            GraphResponseError,
            ValueError,
        ):

            raise HTTPException(
                status_code=502,
                detail="Employee search could not be completed.",
                headers={
                    "Cache-Control": "private, no-store",
                },
            ) from None

    return router