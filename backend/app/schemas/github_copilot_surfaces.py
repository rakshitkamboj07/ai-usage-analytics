
from datetime import date, timedelta
from typing import Literal, Self

from pydantic import (
    StrictBool,
    model_validator,
)

from app.schemas.github_copilot import (
    ResponseModel,
    Count,
    Number,
    Percent,
    DayCount,
    PositiveId,
    Text,
)


# ============================================================
# SECTION 01 - Token KPI Cards
# ============================================================

class SurfaceKPIs(ResponseModel):

    total_tokens: Count | None

    prompt_tokens: Count | None

    output_tokens: Count | None

    total_requests: Count | None

    total_sessions: Count | None

    avg_tokens_per_request: Number | None

    developers_with_token_records: Count | None

    client_count: Count | None

    model_count: Count | None


# ============================================================
# SECTION 02 - Token Summary
# ============================================================

class TokenSummary(ResponseModel):

    source: Literal["client", "client_model"]

    records: Count

    unique_developers: Count

    reporting_days: DayCount

    client_count: Count

    model_count: Count | None

    request_count: Count | None

    session_count: Count | None

    prompt_tokens_sum: Count | None

    output_tokens_sum: Count | None

    total_tokens: Count | None

    avg_tokens_per_request: Number | None

    token_reporting_records: Count

    paired_reporting_records: Count

    complete_token_coverage: StrictBool

    complete_average_coverage: StrictBool

    @model_validator(mode="after")
    def validate_summary(self) -> Self:

        if not (
            self.paired_reporting_records
            <= self.token_reporting_records
            <= self.records
        ):
            raise ValueError(
                "Invalid token reporting coverage."
            )

        if self.complete_token_coverage != (
            self.records > 0
            and self.token_reporting_records == self.records
        ):
            raise ValueError(
                "Token coverage mismatch."
            )

        if self.complete_average_coverage != (
            self.records > 0
            and self.paired_reporting_records == self.records
        ):
            raise ValueError(
                "Average token coverage mismatch."
            )

        if self.source == "client":

            if self.model_count is not None:
                raise ValueError(
                    "Client summary contains model count."
                )

        else:

            if self.session_count is not None:
                raise ValueError(
                    "Model summary contains session totals."
                )

        if self.complete_token_coverage:

            if (
                self.prompt_tokens_sum is None
                or self.output_tokens_sum is None
                or self.total_tokens is None
            ):
                raise ValueError(
                    "Complete token metrics are missing."
                )

            if self.total_tokens != (
                self.prompt_tokens_sum
                + self.output_tokens_sum
            ):
                raise ValueError(
                    "Token total reconciliation failed."
                )

        if self.token_reporting_records == 0:

            if self.total_tokens is not None:
                raise ValueError(
                    "Unreported tokens must remain null."
                )

        if self.paired_reporting_records == 0:

            if self.avg_tokens_per_request is not None:
                raise ValueError(
                    "Average requires paired observations."
                )

        if self.records == 0:

            if (
                self.unique_developers != 0
                or self.reporting_days != 0
                or self.client_count != 0
                or self.model_count not in (None, 0)
            ):
                raise ValueError(
                    "Empty token summary contains observations."
                )

            if any(
                value is not None
                for value in (
                    self.request_count,
                    self.session_count,
                    self.prompt_tokens_sum,
                    self.output_tokens_sum,
                    self.total_tokens,
                    self.avg_tokens_per_request,
                )
            ):
                raise ValueError(
                    "Empty token summary contains metrics."
                )

        return self


# ============================================================
# SECTION 03 - Daily Token Trend
# ============================================================

