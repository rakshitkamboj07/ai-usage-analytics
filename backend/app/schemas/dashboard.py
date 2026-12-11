from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, Field


# =========================================================
# Application Summary Types
# =========================================================

SummaryApplicationKey = Literal[
    "copilot_chat",
    "copilot_chat_work",
    "edge_copilot",
]

SummaryApplicationCount = Annotated[
    int,
    Field(
        ge=0,
        le=2_147_483_647,
        strict=True,
    ),
]


# =========================================================
# License Utilization
# =========================================================

class LicenseUtilization(BaseModel):
    tool_id: int
    tool_name: str
    product_category: str
    snapshot_date: date

    purchased_seats: int = Field(ge=0)
    consumed_seats: int = Field(ge=0)

    available_seats: int = Field(ge=0)
    overallocated_seats: int = Field(ge=0)

    utilization_percent: float | None = Field(
        default=None,
        ge=0,
    )


# =========================================================
# Dashboard Overview
# =========================================================

class DashboardOverview(BaseModel):
    period_start: date | None = None
    period_end: date | None = None
    period_code: str = "D90"

    report_refresh_date: date | None = None

    headcount: int | None = Field(
        default=None,
        ge=0,
    )

    reported_users: int | None = Field(
        default=None,
        ge=0,
    )

    active_users: int | None = Field(
        default=None,
        ge=0,
    )

    total_prompts: int | None = Field(
        default=None,
        ge=0,
    )

    total_meetings: int | None = Field(
        default=None,
        ge=0,
    )

    prompts_chat_work: int | None = Field(
        default=None,
        ge=0,
    )

    prompts_chat_web: int | None = Field(
        default=None,
        ge=0,
    )

    total_active_days: int | None = Field(
        default=None,
        ge=0,
    )

    app_active_users: dict[str, int | None] = Field(
        default_factory=dict
    )

    observed_app_active_users: dict[
        str,
        int | None,
    ] = Field(
        default_factory=dict
    )

    # Microsoft Graph organization-level D90 summary.
    # These counts are separate from observed activity.
    # Only approved and privacy-validated values may
    # be populated by the dashboard service.

    summary_app_active_users: dict[
        SummaryApplicationKey,
        SummaryApplicationCount | None,
    ] = Field(
        default_factory=dict,
        description=(
            "Approved Microsoft Graph D90 application "
            "summary counts. Missing or privacy-suppressed "
            "values remain null. An empty dictionary "
            "indicates that summary data is unavailable."
        ),
    )

    license_utilization: list[LicenseUtilization] = Field(
        default_factory=list
    )

    data_available: bool = False

    source_limitations: list[str] = Field(
        default_factory=list
    )


# =========================================================
# Daily Prompt Trend
# =========================================================

class DailyPromptTrend(BaseModel):
    usage_date: date
    tool_id: int
    tool_name: str
    prompts: int = Field(ge=0)


# =========================================================
# Copilot Period Summary
# =========================================================

class CopilotPeriodSummary(BaseModel):
    report_refresh_date: date
    period_code: str = "D90"

    reported_users: int | None = Field(
        default=None,
        ge=0,
    )

    prompts: int | None = Field(
        default=None,
        ge=0,
    )

    active_users: int | None = Field(
        default=None,
        ge=0,
    )

    total_active_days: int | None = Field(
        default=None,
        ge=0,
    )


# =========================================================
# Historical Copilot Observation
# =========================================================

class CopilotHistoricalObservation(BaseModel):
    """
    Organization-level historical Copilot observation.

    Missing or privacy-suppressed metrics remain null.

    Observations must not be interpreted as monthly
    unique active-user counts.

    Engagement intensity represents prompts submitted
    per active user for the same reporting interval.

    Historical prompt metrics require explicit
    metric-specific release approval.
    """

    report_date: date

    active_users: int | None = Field(
        default=None,
        ge=0,
        le=2_147_483_647,
        strict=True,
    )

    adoption_rate: float | None = Field(
        default=None,
        ge=0,
        le=100,
        allow_inf_nan=False,
        strict=True,
    )

    prompts_submitted: int | None = Field(
        default=None,
        ge=0,
        le=9_223_372_036_854_775_807,
        strict=True,
    )

    engagement_intensity: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
        strict=True,
    )


