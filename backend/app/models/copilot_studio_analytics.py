"""
AI Usage Pulse
Copilot Studio Analytics Database Models

Database:
    PostgreSQL

Architecture:
    Historical synchronization snapshots.

Data sources:
    Microsoft Dataverse
    Microsoft Graph

Stored information:
    Synchronization metadata
    Agent analytics
    Daily analytics
    Employee analytics
    Department analytics
    Environment analytics
    Reported and estimated tokens
    Internal modeled USD and INR costs

Excluded:
    Raw conversation messages
    Conversation transcript contents
    Access tokens
    Application credentials
    Microsoft billing claims

All employee-related information requires restricted access.
"""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
    text,
)

from sqlalchemy.dialects.postgresql import UUID as PGUUID

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship,
)

from app.db.base import Base


# ============================================================
# SECTION 01 - Database Constants
# ============================================================

SYNC_STATUS_RUNNING = "running"

SYNC_STATUS_COMPLETED = "completed"

SYNC_STATUS_FAILED = "failed"

SYNC_STATUS_PARTIAL = "partial"

SYNC_STATUSES = (
    SYNC_STATUS_RUNNING,
    SYNC_STATUS_COMPLETED,
    SYNC_STATUS_FAILED,
    SYNC_STATUS_PARTIAL,
)

REPORTING_MODES = (
    "business",
    "test",
    "all",
)

SUPPORTED_ENVIRONMENTS = (
    "K-HUB-ENV",
    "PREPROD-COPILOT",
)

COST_MODEL = "internal_token_based_estimation"

DEFAULT_TOKENIZER = "o200k_base"


# ============================================================
# SECTION 02 - Shared Conversation Metrics
# ============================================================

class CopilotStudioConversationMetricsMixin:
    """Conversation metrics shared across analytics tables."""

    total_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    total_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    user_messages: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    agent_messages: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unknown_sender_messages: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    engaged_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unengaged_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unknown_engagement_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    resolved_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    abandoned_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    escalated_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unresolved_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    no_outcome_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    other_outcome_sessions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    engagement_rate: Mapped[Decimal | None] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    resolution_rate: Mapped[Decimal | None] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    abandonment_rate: Mapped[Decimal | None] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    escalation_rate: Mapped[Decimal | None] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    average_session_duration_seconds: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(18, 3),
        nullable=True,
    )

    average_turns_per_session: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(18, 4),
        nullable=True,
    )

    topic_recognitions: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    topic_redirects: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    error_events: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )


# ============================================================
# SECTION 03 - Shared Token Metrics
# ============================================================

class CopilotStudioTokenMetricsMixin:
    """Reported and estimated token measurements."""

    reported_input_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    reported_output_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    reported_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    estimated_input_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    estimated_output_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    estimated_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    total_selected_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    cached_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    reasoning_tokens: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    reported_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    estimated_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unavailable_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    ambiguous_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    token_coverage_percentage: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    reported_coverage_percentage: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    estimated_coverage_percentage: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    average_tokens_per_conversation: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(24, 4),
        nullable=True,
    )


# ============================================================
# SECTION 04 - Shared Modeled Cost Metrics
# ============================================================

class CopilotStudioCostMetricsMixin:
    """Internal modeled cost amounts."""

    modeled_cost_usd: Mapped[Decimal | None] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    modeled_cost_inr: Mapped[Decimal | None] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    reported_token_cost_usd: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    reported_token_cost_inr: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    estimated_token_cost_usd: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    estimated_token_cost_inr: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    average_cost_usd: Mapped[Decimal | None] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )

    average_cost_inr: Mapped[Decimal | None] = mapped_column(
        Numeric(30, 2),
        nullable=True,
    )


# ============================================================
# SECTION 05 - Shared Snapshot Child Columns
# ============================================================

class CopilotStudioSnapshotMixin:
    """Common identifiers for snapshot child records."""

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    sync_run_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "copilot_studio_sync_runs.id",
            ondelete="CASCADE",
        ),
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


# ============================================================
# SECTION 06 - Shared Constraint Factory
# ============================================================