class DailyTokenUsage(ResponseModel):

    day: date

    observed: StrictBool

    request_count: Count | None

    session_count: Count | None

    prompt_tokens_sum: Count | None

    output_tokens_sum: Count | None

    total_tokens: Count | None

    avg_tokens_per_request: Number | None

    developers_with_records: Count

    client_count: Count

    complete_token_coverage: StrictBool

    @model_validator(mode="after")
    def validate_daily_usage(self) -> Self:

        if not self.observed:

            if any(
                value is not None
                for value in (
                    self.request_count,
                    self.session_count,
                    self.prompt_tokens_sum,
                    self.output_tokens_sum,
                    self.total_tokens,
                    self.avg_tokens_per_request,
                )
            ):
                raise ValueError(
                    "Unobserved day contains token metrics."
                )

            if (
                self.developers_with_records != 0
                or self.client_count != 0
                or self.complete_token_coverage
            ):
                raise ValueError(
                    "Invalid unobserved day metadata."
                )

        if self.complete_token_coverage:

            if (
                self.prompt_tokens_sum is None
                or self.output_tokens_sum is None
                or self.total_tokens is None
            ):
                raise ValueError(
                    "Complete daily token metrics are missing."
                )

            if self.total_tokens != (
                self.prompt_tokens_sum
                + self.output_tokens_sum
            ):
                raise ValueError(
                    "Daily token reconciliation failed."
                )

        return self


# ============================================================
# SECTION 04 - Token Distribution
# ============================================================

class TokenDistribution(ResponseModel):

    name: Literal[
        "Prompt Tokens",
        "Output Tokens",
    ]

    tokens: Count

    percentage: Percent


# ============================================================
# SECTION 05 - Surface Dimensions
# ============================================================

DimensionName = Literal[
    "ide",
    "feature",
    "language",
    "model",
    "client",
    "plugin",
    "skill",
    "mcp",
    "slash_cmd",
    "cli",
    "model_selection_mode",
    "is_custom_enterprise_model",
]

MetricName = Literal[
    "user_initiated_interaction_count",
    "code_generation_activity_count",
    "code_acceptance_activity_count",
    "loc_added_sum",
    "loc_deleted_sum",
    "loc_suggested_to_add_sum",
    "loc_suggested_to_delete_sum",
    "interaction_count",
    "request_count",
    "prompt_count",
    "session_count",
    "prompt_tokens_sum",
    "output_tokens_sum",
    "total_tokens",
    "avg_tokens_per_request",
]


# ============================================================
# SECTION 06 - Aggregated Surface Analytics
# ============================================================

class SurfaceAnalytics(ResponseModel):

    dimensions: dict[
        DimensionName,
        Text | StrictBool | None,
    ]

    developers_with_records: Count

    developers_with_positive_activity: Count

    reporting_days: DayCount

    records: Count

    metrics: dict[
        MetricName,
        Count | Number | None,
    ]

    metric_observations: dict[
        MetricName,
        Count,
    ]

    @model_validator(mode="after")
    def validate_surface(self) -> Self:

        if not self.dimensions:

            raise ValueError(
                "Surface dimensions cannot be empty."
            )

        for key, value in self.dimensions.items():

            if key == "is_custom_enterprise_model":

                if value is not None and type(value) is not bool:
                    raise ValueError(
                        "Invalid custom model flag."
                    )

            elif key == "model_selection_mode":

                if value is not None and not isinstance(value, str):
                    raise ValueError(
                        "Invalid model selection mode."
                    )

            elif not isinstance(value, str):

                raise ValueError(
                    "Invalid surface dimension value."
                )

        if self.records == 0:

            raise ValueError(
                "Surface group contains no records."
            )

        if not (
            self.developers_with_positive_activity
            <= self.developers_with_records
            <= self.records
        ):
            raise ValueError(
                "Invalid developer observation counts."
            )

        if self.reporting_days > self.records:

            raise ValueError(
                "Invalid surface reporting days."
            )

        if set(self.metrics) != set(self.metric_observations):

            raise ValueError(
                "Metric observation fields do not match."
            )

        for field, observations in (
            self.metric_observations.items()
        ):

            if observations > self.records:

                raise ValueError(
                    "Metric observations exceed records."
                )

            value = self.metrics[field]

            if observations == 0 and value is not None:

                raise ValueError(
                    "Unobserved metric must remain null."
                )

            if observations > 0 and value is None:

                raise ValueError(
                    "Observed metric value is missing."
                )

            if (
                field != "avg_tokens_per_request"
                and value is not None
                and type(value) is not int
            ):
                raise ValueError(
                    "Count metric must be an integer."
                )

        return self


