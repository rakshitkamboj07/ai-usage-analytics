from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# ============================================================
# SECTION 01 - Common Types
# ============================================================

Count = Annotated[
    int,
    Field(ge=0, strict=True),
]

Percentage = Annotated[
    float,
    Field(ge=0, le=100, allow_inf_nan=False),
]

NonNegativeNumber = Annotated[
    float,
    Field(ge=0, allow_inf_nan=False),
]

Money = Annotated[
    Decimal,
    Field(ge=0, allow_inf_nan=False),
]

PositiveDecimal = Annotated[
    Decimal,
    Field(gt=0, allow_inf_nan=False),
]

Metric = Count | NonNegativeNumber | None

Environment = Literal[
    "K-HUB-ENV",
    "PREPROD-COPILOT",
]

EnvironmentScope = Literal[
    "ALL",
    "K-HUB-ENV",
    "PREPROD-COPILOT",
]

ConversationMode = Literal[
    "business",
    "test",
    "all",
]


# ============================================================
# SECTION 02 - Base Response Model
# ============================================================

class DashboardSchema(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        from_attributes=True,
    )


# ============================================================
# SECTION 03 - Shared Distribution
# ============================================================

class DistributionItem(DashboardSchema):

    label: str
    count: Count
    percentage: Percentage | None


class ComponentDistributionItem(DistributionItem):

    component_type: int | None


# ============================================================
# SECTION 04 - Dashboard Overview
# ============================================================

class CopilotStudioDashboardOverview(DashboardSchema):

    total_agents: Count

    configured_active_agents: Count

    agents_with_activity: Count

    total_components: Count

    total_topics: Count

    total_conversations: Count

    total_sessions: Count

    active_employees: Count

    active_departments: Count

    reportable_departments: Count

    total_messages: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    total_selected_tokens: Count | None

    reported_tokens: Count | None

    estimated_tokens: Count | None

    token_coverage_percentage: Percentage | None

    modeled_cost_usd: Money | None

    modeled_cost_inr: Money | None

    official_billing: Literal[False]

    @model_validator(mode="after")
    def validate_overview(self):

        if (
            self.configured_active_agents
            > self.total_agents
        ):

            raise ValueError(
                "Configured active agents exceed inventory."
            )

        if (
            self.reportable_departments
            > self.active_departments
        ):

            raise ValueError(
                "Reportable department count is invalid."
            )

        if self.total_topics > self.total_components:

            raise ValueError(
                "Topic count exceeds component inventory."
            )

        if self.total_selected_tokens is None:

            if (
                self.modeled_cost_usd is not None
                or self.modeled_cost_inr is not None
            ):

                raise ValueError(
                    "Cost cannot exist without token data."
                )

        return self


# ============================================================
# SECTION 05 - Agent Environment Inventory
# ============================================================

class AgentEnvironmentSummary(DashboardSchema):

    environment: Environment

    total_agents: Count

    active_agents: Count

    inactive_agents: Count

    unknown_state_agents: Count

    agents_with_publication_date: Count

    agents_without_publication_date: Count

    recently_created_agents: Count

    recently_modified_agents: Count

    provisioning_issues: Count

    active_percentage: Percentage | None

    inventory_percentage: Percentage | None

    latest_created_at: datetime | None

    latest_modified_at: datetime | None


class AgentInventoryAnalytics(DashboardSchema):

    kpis: dict[str, Metric]

    state_distribution: list[DistributionItem]

    provisioning_distribution: list[DistributionItem]

    environment_summary: list[AgentEnvironmentSummary]


# ============================================================
# SECTION 06 - Agent Records
# ============================================================

class CopilotStudioAgentRecord(DashboardSchema):

    environment: Environment

    agent_id: str

    name: str

    schema_name: str | None

    state_code: int | None

    state: str

    status_code: int | None

    provisioning_status: str

    language_code: int | None

    authentication_mode: int | None

    is_managed: bool | None

    created_at: datetime | None

    modified_at: datetime | None

    published_at: datetime | None

    total_components: Count

    total_topics: Count

    active_topics: Count

    knowledge_sources: Count

    total_conversations: Count

    total_sessions: Count

    unique_sender_ids: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    last_activity_at: datetime | None

    total_selected_tokens: Count | None

    modeled_cost_usd: Money | None

    modeled_cost_inr: Money | None

    official_billing: Literal[False]


# ============================================================
# SECTION 07 - Components and Topics
# ============================================================

class CopilotStudioTopicRecord(DashboardSchema):

    environment: Environment

    component_id: str

    name: str

    schema_name: str | None

    component_type: int | None

    component_type_name: str

    agent_id: str | None

    agent_name: str | None

    parent_component_id: str | None

    state_code: int | None

    state: str

    status_code: int | None

    language_code: int | None

    created_at: datetime | None

    modified_at: datetime | None


