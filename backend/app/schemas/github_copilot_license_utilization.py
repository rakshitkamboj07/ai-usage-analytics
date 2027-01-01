"""
GitHub Copilot License Utilization Response Schemas.

Validates synchronized license inventory, developer activity,
usage distributions, cancellation schedules and dashboard KPIs.

All response models reject unexpected fields.
"""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    StrictStr,
    model_validator,
)


# ============================================================
# 01 - Shared Validation Helpers
# ============================================================


REPORTING_PERIOD_DAYS = 28


def _validate_text(value: str) -> str:

    if not value.strip():
        raise ValueError("Text cannot be empty.")

    if value != value.strip():
        raise ValueError("Unexpected surrounding whitespace.")

    return value


def _validate_date(value: str) -> str:

    try:
        parsed = date.fromisoformat(value)

    except ValueError as exc:
        raise ValueError("Invalid ISO date.") from exc

    if parsed.isoformat() != value:
        raise ValueError("Expected YYYY-MM-DD date format.")

    return value


def _validate_timestamp(value: str) -> str:

    try:
        datetime.fromisoformat(value)

    except ValueError as exc:
        raise ValueError("Invalid ISO timestamp.") from exc

    if "T" not in value:
        raise ValueError("Timestamp must include time.")

    return value


def _timestamp_date(value: str) -> date:

    parsed = datetime.fromisoformat(value)

    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(timezone.utc)

    return parsed.date()


def _percentage(
    numerator: int,
    denominator: int,
) -> float | None:

    if denominator == 0:
        return None

    return float(
        (
            Decimal(numerator)
            * Decimal("100")
            / Decimal(denominator)
        ).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )
    )


def _average(
    values: list[int],
) -> float | None:

    if not values:
        return None

    return float(
        (
            Decimal(sum(values))
            / Decimal(len(values))
        ).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )
    )


def _elapsed_days(
    reference: date,
    timestamp: str | None,
) -> int | None:

    if timestamp is None:
        return None

    days = (
        reference - _timestamp_date(timestamp)
    ).days

    return days if days >= 0 else None


# ============================================================
# 02 - Shared Types
# ============================================================


Count = Annotated[
    StrictInt,
    Field(ge=0),
]


PositiveID = Annotated[
    StrictInt,
    Field(gt=0),
]


DayCount = Annotated[
    StrictInt,
    Field(
        ge=0,
        le=REPORTING_PERIOD_DAYS,
    ),
]


Percentage = Annotated[
    float,
    Field(
        strict=True,
        ge=0,
        le=100,
        allow_inf_nan=False,
    ),
]


NonNegativeNumber = Annotated[
    float,
    Field(
        strict=True,
        ge=0,
        allow_inf_nan=False,
    ),
]


Text = Annotated[
    StrictStr,
    Field(
        min_length=1,
        max_length=1000,
    ),
    AfterValidator(_validate_text),
]


ShortText = Annotated[
    StrictStr,
    Field(
        min_length=1,
        max_length=255,
    ),
    AfterValidator(_validate_text),
]


ISODate = Annotated[
    StrictStr,
    AfterValidator(_validate_date),
]


ISOTimestamp = Annotated[
    StrictStr,
    AfterValidator(_validate_timestamp),
]


UsageFrequencyBucket = Literal[
    "0 days",
    "1-5 days",
    "6-10 days",
    "11-15 days",
    "16-20 days",
    "21-28 days",
]


InactivityBucket = Literal[
    "0-7 days",
    "8-14 days",
    "15-30 days",
    "31-60 days",
    "61+ days",
    "No recorded activity",
    "Unknown",
]


LicenseAgeBucket = Literal[
    "0-30 days",
    "31-60 days",
    "61-90 days",
    "91-180 days",
    "181-365 days",
    "366+ days",
    "Unknown",
]


InactivityStatus = Literal[
    "recently_active",
    "moderately_active",
    "low_activity",
    "inactive",
    "prolonged_inactivity",
    "unknown",
]


CancellationStatus = Literal[
    "none",
    "scheduled",
    "past_due",
]


InsightSeverity = Literal[
    "info",
    "warning",
    "success",
    "critical",
]


