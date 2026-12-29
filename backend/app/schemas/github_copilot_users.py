"""
AI Usage Pulse - GitHub Copilot Users and Activity Schemas.

Provides validated API response models for:

- Developer analytics
- License assignments
- Developer activity rankings
- AI credit consumption
- Coding productivity
- Individual developer profiles
- Daily activity history
- Search and pagination
- Engagement insights
- Reporting quality

GitHub usernames are used for developer display.

No Microsoft employee identity mapping is required.
"""

from __future__ import annotations

from datetime import (
    date,
    timedelta,
)

from typing import (
    Annotated,
    Literal,
    Self,
)

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    model_validator,
)


# ============================================================
# SECTION 01 - Shared Validation Types
# ============================================================

Count = Annotated[

    int,

    Field(
        strict=True,
        ge=0,
    ),

]

PositiveId = Annotated[

    int,

    Field(
        strict=True,
        gt=0,
        le=9_223_372_036_854_775_807,
    ),

]

DayCount = Annotated[

    int,

    Field(
        strict=True,
        ge=0,
        le=28,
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

ShortText = Annotated[

    str,

    Field(

        min_length=1,

        max_length=255,

    ),

]

Description = Annotated[

    str,

    Field(

        min_length=1,

        max_length=2000,

    ),

]

Rank = Annotated[

    int,

    Field(

        strict=True,

        ge=1,

        le=10,

    ),

]

PageNumber = Annotated[

    int,

    Field(

        strict=True,

        ge=1,

        le=100_000,

    ),

]

PageSize = Annotated[

    int,

    Field(

        strict=True,

        ge=1,

        le=100,

    ),

]

ActivityStatus = Literal[

    "active",

    "no_observed_activity",

    "no_usage_records",

    "insufficient_telemetry",

]

InsightCategory = Literal[

    "adoption",

    "engagement",

    "consumption",

    "data_quality",

]


# ============================================================
# SECTION 02 - Shared Response Configuration
# ============================================================

class GitHubUsersResponseModel(BaseModel):

    """
    Base configuration for GitHub developer responses.

    Unexpected response fields are rejected.
    """

    model_config = ConfigDict(

        extra="forbid",

        str_strip_whitespace=True,

        allow_inf_nan=False,

    )


# ============================================================
# SECTION 03 - Shared Validation Helpers
# ============================================================

def _expected_percentage(

    numerator: int,

    denominator: int,

) -> float | None:

    if denominator <= 0:

        return None

    return round(

        (numerator / denominator) * 100,

        2,

    )


def _validate_percentage(

    actual: float | None,

    numerator: int,

    denominator: int,

    field: str,

) -> None:

    expected = _expected_percentage(

        numerator,

        denominator,

    )

    if expected is None:

        if actual is not None:

            raise ValueError(
                f"{field} must be unavailable."
            )

        return

    if (
        actual is None
        or abs(actual - expected) > 0.0001
    ):

        raise ValueError(
            f"Inconsistent {field}."
        )


def _validate_reporting_period(

    report_start: date,

    report_end: date,

) -> None:

    if (
        report_end - report_start
        != timedelta(days=27)
    ):

        raise ValueError(
            "Expected a 28-day reporting period."
        )


def _validate_unique_developers(

    records: list,

) -> None:

    identifiers = [

        item.github_user_id

        for item in records

    ]

    if len(identifiers) != len(set(identifiers)):

        raise ValueError(
            "Duplicate GitHub developer identifiers."
        )


def _validate_ranking(

    records: list,

) -> None:

    _validate_unique_developers(records)

    expected_ranks = list(
        range(1, len(records) + 1)
    )

    actual_ranks = [

        item.rank

        for item in records

    ]

    if actual_ranks != expected_ranks:

        raise ValueError(
            "Invalid developer ranking order."
        )


# ============================================================
# SECTION 04 - Developer KPI Response
# ============================================================

class GitHubDeveloperKPIs(
    GitHubUsersResponseModel
):

    total_developers: Count

    assigned_licenses: Count

    active_developers: Count

    active_assigned_developers: Count

    no_observed_activity: Count

    no_usage_records: Count

    insufficient_telemetry: Count

    without_current_license: Count

    observed_adoption_percentage: (
        Percentage | None
    )

    total_ai_credits: (
        NonNegativeNumber | None
    )

    developers_with_credit_data: Count

    total_active_days: Count | None

    average_active_days: (
        NonNegativeNumber | None
    )

    total_interactions: Count | None

    code_generation_activities: Count | None

    code_acceptance_activities: Count | None

    lines_added: Count | None

    lines_deleted: Count | None

    @model_validator(mode="after")
    def validate_kpis(self) -> Self:

        if (
            self.assigned_licenses
            > self.total_developers
        ):

            raise ValueError(
                "Assigned licenses exceed developer count."
            )

        if (
            self.active_developers
            > self.total_developers
        ):

            raise ValueError(
                "Active developers exceed total developers."
            )

        if (
            self.active_assigned_developers
            > self.assigned_licenses
        ):

            raise ValueError(
                "Active assigned developers exceed licenses."
            )

        if (
            self.active_assigned_developers
            > self.active_developers
        ):

            raise ValueError(
                "Invalid active developer classification."
            )

        if (
            self.assigned_licenses
            + self.without_current_license
            != self.total_developers
        ):

            raise ValueError(
                "Developer license reconciliation failed."
            )

        if (
            self.active_developers
            - self.active_assigned_developers
            > self.without_current_license
        ):

            raise ValueError(
                "Invalid unassigned developer activity."
            )

        classified = (

            self.active_assigned_developers

            + self.no_observed_activity

            + self.no_usage_records

            + self.insufficient_telemetry

        )

        if classified != self.assigned_licenses:

            raise ValueError(
                "Developer activity totals do not reconcile."
            )

        if (
            self.developers_with_credit_data
            > self.total_developers
        ):

            raise ValueError(
                "Invalid developer credit coverage."
            )

        if (
            self.developers_with_credit_data == 0
            and self.total_ai_credits is not None
        ):

            raise ValueError(
                "Unexpected AI credit total."
            )

        if (
            self.developers_with_credit_data > 0
            and self.total_ai_credits is None
        ):

            raise ValueError(
                "Missing AI credit total."
            )

        if self.total_active_days is not None:

            if (
                self.total_active_days
                > self.active_developers * 28
            ):

                raise ValueError(
                    "Active days exceed reporting capacity."
                )

            if (
                self.total_active_days
                < self.active_developers
            ):

                raise ValueError(
                    "Active developer day count mismatch."
                )

        if self.average_active_days is not None:

            if self.average_active_days > 28:

                raise ValueError(
                    "Average active days exceed reporting period."
                )

        if self.active_developers == 0:

            if self.average_active_days is not None:

                raise ValueError(
                    "Unexpected average active days."
                )

        elif self.total_active_days is not None:

            expected_average = round(

                self.total_active_days
                / self.active_developers,

                2,

            )

            if (
                self.average_active_days is None
                or abs(
                    self.average_active_days
                    - expected_average
                ) > 0.0001
            ):

                raise ValueError(
                    "Average active days mismatch."
                )

        _validate_percentage(

            self.observed_adoption_percentage,

            self.active_assigned_developers,

            self.assigned_licenses,

            "developer adoption percentage",

        )

        return self


# ============================================================
# SECTION 05 - Activity Distribution
# ============================================================

class GitHubDeveloperActivityDistribution(
    GitHubUsersResponseModel
):

    status: ActivityStatus

    label: ShortText

    developers: Count

    percentage: Percentage | None


# ============================================================
# SECTION 06 - Developer Activity Ranking
# ============================================================

class GitHubDeveloperRanking(
    GitHubUsersResponseModel
):

    rank: Rank

    github_user_id: PositiveId

    github_login: ShortText

    active_days: DayCount

    reported_days: DayCount

    known_activity_days: DayCount

    observed_day_activity_percentage: (
        Percentage | None
    )

    ai_credits_used: (
        NonNegativeNumber | None
    )

    license_assigned: StrictBool

    last_observed_activity: date | None

    @model_validator(mode="after")
    def validate_activity(self) -> Self:

        if self.active_days == 0:

            raise ValueError(
                "Activity ranking requires active developers."
            )

        if not (

            self.active_days

            <= self.known_activity_days

            <= self.reported_days

        ):

            raise ValueError(
                "Invalid developer activity day counts."
            )

        if self.last_observed_activity is None:

            raise ValueError(
                "Missing ranked developer activity date."
            )

        _validate_percentage(

            self.observed_day_activity_percentage,

            self.active_days,

            self.known_activity_days,

            "developer activity percentage",

        )

        return self


# ============================================================
# SECTION 07 - AI Credit Ranking
# ============================================================

class GitHubDeveloperCreditRanking(
    GitHubUsersResponseModel
):

    rank: Rank

    github_user_id: PositiveId

    github_login: ShortText

    ai_credits_used: NonNegativeNumber

    credit_share_percentage: Percentage | None

    credit_reporting_days: DayCount

    active_days: DayCount

    license_assigned: StrictBool

    @model_validator(mode="after")
    def validate_credit_ranking(self) -> Self:

        if self.ai_credits_used <= 0:

            raise ValueError(
                "Credit ranking requires positive usage."
            )

        if self.credit_reporting_days == 0:

            raise ValueError(
                "Credit ranking requires reported credit data."
            )

        return self


# ============================================================
# SECTION 08 - Coding Productivity Ranking
# ============================================================

class GitHubDeveloperProductivityRanking(
    GitHubUsersResponseModel
):

    rank: Rank

    github_user_id: PositiveId

    github_login: ShortText

    code_generation_activity_count: Count

    code_acceptance_activity_count: Count | None

    lines_added: Count | None

    lines_deleted: Count | None

    user_initiated_interaction_count: Count | None

    active_days: DayCount

    @model_validator(mode="after")
    def validate_productivity(self) -> Self:

        if self.code_generation_activity_count == 0:

            raise ValueError(
                "Productivity ranking requires generation activity."
            )

        if self.active_days == 0:

            raise ValueError(
                "Productivity ranking requires active days."
            )

        return self


# ============================================================
# SECTION 09 - Daily Organization Developer Activity
# ============================================================

class GitHubDeveloperDailyActivity(
    GitHubUsersResponseModel
):

    day: date

    observed: StrictBool

    reported_developers: Count | None

    active_developers: Count | None

    ai_credits_used: NonNegativeNumber | None

    code_generation_activity_count: Count | None

    code_acceptance_activity_count: Count | None

    lines_added: Count | None

    lines_deleted: Count | None

    @model_validator(mode="after")
    def validate_observation(self) -> Self:

        if not self.observed:

            fields = [

                self.reported_developers,

                self.active_developers,

                self.ai_credits_used,

                self.code_generation_activity_count,

                self.code_acceptance_activity_count,

                self.lines_added,

                self.lines_deleted,

            ]

            if any(
                value is not None
                for value in fields
            ):

                raise ValueError(
                    "Unobserved reporting day contains metrics."
                )

            return self

        if (
            self.reported_developers is None
            or self.reported_developers <= 0
        ):

            raise ValueError(
                "Observed day requires developer records."
            )

        if self.active_developers is None:

            raise ValueError(
                "Observed day requires an activity count."
            )

        if (
            self.active_developers
            > self.reported_developers
        ):

            raise ValueError(
                "Daily active developers exceed reported users."
            )

        return self


# ============================================================
# SECTION 10 - Developer Directory Record
# ============================================================

class GitHubDeveloperRecord(
    GitHubUsersResponseModel
):

    # --------------------------------------------------------
    # GitHub identity
    # --------------------------------------------------------

    github_user_id: PositiveId

    github_login: ShortText

    # --------------------------------------------------------
    # License details
    # --------------------------------------------------------

    license_assigned: StrictBool

    license_plan: ShortText | None

    license_created_at: AwareDatetime | None

    license_last_activity_at: AwareDatetime | None

    last_activity_editor: ShortText | None

    pending_cancellation_date: date | None

    # --------------------------------------------------------
    # Developer engagement
    # --------------------------------------------------------

    activity_status: ActivityStatus

    active_days: DayCount

    reported_days: DayCount

    known_activity_days: DayCount

    telemetry_days: DayCount

    credit_reporting_days: DayCount

    first_observed_activity: date | None

    last_observed_activity: date | None

    observed_day_activity_percentage: (
        Percentage | None
    )

    # --------------------------------------------------------
    # AI credit consumption
    # --------------------------------------------------------

    ai_credits_used: (
        NonNegativeNumber | None
    )

    # --------------------------------------------------------
    # Productivity metrics
    # --------------------------------------------------------

    user_initiated_interaction_count: Count | None

    code_generation_activity_count: Count | None

    code_acceptance_activity_count: Count | None

    lines_added: Count | None

    lines_deleted: Count | None

    suggested_lines_to_add: Count | None

    suggested_lines_to_delete: Count | None

    @model_validator(mode="after")
    def validate_developer(self) -> Self:

        if not (

            self.active_days

            <= self.known_activity_days

            <= self.reported_days

        ):

            raise ValueError(
                "Invalid developer reporting day counts."
            )

        if self.telemetry_days > self.reported_days:

            raise ValueError(
                "Telemetry days exceed reported days."
            )

        if (
            self.credit_reporting_days
            > self.reported_days
        ):

            raise ValueError(
                "Credit reporting days exceed reported days."
            )

        if (
            self.credit_reporting_days == 0
            and self.ai_credits_used is not None
        ):

            raise ValueError(
                "Unexpected AI credit consumption."
            )

        if (
            self.credit_reporting_days > 0
            and self.ai_credits_used is None
        ):

            raise ValueError(
                "Missing AI credit consumption."
            )

        if self.active_days > 0:

            expected_status = "active"

        elif self.reported_days == 0:

            expected_status = "no_usage_records"

        elif (

            self.telemetry_days < self.reported_days

            or self.known_activity_days
            < self.reported_days

        ):

            expected_status = "insufficient_telemetry"

        else:

            expected_status = "no_observed_activity"

        if self.activity_status != expected_status:

            raise ValueError(
                "Developer activity classification mismatch."
            )

        if self.active_days > 0:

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
                    "Developer activity dates are inconsistent."
                )

        else:

            if (
                self.first_observed_activity is not None
                or self.last_observed_activity is not None
            ):

                raise ValueError(
                    "Unexpected developer activity dates."
                )

        _validate_percentage(

            self.observed_day_activity_percentage,

            self.active_days,

            self.known_activity_days,

            "observed activity percentage",

        )

        return self


# ============================================================
# SECTION 11 - Developer Directory Pagination
# ============================================================

class GitHubDeveloperPagination(
    GitHubUsersResponseModel
):

    page: PageNumber

    page_size: PageSize

    total_records: Count

    total_pages: Count

    has_next: StrictBool

    has_previous: StrictBool

    @model_validator(mode="after")
    def validate_pagination(self) -> Self:

        expected_pages = (

            (self.total_records + self.page_size - 1)

            // self.page_size

        )

        if self.total_pages != expected_pages:

            raise ValueError(
                "Developer pagination total mismatch."
            )

        if self.has_next != (
            self.page < self.total_pages
        ):

            raise ValueError(
                "Invalid next-page indicator."
            )

        expected_previous = (

            self.page > 1
            and self.total_records > 0

        )

        if self.has_previous != expected_previous:

            raise ValueError(
                "Invalid previous-page indicator."
            )

        return self


# ============================================================
# SECTION 12 - Engagement Insights
# ============================================================

class GitHubDeveloperInsight(
    GitHubUsersResponseModel
):

    id: ShortText

    category: InsightCategory

    title: ShortText

    description: Description


# ============================================================
# SECTION 13 - Developer Dashboard Data Quality
# ============================================================

class GitHubDeveloperDataQuality(
    GitHubUsersResponseModel
):

    reporting_days: Literal[28]

    observed_days: DayCount

    missing_days: DayCount

    complete_reporting_period: StrictBool

    reporting_coverage_percentage: Percentage

    latest_observation_date: date | None

    last_synchronized_at: AwareDatetime

    inventory_retrieved_at: AwareDatetime

    @model_validator(mode="after")
    def validate_quality(self) -> Self:

        if (
            self.observed_days
            + self.missing_days
            != self.reporting_days
        ):

            raise ValueError(
                "Reporting coverage does not reconcile."
            )

        if self.complete_reporting_period != (
            self.observed_days == self.reporting_days
        ):

            raise ValueError(
                "Reporting completeness mismatch."
            )

        if (
            self.observed_days == 0
            and self.latest_observation_date is not None
        ):

            raise ValueError(
                "Unexpected latest observation date."
            )

        if (
            self.observed_days > 0
            and self.latest_observation_date is None
        ):

            raise ValueError(
                "Missing latest observation date."
            )

        _validate_percentage(

            self.reporting_coverage_percentage,

            self.observed_days,

            self.reporting_days,

            "reporting coverage percentage",

        )

        return self


# ============================================================
# SECTION 14 - Complete Developer Dashboard Response
# ============================================================

class GitHubCopilotUsersDashboardResponse(
    GitHubUsersResponseModel
):

    platform: Literal["GitHub Copilot"]

    enterprise: ShortText

    data_available: StrictBool

    period_code: Literal["D28"]

    snapshot_id: PositiveId | None

    report_start: date | None

    report_end: date | None

    kpis: GitHubDeveloperKPIs | None

    activity_distribution: list[
        GitHubDeveloperActivityDistribution
    ] = Field(
        max_length=4,
    )

    developer_ranking: list[
        GitHubDeveloperRanking
    ] = Field(
        max_length=10,
    )

    credit_ranking: list[
        GitHubDeveloperCreditRanking
    ] = Field(
        max_length=10,
    )

    productivity_ranking: list[
        GitHubDeveloperProductivityRanking
    ] = Field(
        max_length=10,
    )

    daily_activity: list[
        GitHubDeveloperDailyActivity
    ] = Field(
        max_length=28,
    )

    developers: list[
        GitHubDeveloperRecord
    ] = Field(
        max_length=100,
    )

    pagination: GitHubDeveloperPagination

    insights: list[
        GitHubDeveloperInsight
    ] = Field(
        max_length=20,
    )

    data_quality: GitHubDeveloperDataQuality | None

    source_limitations: list[
        Description
    ] = Field(
        max_length=50,
    )

    @model_validator(mode="after")
    def validate_dashboard(self) -> Self:

        # ----------------------------------------------------
        # Empty dashboard validation
        # ----------------------------------------------------

        if not self.data_available:

            if (
                self.kpis is not None
                or self.data_quality is not None
                or self.activity_distribution
                or self.developer_ranking
                or self.credit_ranking
                or self.productivity_ranking
                or self.daily_activity
                or self.developers
                or self.insights
                or self.pagination.total_records != 0
            ):

                raise ValueError(
                    "Unavailable dashboard contains analytics."
                )

            if (
                (self.report_start is None)
                != (self.report_end is None)
            ):

                raise ValueError(
                    "Incomplete reporting period."
                )

            if (
                self.report_start is not None
                and self.report_end is not None
            ):

                _validate_reporting_period(

                    self.report_start,

                    self.report_end,

                )

            return self

        # ----------------------------------------------------
        # Required dashboard information
        # ----------------------------------------------------

        if (
            self.snapshot_id is None
            or self.report_start is None
            or self.report_end is None
            or self.kpis is None
            or self.data_quality is None
        ):

            raise ValueError(
                "Incomplete developer dashboard."
            )

        _validate_reporting_period(

            self.report_start,

            self.report_end,

        )

        if self.kpis.total_developers == 0:

            raise ValueError(
                "Available dashboard requires developers."
            )

        # ----------------------------------------------------
        # Developer directory validation
        # ----------------------------------------------------

        _validate_unique_developers(
            self.developers
        )

        if (
            self.pagination.total_records
            > self.kpis.total_developers
        ):

            raise ValueError(
                "Filtered developer count exceeds total."
            )

        offset = (

            (self.pagination.page - 1)

            * self.pagination.page_size

        )

        expected_records = max(

            0,

            min(

                self.pagination.page_size,

                self.pagination.total_records - offset,

            ),

        )

        if len(self.developers) != expected_records:

            raise ValueError(
                "Developer directory pagination mismatch."
            )

        for developer in self.developers:

            for activity_date in (

                developer.first_observed_activity,

                developer.last_observed_activity,

            ):

                if (
                    activity_date is not None
                    and not (
                        self.report_start
                        <= activity_date
                        <= self.report_end
                    )
                ):

                    raise ValueError(
                        "Developer activity outside reporting period."
                    )

        # ----------------------------------------------------
        # Ranking validation
        # ----------------------------------------------------

        _validate_ranking(
            self.developer_ranking
        )

        _validate_ranking(
            self.credit_ranking
        )

        _validate_ranking(
            self.productivity_ranking
        )

        activity_values = [

            item.active_days

            for item in self.developer_ranking

        ]

        if activity_values != sorted(

            activity_values,

            reverse=True,

        ):

            raise ValueError(
                "Developer activity ranking is unordered."
            )

        credit_values = [

            item.ai_credits_used

            for item in self.credit_ranking

        ]

        if credit_values != sorted(

            credit_values,

            reverse=True,

        ):

            raise ValueError(
                "Developer credit ranking is unordered."
            )

        productivity_values = [

            item.code_generation_activity_count

            for item in self.productivity_ranking

        ]

        if productivity_values != sorted(

            productivity_values,

            reverse=True,

        ):

            raise ValueError(
                "Developer productivity ranking is unordered."
            )

        for item in self.developer_ranking:

            if (
                item.last_observed_activity is None
                or not (
                    self.report_start
                    <= item.last_observed_activity
                    <= self.report_end
                )
            ):

                raise ValueError(
                    "Ranking activity date outside reporting period."
                )

        if len(self.developer_ranking) != min(
            10,
            self.kpis.active_developers,
        ):

            raise ValueError(
                "Developer activity ranking count mismatch."
            )

        # ----------------------------------------------------
        # AI credit share validation
        # ----------------------------------------------------

        for item in self.credit_ranking:

            total_credits = self.kpis.total_ai_credits

            if (
                total_credits is None
                or total_credits <= 0
            ):

                raise ValueError(
                    "Credit ranking requires total AI credits."
                )

            if item.ai_credits_used > total_credits:

                raise ValueError(
                    "Individual AI credits exceed total credits."
                )

            expected_share = round(

                (item.ai_credits_used / total_credits)
                * 100,

                2,

            )

            if (
                item.credit_share_percentage is None
                or abs(
                    item.credit_share_percentage
                    - expected_share
                ) > 0.0001
            ):

                raise ValueError(
                    "Developer credit share mismatch."
                )

        # ----------------------------------------------------
        # Activity distribution validation
        # ----------------------------------------------------

        expected_distribution = {

            "active":
                self.kpis.active_assigned_developers,

            "no_observed_activity":
                self.kpis.no_observed_activity,

            "no_usage_records":
                self.kpis.no_usage_records,

            "insufficient_telemetry":
                self.kpis.insufficient_telemetry,

        }

        if len(self.activity_distribution) != 4:

            raise ValueError(
                "Expected four activity classifications."
            )

        statuses = {

            item.status

            for item in self.activity_distribution

        }

        if statuses != set(expected_distribution):

            raise ValueError(
                "Missing or duplicate activity classifications."
            )

        for item in self.activity_distribution:

            if (
                item.developers
                != expected_distribution[item.status]
            ):

                raise ValueError(
                    "Developer distribution mismatch."
                )

            _validate_percentage(

                item.percentage,

                item.developers,

                self.kpis.assigned_licenses,

                "activity distribution percentage",

            )

        # ----------------------------------------------------
        # Daily history validation
        # ----------------------------------------------------

        if len(self.daily_activity) != 28:

            raise ValueError(
                "Expected 28 daily reporting observations."
            )

        observed_dates = []

        for index, item in enumerate(
            self.daily_activity
        ):

            expected_day = (

                self.report_start

                + timedelta(days=index)

            )

            if item.day != expected_day:

                raise ValueError(
                    "Missing, duplicate or unordered reporting date."
                )

            if item.observed:

                observed_dates.append(item.day)

            if (
                item.reported_developers is not None
                and item.reported_developers
                > self.kpis.total_developers
            ):

                raise ValueError(
                    "Daily developer count exceeds population."
                )

        if (
            len(observed_dates)
            != self.data_quality.observed_days
        ):

            raise ValueError(
                "Daily reporting coverage mismatch."
            )

        latest_observation = (

            max(observed_dates)

            if observed_dates

            else None

        )

        if (
            self.data_quality.latest_observation_date
            != latest_observation
        ):

            raise ValueError(
                "Latest reporting observation mismatch."
            )

        # ----------------------------------------------------
        # Cross-check developer active-day totals
        # ----------------------------------------------------

        total_active_days = sum(

            item.active_developers or 0

            for item in self.daily_activity

        )

        if self.kpis.total_active_days != total_active_days:

            raise ValueError(
                "Daily developer activity total mismatch."
            )

        # ----------------------------------------------------
        # Engagement insight validation
        # ----------------------------------------------------

        insight_ids = [

            item.id

            for item in self.insights

        ]

        if len(insight_ids) != len(set(insight_ids)):

            raise ValueError(
                "Duplicate engagement insights."
            )

        return self


# ============================================================
# SECTION 15 - Individual Developer Daily Activity
# ============================================================

class GitHubDeveloperProfileDailyActivity(
    GitHubUsersResponseModel
):

    day: date

    observed: StrictBool

    activity_observed: StrictBool | None

    client_telemetry_present: StrictBool | None

    ai_credits_used: NonNegativeNumber | None

    user_initiated_interaction_count: Count | None

    code_generation_activity_count: Count | None

    code_acceptance_activity_count: Count | None

    lines_added: Count | None

    lines_deleted: Count | None

    suggested_lines_to_add: Count | None

    suggested_lines_to_delete: Count | None

    @model_validator(mode="after")
    def validate_daily_metrics(self) -> Self:

        metrics = [

            self.ai_credits_used,

            self.user_initiated_interaction_count,

            self.code_generation_activity_count,

            self.code_acceptance_activity_count,

            self.lines_added,

            self.lines_deleted,

            self.suggested_lines_to_add,

            self.suggested_lines_to_delete,

        ]

        if not self.observed:

            if (
                self.activity_observed is not None
                or self.client_telemetry_present is not None
                or any(
                    value is not None
                    for value in metrics
                )
            ):

                raise ValueError(
                    "Unobserved developer day contains activity."
                )

            return self

        if self.activity_observed is None:

            raise ValueError(
                "Observed developer day requires activity status."
            )

        positive_activity = any(

            value is not None and value > 0

            for value in metrics

        )

        if self.activity_observed != positive_activity:

            raise ValueError(
                "Daily activity indicator mismatch."
            )

        return self


# ============================================================
# SECTION 16 - Individual Developer Data Quality
# ============================================================

class GitHubDeveloperProfileDataQuality(
    GitHubUsersResponseModel
):

    reporting_days: Literal[28]

    reported_days: DayCount

    missing_record_days: DayCount

    telemetry_days: DayCount

    known_activity_days: DayCount

    credit_reporting_days: DayCount

    last_synchronized_at: AwareDatetime

    @model_validator(mode="after")
    def validate_profile_quality(self) -> Self:

        if (
            self.reported_days
            + self.missing_record_days
            != self.reporting_days
        ):

            raise ValueError(
                "Individual reporting coverage mismatch."
            )

        if self.telemetry_days > self.reported_days:

            raise ValueError(
                "Invalid individual telemetry coverage."
            )

        if self.known_activity_days > self.reported_days:

            raise ValueError(
                "Invalid individual activity coverage."
            )

        if self.credit_reporting_days > self.reported_days:

            raise ValueError(
                "Invalid individual AI credit coverage."
            )

        return self


# ============================================================
# SECTION 17 - Complete Individual Developer Profile
# ============================================================

class GitHubCopilotDeveloperProfileResponse(
    GitHubUsersResponseModel
):

    platform: Literal["GitHub Copilot"]

    enterprise: ShortText

    period_code: Literal["D28"]

    snapshot_id: PositiveId

    report_start: date

    report_end: date

    developer: GitHubDeveloperRecord

    daily_activity: list[
        GitHubDeveloperProfileDailyActivity
    ] = Field(

        min_length=28,

        max_length=28,

    )

    data_quality: GitHubDeveloperProfileDataQuality

    source_limitations: list[
        Description
    ] = Field(
        max_length=50,
    )

    @model_validator(mode="after")
    def validate_profile(self) -> Self:

        _validate_reporting_period(

            self.report_start,

            self.report_end,

        )

        observed_rows = []

        active_dates = []

        # ----------------------------------------------------
        # Reporting dates
        # ----------------------------------------------------

        for index, item in enumerate(
            self.daily_activity
        ):

            expected_day = (

                self.report_start

                + timedelta(days=index)

            )

            if item.day != expected_day:

                raise ValueError(
                    "Invalid individual developer reporting date."
                )

            if item.observed:

                observed_rows.append(item)

            if item.activity_observed is True:

                active_dates.append(item.day)

        # ----------------------------------------------------
        # Reporting day reconciliation
        # ----------------------------------------------------

        if (
            len(observed_rows)
            != self.developer.reported_days
        ):

            raise ValueError(
                "Developer reported day count mismatch."
            )

        if (
            len(active_dates)
            != self.developer.active_days
        ):

            raise ValueError(
                "Developer active day count mismatch."
            )

        first_activity = (

            min(active_dates)

            if active_dates

            else None

        )

        last_activity = (

            max(active_dates)

            if active_dates

            else None

        )

        if (
            self.developer.first_observed_activity
            != first_activity
            or self.developer.last_observed_activity
            != last_activity
        ):

            raise ValueError(
                "Individual activity date mismatch."
            )

        # ----------------------------------------------------
        # Productivity reconciliation
        # ----------------------------------------------------

        metric_fields = (

            "user_initiated_interaction_count",

            "code_generation_activity_count",

            "code_acceptance_activity_count",

            "lines_added",

            "lines_deleted",

            "suggested_lines_to_add",

            "suggested_lines_to_delete",

        )

        for field in metric_fields:

            values = [

                getattr(item, field)

                for item in observed_rows

                if getattr(item, field) is not None

            ]

            expected = (

                sum(values)

                if values

                else None

            )

            if getattr(self.developer, field) != expected:

                raise ValueError(
                    f"Individual aggregate mismatch: {field}."
                )

        # ----------------------------------------------------
        # AI credit reconciliation
        # ----------------------------------------------------

        credits = [

            item.ai_credits_used

            for item in observed_rows

            if item.ai_credits_used is not None

        ]

        if credits:

            if self.developer.ai_credits_used is None:

                raise ValueError(
                    "Missing individual AI credit total."
                )

            if abs(

                sum(credits)

                - self.developer.ai_credits_used

            ) > 0.00001:

                raise ValueError(
                    "Individual AI credit reconciliation failed."
                )

        elif self.developer.ai_credits_used is not None:

            raise ValueError(
                "Unexpected individual AI credit total."
            )

        # ----------------------------------------------------
        # Telemetry reconciliation
        # ----------------------------------------------------

        telemetry_days = sum(

            item.client_telemetry_present is True

            for item in observed_rows

        )

        known_activity_days = sum(

            any(

                getattr(item, field) is not None

                for field in (
                    *metric_fields,
                    "ai_credits_used",
                )

            )

            for item in observed_rows

        )

        quality_values = {

            "reported_days":
                len(observed_rows),

            "telemetry_days":
                telemetry_days,

            "known_activity_days":
                known_activity_days,

            "credit_reporting_days":
                len(credits),

        }

        for field, expected in quality_values.items():

            if getattr(
                self.data_quality,
                field,
            ) != expected:

                raise ValueError(
                    f"Profile data quality mismatch: {field}."
                )

            if getattr(
                self.developer,
                field,
            ) != expected:

                raise ValueError(
                    f"Developer coverage mismatch: {field}."
                )

        return self