# ============================================================
# SECTION 07 - Data Quality
# ============================================================

class SurfaceDataQuality(ResponseModel):

    reporting_days: Literal[28]

    observed_days: DayCount | None

    missing_days: DayCount | None

    surface_records: Count

    client_records: Count

    model_records: Count

    complete_token_coverage: StrictBool

    complete_model_token_coverage: StrictBool

    complete_average_coverage: StrictBool = False

    client_token_reporting_records: Count = 0

    model_token_reporting_records: Count = 0

    @model_validator(mode="after")
    def validate_quality(self) -> Self:

        if self.observed_days is None:

            if self.missing_days is not None:
                raise ValueError(
                    "Unavailable coverage contains missing days."
                )

        elif self.missing_days != (
            28 - self.observed_days
        ):

            raise ValueError(
                "Reporting coverage mismatch."
            )

        if (
            self.client_token_reporting_records
            > self.client_records
            or self.model_token_reporting_records
            > self.model_records
        ):
            raise ValueError(
                "Token reporting record count mismatch."
            )

        return self


# ============================================================
# SECTION 08 - Complete Dashboard Response
# ============================================================

class GitHubCopilotSurfacesDashboardResponse(
    ResponseModel
):

    platform: Literal["GitHub Copilot"]

    enterprise: Text

    period_code: Literal["D28"]

    data_available: StrictBool

    snapshot_id: PositiveId | None

    report_start: date | None

    report_end: date | None

    kpis: SurfaceKPIs

    token_summary: TokenSummary

    model_token_summary: TokenSummary

    daily_token_usage: list[DailyTokenUsage]

    token_distribution: list[TokenDistribution]

    clients: list[SurfaceAnalytics]

    model_token_usage: list[SurfaceAnalytics]

    client_model_usage: list[SurfaceAnalytics]

    model_selection_usage: list[SurfaceAnalytics]

    client_model_details: list[SurfaceAnalytics]

    ides: list[SurfaceAnalytics]

    features: list[SurfaceAnalytics]

    languages: list[SurfaceAnalytics]

    models: list[SurfaceAnalytics]

    language_features: list[SurfaceAnalytics]

    language_models: list[SurfaceAnalytics]

    model_features: list[SurfaceAnalytics]

    plugins: list[SurfaceAnalytics]

    skills: list[SurfaceAnalytics]

    mcp: list[SurfaceAnalytics]

    slash_commands: list[SurfaceAnalytics]

    cli: list[SurfaceAnalytics]

    data_quality: SurfaceDataQuality

    source_limitations: list[Text]

    # ========================================================
    # SECTION 09 - Dashboard Integrity Validation
    # ========================================================

    @model_validator(mode="after")
    def validate_dashboard(self) -> Self:

        client = self.token_summary

        model = self.model_token_summary

        quality = self.data_quality

        if client.source != "client":

            raise ValueError(
                "Invalid client token source."
            )

        if model.source != "client_model":

            raise ValueError(
                "Invalid model token source."
            )

        if (
            client.records != quality.client_records
            or model.records != quality.model_records
        ):
            raise ValueError(
                "Token record counts do not reconcile."
            )

        if (
            client.complete_token_coverage
            != quality.complete_token_coverage
            or model.complete_token_coverage
            != quality.complete_model_token_coverage
        ):
            raise ValueError(
                "Dashboard token coverage mismatch."
            )

        if (
            client.token_reporting_records
            != quality.client_token_reporting_records
            or model.token_reporting_records
            != quality.model_token_reporting_records
            or client.complete_average_coverage
            != quality.complete_average_coverage
        ):
            raise ValueError(
                "Dashboard token observation mismatch."
            )

        # ----------------------------------------------------
        # Empty dashboard validation
        # ----------------------------------------------------

        if not self.data_available:

            if any(
                value is not None
                for value in self.kpis.model_dump().values()
            ):
                raise ValueError(
                    "Unavailable dashboard contains KPIs."
                )

            if any(
                isinstance(value, list) and value
                for key, value in self
                if key != "source_limitations"
            ):
                raise ValueError(
                    "Unavailable dashboard contains analytics."
                )

            if (
                quality.surface_records
                or quality.client_records
                or quality.model_records
            ):
                raise ValueError(
                    "Unavailable dashboard contains records."
                )

            return self

        # ----------------------------------------------------
        # Reporting period validation
        # ----------------------------------------------------

        if (
            self.snapshot_id is None
            or self.report_start is None
            or self.report_end is None
        ):
            raise ValueError(
                "Dashboard reporting metadata is missing."
            )

        if self.report_end != (
            self.report_start + timedelta(days=27)
        ):
            raise ValueError(
                "Invalid 28-day reporting period."
            )

        if len(self.daily_token_usage) != 28:

            raise ValueError(
                "Expected 28 daily token observations."
            )

        for index, row in enumerate(
            self.daily_token_usage
        ):

            expected_date = (
                self.report_start
                + timedelta(days=index)
            )

            if row.day != expected_date:

                raise ValueError(
                    "Daily token dates are not consecutive."
                )

        # ----------------------------------------------------
        # KPI reconciliation
        # ----------------------------------------------------

        expected_kpis = {
            "total_tokens": client.total_tokens,
            "prompt_tokens": client.prompt_tokens_sum,
            "output_tokens": client.output_tokens_sum,
            "total_requests": client.request_count,
            "total_sessions": client.session_count,
            "avg_tokens_per_request":
                client.avg_tokens_per_request,
            "developers_with_token_records": (
                client.unique_developers
                if client.records > 0
                else None
            ),
            "client_count": (
                client.client_count
                if client.records > 0
                else None
            ),
            "model_count": (
                model.model_count
                if model.records > 0
                else None
            ),
        }

        if self.kpis.model_dump() != expected_kpis:

            raise ValueError(
                "Dashboard KPI reconciliation failed."
            )

        # ----------------------------------------------------
        # Daily token reconciliation
        # ----------------------------------------------------

        for field in (
            "request_count",
            "session_count",
            "prompt_tokens_sum",
            "output_tokens_sum",
            "total_tokens",
        ):

            values = [
                getattr(row, field)
                for row in self.daily_token_usage
                if getattr(row, field) is not None
            ]

            expected = (
                sum(values)
                if values
                else None
            )

            if expected != getattr(client, field):

                raise ValueError(
                    f"Daily metric reconciliation failed: {field}."
                )

        # ----------------------------------------------------
        # Token distribution validation
        # ----------------------------------------------------

        if self.token_distribution:

            if not client.complete_token_coverage:

                raise ValueError(
                    "Token distribution requires complete coverage."
                )

            if (
                len(self.token_distribution) != 2
                or {
                    row.name
                    for row in self.token_distribution
                } != {
                    "Prompt Tokens",
                    "Output Tokens",
                }
            ):
                raise ValueError(
                    "Invalid token distribution categories."
                )

            if client.total_tokens is None or client.total_tokens <= 0:

                raise ValueError(
                    "Token distribution requires positive tokens."
                )

            expected_distribution = {
                "Prompt Tokens": client.prompt_tokens_sum,
                "Output Tokens": client.output_tokens_sum,
            }

            for row in self.token_distribution:

                if row.tokens != expected_distribution[row.name]:

                    raise ValueError(
                        "Token distribution count mismatch."
                    )

                expected_percentage = round(
                    row.tokens / client.total_tokens * 100,
                    2,
                )

                if row.percentage != expected_percentage:

                    raise ValueError(
                        "Token distribution percentage mismatch."
                    )

        return self


# ============================================================
# SECTION 10 - Public Response Validator
# ============================================================

def validate_surfaces_dashboard_response(
    payload: dict,
) -> GitHubCopilotSurfacesDashboardResponse:

    return (
        GitHubCopilotSurfacesDashboardResponse
        .model_validate(payload)
    )
