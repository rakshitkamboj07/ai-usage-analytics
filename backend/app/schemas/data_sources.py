from datetime import date
from typing import Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    model_validator,
)


# ==========================================
# SECTION 01 - Shared Response Configuration
# ==========================================


class ResponseModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False,
    )


# ==========================================
# SECTION 02 - Synchronization Run
# ==========================================


class SyncRun(ResponseModel):
    """
    Operational metadata for a Microsoft Graph
    synchronization attempt.

    No employee information, credentials,
    raw exceptions or access tokens.
    """

    id: int = Field(
        gt=0,
        strict=True,
    )

    period_code: Literal[
        "D7",
        "D90",
        "D180",
    ]

    trigger_type: Literal[
        "manual",
        "scheduled",
    ]

    execution_mode: Literal[
        "live",
        "dry_run",
    ]

    status: Literal[
        "running",
        "succeeded",
        "failed",
        "interrupted",
    ]

    started_at: AwareDatetime

    completed_at: AwareDatetime | None = None

    duration_seconds: int | None = Field(
        default=None,
        ge=0,
        strict=True,
    )

    error_code: Literal[
        "configuration_error",
        "credential_error",
        "graph_request_error",
        "data_validation_error",
        "database_error",
        "timeout",
        "interrupted",
        "unexpected_error",
    ] | None = None

    # ==========================================
    # Synchronization Lifecycle Validation
    # ==========================================

    @model_validator(mode="after")
    def validate_run(self):

        if self.status == "running":

            if (
                self.completed_at is not None
                or self.duration_seconds is not None
            ):
                raise ValueError(
                    "Running sync has completion data."
                )

        else:

            if (
                self.completed_at is None
                or self.duration_seconds is None
            ):
                raise ValueError(
                    "Finished sync requires completion data."
                )

            if self.completed_at < self.started_at:

                raise ValueError(
                    "Sync completed before it started."
                )

        failed = self.status in (
            "failed",
            "interrupted",
        )

        if failed != (self.error_code is not None):

            raise ValueError(
                "Sync status and error code disagree."
            )

        return self


# ==========================================
# SECTION 03 - Synchronization Health
# ==========================================


class SyncHealth(ResponseModel):
    """
    Synchronization health based on stored
    Microsoft Graph execution history.

    The latest successful live synchronization
    may exist outside the recent history window.
    """

    last_successful_live: SyncRun | None

    recent_runs: list[SyncRun] = Field(
        max_length=30,
    )

    # ==========================================
    # Synchronization History Validation
    # ==========================================

    @model_validator(mode="after")
    def validate_history(self):

        last = self.last_successful_live

        if last is not None and (
            last.execution_mode != "live"
            or last.status != "succeeded"
        ):

            raise ValueError(
                "Expected a successful live sync."
            )

        runs = self.recent_runs

        if len(
            {run.id for run in runs}
        ) != len(runs):

            raise ValueError(
                "Duplicate sync run."
            )

        if runs != sorted(
            runs,
            key=lambda run: (
                run.started_at,
                run.id,
            ),
            reverse=True,
        ):

            raise ValueError(
                "Expected newest sync runs first."
            )

        for run in runs:

            if (
                run.execution_mode == "live"
                and run.status == "succeeded"
            ):

                if (
                    last is None
                    or run.completed_at > last.completed_at
                ):

                    raise ValueError(
                        "Latest successful live sync "
                        "is inconsistent."
                    )

        return self

    # ==========================================
    # Completed Live Synchronizations
    # ==========================================

    @property
    def finished_live(self) -> list[SyncRun]:

        return [
            run
            for run in self.recent_runs
            if (
                run.execution_mode == "live"
                and run.status != "running"
            )
        ]

    # ==========================================
    # Total Completed Live Runs
    # ==========================================

    @computed_field
    @property
    def finished_live_count(self) -> int:

        return len(
            self.finished_live
        )

    # ==========================================
    # Live Synchronization Success Rate
    # ==========================================

    @computed_field
    @property
    def success_rate_percent(self) -> float | None:

        runs = self.finished_live

        if not runs:
            return None

        successes = sum(
            run.status == "succeeded"
            for run in runs
        )

        return round(
            100 * successes / len(runs),
            2,
        )


# ==========================================
# SECTION 04 - Dataset Freshness
# ==========================================


class DatasetDates(ResponseModel):
    """
    Latest available reporting dates for
    organization-level analytics datasets.

    Each dataset maintains its own reporting date.
    """

    license_inventory: date | None

    copilot_usage_d90: date | None

    department_licenses: date | None

    copilot_trends_refresh: date | None

    copilot_trends_latest_observation: date | None

    # ==========================================
    # Historical Trend Date Validation
    # ==========================================

    @model_validator(mode="after")
    def validate_trends(self):

        refresh = self.copilot_trends_refresh

        observation = (
            self.copilot_trends_latest_observation
        )

        if observation is not None and (
            refresh is None
            or observation > refresh
        ):

            raise ValueError(
                "Invalid trend observation date."
            )

        return self


# ==========================================
# SECTION 05 - Historical Inventory Coverage
# ==========================================


class InventoryCoverage(ResponseModel):
    """
    Verified license inventory coverage
    across the latest 30 calendar days.

    Only complete and validated inventory
    snapshot dates are included.
    """

    window_start: date

    window_end: date

    complete_dates: list[date] = Field(
        max_length=30,
    )

    # ==========================================
    # Coverage Window Validation
    # ==========================================

    @model_validator(mode="after")
    def validate_window(self):

        if (
            self.window_end - self.window_start
        ).days != 29:

            raise ValueError(
                "Expected 30 calendar days."
            )

        if self.complete_dates != sorted(
            set(self.complete_dates)
        ):

            raise ValueError(
                "Expected unique dates "
                "in ascending order."
            )

        if any(
            not self.window_start
            <= day
            <= self.window_end
            for day in self.complete_dates
        ):

            raise ValueError(
                "Snapshot outside coverage window."
            )

        return self


# ==========================================
# SECTION 06 - Data Sources API Response
# ==========================================


class DataSourcesReport(ResponseModel):
    """
    Consolidated operational reporting metadata
    for the AI Usage Pulse Data Sources page.

    This response contains dataset dates,
    synchronization metadata and verified
    historical inventory coverage.
    """

    generated_at: AwareDatetime

    datasets: DatasetDates

    sync_health: SyncHealth

    inventory_coverage: InventoryCoverage | None

    source_limitations: list[str] = Field(
        default_factory=list,
    )


# ==========================================
# DATA INTEGRITY AND PRIVACY NOTES
# ==========================================
#
# - No employee-level information.
# - No credentials or access tokens.
# - No raw exception messages.
# - No database connection information.
# - No fabricated reporting dates.
# - Missing dates remain unavailable.
# - Dry runs are excluded from live success rates.
# - Running jobs are excluded from success rates.
# - Interrupted live runs count as unsuccessful.
# - Success rates use the latest 30 attempts.
# - Inventory coverage uses 30 calendar days.
# - Reporting dates and execution timestamps
#   remain separate.
# - No automatic synchronization is triggered
#   by this response model.
# - Authorization and privacy release controls
#   must be enforced by the API and service.
#
# ==========================================