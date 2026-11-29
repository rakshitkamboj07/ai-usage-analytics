
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class LicenseCostSummary(BaseModel):
    tool_id: int = Field(gt=0)
    tool_name: str
    product_category: str

    snapshot_date: date | None = None

    currency: str | None = None
    billing_period: Literal["monthly", "annual"] | None = None

    unit_price: Decimal | None = Field(default=None, ge=0)

    billable_seats: int | None = Field(default=None, ge=0)
    enabled_seats: int | None = Field(default=None, ge=0)
    consumed_seats: int | None = Field(default=None, ge=0)
    available_seats: int | None = Field(default=None, ge=0)
    overallocated_seats: int | None = Field(default=None, ge=0)

    active_users: int | None = Field(default=None, ge=0)
    activity_period: str | None = None

    utilization_percent: Decimal | None = Field(
        default=None,
        ge=0,
    )

    billing_period_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    monthly_equivalent_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    annual_projected_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    assigned_license_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    unassigned_license_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    cost_per_active_user: Decimal | None = Field(
        default=None,
        ge=0,
    )

    potential_monthly_savings: Decimal | None = Field(
        default=None,
        ge=0,
    )

    potential_annual_savings: Decimal | None = Field(
        default=None,
        ge=0,
    )

    realized_savings: Decimal | None = Field(
        default=None,
        ge=0,
    )

    pricing_effective_from: date | None = None
    pricing_effective_to: date | None = None
    renewal_date: date | None = None

    pricing_available: bool = False
    source_limitations: list[str] = Field(default_factory=list)


class CurrencyCostSummary(BaseModel):
    currency: str

    monthly_equivalent_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    annual_projected_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    potential_monthly_savings: Decimal | None = Field(
        default=None,
        ge=0,
    )

    potential_annual_savings: Decimal | None = Field(
        default=None,
        ge=0,
    )

    priced_tools: int = Field(default=0, ge=0)


class CostOverview(BaseModel):
    as_of_date: date

    total_tools: int = Field(default=0, ge=0)
    priced_tools: int = Field(default=0, ge=0)
    unpriced_tools: int = Field(default=0, ge=0)

    data_available: bool = False
    pricing_available: bool = False
    pricing_complete: bool = False

    currency_totals: list[CurrencyCostSummary] = Field(
        default_factory=list,
    )

    licenses: list[LicenseCostSummary] = Field(
        default_factory=list,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
    )


class DepartmentCostRecord(BaseModel):
    department_id: int = Field(gt=0)
    department: str

    tool_id: int = Field(gt=0)
    tool_name: str
    product_category: str

    snapshot_date: date

    currency: str | None = None
    billing_period: Literal["monthly", "annual"] | None = None

    directory_users: int = Field(ge=0)
    assigned_seats: int = Field(ge=0)

    assignment_percent: Decimal | None = Field(
        default=None,
        ge=0,
        le=100,
    )

    allocated_monthly_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    allocated_annual_cost: Decimal | None = Field(
        default=None,
        ge=0,
    )

    pricing_available: bool = False


class DepartmentCostBreakdown(BaseModel):
    as_of_date: date

    departments: list[DepartmentCostRecord] = Field(
        default_factory=list,
    )

    data_available: bool = False

    source_limitations: list[str] = Field(
        default_factory=list,
    )
