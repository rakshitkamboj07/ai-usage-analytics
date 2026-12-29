"""Cost Centres response models for department and employee views."""

from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


Count = Annotated[int, Field(strict=True, ge=0)]

PositiveId = Annotated[int, Field(strict=True, gt=0)]

Name = Annotated[str, Field(min_length=1, max_length=255)]

Period = Literal["D7", "D28", "D90"]


# ============================================================
# SECTION 01 - Base Response Model
# ============================================================


class CostCentreModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )


# ============================================================
# SECTION 02 - Product License Assignment
# ============================================================


class ProductAssignment(CostCentreModel):

    tool_id: PositiveId

    tool_name: Name

    product_category: Name

    assigned_seats: Count | None = None


# ============================================================
# SECTION 03 - Department Summary
# ============================================================


class DepartmentSummary(CostCentreModel):

    department_id: PositiveId

    department: Name

    cost_center: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
    )

    directory_users: Count | None = None

    products: list[ProductAssignment] = Field(
        default_factory=list,
    )

    active_copilot_users: Count | None = None

    @model_validator(mode="after")
    def validate_products(self):

        ids = [
            product.tool_id
            for product in self.products
        ]

        if len(ids) != len(set(ids)):
            raise ValueError(
                "Duplicate product in department"
            )

        for product in self.products:

            if (
                self.directory_users is not None
                and product.assigned_seats is not None
                and product.assigned_seats > self.directory_users
            ):
                raise ValueError(
                    "Product assignments exceed directory users"
                )

        return self


# ============================================================
# SECTION 04 - Cost Centres Overview
# ============================================================


class CostCentresOverview(CostCentreModel):

    snapshot_date: date | None = None

    period_code: Period

    report_refresh_date: date | None = None

    departments: list[DepartmentSummary] = Field(
        default_factory=list,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
    )

    @model_validator(mode="after")
    def validate_departments(self):

        ids = [
            department.department_id
            for department in self.departments
        ]

        if len(ids) != len(set(ids)):
            raise ValueError(
                "Duplicate department"
            )

        if (
            self.snapshot_date is None
            and any(
                department.products
                for department in self.departments
            )
        ):
            raise ValueError(
                "Product assignments require a snapshot date"
            )

        if (
            self.report_refresh_date is None
            and any(
                department.active_copilot_users is not None
                for department in self.departments
            )
        ):
            raise ValueError(
                "Activity counts require a report date"
            )

        return self


# ============================================================
# SECTION 05 - Employee Usage Information
#
# Intended for authorized employee-level responses.
# Missing information remains null.
# ============================================================


class EmployeeUsage(CostCentreModel):

    # Stable Microsoft Graph employee identity.

    employee_id: str | None = Field(
        default=None,
        strict=True,
        min_length=1,
        max_length=128,
        pattern=r"^\S+$",
    )


    display_name: Name | None = None

    copilot_paid: bool | None = Field(
        default=None,
        strict=True,
    )

    teams_premium: bool | None = Field(
        default=None,
        strict=True,
    )

    active_days: Count | None = None

    prompts_all_apps: Count | None = None

    last_activity_date: date | None = None


# ============================================================
# SECTION 06 - Department Employee Directory
# ============================================================


class DepartmentEmployees(CostCentreModel):

    department_id: PositiveId

    period_code: Period

    report_refresh_date: date | None = None

    employees: list[EmployeeUsage] = Field(
        default_factory=list,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
    )

    @model_validator(mode="after")
    def validate_activity(self):

        days = int(self.period_code[1:])

        for row in self.employees:

            if (
                row.active_days is not None
                and row.active_days > days
            ):
                raise ValueError(
                    "Active days exceed the selected period"
                )

            if (
                self.report_refresh_date is None
                and any(
                    value is not None
                    for value in (
                        row.active_days,
                        row.prompts_all_apps,
                        row.last_activity_date,
                    )
                )
            ):
                raise ValueError(
                    "Employee activity requires a report date"
                )

        return self
    # ============================================================
# SECTION 07 - Global Employee Search Result
# ============================================================

class EmployeeSearchResult(CostCentreModel):
    """
    Individual authorized employee search result.
    """

    employee_id: Annotated[
        str,
        Field(
            strict=True,
            min_length=1,
            max_length=128,
            pattern=r"^\S+$",
        ),
    ]

    display_name: Name

    department_id: PositiveId

    department_name: Name


# ============================================================
# SECTION 08 - Global Employee Search Response
# ============================================================

class EmployeeSearchResponse(CostCentreModel):
    """
    Authorized global employee search response.

    A maximum of 20 matching employees can be
    returned in a single response.
    """

    results: list[EmployeeSearchResult] = Field(
        default_factory=list,
        max_length=20,
    )

    total_results: int = Field(
        strict=True,
        ge=0,
        le=20,
    )

    @model_validator(mode="after")
    def validate_search_results(self):
        """
        Validate result count and employee uniqueness.
        """

        if self.total_results != len(self.results):
            raise ValueError(
                "Employee search result count mismatch."
            )

        employee_ids = [
            employee.employee_id.casefold()
            for employee in self.results
        ]

        if len(employee_ids) != len(set(employee_ids)):
            raise ValueError(
                "Duplicate employee search results."
            )

        return self