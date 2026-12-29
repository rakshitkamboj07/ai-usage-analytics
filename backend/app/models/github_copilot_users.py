"""
AI Usage Pulse - GitHub Copilot Developer Database Models

Provides:

- Individual GitHub developer snapshots
- GitHub username-based identification
- Current license assignment information
- Developer engagement analytics
- AI credit consumption
- Code productivity metrics
- Individual daily activity history
- Historical reporting periods
- Database integrity constraints

GitHub user IDs are used as stable identifiers.

GitHub usernames are retained for display.

No Microsoft employee identity mapping is required.
"""

from __future__ import annotations

from datetime import (
    date,
    datetime,
)

from decimal import Decimal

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
)

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship,
)

from app.db.base import Base

from app.models.github_copilot import (
    GitHubCopilotSnapshot,
)


# ============================================================
# SECTION 01 - Shared Developer Productivity Metrics
# ============================================================

class GitHubDeveloperMetricsMixin:

    """
    Shared metrics used by developer snapshots
    and daily usage records.

    Nullable fields preserve unavailable observations.

    Zero represents a reported zero value.
    """

    # --------------------------------------------------------
    # Developer interactions
    # --------------------------------------------------------

    user_initiated_interaction_count: Mapped[
        int | None
    ] = mapped_column(

        BigInteger,

        nullable=True,

    )

    # --------------------------------------------------------
    # Code generation and acceptance
    # --------------------------------------------------------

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

    # --------------------------------------------------------
    # Lines of code
    # --------------------------------------------------------

    lines_added: Mapped[
        int | None
    ] = mapped_column(

        BigInteger,

        nullable=True,

    )

    lines_deleted: Mapped[
        int | None
    ] = mapped_column(

        BigInteger,

        nullable=True,

    )

    suggested_lines_to_add: Mapped[
        int | None
    ] = mapped_column(

        BigInteger,

        nullable=True,

    )

    suggested_lines_to_delete: Mapped[
        int | None
    ] = mapped_column(

        BigInteger,

        nullable=True,

    )

    # --------------------------------------------------------
    # AI credit consumption
    # --------------------------------------------------------

    ai_credits_used: Mapped[
        Decimal | None
    ] = mapped_column(

        Numeric(
            precision=24,
            scale=6,
        ),

        nullable=True,

    )


# ============================================================
# SECTION 02 - Shared Database Constraints
# ============================================================

def _developer_metric_constraints(

    prefix: str,

) -> tuple[CheckConstraint, ...]:

    """
    Generate independent constraints for each table.
    """

    fields = {

        "user_initiated_interaction_count":
            "interactions",

        "code_generation_activity_count":
            "generation",

        "code_acceptance_activity_count":
            "acceptance",

        "lines_added":
            "added",

        "lines_deleted":
            "deleted",

        "suggested_lines_to_add":
            "suggested_add",

        "suggested_lines_to_delete":
            "suggested_delete",

    }

    constraints = [

        CheckConstraint(

            f"{field} IS NULL OR {field} >= 0",

            name=f"ck_{prefix}_{suffix}",

        )

        for field, suffix in fields.items()

    ]

    constraints.append(

        CheckConstraint(

            "ai_credits_used IS NULL OR "
            "(ai_credits_used >= 0 AND "
            "ai_credits_used < 'Infinity'::numeric)",

            name=f"ck_{prefix}_credits",

        )

    )

    return tuple(constraints)


# ============================================================
# SECTION 03 - GitHub Copilot Developer Snapshot
# ============================================================