class ComponentAnalytics(DashboardSchema):

    kpis: dict[str, Metric]

    distribution: list[ComponentDistributionItem]

    topics: list[CopilotStudioTopicRecord]


# ============================================================
# SECTION 08 - Conversation Analytics
# ============================================================

class ConversationDailyTrend(DashboardSchema):

    activity_date: date

    conversations: Count

    sessions: Count

    unique_sender_ids: Count

    active_agents: Count

    user_messages: Count

    agent_messages: Count

    engaged_sessions: Count

    resolved_sessions: Count

    abandoned_sessions: Count

    escalated_sessions: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    average_duration_seconds: NonNegativeNumber | None


class ConversationModeSummary(DashboardSchema):

    business_conversations: Count

    test_conversations: Count

    unknown_conversations: Count

    conflicting_conversations: Count

    all_conversations: Count

    test_percentage: Percentage | None


class ConversationEnvironmentSummary(DashboardSchema):

    environment: Environment

    conversations: Count

    sessions: Count

    active_agents: Count

    unique_sender_ids: Count

    user_messages: Count

    agent_messages: Count

    engaged_sessions: Count

    resolved_sessions: Count

    abandoned_sessions: Count

    escalated_sessions: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    average_duration_seconds: NonNegativeNumber | None

    conversation_percentage: Percentage | None


class ConversationAnalytics(DashboardSchema):

    kpis: dict[str, Metric]

    mode_summary: ConversationModeSummary

    daily_trend: list[ConversationDailyTrend]

    channel_distribution: list[DistributionItem]

    outcome_distribution: list[DistributionItem]

    engagement_distribution: list[DistributionItem]

    environment_summary: list[ConversationEnvironmentSummary]


# ============================================================
# SECTION 09 - Employee Agent Usage
# ============================================================

class EmployeeAgentUsage(DashboardSchema):

    environment: Environment

    agent_id: str

    agent_name: str

    conversations: Count

    sessions: Count

    user_messages: Count

    agent_messages: Count

    engaged_sessions: Count

    resolved_sessions: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    last_activity_at: datetime | None


# ============================================================
# SECTION 10 - Complete Employee Details
# ============================================================

class CopilotStudioEmployeeRecord(DashboardSchema):

    employee_id: Annotated[
        str,
        Field(min_length=1),
    ]

    employee_name: Annotated[
        str,
        Field(min_length=1),
    ]

    email: str | None

    department: str

    job_title: str | None

    environments: list[Environment]

    total_conversations: Count

    total_sessions: Count

    active_days: Count

    agents_used: Count

    user_messages: Count

    agent_messages: Count

    total_messages: Count

    engaged_sessions: Count

    unengaged_sessions: Count

    resolved_sessions: Count

    abandoned_sessions: Count

    escalated_sessions: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    abandonment_rate: Percentage | None

    average_session_duration_seconds: (
        NonNegativeNumber | None
    )

    average_turns_per_session: (
        NonNegativeNumber | None
    )

    average_messages_per_conversation: (
        NonNegativeNumber | None
    )

    topic_recognitions: Count

    topic_redirects: Count

    error_events: Count

    first_activity_at: datetime

    last_activity_at: datetime

    usage_frequency: str

    agent_usage: list[EmployeeAgentUsage]

    total_selected_tokens: Count | None

    reported_tokens: Count | None

    estimated_tokens: Count | None

    modeled_cost_usd: Money | None

    modeled_cost_inr: Money | None

    token_coverage_percentage: Percentage | None

    measured_conversations: Count

    official_billing: Literal[False]

    @model_validator(mode="after")
    def validate_employee(self):

        if (
            self.measured_conversations
            > self.total_conversations
        ):

            raise ValueError(
                "Invalid employee token coverage."
            )

        if (
            self.first_activity_at
            > self.last_activity_at
        ):

            raise ValueError(
                "Invalid employee activity period."
            )

        return self


# ============================================================
# SECTION 11 - Employee Analytics
# ============================================================

class EmployeeUsageFrequency(DashboardSchema):

    label: str

    employees: Count

    percentage: Percentage | None


class EmployeeDailyTrend(DashboardSchema):

    activity_date: date

    active_employees: Count

    conversations: Count

    sessions: Count

    active_agents: Count

    user_messages: Count

    agent_messages: Count

    engaged_sessions: Count

    resolved_sessions: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None