NONNEGATIVE_METRICS = (
    "total_conversations",
    "total_sessions",
    "user_messages",
    "agent_messages",
    "unknown_sender_messages",
    "engaged_sessions",
    "unengaged_sessions",
    "unknown_engagement_sessions",
    "resolved_sessions",
    "abandoned_sessions",
    "escalated_sessions",
    "unresolved_sessions",
    "no_outcome_sessions",
    "other_outcome_sessions",
    "average_session_duration_seconds",
    "average_turns_per_session",
    "topic_recognitions",
    "topic_redirects",
    "error_events",
    "reported_input_tokens",
    "reported_output_tokens",
    "reported_tokens",
    "estimated_input_tokens",
    "estimated_output_tokens",
    "estimated_tokens",
    "total_selected_tokens",
    "cached_tokens",
    "reasoning_tokens",
    "reported_conversations",
    "estimated_conversations",
    "unavailable_conversations",
    "ambiguous_conversations",
    "average_tokens_per_conversation",
    "modeled_cost_usd",
    "modeled_cost_inr",
    "reported_token_cost_usd",
    "reported_token_cost_inr",
    "estimated_token_cost_usd",
    "estimated_token_cost_inr",
    "average_cost_usd",
    "average_cost_inr",
)

PERCENTAGE_METRICS = (
    "engagement_rate",
    "resolution_rate",
    "abandonment_rate",
    "escalation_rate",
    "token_coverage_percentage",
    "reported_coverage_percentage",
    "estimated_coverage_percentage",
)


def _metric_constraints(
    prefix: str,
) -> tuple[CheckConstraint, ...]:

    nonnegative = " AND ".join(
        f"({column} IS NULL OR {column} >= 0)"
        for column in NONNEGATIVE_METRICS
    )

    percentages = " AND ".join(
        (
            f"({column} IS NULL OR "
            f"{column} BETWEEN 0 AND 100)"
        )
        for column in PERCENTAGE_METRICS
    )

    return (
        CheckConstraint(
            nonnegative,
            name=f"ck_{prefix}_nonnegative",
        ),

        CheckConstraint(
            percentages,
            name=f"ck_{prefix}_percentages",
        ),

        CheckConstraint(
            """
            engaged_sessions
            + unengaged_sessions
            + unknown_engagement_sessions
            = total_sessions
            """,
            name=f"ck_{prefix}_engagement",
        ),

        CheckConstraint(
            """
            resolved_sessions
            + abandoned_sessions
            + escalated_sessions
            + unresolved_sessions
            + no_outcome_sessions
            + other_outcome_sessions
            = total_sessions
            """,
            name=f"ck_{prefix}_outcomes",
        ),

        CheckConstraint(
            """
            reported_conversations
            + estimated_conversations
            + unavailable_conversations
            = total_conversations
            """,
            name=f"ck_{prefix}_token_coverage",
        ),

        CheckConstraint(
            """
            ambiguous_conversations <= total_conversations
            """,
            name=f"ck_{prefix}_ambiguous",
        ),

        CheckConstraint(
            """
            (
                reported_conversations = 0
                AND reported_tokens IS NULL
            )
            OR
            (
                reported_conversations > 0
                AND reported_tokens IS NOT NULL
            )
            """,
            name=f"ck_{prefix}_reported_available",
        ),

        CheckConstraint(
            """
            (
                estimated_conversations = 0
                AND estimated_tokens IS NULL
            )
            OR
            (
                estimated_conversations > 0
                AND estimated_tokens IS NOT NULL
            )
            """,
            name=f"ck_{prefix}_estimated_available",
        ),

        CheckConstraint(
            """
            (
                total_selected_tokens IS NULL
                AND reported_tokens IS NULL
                AND estimated_tokens IS NULL
            )
            OR
            (
                total_selected_tokens IS NOT NULL
                AND (
                    reported_tokens IS NOT NULL
                    OR estimated_tokens IS NOT NULL
                )
                AND total_selected_tokens =
                    COALESCE(reported_tokens, 0)
                    + COALESCE(estimated_tokens, 0)
            )
            """,
            name=f"ck_{prefix}_tokens",
        ),

        CheckConstraint(
            """
            (
                total_selected_tokens IS NULL
                AND modeled_cost_usd IS NULL
                AND modeled_cost_inr IS NULL
            )
            OR
            (
                total_selected_tokens IS NOT NULL
                AND modeled_cost_usd IS NOT NULL
                AND modeled_cost_inr IS NOT NULL
            )
            """,
            name=f"ck_{prefix}_cost_available",
        ),

        CheckConstraint(
            """
            (
                reported_tokens IS NULL
                AND reported_token_cost_usd IS NULL
                AND reported_token_cost_inr IS NULL
            )
            OR
            (
                reported_tokens IS NOT NULL
                AND reported_token_cost_usd IS NOT NULL
                AND reported_token_cost_inr IS NOT NULL
            )
            """,
            name=f"ck_{prefix}_reported_cost",
        ),

        CheckConstraint(
            """
            (
                estimated_tokens IS NULL
                AND estimated_token_cost_usd IS NULL
                AND estimated_token_cost_inr IS NULL
            )
            OR
            (
                estimated_tokens IS NOT NULL
                AND estimated_token_cost_usd IS NOT NULL
                AND estimated_token_cost_inr IS NOT NULL
            )
            """,
            name=f"ck_{prefix}_estimated_cost",
        ),
    )


# ============================================================
# SECTION 07 - Synchronization Run
# ============================================================

class CopilotStudioSyncRun(
    CopilotStudioConversationMetricsMixin,
    CopilotStudioTokenMetricsMixin,
    CopilotStudioCostMetricsMixin,
    Base,
):

    __tablename__ = "copilot_studio_sync_runs"

    __table_args__ = (
        *_metric_constraints("cs_sync"),

        UniqueConstraint(
            "run_uuid",
            name="uq_cs_sync_run_uuid",
        ),

        CheckConstraint(
            """
            status IN (
                'running',
                'completed',
                'failed',
                'partial'
            )
            """,
            name="ck_cs_sync_status",
        ),

        CheckConstraint(
            "mode IN ('business', 'test', 'all')",
            name="ck_cs_sync_mode",
        ),

        CheckConstraint(
            """
            environment_scope IN (
                'ALL',
                'K-HUB-ENV',
                'PREPROD-COPILOT'
            )
            """,
            name="ck_cs_sync_environment",
        ),

        CheckConstraint(
            "period_start < period_end",
            name="ck_cs_sync_period",
        ),

        CheckConstraint(
            """
            finished_at IS NULL
            OR finished_at >= started_at
            """,
            name="ck_cs_sync_dates",
        ),

        CheckConstraint(
            """
            (
                status = 'running'
                AND finished_at IS NULL
            )
            OR
            (
                status IN ('completed', 'failed', 'partial')
                AND finished_at IS NOT NULL
            )
            """,
            name="ck_cs_sync_completion",
        ),

        CheckConstraint(
            """
            cost_per_token_usd > 0
            AND cost_per_token_usd <= 1000
            """,
            name="ck_cs_sync_token_rate",
        ),

        CheckConstraint(
            """
            usd_to_inr_rate > 0
            AND usd_to_inr_rate <= 100000
            """,
            name="ck_cs_sync_exchange_rate",
        ),

        CheckConstraint(
            "official_billing = false",
            name="ck_cs_sync_internal_cost",
        ),

        CheckConstraint(
            """
            cost_model = 'internal_token_based_estimation'
            """,
            name="ck_cs_sync_cost_model",
        ),

        CheckConstraint(
            """
            total_agents >= 0
            AND configured_active_agents >= 0
            AND configured_active_agents <= total_agents
            AND agents_with_activity >= 0
            AND agents_with_activity <= total_agents
            AND total_components >= 0
            AND total_topics >= 0
            AND total_topics <= total_components
            AND total_knowledge_sources >= 0
            AND total_knowledge_sources <= total_components
            AND active_employees >= 0
            AND active_departments >= 0
            AND suppressed_departments >= 0
            AND suppressed_departments <= active_departments
            AND unique_sender_ids >= 0
            AND business_conversations >= 0
            AND test_conversations >= 0
            AND unknown_mode_conversations >= 0
            AND conflicting_mode_conversations >= 0
            AND source_transcript_records >= 0
            AND attributed_conversations >= 0
            AND attributed_conversations <= total_conversations
            AND unmapped_agent_conversations >= 0
            AND unmapped_agent_conversations <= total_conversations
            AND privacy_min_group_size > 0
            """,
            name="ck_cs_sync_inventory_counts",
        ),

        CheckConstraint(
            """
            (mode <> 'business'
                OR total_conversations = business_conversations)
            AND
            (mode <> 'test'
                OR total_conversations = test_conversations)
            AND
            (mode <> 'all'
                OR total_conversations =
                    business_conversations
                    + test_conversations
                    + unknown_mode_conversations
                    + conflicting_mode_conversations)
            """,
            name="ck_cs_sync_mode_counts",
        ),

        Index(
            "ix_cs_sync_latest",
            "environment_scope",
            "mode",
            "status",
            "finished_at",
        ),

        Index(
            "ix_cs_sync_period",
            "period_start",
            "period_end",
        ),

        Index(
            "ix_cs_sync_status",
            "status",
            "started_at",
        ),
    )

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    run_uuid: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        nullable=False,
        default=uuid4,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=SYNC_STATUS_RUNNING,
        server_default=text("'running'"),
    )

    mode: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="business",
        server_default=text("'business'"),
    )

    environment_scope: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        default="ALL",
        server_default=text("'ALL'"),
    )

    period_start: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    period_end: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    finished_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    source_retrieved_at: Mapped[
        datetime | None
    ] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    failure_code: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    # --------------------------------------------------------
    # Inventory overview
    # --------------------------------------------------------

    total_agents: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    configured_active_agents: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    agents_with_activity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    total_components: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    total_topics: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    total_knowledge_sources: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    active_employees: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    active_departments: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    suppressed_departments: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unique_sender_ids: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    # --------------------------------------------------------
    # Conversation classification
    # --------------------------------------------------------

    business_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    test_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unknown_mode_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    conflicting_mode_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    source_transcript_records: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    attributed_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unmapped_agent_conversations: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    # --------------------------------------------------------
    # Cost configuration
    # --------------------------------------------------------

    cost_per_token_usd: Mapped[Decimal] = mapped_column(
        Numeric(18, 10),
        nullable=False,
        default=Decimal("0.01"),
        server_default=text("0.01"),
    )

    usd_to_inr_rate: Mapped[Decimal] = mapped_column(
        Numeric(18, 8),
        nullable=False,
    )

    exchange_rate_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    cost_model: Mapped[str] = mapped_column(
        String(80),
        nullable=False,
        default=COST_MODEL,
        server_default=text(
            "'internal_token_based_estimation'"
        ),
    )

    official_billing: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    tokenizer_encoding: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default=DEFAULT_TOKENIZER,
        server_default=text("'o200k_base'"),
    )

    privacy_min_group_size: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # --------------------------------------------------------
    # Relationships
    # --------------------------------------------------------

    agent_usage: Mapped[
        list["CopilotStudioAgentUsage"]
    ] = relationship(
        back_populates="sync_run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )

    daily_usage: Mapped[
        list["CopilotStudioDailyUsage"]
    ] = relationship(
        back_populates="sync_run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )

    employee_usage: Mapped[
        list["CopilotStudioEmployeeUsage"]
    ] = relationship(
        back_populates="sync_run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )

    department_usage: Mapped[
        list["CopilotStudioDepartmentUsage"]
    ] = relationship(
        back_populates="sync_run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )

    environment_usage: Mapped[
        list["CopilotStudioEnvironmentUsage"]
    ] = relationship(
        back_populates="sync_run",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )


# ============================================================
# SECTION 08 - Agent Usage
# ============================================================

class CopilotStudioAgentUsage(
    CopilotStudioSnapshotMixin,
    CopilotStudioConversationMetricsMixin,
    CopilotStudioTokenMetricsMixin,
    CopilotStudioCostMetricsMixin,
    Base,
):

    __tablename__ = "copilot_studio_agent_usage"

    __table_args__ = (
        *_metric_constraints("cs_agent"),

        UniqueConstraint(
            "sync_run_id",
            "environment",
            "agent_id",
            name="uq_cs_agent_snapshot",
        ),

        CheckConstraint(
            """
            environment IN (
                'K-HUB-ENV',
                'PREPROD-COPILOT'
            )
            """,
            name="ck_cs_agent_environment",
        ),

        CheckConstraint(
            "length(trim(agent_name)) > 0",
            name="ck_cs_agent_name",
        ),

        CheckConstraint(
            """
            total_components >= 0
            AND total_topics >= 0
            AND total_topics <= total_components
            AND active_topics >= 0
            AND inactive_topics >= 0
            AND active_topics + inactive_topics <= total_topics
            AND knowledge_sources >= 0
            AND skills >= 0
            AND triggers >= 0
            AND variables >= 0
            AND entities >= 0
            AND unique_sender_ids >= 0
            """,
            name="ck_cs_agent_inventory",
        ),

        Index(
            "ix_cs_agent_history",
            "environment",
            "agent_id",
            "sync_run_id",
        ),

        Index(
            "ix_cs_agent_activity",
            "sync_run_id",
            "total_conversations",
        ),

        Index(
            "ix_cs_agent_status",
            "sync_run_id",
            "state_code",
        ),
    )

    environment: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    agent_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        nullable=False,
    )

    agent_name: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    schema_name: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    state_code: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    status_code: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    provisioning_status: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    language_code: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    authentication_mode: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    is_managed: Mapped[bool | None] = mapped_column(
        Boolean,
        nullable=True,
    )

    agent_created_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    agent_modified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    last_activity_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    unique_sender_ids: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    total_components: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    total_topics: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    active_topics: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    inactive_topics: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    knowledge_sources: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    skills: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    triggers: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    variables: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    entities: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    sync_run: Mapped["CopilotStudioSyncRun"] = relationship(
        back_populates="agent_usage",
    )


# ============================================================
# SECTION 09 - Daily Usage
# ============================================================

class CopilotStudioDailyUsage(
    CopilotStudioSnapshotMixin,
    CopilotStudioConversationMetricsMixin,
    CopilotStudioTokenMetricsMixin,
    CopilotStudioCostMetricsMixin,
    Base,
):

    __tablename__ = "copilot_studio_daily_usage"

    __table_args__ = (
        *_metric_constraints("cs_daily"),

        UniqueConstraint(
            "sync_run_id",
            "activity_date",
            name="uq_cs_daily_snapshot",
        ),

        CheckConstraint(
            """
            active_agents >= 0
            AND active_employees >= 0
            AND unique_sender_ids >= 0
            """,
            name="ck_cs_daily_counts",
        ),

        Index(
            "ix_cs_daily_history",
            "activity_date",
            "sync_run_id",
        ),
    )

    activity_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    active_agents: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    active_employees: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    unique_sender_ids: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    sync_run: Mapped["CopilotStudioSyncRun"] = relationship(
        back_populates="daily_usage",
    )


# ============================================================
# SECTION 10 - Employee Usage
# ============================================================

class CopilotStudioEmployeeUsage(
    CopilotStudioSnapshotMixin,
    CopilotStudioConversationMetricsMixin,
    CopilotStudioTokenMetricsMixin,
    CopilotStudioCostMetricsMixin,
    Base,
):

    __tablename__ = "copilot_studio_employee_usage"

    __table_args__ = (
        *_metric_constraints("cs_employee"),

        UniqueConstraint(
            "sync_run_id",
            "employee_object_id",
            name="uq_cs_employee_snapshot",
        ),

        CheckConstraint(
            "length(trim(employee_name)) > 0",
            name="ck_cs_employee_name",
        ),

        CheckConstraint(
            "length(trim(department)) > 0",
            name="ck_cs_employee_department",
        ),

        CheckConstraint(
            """
            active_days >= 0
            AND agents_used >= 0
            AND environments_used >= 0
            AND environments_used <= 2
            """,
            name="ck_cs_employee_activity",
        ),

        CheckConstraint(
            """
            usage_frequency IN (
                'Heavy',
                'Frequent',
                'Regular',
                'Light'
            )
            """,
            name="ck_cs_employee_frequency",
        ),

        CheckConstraint(
            """
            last_activity_at >= first_activity_at
            """,
            name="ck_cs_employee_dates",
        ),

        Index(
            "ix_cs_employee_history",
            "employee_object_id",
            "sync_run_id",
        ),

        Index(
            "ix_cs_employee_department",
            "sync_run_id",
            "department",
        ),

        Index(
            "ix_cs_employee_frequency",
            "sync_run_id",
            "usage_frequency",
        ),

        Index(
            "ix_cs_employee_activity",
            "sync_run_id",
            "last_activity_at",
        ),
    )

    employee_object_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        nullable=False,
    )

    employee_name: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    email: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    department: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    job_title: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    active_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    agents_used: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    environments_used: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    usage_frequency: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    first_activity_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    last_activity_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    sync_run: Mapped["CopilotStudioSyncRun"] = relationship(
        back_populates="employee_usage",
    )


# ============================================================
# SECTION 11 - Department Usage
# ============================================================

class CopilotStudioDepartmentUsage(
    CopilotStudioSnapshotMixin,
    CopilotStudioConversationMetricsMixin,
    CopilotStudioTokenMetricsMixin,
    CopilotStudioCostMetricsMixin,
    Base,
):

    __tablename__ = "copilot_studio_department_usage"

    __table_args__ = (
        *_metric_constraints("cs_department"),

        UniqueConstraint(
            "sync_run_id",
            "department_key",
            name="uq_cs_department_snapshot",
        ),

        CheckConstraint(
            "length(trim(department_name)) > 0",
            name="ck_cs_department_name",
        ),

        CheckConstraint(
            "length(trim(department_key)) > 0",
            name="ck_cs_department_key",
        ),

        CheckConstraint(
            """
            privacy_min_group_size > 0
            AND active_employees >= privacy_min_group_size
            AND active_agents >= 0
            AND active_days >= 0
            """,
            name="ck_cs_department_privacy",
        ),

        CheckConstraint(
            """
            (
                employee_share_percentage IS NULL
                OR employee_share_percentage BETWEEN 0 AND 100
            )
            AND
            (
                conversation_share_percentage IS NULL
                OR conversation_share_percentage BETWEEN 0 AND 100
            )
            """,
            name="ck_cs_department_shares",
        ),

        Index(
            "ix_cs_department_history",
            "department_key",
            "sync_run_id",
        ),

        Index(
            "ix_cs_department_activity",
            "sync_run_id",
            "total_conversations",
        ),
    )

    department_key: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    department_name: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    active_employees: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    active_agents: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    active_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    privacy_min_group_size: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    employee_share_percentage: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    conversation_share_percentage: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    last_activity_at: Mapped[
        datetime | None
    ] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    sync_run: Mapped["CopilotStudioSyncRun"] = relationship(
        back_populates="department_usage",
    )


# ============================================================
# SECTION 12 - Environment Usage
# ============================================================

class CopilotStudioEnvironmentUsage(
    CopilotStudioSnapshotMixin,
    CopilotStudioConversationMetricsMixin,
    CopilotStudioTokenMetricsMixin,
    CopilotStudioCostMetricsMixin,
    Base,
):

    __tablename__ = "copilot_studio_environment_usage"

    __table_args__ = (
        *_metric_constraints("cs_environment"),

        UniqueConstraint(
            "sync_run_id",
            "environment",
            name="uq_cs_environment_snapshot",
        ),

        CheckConstraint(
            """
            environment IN (
                'K-HUB-ENV',
                'PREPROD-COPILOT'
            )
            """,
            name="ck_cs_environment_name",
        ),

        CheckConstraint(
            """
            total_agents >= 0
            AND configured_active_agents >= 0
            AND configured_active_agents <= total_agents
            AND agents_with_activity >= 0
            AND agents_with_activity <= total_agents
            AND active_employees >= 0
            AND unique_sender_ids >= 0
            AND total_components >= 0
            AND total_topics >= 0
            AND total_topics <= total_components
            AND active_topics >= 0
            AND inactive_topics >= 0
            AND active_topics + inactive_topics <= total_topics
            AND knowledge_sources >= 0
            """,
            name="ck_cs_environment_counts",
        ),

        CheckConstraint(
            """
            conversation_share_percentage IS NULL
            OR conversation_share_percentage BETWEEN 0 AND 100
            """,
            name="ck_cs_environment_share",
        ),

        Index(
            "ix_cs_environment_history",
            "environment",
            "sync_run_id",
        ),
    )

    environment: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    total_agents: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    configured_active_agents: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    agents_with_activity: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    active_employees: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    unique_sender_ids: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    total_components: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    total_topics: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    active_topics: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    inactive_topics: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    knowledge_sources: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    conversation_share_percentage: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(7, 4),
        nullable=True,
    )

    sync_run: Mapped["CopilotStudioSyncRun"] = relationship(
        back_populates="environment_usage",
    )