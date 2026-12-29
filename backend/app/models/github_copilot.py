"""
AI Usage Pulse - GitHub Copilot Database Models

Provides:
- Enterprise reporting snapshots
- Current license inventory
- Daily active user history
- Feature adoption
- Code productivity
- Historical reporting periods
- Data integrity constraints

Employee-level information is stored separately.
"""

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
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


# ============================================================
# SECTION 01 - GitHub Copilot Enterprise Snapshot
# ============================================================

class GitHubCopilotSnapshot(Base):

    __tablename__ = "github_copilot_snapshots"

    __table_args__ = (

        UniqueConstraint(
            "enterprise",
            "report_start",
            "report_end",
            name="uq_ghcp_snapshot_period",
        ),

        CheckConstraint(
            "current_assigned_seats >= 0",
            name="ck_ghcp_snapshot_seats",
        ),

        CheckConstraint(
            "report_end = report_start + 27",
            name="ck_ghcp_snapshot_period",
        ),

        CheckConstraint(
            "observed_days BETWEEN 1 AND 28",
            name="ck_ghcp_snapshot_observed_days",
        ),

        CheckConstraint(
            "length(trim(enterprise)) > 0",
            name="ck_ghcp_snapshot_enterprise",
        ),

        CheckConstraint(
            "jsonb_typeof(period_totals) = 'object'",
            name="ck_ghcp_snapshot_totals",
        ),

        Index(
            "ix_ghcp_snapshot_enterprise_end",
            "enterprise",
            "report_end",
        ),

    )


    # ========================================================
    # 01. Primary Key
    # ========================================================

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )


    # ========================================================
    # 02. Enterprise Identification
    # ========================================================

    enterprise: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )


    # ========================================================
    # 03. Reporting Period
    # ========================================================

    report_start: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    report_end: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    observed_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )


    # ========================================================
    # 04. License Inventory
    # ========================================================

    current_assigned_seats: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    inventory_retrieved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


    # ========================================================
    # 05. Aggregated Productivity Metrics
    # ========================================================

    period_totals: Mapped[dict] = mapped_column(
        JSONB(none_as_null=True),
        nullable=False,
    )


    # ========================================================
    # 06. Synchronization Metadata
    # ========================================================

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


    # ========================================================
    # 07. Daily Usage Relationship
    # ========================================================

    daily_usage: Mapped[
        list["GitHubCopilotDailyUsage"]
    ] = relationship(
        back_populates="snapshot",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="GitHubCopilotDailyUsage.usage_date",
    )


# ============================================================
# SECTION 02 - GitHub Copilot Daily Usage
# ============================================================

class GitHubCopilotDailyUsage(Base):

    __tablename__ = "github_copilot_daily_usage"

    __table_args__ = (

        UniqueConstraint(
            "snapshot_id",
            "usage_date",
            name="uq_ghcp_daily_snapshot_date",
        ),

        CheckConstraint(
            "daily_active_users IS NULL "
            "OR daily_active_users >= 0",
            name="ck_ghcp_daily_active_users",
        ),

        CheckConstraint(
            "monthly_active_users IS NULL "
            "OR monthly_active_users >= 0",
            name="ck_ghcp_monthly_active_users",
        ),

        CheckConstraint(
            "monthly_active_chat_users IS NULL "
            "OR monthly_active_chat_users >= 0",
            name="ck_ghcp_chat_users",
        ),

        CheckConstraint(
            "monthly_active_agent_users IS NULL "
            "OR monthly_active_agent_users >= 0",
            name="ck_ghcp_agent_users",
        ),

        CheckConstraint(
            "monthly_active_cli_users IS NULL "
            "OR monthly_active_cli_users >= 0",
            name="ck_ghcp_cli_users",
        ),

        CheckConstraint(
            "code_generation_activity_count IS NULL "
            "OR code_generation_activity_count >= 0",
            name="ck_ghcp_generation_count",
        ),

        CheckConstraint(
            "code_acceptance_activity_count IS NULL "
            "OR code_acceptance_activity_count >= 0",
            name="ck_ghcp_acceptance_count",
        ),

        CheckConstraint(
            "loc_added_sum IS NULL "
            "OR loc_added_sum >= 0",
            name="ck_ghcp_loc_added",
        ),

        CheckConstraint(
            "loc_deleted_sum IS NULL "
            "OR loc_deleted_sum >= 0",
            name="ck_ghcp_loc_deleted",
        ),

        CheckConstraint(
            "additional_metrics IS NULL "
            "OR jsonb_typeof(additional_metrics) = 'object'",
            name="ck_ghcp_daily_additional_metrics",
        ),

        CheckConstraint(
            "observed OR ("
            "daily_active_users IS NULL AND "
            "monthly_active_users IS NULL AND "
            "monthly_active_chat_users IS NULL AND "
            "monthly_active_agent_users IS NULL AND "
            "monthly_active_cli_users IS NULL AND "
            "code_generation_activity_count IS NULL AND "
            "code_acceptance_activity_count IS NULL AND "
            "loc_added_sum IS NULL AND "
            "loc_deleted_sum IS NULL AND "
            "additional_metrics IS NULL"
            ")",
            name="ck_ghcp_missing_observation",
        ),

        Index(
            "ix_ghcp_daily_usage_date",
            "usage_date",
        ),

    )


    # ========================================================
    # 01. Primary Key
    # ========================================================

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )


    # ========================================================
    # 02. Snapshot Reference
    # ========================================================

    snapshot_id: Mapped[int] = mapped_column(
        ForeignKey(
            "github_copilot_snapshots.id",
            ondelete="CASCADE",
        ),
        nullable=False,
    )

    snapshot: Mapped[
        "GitHubCopilotSnapshot"
    ] = relationship(
        back_populates="daily_usage",
    )


    # ========================================================
    # 03. Reporting Date
    # ========================================================

    usage_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    observed: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
    )


    # ========================================================
    # 04. Active User Metrics
    # ========================================================

    daily_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    monthly_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )


    # ========================================================
    # 05. Feature Adoption
    # ========================================================

    monthly_active_chat_users: Mapped[
        int | None
    ] = mapped_column(
        Integer,
        nullable=True,
    )

    monthly_active_agent_users: Mapped[
        int | None
    ] = mapped_column(
        Integer,
        nullable=True,
    )

    monthly_active_cli_users: Mapped[
        int | None
    ] = mapped_column(
        Integer,
        nullable=True,
    )


    # ========================================================
    # 06. Code Productivity
    # ========================================================

    code_generation_activity_count: Mapped[
        int | None
    ] = mapped_column(
        Integer,
        nullable=True,
    )

    code_acceptance_activity_count: Mapped[
        int | None
    ] = mapped_column(
        Integer,
        nullable=True,
    )

    loc_added_sum: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    loc_deleted_sum: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )


    # ========================================================
    # 07. Additional Verified Metrics
    # ========================================================

    additional_metrics: Mapped[
        dict | None
    ] = mapped_column(
        JSONB(none_as_null=True),
        nullable=True,
    )


    # ========================================================
    # 08. Record Metadata
    # ========================================================

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )