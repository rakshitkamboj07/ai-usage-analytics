"""
AI Usage Pulse - Administration Overview Schema.

Provides validated, read-only response contracts for
administrator operational monitoring.

This module does not perform database queries,
Microsoft Graph requests or synchronization operations.
"""

from __future__ import annotations

from datetime import date, datetime

from typing import Annotated, Literal, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    model_validator,
)


# ============================================================
# SECTION 01 - Reusable Validation Types
# ============================================================

NonNegativeCount = Annotated[
    int,
    Field(
        ge=0,
        strict=True,
    ),
]


PositiveIdentifier = Annotated[
    int,
    Field(
        gt=0,
        strict=True,
    ),
]


DurationSeconds = Annotated[
    float,
    Field(
        ge=0,
        allow_inf_nan=False,
    ),
]


SyncStatus = Literal[
    "running",
    "succeeded",
    "failed",
    "interrupted",
]


TriggerType = Literal[
    "manual",
    "scheduled",
]


ExecutionMode = Literal[
    "live",
    "dry_run",
]


SyncErrorCode = Literal[
    "configuration_error",
    "credential_error",
    "graph_request_error",
    "data_validation_error",
    "database_error",
    "timeout",
    "interrupted",
    "unexpected_error",
]


# ============================================================
# SECTION 02 - Base Administration Schema
# ============================================================

class AdminBaseSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        frozen=True,
        allow_inf_nan=False,
    )


# ============================================================
# SECTION 03 - Synchronization Statistics
# ============================================================

class AdminSyncStatistics(AdminBaseSchema):

    total_runs: NonNegativeCount

    successful_runs: NonNegativeCount

    failed_runs: NonNegativeCount

    interrupted_runs: NonNegativeCount

    running_runs: NonNegativeCount

    scheduled_runs: NonNegativeCount

    manual_runs: NonNegativeCount

    @model_validator(mode="after")
    def validate_run_counts(self) -> Self:

        status_total = (

            self.successful_runs

            + self.failed_runs

            + self.interrupted_runs

            + self.running_runs

        )

        if status_total != self.total_runs:

            raise ValueError(
                "Synchronization status counts do not "
                "match the total number of runs."
            )

        trigger_total = (

            self.scheduled_runs

            + self.manual_runs

        )

        if trigger_total != self.total_runs:

            raise ValueError(
                "Synchronization trigger counts do not "
                "match the total number of runs."
            )

        return self

    @computed_field
    @property
    def completed_runs(self) -> int:

        return (

            self.successful_runs

            + self.failed_runs

            + self.interrupted_runs

        )

    @computed_field
    @property
    def success_rate_percent(self) -> float | None:

        completed = self.completed_runs

        if completed == 0:

            return None

        return round(

            (
                self.successful_runs
                / completed
            ) * 100,

            2,

        )

    @computed_field
    @property
    def failure_rate_percent(self) -> float | None:

        completed = self.completed_runs

        if completed == 0:

            return None

        return round(

            (
                self.failed_runs
                / completed
            ) * 100,

            2,

        )

    @computed_field
    @property
    def interruption_rate_percent(self) -> float | None:

        completed = self.completed_runs

        if completed == 0:

            return None

        return round(

            (
                self.interrupted_runs
                / completed
            ) * 100,

            2,

        )


# ============================================================
# SECTION 04 - Synchronization Performance
# ============================================================