# ============================================================
# 03 - Distribution Constants
# ============================================================


USAGE_BUCKETS = (
    "0 days",
    "1-5 days",
    "6-10 days",
    "11-15 days",
    "16-20 days",
    "21-28 days",
)


INACTIVITY_BUCKETS = (
    "0-7 days",
    "8-14 days",
    "15-30 days",
    "31-60 days",
    "61+ days",
    "No recorded activity",
    "Unknown",
)


AGE_BUCKETS = (
    "0-30 days",
    "31-60 days",
    "61-90 days",
    "91-180 days",
    "181-365 days",
    "366+ days",
    "Unknown",
)


UTILIZATION_BUCKETS = (
    "Active",
    "No usage records",
    "Other non-active status",
)


# ============================================================
# 04 - Classification Helpers
# ============================================================


def _usage_bucket(days: int) -> str:

    if days == 0:
        return "0 days"

    if days <= 5:
        return "1-5 days"

    if days <= 10:
        return "6-10 days"

    if days <= 15:
        return "11-15 days"

    if days <= 20:
        return "16-20 days"

    return "21-28 days"


def _age_bucket(days: int | None) -> str:

    if days is None:
        return "Unknown"

    if days <= 30:
        return "0-30 days"

    if days <= 60:
        return "31-60 days"

    if days <= 90:
        return "61-90 days"

    if days <= 180:
        return "91-180 days"

    if days <= 365:
        return "181-365 days"

    return "366+ days"


def _inactivity_bucket(
    days: int | None,
    has_timestamp: bool,
) -> str:

    if days is None:

        if not has_timestamp:
            return "No recorded activity"

        return "Unknown"

    if days <= 7:
        return "0-7 days"

    if days <= 14:
        return "8-14 days"

    if days <= 30:
        return "15-30 days"

    if days <= 60:
        return "31-60 days"

    return "61+ days"


def _inactivity_status(
    days: int | None,
) -> str:

    if days is None:
        return "unknown"

    if days <= 7:
        return "recently_active"

    if days <= 14:
        return "moderately_active"

    if days <= 30:
        return "low_activity"

    if days <= 60:
        return "inactive"

    return "prolonged_inactivity"


# ============================================================
# 05 - Base Response Model
# ============================================================


class GitHubLicenseBaseModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        strict=True,
        allow_inf_nan=False,
    )


# ============================================================
# 06 - License Utilization KPIs
# ============================================================


class GitHubLicenseUtilizationKPIs(
    GitHubLicenseBaseModel
):

    assigned_licenses: Count

    active_licenses: Count

    licenses_without_observed_activity: Count

    no_usage_records: Count

    no_last_activity_recorded: Count

    pending_cancellations: Count

    inactive_over_30_days: Count

    inactive_over_60_days: Count

    utilization_percentage: Percentage | None

    no_usage_percentage: Percentage | None

    pending_cancellation_percentage: Percentage | None

    average_active_days_per_active_license: (
        NonNegativeNumber | None
    )

    maximum_active_days: DayCount | None

    average_license_age_days: (
        NonNegativeNumber | None
    )

    @model_validator(mode="after")
    def validate_kpis(self) -> Self:

        assigned = self.assigned_licenses

        counts = (
            self.active_licenses,
            self.licenses_without_observed_activity,
            self.no_usage_records,
            self.no_last_activity_recorded,
            self.pending_cancellations,
            self.inactive_over_30_days,
            self.inactive_over_60_days,
        )

        if any(value > assigned for value in counts):
            raise ValueError(
                "License counts exceed assigned inventory."
            )

        if (
            self.active_licenses
            + self.licenses_without_observed_activity
            != assigned
        ):
            raise ValueError(
                "Active license totals do not reconcile."
            )

        if (
            self.no_usage_records
            > self.licenses_without_observed_activity
        ):
            raise ValueError(
                "Missing usage count exceeds "
                "licenses without observed activity."
            )

        if (
            self.inactive_over_60_days
            > self.inactive_over_30_days
        ):
            raise ValueError(
                "Inactivity counts are inconsistent."
            )

        if self.utilization_percentage != _percentage(
            self.active_licenses,
            assigned,
        ):
            raise ValueError(
                "Incorrect utilization percentage."
            )

        if self.no_usage_percentage != _percentage(
            self.no_usage_records,
            assigned,
        ):
            raise ValueError(
                "Incorrect no-usage percentage."
            )

        if (
            self.pending_cancellation_percentage
            != _percentage(
                self.pending_cancellations,
                assigned,
            )
        ):
            raise ValueError(
                "Incorrect cancellation percentage."
            )

        average = (
            self.average_active_days_per_active_license
        )

        if average is not None and average > 28:
            raise ValueError(
                "Average active days exceed reporting period."
            )

        if self.active_licenses == 0:

            if average is not None:
                raise ValueError(
                    "Average active days must be unavailable."
                )

        elif average is None or average < 1:

            raise ValueError(
                "Active license average is invalid."
            )

        if assigned == 0 and (
            self.maximum_active_days is not None
            or self.average_license_age_days is not None
        ):
            raise ValueError(
                "Empty inventory contains calculated averages."
            )

        return self