class EmployeeAnalytics(DashboardSchema):

    kpis: dict[str, Metric]

    usage_frequency: list[EmployeeUsageFrequency]

    daily_trend: list[EmployeeDailyTrend]

    employees: list[CopilotStudioEmployeeRecord]

    @model_validator(mode="after")
    def validate_unique_employees(self):

        identities = [
            row.employee_id.casefold()
            for row in self.employees
        ]

        if len(identities) != len(set(identities)):

            raise ValueError(
                "Duplicate employee identities detected."
            )

        return self


# ============================================================
# SECTION 12 - Department Details
# ============================================================

class CopilotStudioDepartmentRecord(DashboardSchema):

    department: str

    active_employees: Count

    total_conversations: Count

    total_sessions: Count

    active_agents: Count

    active_days: Count

    user_messages: Count

    agent_messages: Count

    engaged_sessions: Count

    unengaged_sessions: Count

    resolved_sessions: Count

    abandoned_sessions: Count

    escalated_sessions: Count

    engagement_rate: Percentage | None

    resolution_rate: Percentage | None

    abandonment_rate: Percentage | None

    average_session_duration_seconds: (
        NonNegativeNumber | None
    )

    average_conversations_per_employee: (
        NonNegativeNumber | None
    )

    average_sessions_per_employee: (
        NonNegativeNumber | None
    )

    employee_share_percentage: Percentage | None

    conversation_share_percentage: Percentage | None

    last_activity_at: datetime | None

    total_selected_tokens: Count | None

    reported_tokens: Count | None

    estimated_tokens: Count | None

    modeled_cost_usd: Money | None

    modeled_cost_inr: Money | None

    token_coverage_percentage: Percentage | None

    official_billing: Literal[False]


class DepartmentDailyTrend(DashboardSchema):

    activity_date: date

    department: str

    active_employees: Count

    conversations: Count

    sessions: Count

    user_messages: Count

    agent_messages: Count


class DepartmentAnalytics(DashboardSchema):

    departments: list[CopilotStudioDepartmentRecord]

    minimum_group_size: Annotated[
        int,
        Field(ge=1),
    ]

    suppressed_departments: Count

    daily_trend: list[DepartmentDailyTrend]

    @model_validator(mode="after")
    def validate_department_records(self):

        for row in self.departments:

            if (
                row.active_employees
                < self.minimum_group_size
            ):

                raise ValueError(
                    "Department group protection failed."
                )

        for row in self.daily_trend:

            if (
                row.active_employees
                < self.minimum_group_size
            ):

                raise ValueError(
                    "Department daily group protection failed."
                )

        return self


# ============================================================
# SECTION 13 - Token Analytics
# ============================================================

class TokenDailyTrend(DashboardSchema):

    activity_date: date

    conversations: Count

    reported_conversations: Count

    estimated_conversations: Count

    unavailable_conversations: Count

    total_tokens: Count | None

    reported_tokens: Count | None

    estimated_tokens: Count | None

    coverage_percentage: Percentage | None

    average_tokens_per_conversation: (
        NonNegativeNumber | None
    )


class EnvironmentTokenUsage(DashboardSchema):

    environment: Environment

    conversations: Count

    reported_conversations: Count

    estimated_conversations: Count

    unavailable_conversations: Count

    total_tokens: Count | None

    reported_tokens: Count | None

    estimated_tokens: Count | None

    average_tokens_per_conversation: (
        NonNegativeNumber | None
    )

    token_share_percentage: Percentage | None

    coverage_percentage: Percentage | None


class AgentTokenUsage(EnvironmentTokenUsage):

    agent_id: str

    agent_name: str


class TokenAnalytics(DashboardSchema):

    kpis: dict[str, Metric]

    tokenizer_encoding: str

    daily_trend: list[TokenDailyTrend]

    agent_usage: list[AgentTokenUsage]

    environment_usage: list[EnvironmentTokenUsage]


# ============================================================
# SECTION 14 - Cost Configuration
# ============================================================

class CostConfiguration(DashboardSchema):

    cost_per_token_usd: PositiveDecimal

    usd_to_inr_rate: PositiveDecimal

    exchange_rate_date: date

    cost_model: str

    official_billing: Literal[False]


# ============================================================
# SECTION 15 - Currency Cost
# ============================================================

class CurrencyCost(DashboardSchema):

    tokens: Count | None

    cost_usd: Money | None

    cost_inr: Money | None


class CostBreakdown(DashboardSchema):

    total: CurrencyCost

    reported: CurrencyCost

    estimated: CurrencyCost

    conversations: Count

    reported_conversations: Count

    estimated_conversations: Count

    unavailable_conversations: Count

    coverage_percentage: Percentage | None

    average_cost_usd: Money | None

    average_cost_inr: Money | None

    @model_validator(mode="after")
    def validate_coverage(self):

        classified = (

            self.reported_conversations

            + self.estimated_conversations

            + self.unavailable_conversations
        )

        if classified != self.conversations:

            raise ValueError(
                "Token conversation classification mismatch."
            )

        return self


