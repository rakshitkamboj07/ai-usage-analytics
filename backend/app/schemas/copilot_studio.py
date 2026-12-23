"""
AI Usage Pulse - Copilot Studio Response Schemas

Validated aggregate license inventory,
department access and assignment age.
"""

from typing import Annotated, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# ============================================================
# SECTION 01 - Shared Count Validation
# ============================================================

Count = Annotated[
    int,
    Field(ge=0),
]


# ============================================================
# SECTION 02 - Base Response Configuration
# ============================================================

class _Response(BaseModel):

    model_config = ConfigDict(

        from_attributes=True,

        strict=True,

        frozen=True,

        extra="forbid",

        str_strip_whitespace=True,

    )


# ============================================================
# SECTION 03 - Department License Distribution
# ============================================================

class StudioDepartment(_Response):

    department: str = Field(
        min_length=1
    )

    licensed_members: int = Field(
        gt=0
    )

    enabled_members: Count | None


# ============================================================
# SECTION 04 - Product License Availability
# ============================================================

class StudioProductSeats(_Response):

    sku_part_number: str = Field(
        min_length=1
    )

    enabled_seats: Count

    assigned_seats: Count


# ============================================================
# SECTION 05 - License Assignment Age
# ============================================================

class StudioAssignmentAge(_Response):

    days_0_90: Count

    days_91_180: Count

    days_181_plus: Count


# ============================================================
# SECTION 06 - Copilot Studio Dashboard Overview
# ============================================================

class StudioOverviewResponse(_Response):

    retrieved_at: AwareDatetime

    licensed_members: Count

    members_with_names: Count

    members_with_department: Count

    department_count: Count

    minimum_group_size: int = Field(
        ge=10
    )

    departments: tuple[
        StudioDepartment,
        ...,
    ]

    suppressed_members: Count

    unmapped_members: Count

    enabled_members: Count | None

    product_seats: tuple[
        StudioProductSeats,
        ...,
    ] | None

    assignment_age: StudioAssignmentAge | None

    # --------------------------------------------------------
    # SECTION 07 - Data integrity validation
    # --------------------------------------------------------

    @model_validator(mode="after")
    def check_totals(self) -> Self:

        minimum = self.minimum_group_size

        # ----------------------------------------------------
        # Access rate validation
        # ----------------------------------------------------

        def check_access(
            total: int | None,
            count: int,
        ) -> None:

            if total is None:

                return

            if (

                total < count

                or 0 < count < minimum

                or 0 < total - count < minimum

            ):

                raise ValueError(
                    "Invalid or undersized access group."
                )

        check_access(
            self.enabled_members,
            self.licensed_members,
        )

        # ----------------------------------------------------
        # Employee name coverage
        # ----------------------------------------------------

        if (

            self.members_with_names
            > self.licensed_members

        ):

            raise ValueError(
                "Name count exceeds licensed members."
            )

        # ----------------------------------------------------
        # Department mapping validation
        # ----------------------------------------------------

        if (

            self.members_with_department
            + self.unmapped_members
            != self.licensed_members

        ):

            raise ValueError(
                "Department coverage does not reconcile."
            )

        # ----------------------------------------------------
        # Department uniqueness and privacy
        # ----------------------------------------------------

        seen: set[str] = set()

        visible = 0

        unlicensed = 0

        for row in self.departments:

            key = " ".join(
                row.department.split()
            ).casefold()

            if (

                key in seen

                or row.licensed_members < minimum

            ):

                raise ValueError(
                    "Duplicate or undersized department."
                )

            seen.add(key)

            visible += row.licensed_members

            check_access(

                row.enabled_members,

                row.licensed_members,

            )

            if row.enabled_members is not None:

                unlicensed += (

                    row.enabled_members
                    - row.licensed_members

                )

        # ----------------------------------------------------
        # Validate workforce totals
        # ----------------------------------------------------

        if (

            self.enabled_members is not None

            and unlicensed > (

                self.enabled_members
                - self.licensed_members

            )

        ):

            raise ValueError(
                "Department totals exceed enabled members."
            )

        # ----------------------------------------------------
        # Visible and suppressed totals
        # ----------------------------------------------------

        if (

            visible
            + self.suppressed_members
            != self.members_with_department

        ):

            raise ValueError(
                "Department counts do not reconcile."
            )

        # ----------------------------------------------------
        # Suppressed department validation
        # ----------------------------------------------------

        hidden = (

            self.department_count
            - len(seen)

        )

        limit = hidden * (
            minimum - 1
        )

        if (

            hidden < 0

            or not (

                hidden
                <= self.suppressed_members
                <= limit

            )

        ):

            raise ValueError(
                "Invalid suppressed department totals."
            )

        # ----------------------------------------------------
        # Assignment age validation
        # ----------------------------------------------------

        if self.assignment_age is not None:

            ages = (
                self.assignment_age
                .model_dump()
                .values()
            )

            if (

                sum(ages) != self.licensed_members

                or any(

                    0 < n < minimum

                    for n in ages

                )

            ):

                raise ValueError(
                    "Invalid or undersized assignment age band."
                )

        # ----------------------------------------------------
        # Product inventory validation
        # ----------------------------------------------------

        if self.product_seats is not None:

            names = {

                p.sku_part_number.casefold()

                for p in self.product_seats

            }

            if (

                not names

                or len(names)
                != len(self.product_seats)

            ):

                raise ValueError(
                    "Missing or duplicate product."
                )

        return self