class GitHubCopilotUserSnapshot(

    GitHubDeveloperMetricsMixin,

    Base,

):

    """
    Individual developer analytics associated
    with an existing enterprise reporting snapshot.

    One record per GitHub developer per snapshot.
    """

    __tablename__ = "github_copilot_user_snapshots"

    __table_args__ = (

        # ----------------------------------------------------
        # Unique developer per reporting snapshot
        # ----------------------------------------------------

        UniqueConstraint(

            "snapshot_id",

            "github_user_id",

            name="uq_ghcp_user_snapshot_identity",

        ),

        # ----------------------------------------------------
        # GitHub identity validation
        # ----------------------------------------------------

        CheckConstraint(

            "github_user_id > 0",

            name="ck_ghcp_user_github_id",

        ),

        CheckConstraint(

            "length(trim(github_login)) > 0",

            name="ck_ghcp_user_login",

        ),

        # ----------------------------------------------------
        # Developer activity status
        # ----------------------------------------------------

        CheckConstraint(

            "activity_status IN ("
            "'active', "
            "'no_observed_activity', "
            "'no_usage_records', "
            "'insufficient_telemetry'"
            ")",

            name="ck_ghcp_user_activity_status",

        ),

        # ----------------------------------------------------
        # Reporting day validation
        # ----------------------------------------------------

        CheckConstraint(

            "reported_days BETWEEN 0 AND 28",

            name="ck_ghcp_user_reported_days",

        ),

        CheckConstraint(

            "active_days BETWEEN 0 AND 28",

            name="ck_ghcp_user_active_days",

        ),

        CheckConstraint(

            "known_activity_days BETWEEN 0 AND 28",

            name="ck_ghcp_user_known_days",

        ),

        CheckConstraint(

            "telemetry_days BETWEEN 0 AND 28",

            name="ck_ghcp_user_telemetry_days",

        ),

        CheckConstraint(

            "credit_reporting_days BETWEEN 0 AND 28",

            name="ck_ghcp_user_credit_days",

        ),

        # ----------------------------------------------------
        # Cross-field reporting consistency
        # ----------------------------------------------------

        CheckConstraint(

            "active_days <= known_activity_days",

            name="ck_ghcp_user_active_known",

        ),

        CheckConstraint(

            "known_activity_days <= reported_days",

            name="ck_ghcp_user_known_reported",

        ),

        CheckConstraint(

            "telemetry_days <= reported_days",

            name="ck_ghcp_user_telemetry_reported",

        ),

        CheckConstraint(

            "credit_reporting_days <= reported_days",

            name="ck_ghcp_user_credit_reported",

        ),

        # ----------------------------------------------------
        # Activity status consistency
        # ----------------------------------------------------

        CheckConstraint(

            "("
            "activity_status = 'active' "
            "AND active_days > 0"
            ") OR ("
            "activity_status <> 'active' "
            "AND active_days = 0"
            ")",

            name="ck_ghcp_user_activity_consistency",

        ),

        CheckConstraint(

            "("
            "reported_days = 0 "
            "AND activity_status = 'no_usage_records'"
            ") OR ("
            "reported_days > 0 "
            "AND activity_status <> 'no_usage_records'"
            ")",

            name="ck_ghcp_user_record_consistency",

        ),

        # ----------------------------------------------------
        # Activity date consistency
        # ----------------------------------------------------

        CheckConstraint(

            "("
            "active_days = 0 "
            "AND first_observed_activity IS NULL "
            "AND last_observed_activity IS NULL"
            ") OR ("
            "active_days > 0 "
            "AND first_observed_activity IS NOT NULL "
            "AND last_observed_activity IS NOT NULL "
            "AND first_observed_activity "
            "<= last_observed_activity"
            ")",

            name="ck_ghcp_user_activity_dates",

        ),

        # ----------------------------------------------------
        # AI credit reporting consistency
        # ----------------------------------------------------

        CheckConstraint(

            "("
            "credit_reporting_days = 0 "
            "AND ai_credits_used IS NULL"
            ") OR ("
            "credit_reporting_days > 0 "
            "AND ai_credits_used IS NOT NULL"
            ")",

            name="ck_ghcp_user_credit_consistency",

        ),

        # ----------------------------------------------------
        # Shared productivity constraints
        # ----------------------------------------------------

        *_developer_metric_constraints(
            "ghcp_user"
        ),

        # ----------------------------------------------------
        # Query performance indexes
        # ----------------------------------------------------

        Index(

            "ix_ghcp_user_snapshot_login",

            "snapshot_id",

            "github_login",

        ),

        Index(

            "ix_ghcp_user_snapshot_status",

            "snapshot_id",

            "activity_status",

        ),

        Index(

            "ix_ghcp_user_snapshot_license",

            "snapshot_id",

            "license_assigned",

        ),

        Index(

            "ix_ghcp_user_github_history",

            "github_user_id",

            "snapshot_id",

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
    # 02 - Enterprise Reporting Snapshot
    # ========================================================

    snapshot_id: Mapped[int] = mapped_column(

        Integer,

        ForeignKey(

            "github_copilot_snapshots.id",

            ondelete="CASCADE",

        ),

        nullable=False,

    )

    # ========================================================
    # 03 - GitHub Developer Identity
    # ========================================================

    github_user_id: Mapped[int] = mapped_column(

        BigInteger,

        nullable=False,

    )

    github_login: Mapped[str] = mapped_column(

        String(255),

        nullable=False,

    )

    # ========================================================
    # 04 - License Assignment
    # ========================================================

    license_assigned: Mapped[bool] = mapped_column(

        Boolean,

        nullable=False,

    )

    license_plan: Mapped[
        str | None
    ] = mapped_column(

        String(100),

        nullable=True,

    )

    license_created_at: Mapped[
        datetime | None
    ] = mapped_column(

        DateTime(timezone=True),

        nullable=True,

    )

    license_last_activity_at: Mapped[
        datetime | None
    ] = mapped_column(

        DateTime(timezone=True),

        nullable=True,

    )

    last_activity_editor: Mapped[
        str | None
    ] = mapped_column(

        String(255),

        nullable=True,

    )

    pending_cancellation_date: Mapped[
        date | None
    ] = mapped_column(

        Date,

        nullable=True,

    )

    # ========================================================
    # 05 - Developer Engagement
    # ========================================================

    activity_status: Mapped[str] = mapped_column(

        String(40),

        nullable=False,

    )

    active_days: Mapped[int] = mapped_column(

        Integer,

        nullable=False,

    )

    reported_days: Mapped[int] = mapped_column(

        Integer,

        nullable=False,

    )

    known_activity_days: Mapped[int] = mapped_column(

        Integer,

        nullable=False,

    )

    telemetry_days: Mapped[int] = mapped_column(

        Integer,

        nullable=False,

    )

    credit_reporting_days: Mapped[int] = mapped_column(

        Integer,

        nullable=False,

    )

    # ========================================================
    # 06 - Observed Activity Dates
    # ========================================================

    first_observed_activity: Mapped[
        date | None
    ] = mapped_column(

        Date,

        nullable=True,

    )

    last_observed_activity: Mapped[
        date | None
    ] = mapped_column(

        Date,

        nullable=True,

    )

    # ========================================================
    # 07 - Synchronization Metadata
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
    # 08 - Enterprise Snapshot Relationship
    # ========================================================

    snapshot: Mapped[
        GitHubCopilotSnapshot
    ] = relationship(

        "GitHubCopilotSnapshot",

    )

    # ========================================================
    # 09 - Developer Daily Usage Relationship
    # ========================================================

    daily_usage: Mapped[
        list["GitHubCopilotUserDailyUsage"]
    ] = relationship(

        "GitHubCopilotUserDailyUsage",

        back_populates="user_snapshot",

        cascade="all, delete-orphan",

        passive_deletes=True,

        order_by=(
            "GitHubCopilotUserDailyUsage.usage_date"
        ),

    )


# ============================================================
# SECTION 04 - GitHub Copilot Developer Daily Usage
# ============================================================

class GitHubCopilotUserDailyUsage(

    GitHubDeveloperMetricsMixin,

    Base,

):

    """
    Individual developer usage for one reporting day.

    Daily records belong to a developer snapshot.

    The same reporting date may occur in different
    historical reporting snapshots.
    """

    __tablename__ = "github_copilot_user_daily_usage"

    __table_args__ = (

        # ----------------------------------------------------
        # Unique developer activity record per date
        # ----------------------------------------------------

        UniqueConstraint(

            "user_snapshot_id",

            "usage_date",

            name="uq_ghcp_user_daily_date",

        ),

        # ----------------------------------------------------
        # Daily activity consistency
        # ----------------------------------------------------

        CheckConstraint(

            "activity_observed = false OR ("
            "COALESCE(user_initiated_interaction_count, 0) > 0 "
            "OR COALESCE(code_generation_activity_count, 0) > 0 "
            "OR COALESCE(code_acceptance_activity_count, 0) > 0 "
            "OR COALESCE(lines_added, 0) > 0 "
            "OR COALESCE(lines_deleted, 0) > 0 "
            "OR COALESCE(suggested_lines_to_add, 0) > 0 "
            "OR COALESCE(suggested_lines_to_delete, 0) > 0 "
            "OR COALESCE(ai_credits_used, 0) > 0"
            ")",

            name="ck_ghcp_user_daily_activity",

        ),

        # ----------------------------------------------------
        # Shared productivity constraints
        # ----------------------------------------------------

        *_developer_metric_constraints(
            "ghcp_user_daily"
        ),

        # ----------------------------------------------------
        # Query performance
        # ----------------------------------------------------

        Index(

            "ix_ghcp_user_daily_usage_date",

            "usage_date",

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
    # 02 - Developer Snapshot
    # ========================================================

    user_snapshot_id: Mapped[int] = mapped_column(

        BigInteger,

        ForeignKey(

            "github_copilot_user_snapshots.id",

            ondelete="CASCADE",

        ),

        nullable=False,

    )

    # ========================================================
    # 03 - Daily Reporting Date
    # ========================================================

    usage_date: Mapped[date] = mapped_column(

        Date,

        nullable=False,

    )

    # ========================================================
    # 04 - Developer Activity
    # ========================================================

    activity_observed: Mapped[bool] = mapped_column(

        Boolean,

        nullable=False,

    )

    client_telemetry_present: Mapped[
        bool | None
    ] = mapped_column(

        Boolean,

        nullable=True,

    )

    # ========================================================
    # 05 - Synchronization Metadata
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
    # 06 - Developer Snapshot Relationship
    # ========================================================

    user_snapshot: Mapped[
        GitHubCopilotUserSnapshot
    ] = relationship(

        "GitHubCopilotUserSnapshot",

        back_populates="daily_usage",

    )