# ============================================================
# SECTION 16 - Cost Trends and Distribution
# ============================================================

class DailyCost(DashboardSchema):

    activity_date: date

    breakdown: CostBreakdown


class EnvironmentCost(DashboardSchema):

    environment: Environment

    breakdown: CostBreakdown

    cost_share_percentage: Percentage | None


class AgentCost(EnvironmentCost):

    agent_id: str

    agent_name: str


class CostAnalytics(DashboardSchema):

    configuration: CostConfiguration

    overview: CostBreakdown

    daily_trend: list[DailyCost]

    agent_costs: list[AgentCost]

    environment_costs: list[EnvironmentCost]

    unmapped_agent_cost: CurrencyCost

    unattributed_sender_cost: CurrencyCost

    official_billing: Literal[False]

    copilot_credits_available: Literal[False]


# ============================================================
# SECTION 17 - Data Quality
# ============================================================

class DashboardDataQuality(DashboardSchema):

    agents: dict[str, Count]

    components: dict[str, Count]

    conversations: dict[str, Count]

    employees: dict[str, Count]

    tokens: dict[str, Count]


# ============================================================
# SECTION 18 - Data Access Policy
# ============================================================

class DashboardDataPolicy(DashboardSchema):

    employee_details_included: Literal[True]

    department_details_included: Literal[True]

    identifiable_details_persisted_by_service: (
        Literal[False]
    )

    raw_transcripts_included: Literal[False]

    official_billing_available: Literal[False]


# ============================================================
# SECTION 19 - Complete Dashboard Response
# ============================================================

class CopilotStudioDashboardResponse(DashboardSchema):

    data_available: bool

    source: Literal["dataverse_live"]

    generated_at: datetime

    period_start: datetime

    period_end: datetime

    environment_scope: EnvironmentScope

    environments: list[Environment]

    mode: ConversationMode

    overview: CopilotStudioDashboardOverview

    agent_inventory: AgentInventoryAnalytics

    components: ComponentAnalytics

    conversation_analytics: ConversationAnalytics

    employee_analytics: EmployeeAnalytics

    department_analytics: DepartmentAnalytics

    token_analytics: TokenAnalytics

    cost_analytics: CostAnalytics

    agents: list[CopilotStudioAgentRecord]

    data_quality: DashboardDataQuality

    data_policy: DashboardDataPolicy

    limitations: list[str]

    @model_validator(mode="after")
    def validate_dashboard(self):

        if self.period_start >= self.period_end:

            raise ValueError(
                "Invalid dashboard reporting period."
            )

        if len(self.environments) != len(
            set(self.environments)
        ):

            raise ValueError(
                "Duplicate reporting environments."
            )

        if self.environment_scope != "ALL":

            if self.environments != [
                self.environment_scope
            ]:

                raise ValueError(
                    "Environment scope mismatch."
                )

        if (
            len(self.agents)
            != self.overview.total_agents
        ):

            raise ValueError(
                "Agent inventory count mismatch."
            )

        if (
            len(self.employee_analytics.employees)
            != self.overview.active_employees
        ):

            raise ValueError(
                "Employee inventory count mismatch."
            )

        if (
            len(self.department_analytics.departments)
            != self.overview.reportable_departments
        ):

            raise ValueError(
                "Department inventory count mismatch."
            )

        if (
            self.cost_analytics.overview.total.tokens
            != self.overview.total_selected_tokens
        ):

            raise ValueError(
                "Dashboard token totals do not reconcile."
            )

        if (
            self.cost_analytics.overview.total.cost_usd
            != self.overview.modeled_cost_usd
        ):

            raise ValueError(
                "Dashboard USD cost totals do not reconcile."
            )

        if (
            self.cost_analytics.overview.total.cost_inr
            != self.overview.modeled_cost_inr
        ):

            raise ValueError(
                "Dashboard INR cost totals do not reconcile."
            )

        return self


# ============================================================
# SECTION 20 - Snapshot Status Response
# ============================================================

class CopilotStudioSnapshotStatusResponse(DashboardSchema):

    data_available: bool

    source: Literal["postgresql"]

    sync_run_id: int | None = None

    status: str | None = None

    period_start: datetime | None = None

    period_end: datetime | None = None

    last_sync_at: datetime | None = None

    environment_scope: EnvironmentScope | None = None

    mode: ConversationMode | None = None

    official_billing: Literal[False] = False