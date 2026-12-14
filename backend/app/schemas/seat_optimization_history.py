
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.license_history import (
    LicenseHistoryObservation,
)


ProductCategory = Literal[
    "paid_copilot",
    "teams_premium",
]


class ProductLicenseHistory(BaseModel):

    tool_id: int = Field(
        gt=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    tool_name: str = Field(
        min_length=1,
        max_length=255,
    )

    product_category: ProductCategory

    requested_days: int = Field(
        ge=1,
        le=90,
        strict=True,
    )

    observed_days: int = Field(
        default=0,
        ge=0,
        le=90,
        strict=True,
    )

    first_snapshot_date: date | None = None

    latest_snapshot_date: date | None = None

    data_available: bool = False

    coverage_complete: bool = False

    minimum_available_seats: int | None = Field(
        default=None,
        ge=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    maximum_available_seats: int | None = Field(
        default=None,
        ge=0,
        le=9_007_199_254_740_991,
        strict=True,
    )

    capacity_change: int | None = Field(
        default=None,
        ge=-9_007_199_254_740_991,
        le=9_007_199_254_740_991,
        strict=True,
    )

    overallocation_days: int = Field(
        default=0,
        ge=0,
        le=90,
        strict=True,
    )

    observations: list[LicenseHistoryObservation] = Field(
        default_factory=list,
        max_length=90,
    )

    @model_validator(mode="after")
    def validate_product_history(self):

        if self.observed_days != len(self.observations):
            raise ValueError(
                "Observed days do not match snapshot count."
            )

        if self.observed_days > self.requested_days:
            raise ValueError(
                "Observations exceed requested days."
            )

        if self.data_available != bool(self.observations):
            raise ValueError(
                "Historical availability is inconsistent."
            )

        if self.coverage_complete != (
            self.observed_days == self.requested_days
        ):
            raise ValueError(
                "Historical coverage is inconsistent."
            )

        if not self.data_available:

            if any(
                value is not None
                for value in (
                    self.first_snapshot_date,
                    self.latest_snapshot_date,
                    self.minimum_available_seats,
                    self.maximum_available_seats,
                    self.capacity_change,
                )
            ):
                raise ValueError(
                    "Unavailable history contains metrics."
                )

            if self.overallocation_days != 0:
                raise ValueError(
                    "Unavailable history contains exceptions."
                )

            return self

        dates = [
            row.snapshot_date
            for row in self.observations
        ]

        if dates != sorted(set(dates)):
            raise ValueError(
                "Snapshot dates must be unique and ascending."
            )

        if self.first_snapshot_date != dates[0]:
            raise ValueError(
                "First snapshot date is inconsistent."
            )

        if self.latest_snapshot_date != dates[-1]:
            raise ValueError(
                "Latest snapshot date is inconsistent."
            )

        if (
            dates[-1] - dates[0]
        ).days + 1 > self.requested_days:
            raise ValueError(
                "Snapshots exceed the reporting window."
            )

        for row in self.observations:

            if row.product_count != 1:
                raise ValueError(
                    "Product history requires one license product."
                )

            expected_available = max(
                row.enabled_seats - row.assigned_seats,
                0,
            )

            expected_overallocated = max(
                row.assigned_seats - row.enabled_seats,
                0,
            )

            if (
                row.available_seats != expected_available
                or row.overallocated_seats
                != expected_overallocated
            ):
                raise ValueError(
                    "Product inventory does not reconcile."
                )

        available_counts = [
            row.available_seats
            for row in self.observations
        ]

        if self.minimum_available_seats != min(
            available_counts
        ):
            raise ValueError(
                "Minimum available capacity is inconsistent."
            )

        if self.maximum_available_seats != max(
            available_counts
        ):
            raise ValueError(
                "Maximum available capacity is inconsistent."
            )

        expected_change = (
            available_counts[-1] - available_counts[0]
            if len(available_counts) >= 2
            else None
        )

        if self.capacity_change != expected_change:
            raise ValueError(
                "Historical capacity change is inconsistent."
            )

        expected_exceptions = sum(
            row.overallocated_seats > 0
            for row in self.observations
        )

        if self.overallocation_days != expected_exceptions:
            raise ValueError(
                "Overallocation history is inconsistent."
            )

        return self


class SeatOptimizationHistoryReport(BaseModel):

    requested_days: int = Field(
        default=90,
        ge=1,
        le=90,
        strict=True,
    )

    window_start: date

    window_end: date

    data_available: bool = False

    products: list[ProductLicenseHistory] = Field(
        default_factory=list,
    )

    source_limitations: list[str] = Field(
        default_factory=list,
    )

    @model_validator(mode="after")
    def validate_report(self):

        if self.window_start > self.window_end:
            raise ValueError(
                "Invalid historical reporting window."
            )

        if (
            self.window_end - self.window_start
        ).days + 1 != self.requested_days:
            raise ValueError(
                "Reporting window does not match requested days."
            )

        tool_ids = set()

        for product in self.products:

            if product.tool_id in tool_ids:
                raise ValueError(
                    "Duplicate license product."
                )

            tool_ids.add(product.tool_id)

            if product.requested_days != self.requested_days:
                raise ValueError(
                    "Product reporting period is inconsistent."
                )

            for row in product.observations:

                if not (
                    self.window_start
                    <= row.snapshot_date
                    <= self.window_end
                ):
                    raise ValueError(
                        "Snapshot outside requested reporting window."
                    )

        expected_availability = any(
            product.data_available
            for product in self.products
        )

        if self.data_available != expected_availability:
            raise ValueError(
                "Report availability is inconsistent."
            )

        return self