# ============================================================
# 07 - Generic Distribution
# ============================================================


class GitHubLicenseDistributionItem(
    GitHubLicenseBaseModel
):

    label: ShortText

    count: Count

    percentage: Percentage | None


# ============================================================
# 08 - License Plan Distribution
# ============================================================


class GitHubLicensePlanDistribution(
    GitHubLicenseBaseModel
):

    license_plan: ShortText

    assigned_licenses: Count

    active_licenses: Count

    no_usage_records: Count

    pending_cancellations: Count

    utilization_percentage: Percentage | None

    inventory_percentage: Percentage | None

    @model_validator(mode="after")
    def validate_plan(self) -> Self:

        assigned = self.assigned_licenses

        if assigned == 0:
            raise ValueError(
                "Plan distribution contains an empty plan."
            )

        if (
            self.active_licenses
            + self.no_usage_records
            > assigned
        ):
            raise ValueError(
                "Plan activity counts exceed assignments."
            )

        if self.pending_cancellations > assigned:
            raise ValueError(
                "Plan cancellations exceed assignments."
            )

        if self.utilization_percentage != _percentage(
            self.active_licenses,
            assigned,
        ):
            raise ValueError(
                "Incorrect plan utilization percentage."
            )

        return self


# ============================================================
# 09 - License Age vs Activity
# ============================================================


class GitHubLicenseAgeActivity(
    GitHubLicenseBaseModel
):

    label: LicenseAgeBucket

    assigned_licenses: Count

    active_licenses: Count

    no_usage_records: Count

    utilization_percentage: Percentage | None

    average_active_days: NonNegativeNumber | None

    @model_validator(mode="after")
    def validate_age_activity(self) -> Self:

        if (
            self.active_licenses
            + self.no_usage_records
            > self.assigned_licenses
        ):
            raise ValueError(
                "License age activity totals are inconsistent."
            )

        if self.utilization_percentage != _percentage(
            self.active_licenses,
            self.assigned_licenses,
        ):
            raise ValueError(
                "Incorrect age group utilization."
            )

        if (
            self.average_active_days is not None
            and self.average_active_days > 28
        ):
            raise ValueError(
                "Age group average exceeds reporting period."
            )

        if (
            self.assigned_licenses == 0
            and self.average_active_days is not None
        ):
            raise ValueError(
                "Empty age group contains activity averages."
            )

        return self


# ============================================================
# 10 - Developer License Inventory
# ============================================================