class AdminSyncPerformance(AdminBaseSchema):

    last_successful_sync: AwareDatetime | None = None

    last_failed_sync: AwareDatetime | None = None

    last_interrupted_sync: AwareDatetime | None = None

    last_started_sync: AwareDatetime | None = None

    average_success_duration_seconds: (
        DurationSeconds | None
    ) = None

    maximum_success_duration_seconds: (
        DurationSeconds | None
    ) = None

    minimum_success_duration_seconds: (
        DurationSeconds | None
    ) = None

    @model_validator(mode="after")
    def validate_duration_statistics(self) -> Self:

        average = self.average_success_duration_seconds

        maximum = self.maximum_success_duration_seconds

        minimum = self.minimum_success_duration_seconds

        if (
            minimum is not None

            and maximum is not None

            and minimum > maximum
        ):

            raise ValueError(
                "Minimum duration cannot exceed "
                "maximum duration."
            )

        if (
            average is not None

            and maximum is not None

            and average > maximum
        ):

            raise ValueError(
                "Average duration cannot exceed "
                "maximum duration."
            )

        if (
            average is not None

            and minimum is not None

            and average < minimum
        ):

            raise ValueError(
                "Average duration cannot be lower "
                "than minimum duration."
            )

        return self


# ============================================================
# SECTION 05 - Automation Schedule
# ============================================================

class AdminAutomationSchedule(AdminBaseSchema):

    schedule_available: bool = Field(
        strict=True,
    )

    next_scheduled_sync: AwareDatetime | None = None

    @model_validator(mode="after")
    def validate_schedule(self) -> Self:

        if (

            self.schedule_available is False

            and self.next_scheduled_sync is not None

        ):

            raise ValueError(
                "A next execution time cannot be supplied "
                "when schedule information is unavailable."
            )

        return self


# ============================================================
# SECTION 06 - Latest Successful Data Volumes
# ============================================================

class AdminProcessedRecords(AdminBaseSchema):

    report_refresh_date: date | None = None

    directory_users: NonNegativeCount | None = None

    subscribed_skus: NonNegativeCount | None = None

    copilot_usage_rows: NonNegativeCount | None = None

    teams_activity_rows: NonNegativeCount | None = None

    organization_aggregates: NonNegativeCount | None = None

    department_aggregates: NonNegativeCount | None = None

    department_license_aggregates: (
        NonNegativeCount | None
    ) = None

    unmatched_report_rows: NonNegativeCount | None = None

    @computed_field
    @property
    def counters_available(self) -> bool:

        counters = (

            self.directory_users,

            self.subscribed_skus,

            self.copilot_usage_rows,

            self.teams_activity_rows,

            self.organization_aggregates,

            self.department_aggregates,

            self.department_license_aggregates,

            self.unmatched_report_rows,

        )

        return any(
            value is not None
            for value in counters
        )


# ============================================================
# SECTION 07 - Dataset Freshness
# ============================================================

class AdminDatasetFreshness(AdminBaseSchema):

    license_inventory: date | None = None

    department_licenses: date | None = None

    copilot_usage_d90: date | None = None

    copilot_trends_refresh: date | None = None

    copilot_trends_latest_observation: (
        date | None
    ) = None

    @computed_field
    @property
    def available_dataset_count(self) -> int:

        datasets = (

            self.license_inventory,

            self.department_licenses,

            self.copilot_usage_d90,

            self.copilot_trends_refresh,

        )

        return sum(

            value is not None

            for value in datasets

        )


# ============================================================
# SECTION 08 - Recent Synchronization Execution
# ============================================================

