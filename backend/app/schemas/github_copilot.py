"""
AI Usage Pulse - GitHub Copilot Response Schemas

Provides:
- Dashboard KPI validation
- User engagement validation
- Code productivity validation
- Feature adoption validation
- Daily trend validation
- Reporting coverage validation
- Dashboard data integrity enforcement

Compatible with Pydantic v2.
"""

from datetime import date, timedelta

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
# SECTION 01 - Shared Data Types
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
    ),
]

Number = Annotated[
    float,
    Field(
        strict=True,
        ge=0,
        allow_inf_nan=False,
    ),
]

Percent = Annotated[
    float,
    Field(
        strict=True,
        ge=0,
        le=100,
        allow_inf_nan=False,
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

Text = Annotated[
    str,
    Field(
        strict=True,
        min_length=1,
        max_length=255,
    ),
]


# ============================================================
# SECTION 02 - Base Response Model
# ============================================================

class ResponseModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )


# ============================================================
# SECTION 03 - Dashboard KPI Cards
# ============================================================

class DashboardKPIs(ResponseModel):

    assigned_seats: Count

    monthly_active_users: Count | None

    daily_active_users: Count | None

    monthly_active_chat_users: Count | None

    monthly_active_agent_users: Count | None

    monthly_active_cli_users: Count | None

    monthly_active_cloud_agent_users: Count | None

    monthly_active_code_review_users: Count | None

    # Current seats and historical activity can represent
    # different populations, so this ratio can exceed 100%.

    usage_to_current_seats_percentage: Number | None

    average_daily_active_users: Number | None

    peak_daily_active_users: Count | None

    missing_client_telemetry_users: Count | None


# ============================================================
# SECTION 04 - User Engagement Analytics
# ============================================================

class Engagement(ResponseModel):

    average_daily_active_users: Number | None

    peak_daily_active_users: Count | None

    peak_activity_date: date | None

    minimum_daily_active_users: Count | None

    days_with_activity: DayCount | None

    days_without_activity: DayCount | None

    available_days: DayCount

    @model_validator(mode="after")
    def validate_engagement(self) -> Self:

        if self.available_days == 0:

            if any(
                value is not None
                for value in (
                    self.average_daily_active_users,
                    self.peak_daily_active_users,
                    self.peak_activity_date,
                    self.minimum_daily_active_users,
                    self.days_with_activity,
                    self.days_without_activity,
                )
            ):

                raise ValueError(
                    "Unavailable engagement contains metrics."
                )

            return self

        if (
            self.days_with_activity is None
            or self.days_without_activity is None
        ):

            raise ValueError(
                "Engagement activity counts are missing."
            )

        if (
            self.days_with_activity
            + self.days_without_activity
            != self.available_days
        ):

            raise ValueError(
                "Engagement day count mismatch."
            )

        if (
            self.minimum_daily_active_users is None
            or self.peak_daily_active_users is None
            or self.average_daily_active_users is None
            or self.peak_activity_date is None
        ):

            raise ValueError(
                "Engagement metrics are incomplete."
            )

        if not (
            self.minimum_daily_active_users
            <= self.average_daily_active_users
            <= self.peak_daily_active_users
        ):

            raise ValueError(
                "Invalid engagement metric range."
            )

        return self


# ============================================================
# SECTION 05 - Code Productivity Analytics
# ============================================================

class Productivity(ResponseModel):

    code_generation_activity_count: Count | None

    code_acceptance_activity_count: Count | None

    lines_added: Count | None

    lines_deleted: Count | None

    suggested_lines_to_add: Count | None

    suggested_lines_to_delete: Count | None


# ============================================================
# SECTION 06 - Feature Adoption Analytics
# ============================================================

class FeatureAdoption(ResponseModel):

    feature: Literal[
        "chat",
        "agent",
        "cli",
        "copilot_app",
        "cloud_agent",
        "code_review",
    ]

    label: Text

    active_users: Count | None

    adoption_percentage: Percent | None


# ============================================================
# SECTION 07 - Advanced AI Usage Analytics
# ============================================================

class AdvancedUsage(ResponseModel):

    distinct_custom_agents: Count | None

    distinct_mcp: Count | None

    distinct_plugins: Count | None

    distinct_skills: Count | None

    distinct_slash_commands: Count | None


# ============================================================
# SECTION 08 - Data Quality and Synchronization
# ============================================================

class DataQuality(ResponseModel):

    reporting_days: Literal[28]

    observed_days: DayCount

    missing_days: DayCount

    complete_reporting_period: StrictBool

    reporting_coverage_percentage: Percent

    missing_client_telemetry_users: Count | None

    below_usage_metrics_minimum_user_count: Count | None

    latest_observation_date: date

    inventory_retrieved_at: AwareDatetime

    last_synchronized_at: AwareDatetime


# ============================================================
# SECTION 09 - Daily Usage Trend
# ============================================================

class DailyUsage(ResponseModel):

    day: date

    observed: StrictBool


    # --------------------------------------------------------
    # Active users
    # --------------------------------------------------------

    daily_active_users: Count | None

    monthly_active_users: Count | None


    # --------------------------------------------------------
    # Telemetry and data availability
    # --------------------------------------------------------

    missing_client_telemetry_user_count: Count | None

    below_usage_metrics_minimum_user_count: Count | None


    # --------------------------------------------------------
    # Daily feature engagement
    # --------------------------------------------------------

    daily_active_cli_users: Count | None

    daily_active_copilot_app_users: Count | None

    daily_active_copilot_cloud_agent_users: Count | None

    daily_active_copilot_code_review_users: Count | None


    # --------------------------------------------------------
    # Advanced AI usage
    # --------------------------------------------------------

    distinct_custom_agent_use_count: Count | None

    distinct_mcp_use_count: Count | None

    distinct_plugin_use_count: Count | None

    distinct_skill_use_count: Count | None

    distinct_slash_cmd_use_count: Count | None


    # --------------------------------------------------------
    # Monthly feature engagement
    # --------------------------------------------------------

    monthly_active_chat_users: Count | None

    monthly_active_agent_users: Count | None

    monthly_active_cli_users: Count | None

    monthly_active_copilot_app_users: Count | None

    monthly_active_copilot_cloud_agent_users: Count | None

    monthly_active_copilot_code_review_users: Count | None


    # --------------------------------------------------------
    # Code generation and acceptance
    # --------------------------------------------------------

    code_generation_activity_count: Count | None

    code_acceptance_activity_count: Count | None


    # --------------------------------------------------------
    # Lines of code
    # --------------------------------------------------------

    loc_added_sum: Count | None

    loc_deleted_sum: Count | None

    loc_suggested_to_add_sum: Count | None

    loc_suggested_to_delete_sum: Count | None


    # --------------------------------------------------------
    # Missing observation validation
    # --------------------------------------------------------

    @model_validator(mode="after")
    def check_observation(self) -> Self:

        if not self.observed:

            for key, value in self:

                if key in {
                    "day",
                    "observed",
                }:
                    continue

                if value is not None:

                    raise ValueError(
                        "An unobserved day cannot "
                        "contain analytics metrics."
                    )

        return self


# ============================================================
# SECTION 10 - Complete Dashboard Response
# ============================================================

class GitHubCopilotDashboardResponse(ResponseModel):

    # --------------------------------------------------------
    # Platform identification
    # --------------------------------------------------------

    platform: Literal["GitHub Copilot"]

    enterprise: Text

    data_available: StrictBool

    period_code: Literal["D28"]


    # --------------------------------------------------------
    # Reporting metadata
    # --------------------------------------------------------

    report_start: date | None

    report_end: date | None

    snapshot_id: PositiveId | None


    # --------------------------------------------------------
    # Dashboard components
    # --------------------------------------------------------

    kpis: DashboardKPIs | None

    engagement: Engagement | None

    productivity: Productivity | None

    feature_adoption: list[FeatureAdoption] = Field(
        max_length=6,
    )

    advanced_usage: AdvancedUsage | None

    daily_trend: list[DailyUsage] = Field(
        max_length=28,
    )

    data_quality: DataQuality | None

    source_limitations: list[Text]


    # ========================================================
    # SECTION 11 - Dashboard Availability Validation
    # ========================================================

    @model_validator(mode="after")
    def check_dashboard(self) -> Self:

        sections = (

            self.report_start,

            self.report_end,

            self.snapshot_id,

            self.kpis,

            self.engagement,

            self.productivity,

            self.advanced_usage,

            self.data_quality,

        )

        rows = self.daily_trend

        if not self.data_available:

            if (
                any(
                    value is not None
                    for value in sections
                )
                or rows
                or self.feature_adoption
            ):

                raise ValueError(
                    "Unavailable dashboard contains analytics."
                )

            return self

        if any(
            value is None
            for value in sections
        ):

            raise ValueError(
                "Incomplete GitHub Copilot dashboard."
            )


        # ====================================================
        # SECTION 12 - Reporting Period Validation
        # ====================================================

        if len(rows) != 28:

            raise ValueError(
                "Expected exactly 28 reporting days."
            )

        if self.report_end != (
            self.report_start + timedelta(days=27)
        ):

            raise ValueError(
                "Invalid GitHub reporting period."
            )

        for index, row in enumerate(rows):

            expected_date = (
                self.report_start
                + timedelta(days=index)
            )

            if row.day != expected_date:

                raise ValueError(
                    "Reporting dates must be consecutive "
                    "and ordered."
                )


        # ====================================================
        # SECTION 13 - Observation Coverage Validation
        # ====================================================

        observed = [

            row

            for row in rows

            if row.observed
        ]

        observed_count = len(observed)

        quality = self.data_quality

        if observed_count == 0:

            raise ValueError(
                "Available dashboard contains no observations."
            )

        if quality.observed_days != observed_count:

            raise ValueError(
                "Observed reporting day count mismatch."
            )

        if quality.missing_days != (
            28 - observed_count
        ):

            raise ValueError(
                "Missing reporting day count mismatch."
            )

        if quality.complete_reporting_period != (
            observed_count == 28
        ):

            raise ValueError(
                "Reporting completion status mismatch."
            )

        expected_coverage = round(
            observed_count * 100 / 28,
            2,
        )

        if (
            quality.reporting_coverage_percentage
            != expected_coverage
        ):

            raise ValueError(
                "Reporting coverage percentage mismatch."
            )

        if (
            quality.latest_observation_date
            != observed[-1].day
        ):

            raise ValueError(
                "Latest observation date mismatch."
            )


        # ====================================================
        # SECTION 14 - KPI Validation
        # ====================================================

        latest = observed[-1]

        kpis = self.kpis

        monthly_active = latest.monthly_active_users

        if (
            kpis.daily_active_users
            != latest.daily_active_users
        ):

            raise ValueError(
                "Daily active user count mismatch."
            )

        if (
            kpis.monthly_active_users
            != monthly_active
        ):

            raise ValueError(
                "Monthly active user count mismatch."
            )

        expected_ratio = (

            round(
                monthly_active * 100
                / kpis.assigned_seats,
                2,
            )

            if (
                kpis.assigned_seats > 0
                and monthly_active is not None
            )

            else None
        )

        if (
            kpis.usage_to_current_seats_percentage
            != expected_ratio
        ):

            raise ValueError(
                "Usage-to-seat percentage mismatch."
            )

        if (
            kpis.average_daily_active_users
            != self.engagement.average_daily_active_users
            or kpis.peak_daily_active_users
            != self.engagement.peak_daily_active_users
        ):

            raise ValueError(
                "Engagement KPI mismatch."
            )

        if (
            kpis.missing_client_telemetry_users
            != latest.missing_client_telemetry_user_count
            or quality.missing_client_telemetry_users
            != latest.missing_client_telemetry_user_count
        ):

            raise ValueError(
                "Telemetry count mismatch."
            )


        # ====================================================
        # SECTION 15 - Feature Adoption Validation
        # ====================================================

        feature_ids = {

            feature.feature

            for feature in self.feature_adoption
        }

        if len(feature_ids) != 6:

            raise ValueError(
                "Expected six distinct Copilot features."
            )

        feature_fields = {

            "chat":
                "monthly_active_chat_users",

            "agent":
                "monthly_active_agent_users",

            "cli":
                "monthly_active_cli_users",

            "copilot_app":
                "monthly_active_copilot_app_users",

            "cloud_agent":
                "monthly_active_copilot_cloud_agent_users",

            "code_review":
                "monthly_active_copilot_code_review_users",

        }

        for feature in self.feature_adoption:

            expected_users = getattr(
                latest,
                feature_fields[feature.feature],
            )

            if feature.active_users != expected_users:

                raise ValueError(
                    f"Feature user mismatch: {feature.feature}."
                )

            expected_adoption = (

                round(
                    expected_users * 100
                    / monthly_active,
                    2,
                )

                if (
                    monthly_active is not None
                    and monthly_active > 0
                    and expected_users is not None
                    and expected_users <= monthly_active
                )

                else None
            )

            if (
                feature.adoption_percentage
                != expected_adoption
            ):

                raise ValueError(
                    "Feature adoption percentage mismatch."
                )


        # ====================================================
        # SECTION 16 - Productivity Total Validation
        # ====================================================

        productivity_fields = {

            "code_generation_activity_count":
                "code_generation_activity_count",

            "code_acceptance_activity_count":
                "code_acceptance_activity_count",

            "lines_added":
                "loc_added_sum",

            "lines_deleted":
                "loc_deleted_sum",

            "suggested_lines_to_add":
                "loc_suggested_to_add_sum",

            "suggested_lines_to_delete":
                "loc_suggested_to_delete_sum",

        }

        for target, source in productivity_fields.items():

            values = [

                getattr(row, source)

                for row in rows
            ]

            expected_total = (

                None

                if None in values

                else sum(values)
            )

            actual_total = getattr(
                self.productivity,
                target,
            )

            if actual_total != expected_total:

                raise ValueError(
                    f"Incorrect productivity total: {target}."
                )

        return self