class GitHubLicenseDeveloper(
    GitHubLicenseBaseModel
):

    github_user_id: PositiveID

    github_login: ShortText

    license_assigned: StrictBool

    license_plan: ShortText

    license_created_at: ISOTimestamp | None

    license_age_days: Count | None

    license_age_bucket: LicenseAgeBucket

    license_last_activity_at: ISOTimestamp | None

    last_activity_editor: ShortText | None

    inactive_days: Count | None

    inactivity_bucket: InactivityBucket

    inactivity_status: InactivityStatus

    activity_status: ShortText

    is_active: StrictBool

    has_usage_records: StrictBool

    active_days: DayCount

    reported_days: DayCount

    known_activity_days: DayCount

    telemetry_days: DayCount

    usage_frequency_bucket: UsageFrequencyBucket

    first_observed_activity: ISODate | None

    last_observed_activity: ISODate | None

    pending_cancellation: StrictBool

    pending_cancellation_date: ISODate | None

    days_until_cancellation: StrictInt | None

    cancellation_status: CancellationStatus

    @model_validator(mode="after")
    def validate_developer(self) -> Self:

        if not self.license_assigned:
            raise ValueError(
                "Unassigned developer in license inventory."
            )

        if not (
            self.active_days
            <= self.known_activity_days
            <= self.reported_days
            <= REPORTING_PERIOD_DAYS
        ):
            raise ValueError(
                "Developer reporting days are inconsistent."
            )

        if self.is_active != (self.active_days > 0):
            raise ValueError(
                "Developer active flag is inconsistent."
            )

        if self.is_active != (
            self.activity_status == "active"
        ):
            raise ValueError(
                "Developer activity status is inconsistent."
            )

        if self.has_usage_records != (
            self.reported_days > 0
        ):
            raise ValueError(
                "Usage availability is inconsistent."
            )

        if (
            self.activity_status == "no_usage_records"
        ) != (self.reported_days == 0):

            raise ValueError(
                "Missing usage status is inconsistent."
            )

        if self.usage_frequency_bucket != _usage_bucket(
            self.active_days
        ):
            raise ValueError(
                "Incorrect usage frequency classification."
            )

        if self.license_age_bucket != _age_bucket(
            self.license_age_days
        ):
            raise ValueError(
                "Incorrect license age classification."
            )

        if self.inactivity_bucket != _inactivity_bucket(
            self.inactive_days,
            self.license_last_activity_at is not None,
        ):
            raise ValueError(
                "Incorrect inactivity classification."
            )

        if self.inactivity_status != _inactivity_status(
            self.inactive_days
        ):
            raise ValueError(
                "Incorrect inactivity status."
            )

        if (
            self.license_created_at is None
            and self.license_age_days is not None
        ):
            raise ValueError(
                "License age requires an assignment date."
            )

        if (
            self.license_last_activity_at is None
            and self.inactive_days is not None
        ):
            raise ValueError(
                "Inactive days require a last activity date."
            )

        if self.active_days == 0:

            if (
                self.first_observed_activity is not None
                or self.last_observed_activity is not None
            ):
                raise ValueError(
                    "Developer without activity contains "
                    "observed activity dates."
                )

        else:

            if (
                self.first_observed_activity is None
                or self.last_observed_activity is None
            ):
                raise ValueError(
                    "Active developer requires activity dates."
                )

            if (
                self.first_observed_activity
                > self.last_observed_activity
            ):
                raise ValueError(
                    "Observed activity dates are reversed."
                )

        if self.pending_cancellation_date is None:

            if (
                self.pending_cancellation
                or self.days_until_cancellation is not None
                or self.cancellation_status != "none"
            ):
                raise ValueError(
                    "Cancellation data requires a date."
                )

        else:

            if self.days_until_cancellation is None:
                raise ValueError(
                    "Cancellation countdown is unavailable."
                )

            scheduled = self.days_until_cancellation >= 0

            expected_status = (
                "scheduled"
                if scheduled
                else "past_due"
            )

            if (
                self.pending_cancellation != scheduled
                or self.cancellation_status != expected_status
            ):
                raise ValueError(
                    "Cancellation status is inconsistent."
                )

        return self


# ============================================================
# 11 - Pending Cancellation
# ============================================================


class GitHubLicensePendingCancellation(
    GitHubLicenseBaseModel
):

    github_user_id: PositiveID

    github_login: ShortText

    license_plan: ShortText

    license_created_at: ISOTimestamp | None

    license_last_activity_at: ISOTimestamp | None

    active_days: DayCount

    activity_status: ShortText

    pending_cancellation_date: ISODate

    days_until_cancellation: Count

    @model_validator(mode="after")
    def validate_cancellation(self) -> Self:

        if (
            self.activity_status == "active"
        ) != (self.active_days > 0):

            raise ValueError(
                "Cancellation activity status is inconsistent."
            )

        return self