# =========================================================
# Historical Copilot Trend
# =========================================================

class CopilotHistoricalTrend(BaseModel):
    """
    Historical Copilot reporting snapshot.

    Historical reporting dates are independent of
    the existing Copilot D90 period summary.

    Prompt and engagement availability are tracked
    separately from historical adoption availability.
    """

    period_code: Literal["D90"] = "D90"

    report_refresh_date: date | None = None

    period_start: date | None = None
    period_end: date | None = None

    data_available: bool = False

    prompts_data_available: bool = False

    engagement_intensity_available: bool = False

    observations: list[CopilotHistoricalObservation] = Field(
        default_factory=list,
        max_length=90,
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )


# =========================================================
# Dashboard Trends
# =========================================================

class DashboardTrends(BaseModel):
    period_start: date | None = None
    period_end: date | None = None

    daily_prompts: list[DailyPromptTrend] = Field(
        default_factory=list
    )

    copilot_d90: CopilotPeriodSummary | None = None

    historical_copilot_trend: CopilotHistoricalTrend = Field(
        default_factory=CopilotHistoricalTrend
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )


# =========================================================
# Department Usage
# =========================================================

class DepartmentUsage(BaseModel):
    department: str

    headcount: int | None = Field(
        default=None,
        ge=0,
    )

    reported_users: int | None = Field(
        default=None,
        ge=0,
    )

    daily_active_users: int | None = Field(
        default=None,
        ge=0,
    )

    daily_prompts: int | None = Field(
        default=None,
        ge=0,
    )

    copilot_active_users: int | None = Field(
        default=None,
        ge=0,
    )

    copilot_prompts: int | None = Field(
        default=None,
        ge=0,
    )

    total_prompts: int | None = Field(
        default=None,
        ge=0,
    )

    total_active_days: int | None = Field(
        default=None,
        ge=0,
    )


# =========================================================
# Department Breakdown
# =========================================================

class DepartmentBreakdown(BaseModel):
    period_start: date | None = None
    period_end: date | None = None
    report_refresh_date: date | None = None

    departments: list[DepartmentUsage] = Field(
        default_factory=list
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )


# =========================================================
# Department License Usage
# =========================================================

class DepartmentLicenseUsage(BaseModel):
    department_id: int
    department: str

    tool_id: int
    tool_name: str
    product_category: str

    snapshot_date: date

    directory_users: int = Field(ge=0)
    assigned_seats: int = Field(ge=0)

    assignment_percent: float | None = Field(
        default=None,
        ge=0,
        le=100,
    )


# =========================================================
# Department License Breakdown
# =========================================================

class DepartmentLicenseBreakdown(BaseModel):
    departments: list[DepartmentLicenseUsage] = Field(
        default_factory=list
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )


# =========================================================
# Dashboard Top User
# =========================================================

class DashboardTopUser(BaseModel):
    rank: int = Field(ge=1)

    display_name: str
    department: str

    total_prompts: int = Field(ge=0)
    prompts_chat_work: int = Field(ge=0)
    prompts_chat_web: int = Field(ge=0)

    active_days: int = Field(ge=0)

    priority: Literal[
        "High",
        "Medium",
        "Low",
    ]


# =========================================================
# Dashboard Top Users
# =========================================================

class DashboardTopUsers(BaseModel):
    period_code: str = "D90"

    report_refresh_date: date | None = None

    limit: int = Field(
        ge=1,
        le=50,
    )

    users: list[DashboardTopUser] = Field(
        default_factory=list
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )