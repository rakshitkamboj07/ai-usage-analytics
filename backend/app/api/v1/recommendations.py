
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.recommendation import RecommendationReport
from app.services.recommendations import (
    build_recommendation_report,
)


router = APIRouter(
    prefix="/recommendations",
    tags=["recommendations"],
)


@router.get(
    "",
    response_model=RecommendationReport,
)
def get_recommendations(
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
) -> RecommendationReport:

    if start_date is not None or end_date is not None:

        raise HTTPException(
            status_code=422,
            detail=(
                "Custom date ranges are not supported. "
                "Recommendations use the latest available "
                "D90 Copilot report and license inventory."
            ),
        )

    return build_recommendation_report(db)