# ============================================================
# 12 - License Utilization Insights
# ============================================================


class GitHubLicenseInsight(
    GitHubLicenseBaseModel
):

    code: Annotated[
        StrictStr,
        Field(
            min_length=1,
            max_length=100,
            pattern=r"^[a-z][a-z0-9_]*$",
        ),
    ]

    severity: InsightSeverity

    title: ShortText

    description: Text


# ============================================================
# 13 - Data Quality
# ============================================================


class GitHubLicenseDataQuality(
    GitHubLicenseBaseModel
):

    reporting_days: DayCount

    observed_days: DayCount

    complete_enterprise_reporting_period: StrictBool

    inventory_reconciled: StrictBool

    developers_with_usage_records: Count

    developers_without_usage_records: Count

    missing_last_activity: Count

    missing_assignment_date: Count

    invalid_activity_dates: Count

    invalid_assignment_dates: Count

    past_due_cancellations: Count

    limitations: list[Text]

    @model_validator(mode="after")
    def validate_data_quality(self) -> Self:

        if self.reporting_days != REPORTING_PERIOD_DAYS:
            raise ValueError(
                "Unexpected GitHub reporting period."
            )

        if self.observed_days > self.reporting_days:
            raise ValueError(
                "Observed days exceed the reporting period."
            )

        if (
            self.complete_enterprise_reporting_period
            != (self.observed_days == self.reporting_days)
        ):
            raise ValueError(
                "Reporting coverage flag is inconsistent."
            )

        if not self.inventory_reconciled:
            raise ValueError(
                "License inventory does not reconcile."
            )

        if len(self.limitations) != len(
            set(self.limitations)
        ):
            raise ValueError(
                "Duplicate data quality limitations."
            )

        return self


# ============================================================
# 14 - Distribution Reconciliation
# ============================================================


def _validate_distribution(
    items: list[GitHubLicenseDistributionItem],
    expected_labels: tuple[str, ...],
    expected_counts: Counter[str],
    total: int,
) -> None:

    labels = tuple(
        item.label
        for item in items
    )

    if labels != expected_labels:
        raise ValueError(
            "Distribution categories are missing, "
            "duplicated or incorrectly ordered."
        )

    if sum(item.count for item in items) != total:
        raise ValueError(
            "Distribution totals do not reconcile."
        )

    for item in items:

        if item.count != expected_counts[item.label]:
            raise ValueError(
                "Distribution count does not match inventory."
            )

        if item.percentage != _percentage(
            item.count,
            total,
        ):
            raise ValueError(
                "Distribution percentage is incorrect."
            )


# ============================================================
# 15 - Main License Utilization Response
# ============================================================


