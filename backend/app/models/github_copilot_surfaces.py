
"""
AI Usage Pulse - GitHub Copilot Surface Database Models

Provides:

- Developer-level surface analytics
- IDE and feature usage
- Language and model productivity
- Plugin and skill analytics
- Client-wise request and session metrics
- Client-wise token consumption
- Model-wise token consumption
- Model selection analytics
- Historical daily usage
- Database integrity and duplicate protection

All records reference the existing GitHub developer
daily usage architecture.

Missing metrics remain NULL.
Reported zero values remain zero.

Client and model token metrics are stored independently
to prevent cross-dimension double counting.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    UniqueConstraint,
    func,
)

from sqlalchemy.dialects.postgresql import JSONB

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship,
)

from app.db.base import Base

from app.models.github_copilot_users import (
    GitHubCopilotUserDailyUsage,
)


# ============================================================
# SECTION 01 - Shared Database Constraints
# ============================================================

def _nonnegative_constraints(
    prefix: str,
    fields: dict[str, str],
) -> tuple[CheckConstraint, ...]:

    """
    Generate independent nonnegative metric constraints.

    NULL values represent unavailable metrics.
    """

    return tuple(
        CheckConstraint(
            f"{field} IS NULL OR {field} >= 0",
            name=f"ck_{prefix}_{suffix}",
        )
        for field, suffix in fields.items()
    )


def _token_constraints(
    prefix: str,
) -> tuple[CheckConstraint, ...]:

    """
    Validate token consumption and request metrics.
    """

    return (
        *_nonnegative_constraints(
            prefix,
            {
                "request_count": "requests",
                "prompt_tokens_sum": "prompt_tokens",
                "output_tokens_sum": "output_tokens",
            },
        ),

        CheckConstraint(
            "avg_tokens_per_request IS NULL OR ("
            "avg_tokens_per_request >= 0 AND "
            "avg_tokens_per_request < 'Infinity'::numeric"
            ")",
            name=f"ck_{prefix}_avg_tokens",
        ),

        CheckConstraint(
            "request_count IS NULL OR "
            "request_count > 0 OR "
            "avg_tokens_per_request IS NULL",
            name=f"ck_{prefix}_avg_requests",
        ),
    )


# ============================================================
# SECTION 02 - Shared Surface Productivity Metrics
# ============================================================

class GitHubSurfaceMetricsMixin:

    """
    Shared productivity and interaction metrics.

    Metrics follow the normalized GitHub reporting names.
    """

    user_initiated_interaction_count: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    code_generation_activity_count: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    code_acceptance_activity_count: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    loc_added_sum: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    loc_deleted_sum: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    loc_suggested_to_add_sum: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    loc_suggested_to_delete_sum: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    interaction_count: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )


# ============================================================
# SECTION 03 - Shared Token Consumption Metrics
# ============================================================

class GitHubTokenMetricsMixin:

    """
    Shared client and model token consumption metrics.

    Total tokens are derived from prompt and output tokens.

    Average tokens must be recalculated using weighted
    totals when aggregating multiple records.
    """

    request_count: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    prompt_tokens_sum: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    output_tokens_sum: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    avg_tokens_per_request: Mapped[
        Decimal | None
    ] = mapped_column(
        Numeric(
            precision=30,
            scale=6,
        ),
        nullable=True,
    )

    @property
    def total_tokens(self) -> int | None:

        if (
            self.prompt_tokens_sum is None
            or self.output_tokens_sum is None
        ):
            return None

        return (
            self.prompt_tokens_sum
            + self.output_tokens_sum
        )


# ============================================================
# SECTION 04 - Shared Synchronization Metadata
# ============================================================

class GitHubSurfaceMetadataMixin:

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


# ============================================================
# SECTION 05 - GitHub Copilot Surface Usage
# ============================================================

class GitHubCopilotSurfaceUsage(
    GitHubSurfaceMetricsMixin,
    GitHubSurfaceMetadataMixin,
    Base,
):

    """
    Normalized developer-level surface usage.

    Each record belongs to an existing developer
    daily usage record.

    Different reporting dimensions remain independent.

    The dimension key is a SHA-256 digest generated
    from the canonical dimension identity by the
    persistence service.
    """

    __tablename__ = "github_copilot_surface_usage"

    __table_args__ = (

        # ----------------------------------------------------
        # Duplicate protection
        # ----------------------------------------------------

        UniqueConstraint(
            "user_daily_usage_id",
            "dimension_type",
            "dimension_key",
            name="uq_ghcp_surface_identity",
        ),

        # ----------------------------------------------------
        # Dimension validation
        # ----------------------------------------------------

        CheckConstraint(
            "length(trim(dimension_type)) > 0",
            name="ck_ghcp_surface_type",
        ),

        CheckConstraint(
            "dimension_key ~ '^[0-9a-f]{64}$'",
            name="ck_ghcp_surface_key",
        ),

        CheckConstraint(
            "jsonb_typeof(dimensions) = 'object' "
            "AND dimensions <> '{}'::jsonb",
            name="ck_ghcp_surface_dimensions",
        ),

        CheckConstraint(
            "additional_metrics IS NULL OR "
            "jsonb_typeof(additional_metrics) = 'object'",
            name="ck_ghcp_surface_additional",
        ),

        # ----------------------------------------------------
        # Metric validation
        # ----------------------------------------------------

        *_nonnegative_constraints(
            "ghcp_surface",
            {
                "user_initiated_interaction_count":
                    "interactions",

                "code_generation_activity_count":
                    "generation",

                "code_acceptance_activity_count":
                    "acceptance",

                "loc_added_sum":
                    "loc_added",

                "loc_deleted_sum":
                    "loc_deleted",

                "loc_suggested_to_add_sum":
                    "suggested_add",

                "loc_suggested_to_delete_sum":
                    "suggested_delete",

                "interaction_count":
                    "surface_interactions",
            },
        ),

        # ----------------------------------------------------
        # Query performance
        # ----------------------------------------------------

        Index(
            "ix_ghcp_surface_type",
            "dimension_type",
        ),

        Index(
            "ix_ghcp_surface_dimensions",
            "dimensions",
            postgresql_using="gin",
        ),
    )

    # ========================================================
    # 01 - Primary Key
    # ========================================================

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # ========================================================
    # 02 - Existing Developer Daily Usage
    # ========================================================

    user_daily_usage_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "github_copilot_user_daily_usage.id",
            ondelete="CASCADE",
        ),
        nullable=False,
    )

    # ========================================================
    # 03 - Surface Dimension
    # ========================================================

    dimension_type: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
    )

    dimension_key: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
    )

    dimensions: Mapped[dict] = mapped_column(
        JSONB(none_as_null=True),
        nullable=False,
    )

    # ========================================================
    # 04 - Additional Verified Metrics
    # ========================================================

    additional_metrics: Mapped[
        dict | None
    ] = mapped_column(
        JSONB(none_as_null=True),
        nullable=True,
    )

    # ========================================================
    # 05 - Developer Daily Usage Relationship
    # ========================================================

    user_daily_usage: Mapped[
        GitHubCopilotUserDailyUsage
    ] = relationship(
        "GitHubCopilotUserDailyUsage",
    )


# ============================================================
# SECTION 06 - GitHub Copilot Client Usage
# ============================================================

class GitHubCopilotClientUsage(
    GitHubTokenMetricsMixin,
    GitHubSurfaceMetadataMixin,
    Base,
):

    """
    Client-wise developer usage for one reporting day.

    Stores requests, sessions and token consumption.

    Client totals are the source for overall
    client-based token analytics.
    """

    __tablename__ = "github_copilot_client_usage"

    __table_args__ = (

        # ----------------------------------------------------
        # Unique client per developer per day
        # ----------------------------------------------------

        UniqueConstraint(
            "user_daily_usage_id",
            "client",
            name="uq_ghcp_client_daily_identity",
        ),

        # ----------------------------------------------------
        # Client validation
        # ----------------------------------------------------

        CheckConstraint(
            "length(trim(client)) > 0",
            name="ck_ghcp_client_name",
        ),

        CheckConstraint(
            "session_count IS NULL OR "
            "session_count >= 0",
            name="ck_ghcp_client_sessions",
        ),

        # ----------------------------------------------------
        # Token validation
        # ----------------------------------------------------

        *_token_constraints(
            "ghcp_client",
        ),

        # ----------------------------------------------------
        # Query performance
        # ----------------------------------------------------

        Index(
            "ix_ghcp_client_name",
            "client",
        ),
    )

    # ========================================================
    # 01 - Primary Key
    # ========================================================

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # ========================================================
    # 02 - Developer Daily Usage
    # ========================================================

    user_daily_usage_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "github_copilot_user_daily_usage.id",
            ondelete="CASCADE",
        ),
        nullable=False,
    )

    # ========================================================
    # 03 - Client Identification
    # ========================================================

    client: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # ========================================================
    # 04 - Session Analytics
    # ========================================================

    session_count: Mapped[
        int | None
    ] = mapped_column(
        BigInteger,
        nullable=True,
    )

    # ========================================================
    # 05 - Developer Daily Usage Relationship
    # ========================================================

    user_daily_usage: Mapped[
        GitHubCopilotUserDailyUsage
    ] = relationship(
        "GitHubCopilotUserDailyUsage",
    )

    # ========================================================
    # 06 - Nested Model Usage Relationship
    # ========================================================

    model_usage: Mapped[
        list["GitHubCopilotModelUsage"]
    ] = relationship(
        "GitHubCopilotModelUsage",
        back_populates="client_usage",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# ============================================================
# SECTION 07 - GitHub Copilot Model Usage
# ============================================================

class GitHubCopilotModelUsage(
    GitHubTokenMetricsMixin,
    GitHubSurfaceMetadataMixin,
    Base,
):

    """
    Model-wise token consumption within a client.

    Supports:

    - Model-wise requests
    - Prompt and output tokens
    - Client and model breakdown
    - Automatic versus manual model selection
    - Custom enterprise model identification

    Model token totals must not be added to client
    token totals because they describe overlapping usage.
    """

    __tablename__ = "github_copilot_model_usage"

    __table_args__ = (

        # ----------------------------------------------------
        # Duplicate protection
        # ----------------------------------------------------

        UniqueConstraint(
            "client_usage_id",
            "model_key",
            name="uq_ghcp_model_client_identity",
        ),

        # ----------------------------------------------------
        # Model validation
        # ----------------------------------------------------

        CheckConstraint(
            "length(trim(model)) > 0",
            name="ck_ghcp_model_name",
        ),

        CheckConstraint(
            "model_key ~ '^[0-9a-f]{64}$'",
            name="ck_ghcp_model_key",
        ),

        CheckConstraint(
            "model_selection_mode IS NULL OR "
            "length(trim(model_selection_mode)) > 0",
            name="ck_ghcp_model_selection",
        ),

        # ----------------------------------------------------
        # Token validation
        # ----------------------------------------------------

        *_token_constraints(
            "ghcp_model",
        ),

        # ----------------------------------------------------
        # Query performance
        # ----------------------------------------------------

        Index(
            "ix_ghcp_model_name",
            "model",
        ),

        Index(
            "ix_ghcp_model_selection",
            "model_selection_mode",
        ),

        Index(
            "ix_ghcp_model_custom",
            "is_custom_enterprise_model",
        ),
    )

    # ========================================================
    # 01 - Primary Key
    # ========================================================

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    # ========================================================
    # 02 - Parent Client Usage
    # ========================================================

    client_usage_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(
            "github_copilot_client_usage.id",
            ondelete="CASCADE",
        ),
        nullable=False,
    )

    # ========================================================
    # 03 - Model Identification
    # ========================================================

    model: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    model_key: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
    )

    # ========================================================
    # 04 - Model Selection Analytics
    # ========================================================

    model_selection_mode: Mapped[
        str | None
    ] = mapped_column(
        String(255),
        nullable=True,
    )

    is_custom_enterprise_model: Mapped[
        bool | None
    ] = mapped_column(
        Boolean,
        nullable=True,
    )

    # ========================================================
    # 05 - Client Usage Relationship
    # ========================================================

    client_usage: Mapped[
        GitHubCopilotClientUsage
    ] = relationship(
        "GitHubCopilotClientUsage",
        back_populates="model_usage",
    )
