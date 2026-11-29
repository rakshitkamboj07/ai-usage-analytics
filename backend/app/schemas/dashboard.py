
from datetime import date

from pydantic import BaseModel, Field
from typing import Literal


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

    license_utilization: list[LicenseUtilization] = Field(
        default_factory=list
    )

    data_available: bool = False

    source_limitations: list[str] = Field(
        default_factory=list
    )


class DailyPromptTrend(BaseModel):
    usage_date: date
    tool_id: int
    tool_name: str
    prompts: int = Field(ge=0)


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


class DashboardTrends(BaseModel):
    period_start: date | None = None
    period_end: date | None = None

    daily_prompts: list[DailyPromptTrend] = Field(
        default_factory=list
    )

    copilot_d90: CopilotPeriodSummary | None = None

    source_limitations: list[str] = Field(
        default_factory=list
    )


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


class DepartmentLicenseBreakdown(BaseModel):
    departments: list[DepartmentLicenseUsage] = Field(
        default_factory=list
    )

    source_limitations: list[str] = Field(
        default_factory=list
    )



from typing import Literal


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