class GitHubCopilotLicenseUtilizationResponse(
    GitHubLicenseBaseModel
):

    data_available: StrictBool

    enterprise: ShortText

    snapshot_id: PositiveID | None

    report_start: ISODate | None

    report_end: ISODate | None

    inventory_retrieved_at: ISOTimestamp | None

    reference_date: ISODate | None

    last_sync_at: ISOTimestamp | None

    kpis: GitHubLicenseUtilizationKPIs | None

    utilization_distribution: list[
        GitHubLicenseDistributionItem
    ]

    usage_frequency: list[
        GitHubLicenseDistributionItem
    ]

    inactivity_distribution: list[
        GitHubLicenseDistributionItem
    ]

    license_age_distribution: list[
        GitHubLicenseDistributionItem
    ]

    license_age_activity: list[
        GitHubLicenseAgeActivity
    ]

    plan_distribution: list[
        GitHubLicensePlanDistribution
    ]

    pending_cancellations: list[
        GitHubLicensePendingCancellation
    ]

    developers: list[
        GitHubLicenseDeveloper
    ]

    insights: list[
        GitHubLicenseInsight
    ]

    data_quality: GitHubLicenseDataQuality | None

    # --------------------------------------------------------
    # Empty dashboard validation
    # --------------------------------------------------------

    def _validate_empty_dashboard(self) -> None:

        unavailable_fields = (
            self.snapshot_id,
            self.report_start,
            self.report_end,
            self.inventory_retrieved_at,
            self.reference_date,
            self.last_sync_at,
            self.kpis,
            self.data_quality,
        )

        if any(
            value is not None
            for value in unavailable_fields
        ):
            raise ValueError(
                "Unavailable dashboard contains snapshot data."
            )

        collections = (
            self.utilization_distribution,
            self.usage_frequency,
            self.inactivity_distribution,
            self.license_age_distribution,
            self.license_age_activity,
            self.plan_distribution,
            self.pending_cancellations,
            self.developers,
            self.insights,
        )

        if any(collections):
            raise ValueError(
                "Unavailable dashboard contains analytics."
            )

    # --------------------------------------------------------
    # Reporting period validation
    # --------------------------------------------------------

    def _validate_reporting_period(self) -> None:

        if (
            self.snapshot_id is None
            or self.report_start is None
            or self.report_end is None
            or self.inventory_retrieved_at is None
            or self.reference_date is None
            or self.last_sync_at is None
        ):
            raise ValueError(
                "Available dashboard requires snapshot metadata."
            )

        start = date.fromisoformat(self.report_start)

        end = date.fromisoformat(self.report_end)

        period_days = (end - start).days + 1

        if period_days != REPORTING_PERIOD_DAYS:
            raise ValueError(
                "Expected a 28-day reporting period."
            )

        reference = date.fromisoformat(
            self.reference_date
        )

        if reference != _timestamp_date(
            self.inventory_retrieved_at
        ):
            raise ValueError(
                "Inventory reference date is inconsistent."
            )

        for developer in self.developers:

            expected_age = _elapsed_days(
                reference,
                developer.license_created_at,
            )

            expected_inactivity = _elapsed_days(
                reference,
                developer.license_last_activity_at,
            )

            if developer.license_age_days != expected_age:
                raise ValueError(
                    "Developer license age is incorrect."
                )

            if developer.inactive_days != expected_inactivity:
                raise ValueError(
                    "Developer inactivity duration is incorrect."
                )

            for observed_date in (
                developer.first_observed_activity,
                developer.last_observed_activity,
            ):

                if observed_date is None:
                    continue

                observed = date.fromisoformat(
                    observed_date
                )

                if not start <= observed <= end:
                    raise ValueError(
                        "Developer activity is outside "
                        "the reporting period."
                    )

            if developer.pending_cancellation_date is not None:

                cancellation_date = date.fromisoformat(
                    developer.pending_cancellation_date
                )

                remaining = (
                    cancellation_date - reference
                ).days

                if (
                    developer.days_until_cancellation
                    != remaining
                ):
                    raise ValueError(
                        "Cancellation countdown is incorrect."
                    )

    # --------------------------------------------------------
    # Developer inventory validation
    # --------------------------------------------------------

    def _validate_developer_inventory(self) -> None:

        ids = {
            developer.github_user_id
            for developer in self.developers
        }

        logins = {
            developer.github_login.casefold()
            for developer in self.developers
        }

        if (
            len(ids) != len(self.developers)
            or len(logins) != len(self.developers)
        ):
            raise ValueError(
                "Duplicate developer in license inventory."
            )

    # --------------------------------------------------------
    # KPI reconciliation
    # --------------------------------------------------------

    def _validate_kpi_reconciliation(self) -> None:

        if self.kpis is None:
            raise ValueError(
                "License KPIs are unavailable."
            )

        kpis = self.kpis

        developers = self.developers

        if kpis.assigned_licenses != len(developers):
            raise ValueError(
                "Assigned license inventory mismatch."
            )

        expected_counts = {

            "active_licenses": sum(
                row.is_active
                for row in developers
            ),

            "no_usage_records": sum(
                not row.has_usage_records
                for row in developers
            ),

            "no_last_activity_recorded": sum(
                row.license_last_activity_at is None
                for row in developers
            ),

            "pending_cancellations": sum(
                row.pending_cancellation
                for row in developers
            ),

            "inactive_over_30_days": sum(
                row.inactive_days is not None
                and row.inactive_days > 30
                for row in developers
            ),

            "inactive_over_60_days": sum(
                row.inactive_days is not None
                and row.inactive_days > 60
                for row in developers
            ),
        }

        for field, expected in expected_counts.items():

            if getattr(kpis, field) != expected:
                raise ValueError(
                    f"License KPI mismatch for {field}."
                )

        active_days = [
            row.active_days
            for row in developers
            if row.is_active
        ]

        ages = [
            row.license_age_days
            for row in developers
            if row.license_age_days is not None
        ]

        expected_maximum = max(
            (
                row.active_days
                for row in developers
            ),
            default=None,
        )

        if kpis.maximum_active_days != expected_maximum:
            raise ValueError(
                "Maximum active days do not reconcile."
            )

        if (
            kpis.average_active_days_per_active_license
            != _average(active_days)
        ):
            raise ValueError(
                "Average active days do not reconcile."
            )

        if kpis.average_license_age_days != _average(ages):
            raise ValueError(
                "Average license age does not reconcile."
            )

    # --------------------------------------------------------
    # Dashboard distribution validation
    # --------------------------------------------------------

    def _validate_distributions(self) -> None:

        developers = self.developers

        total = len(developers)

        utilization_counts: Counter[str] = Counter()

        for developer in developers:

            if developer.is_active:

                utilization_counts["Active"] += 1

            elif not developer.has_usage_records:

                utilization_counts[
                    "No usage records"
                ] += 1

            else:

                utilization_counts[
                    "Other non-active status"
                ] += 1

        _validate_distribution(
            self.utilization_distribution,
            UTILIZATION_BUCKETS,
            utilization_counts,
            total,
        )

        _validate_distribution(
            self.usage_frequency,
            USAGE_BUCKETS,
            Counter(
                row.usage_frequency_bucket
                for row in developers
            ),
            total,
        )

        _validate_distribution(
            self.inactivity_distribution,
            INACTIVITY_BUCKETS,
            Counter(
                row.inactivity_bucket
                for row in developers
            ),
            total,
        )

        _validate_distribution(
            self.license_age_distribution,
            AGE_BUCKETS,
            Counter(
                row.license_age_bucket
                for row in developers
            ),
            total,
        )

    # --------------------------------------------------------
    # License plan validation
    # --------------------------------------------------------

    def _validate_plans(self) -> None:

        plans = [
            row.license_plan
            for row in self.plan_distribution
        ]

        expected_plans = sorted({
            row.license_plan
            for row in self.developers
        })

        if plans != expected_plans:
            raise ValueError(
                "License plan distribution is inconsistent."
            )

        for plan in self.plan_distribution:

            records = [
                row
                for row in self.developers
                if row.license_plan == plan.license_plan
            ]

            if plan.assigned_licenses != len(records):
                raise ValueError(
                    "Plan assignment total mismatch."
                )

            if plan.active_licenses != sum(
                row.is_active
                for row in records
            ):
                raise ValueError(
                    "Plan active license total mismatch."
                )

            if plan.no_usage_records != sum(
                not row.has_usage_records
                for row in records
            ):
                raise ValueError(
                    "Plan missing usage total mismatch."
                )

            if plan.pending_cancellations != sum(
                row.pending_cancellation
                for row in records
            ):
                raise ValueError(
                    "Plan cancellation total mismatch."
                )

            if plan.inventory_percentage != _percentage(
                len(records),
                len(self.developers),
            ):
                raise ValueError(
                    "Plan inventory percentage mismatch."
                )

    # --------------------------------------------------------
    # License age activity validation
    # --------------------------------------------------------

    def _validate_age_activity(self) -> None:

        labels = tuple(
            row.label
            for row in self.license_age_activity
        )

        if labels != AGE_BUCKETS:
            raise ValueError(
                "License age activity categories are invalid."
            )

        for group in self.license_age_activity:

            records = [
                row
                for row in self.developers
                if row.license_age_bucket == group.label
            ]

            if group.assigned_licenses != len(records):
                raise ValueError(
                    "Age group license count mismatch."
                )

            if group.active_licenses != sum(
                row.is_active
                for row in records
            ):
                raise ValueError(
                    "Age group active license mismatch."
                )

            if group.no_usage_records != sum(
                not row.has_usage_records
                for row in records
            ):
                raise ValueError(
                    "Age group missing usage mismatch."
                )

            expected_average = _average([
                row.active_days
                for row in records
                if row.known_activity_days > 0
            ])

            if group.average_active_days != expected_average:
                raise ValueError(
                    "Age group activity average mismatch."
                )

    # --------------------------------------------------------
    # Pending cancellation validation
    # --------------------------------------------------------

    def _validate_cancellations(self) -> None:

        expected = {
            row.github_user_id: row
            for row in self.developers
            if row.pending_cancellation
        }

        actual_ids = [
            row.github_user_id
            for row in self.pending_cancellations
        ]

        if len(actual_ids) != len(set(actual_ids)):
            raise ValueError(
                "Duplicate cancellation record."
            )

        if set(actual_ids) != set(expected):
            raise ValueError(
                "Cancellation inventory does not reconcile."
            )

        for cancellation in self.pending_cancellations:

            developer = expected[
                cancellation.github_user_id
            ]

            for field in type(cancellation).model_fields:

                if getattr(
                    cancellation,
                    field,
                ) != getattr(
                    developer,
                    field,
                ):
                    raise ValueError(
                        "Cancellation record differs "
                        "from developer inventory."
                    )

        ordering = [
            (
                row.pending_cancellation_date,
                row.github_login.casefold(),
            )
            for row in self.pending_cancellations
        ]

        if ordering != sorted(ordering):
            raise ValueError(
                "Cancellation records are incorrectly ordered."
            )

    # --------------------------------------------------------
    # Data quality reconciliation
    # --------------------------------------------------------

    def _validate_quality(self) -> None:

        if self.data_quality is None:
            raise ValueError(
                "Data quality information is unavailable."
            )

        quality = self.data_quality

        developers = self.developers

        expected = {

            "developers_with_usage_records": sum(
                row.has_usage_records
                for row in developers
            ),

            "developers_without_usage_records": sum(
                not row.has_usage_records
                for row in developers
            ),

            "missing_last_activity": sum(
                row.license_last_activity_at is None
                for row in developers
            ),

            "missing_assignment_date": sum(
                row.license_created_at is None
                for row in developers
            ),

            "invalid_activity_dates": sum(
                row.license_last_activity_at is not None
                and row.inactive_days is None
                for row in developers
            ),

            "invalid_assignment_dates": sum(
                row.license_created_at is not None
                and row.license_age_days is None
                for row in developers
            ),

            "past_due_cancellations": sum(
                row.cancellation_status == "past_due"
                for row in developers
            ),
        }

        for field, value in expected.items():

            if getattr(quality, field) != value:
                raise ValueError(
                    f"Data quality mismatch for {field}."
                )

    # --------------------------------------------------------
    # Complete response validation
    # --------------------------------------------------------

    @model_validator(mode="after")
    def validate_dashboard(self) -> Self:

        if not self.data_available:

            self._validate_empty_dashboard()

            return self

        if self.kpis is None or self.data_quality is None:
            raise ValueError(
                "Available dashboard requires KPIs "
                "and data quality information."
            )

        self._validate_reporting_period()

        self._validate_developer_inventory()

        self._validate_kpi_reconciliation()

        self._validate_distributions()

        self._validate_plans()

        self._validate_age_activity()

        self._validate_cancellations()

        self._validate_quality()

        insight_codes = [
            insight.code
            for insight in self.insights
        ]

        if len(insight_codes) != len(set(insight_codes)):
            raise ValueError(
                "Duplicate license utilization insight."
            )

        return self


# ============================================================
# 16 - Public Exports
# ============================================================


__all__ = [
    "GitHubLicenseUtilizationKPIs",
    "GitHubLicenseDistributionItem",
    "GitHubLicensePlanDistribution",
    "GitHubLicenseAgeActivity",
    "GitHubLicenseDeveloper",
    "GitHubLicensePendingCancellation",
    "GitHubLicenseInsight",
    "GitHubLicenseDataQuality",
    "GitHubCopilotLicenseUtilizationResponse",
]