
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.usage import (
    UsageDailyRecord,
    UsageFilters,
    UsageSummary,
)
from app.services.usage import get_usage_summary


router = APIRouter(
    prefix="/usage",
    tags=["usage"],
)


def get_usage_filters(
    start_date: date | None = None,
    end_date: date | None = None,
    tool_id: int | None = Query(default=None, gt=0),
    department_id: int | None = Query(default=None, gt=0),
) -> UsageFilters:

    if start_date is not None or end_date is not None:

        raise HTTPException(
            status_code=422,
            detail=(
                "Custom date ranges are not supported. "
                "Usage is based on the latest D90 report."
            ),
        )

    if tool_id is not None:

        raise HTTPException(
            status_code=422,
            detail=(
                "Tool-specific filtering is not currently "
                "supported by the aggregate usage source."
            ),
        )

    return UsageFilters(
        department_id=department_id,
    )


@router.get(
    "/daily",
    response_model=list[UsageDailyRecord],
    deprecated=True,
)
def daily_usage(
    filters: UsageFilters = Depends(get_usage_filters),
) -> list[UsageDailyRecord]:

    raise HTTPException(
        status_code=501,
        detail=(
            "Daily usage history is not available "
            "from the current Microsoft Graph source."
        ),
    )


@router.get(
    "/summary",
    response_model=UsageSummary,
)
def usage_summary(
    filters: UsageFilters = Depends(get_usage_filters),
    db: Session = Depends(get_db),
) -> UsageSummary:

    return get_usage_summary(
        db,
        filters,
    )
