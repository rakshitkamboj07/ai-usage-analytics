
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator


# =========================================
# SECTION 01 - Historical License Observation
# =========================================


class LicenseHistoryObservation(BaseModel):
    """
    Organization-level license inventory observation.

    Each observation represents a verified inventory
    snapshot, not employee activity or feature usage.
    """

    snapshot_date: date

    enabled_seats: int = Field(
        ge=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    assigned_seats: int = Field(
        ge=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    available_seats: int = Field(
        ge=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    overallocated_seats: int = Field(
        ge=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    allocation_percent: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

    product_count: int = Field(
        ge=1,
        le=2_147_483_647,
        strict=True,
    )

    # =========================================
    # SECTION 02 - Observation Validation
    # =========================================

    @model_validator(mode="after")
    def validate_inventory(self):
        if self.available_seats > self.enabled_seats:
            raise ValueError(
                "Available seats exceed enabled seats."
            )

        if self.overallocated_seats > self.assigned_seats:
            raise ValueError(
                "Overallocated seats exceed assigned seats."
            )

        if (
            self.assigned_seats - self.overallocated_seats
            != self.enabled_seats - self.available_seats
        ):
            raise ValueError(
                "License inventory counts do not reconcile."
            )

        if self.enabled_seats == 0:
            if self.allocation_percent is not None:
                raise ValueError(
                    "Allocation percentage requires "
                    "positive enabled capacity."
                )

            return self

        expected_percent = round(
            self.assigned_seats
            / self.enabled_seats
            * 100,
            2,
        )

        if self.allocation_percent is None:
            raise ValueError(
                "Allocation percentage is missing."
            )

        if abs(
            self.allocation_percent - expected_percent
        ) > 0.000001:
            raise ValueError(
                "Allocation percentage does not reconcile "
                "with inventory counts."
            )

        return self


# =========================================
# SECTION 03 - Historical License Response
# =========================================


class LicenseHistoryReport(BaseModel):
    """
    Historical organization-level Teams Premium
    license inventory.

    Missing dates must not be fabricated or
    replaced with zero-valued observations.
    """

    product_category: Literal["teams_premium"] = (
        "teams_premium"
    )

    requested_days: int = Field(
        default=90,
        ge=1,
        le=90,
        strict=True,
    )

    period_start: date | None = None

    period_end: date | None = None

    latest_snapshot_date: date | None = None

    data_available: bool = False

    observations: list[LicenseHistoryObservation] = Field(
        default_factory=list,
        max_length=90,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
    )

    # =========================================
    # SECTION 04 - Report Validation
    # =========================================

    @model_validator(mode="after")
    def validate_history(self):

        if not self.data_available:
            if self.observations:
                raise ValueError(
                    "Unavailable history cannot "
                    "contain observations."
                )

            if any(
                value is not None
                for value in (
                    self.period_start,
                    self.period_end,
                    self.latest_snapshot_date,
                )
            ):
                raise ValueError(
                    "Unavailable history cannot "
                    "contain snapshot dates."
                )

            return self

        if not self.observations:
            raise ValueError(
                "Available history requires observations."
            )

        if (
            self.period_start is None
            or self.period_end is None
            or self.latest_snapshot_date is None
        ):
            raise ValueError(
                "Historical reporting dates are missing."
            )

        dates = [
            observation.snapshot_date
            for observation in self.observations
        ]

        if dates != sorted(set(dates)):
            raise ValueError(
                "Historical observations must have "
                "unique dates in ascending order."
            )

        if dates[0] != self.period_start:
            raise ValueError(
                "First observation does not match "
                "the period start."
            )

        if dates[-1] != self.period_end:
            raise ValueError(
                "Last observation does not match "
                "the period end."
            )

        if self.latest_snapshot_date != dates[-1]:
            raise ValueError(
                "Latest snapshot date is inconsistent."
            )

        if (
            self.period_end - self.period_start
        ).days + 1 > self.requested_days:
            raise ValueError(
                "Observations exceed the requested "
                "reporting window."
            )

        return self


# =========================================
# DATA INTEGRITY NOTES
# =========================================
#
# - Organization-level inventory only.
# - No individual employee information.
# - No fabricated historical observations.
# - Allocation can exceed 100 percent.
# - Zero enabled capacity produces a null rate.
# - Availability is calculated per product.
# - Missing historical dates remain missing.
# - Counts remain safe for JavaScript consumers.
#
# =========================================
