
from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field


class UsageFilters(BaseModel):
    start_date: date | None = None
    end_date: date | None = None
    tool_id: int | None = Field(default=None, gt=0)
    department_id: int | None = Field(default=None, gt=0)


class UsageDailyRecord(BaseModel):
    usage_date: date
    tool_id: int = Field(gt=0)
    department_id: int | None = Field(default=None, gt=0)

    request_count: int | None = Field(default=None, ge=0)
    input_tokens: int | None = Field(default=None, ge=0)
    output_tokens: int | None = Field(default=None, ge=0)
    cost: Decimal | None = Field(default=None, ge=0)


class UsageSummary(BaseModel):
    start_date: date | None = None
    end_date: date | None = None

    period_code: str = "D90"
    report_refresh_date: date | None = None

    tool_id: int | None = Field(default=None, gt=0)
    department_id: int | None = Field(default=None, gt=0)

    scope: str = "organization"

    reported_users: int | None = Field(default=None, ge=0)
    active_users: int | None = Field(default=None, ge=0)

    request_count: int | None = Field(default=None, ge=0)

    prompts_chat_work: int | None = Field(default=None, ge=0)
    prompts_chat_web: int | None = Field(default=None, ge=0)
    total_active_days: int | None = Field(default=None, ge=0)

    input_tokens: int | None = Field(default=None, ge=0)
    output_tokens: int | None = Field(default=None, ge=0)
    cost: Decimal | None = Field(default=None, ge=0)

    app_active_users: dict[str, int | None] = Field(
        default_factory=dict
    )

    data_available: bool = False

    source_limitations: list[str] = Field(
        default_factory=list
    )