class AdminSyncRun(AdminBaseSchema):

    id: PositiveIdentifier

    source: str = Field(
        min_length=1,
        max_length=32,
        pattern=r"^[a-zA-Z0-9_-]+$",
    )

    period_code: str = Field(
        min_length=2,
        max_length=4,
        pattern=r"^D[0-9]{1,3}$",
    )

    status: SyncStatus

    trigger_type: TriggerType

    execution_mode: ExecutionMode

    started_at: AwareDatetime

    completed_at: AwareDatetime | None = None

    duration_seconds: NonNegativeCount | None = None

    report_refresh_date: date | None = None

    error_code: SyncErrorCode | None = None

    @model_validator(mode="after")
    def validate_execution(self) -> Self:

        if self.status == "running":

            if self.completed_at is not None:

                raise ValueError(
                    "A running synchronization cannot "
                    "have a completion timestamp."
                )

            if self.duration_seconds is not None:

                raise ValueError(
                    "A running synchronization cannot "
                    "have a final duration."
                )

            if self.error_code is not None:

                raise ValueError(
                    "A running synchronization cannot "
                    "have a final error code."
                )

        else:

            if self.completed_at is None:

                raise ValueError(
                    "A completed synchronization requires "
                    "a completion timestamp."
                )

            if self.duration_seconds is None:

                raise ValueError(
                    "A completed synchronization requires "
                    "a duration."
                )

        if (

            self.completed_at is not None

            and self.completed_at < self.started_at

        ):

            raise ValueError(
                "Completion time cannot precede "
                "the start time."
            )

        if (

            self.status == "succeeded"

            and self.error_code is not None

        ):

            raise ValueError(
                "Successful synchronization cannot "
                "contain an error code."
            )

        if (

            self.status == "interrupted"

            and self.error_code != "interrupted"

        ):

            raise ValueError(
                "Interrupted synchronization requires "
                "the interrupted error code."
            )

        if (

            self.status == "failed"

            and self.error_code in {
                None,
                "interrupted",
            }

        ):

            raise ValueError(
                "Failed synchronization requires "
                "a valid failure code."
            )

        return self


# ============================================================
# SECTION 09 - Database Health
# ============================================================

class AdminDatabaseHealth(AdminBaseSchema):

    status: Literal[
        "connected",
        "unavailable",
        "unknown",
    ]

    checked_at: AwareDatetime


# ============================================================
# SECTION 10 - Administration Overview
# ============================================================

class AdminOverview(AdminBaseSchema):

    generated_at: AwareDatetime

    database: AdminDatabaseHealth

    live_sync: AdminSyncStatistics

    last_24_hours: AdminSyncStatistics

    performance: AdminSyncPerformance

    automation: AdminAutomationSchedule

    processed_records: AdminProcessedRecords

    datasets: AdminDatasetFreshness

    recent_runs: tuple[
        AdminSyncRun,
        ...,
    ] = Field(
        default_factory=tuple,
        max_length=30,
    )

    @model_validator(mode="after")
    def validate_overview(self) -> Self:

        if (

            self.last_24_hours.total_runs

            > self.live_sync.total_runs

        ):

            raise ValueError(
                "Last 24-hour executions cannot exceed "
                "the total live synchronization count."
            )

        for field_name in (

            "successful_runs",

            "failed_runs",

            "interrupted_runs",

            "running_runs",

            "scheduled_runs",

            "manual_runs",

        ):

            if (

                getattr(
                    self.last_24_hours,
                    field_name,
                )

                > getattr(
                    self.live_sync,
                    field_name,
                )

            ):

                raise ValueError(
                    "Last 24-hour synchronization statistics "
                    "exceed historical statistics."
                )

        identifiers = [

            run.id

            for run in self.recent_runs

        ]

        if len(identifiers) != len(set(identifiers)):

            raise ValueError(
                "Duplicate synchronization executions "
                "detected."
            )

        if any(

            run.execution_mode != "live"

            for run in self.recent_runs

        ):

            raise ValueError(
                "Admin overview recent runs must "
                "contain live executions only."
            )

        return self


# ============================================================
# SECURITY AND IMPLEMENTATION NOTES
# ============================================================
#
# - Read-only administration response schemas.
# - No database modifications.
# - No Microsoft Graph API requests.
# - No employee names or email addresses.
# - No access tokens or application credentials.
# - No database connection strings.
# - No raw exception messages.
# - Only approved synchronization error codes.
# - Missing counters remain unavailable.
# - Unknown schedules remain unavailable.
# - Dry runs excluded from live monitoring statistics.
# - Interrupted executions tracked separately.
# - Running executions excluded from success-rate calculation.
# - Duplicate recent execution identifiers rejected.
# - API authorization enforced separately by the router.
#
# ============================================================