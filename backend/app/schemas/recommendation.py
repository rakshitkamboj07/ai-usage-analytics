
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class RecommendationFilters(BaseModel):
    start_date: date | None = None
    end_date: date | None = None


class Recommendation(BaseModel):
    code: str
    title: str

    category: Literal[
        "license_optimization",
        "adoption",
        "data_quality",
    ]

    priority: Literal["high", "medium", "low"]

    rationale: str
    recommended_action: str

    tool_id: int | None = Field(default=None, gt=0)
    tool_name: str | None = None

    affected_count: int | None = Field(
        default=None,
        ge=0,
    )

    evidence: dict[str, int | float | str | None] = Field(
        default_factory=dict
    )


class RecommendationReport(BaseModel):
    start_date: date | None = None
    end_date: date | None = None

    period_code: Literal["D90"] = "D90"

    report_refresh_date: date | None = None
    license_snapshot_date: date | None = None

    data_available: bool = False

    recommendations: list[Recommendation] = Field(
        default_factory=list
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )
