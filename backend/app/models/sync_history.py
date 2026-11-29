
from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Index,
    Integer,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class SyncHistory(Base):

    __tablename__ = "sync_history"

    __table_args__ = (
        CheckConstraint(
            "source = 'microsoft_graph'",
            name="ck_sync_history_source",
        ),
        CheckConstraint(
            "period_code IN ('D7', 'D90', 'D180')",
            name="ck_sync_history_period",
        ),
        CheckConstraint(
            "status IN "
            "('running', 'succeeded', 'failed', 'interrupted')",
            name="ck_sync_history_status",
        ),
        CheckConstraint(
            "trigger_type IN ('manual', 'scheduled')",
            name="ck_sync_history_trigger",
        ),
        CheckConstraint(
            "execution_mode IN ('dry_run', 'live')",
            name="ck_sync_history_execution_mode",
        ),
        CheckConstraint(
            "completed_at IS NULL "
            "OR completed_at >= started_at",
            name="ck_sync_history_completion_time",
        ),
        CheckConstraint(
            "duration_seconds IS NULL "
            "OR duration_seconds >= 0",
            name="ck_sync_history_duration",
        ),
        CheckConstraint(
            "("
            "status = 'running' "
            "AND completed_at IS NULL "
            "AND duration_seconds IS NULL"
            ") OR ("
            "status <> 'running' "
            "AND completed_at IS NOT NULL "
            "AND duration_seconds IS NOT NULL"
            ")",
            name="ck_sync_history_lifecycle",
        ),
        CheckConstraint(
            "directory_users IS NULL "
            "OR directory_users >= 0",
            name="ck_sync_history_directory_users",
        ),
        CheckConstraint(
            "subscribed_skus IS NULL "
            "OR subscribed_skus >= 0",
            name="ck_sync_history_subscribed_skus",
        ),
        CheckConstraint(
            "copilot_usage_rows IS NULL "
            "OR copilot_usage_rows >= 0",
            name="ck_sync_history_copilot_rows",
        ),
        CheckConstraint(
            "teams_activity_rows IS NULL "
            "OR teams_activity_rows >= 0",
            name="ck_sync_history_teams_rows",
        ),
        CheckConstraint(
            "organization_aggregates IS NULL "
            "OR organization_aggregates >= 0",
            name="ck_sync_history_org_aggregates",
        ),
        CheckConstraint(
            "department_aggregates IS NULL "
            "OR department_aggregates >= 0",
            name="ck_sync_history_dept_aggregates",
        ),
        CheckConstraint(
            "department_license_aggregates IS NULL "
            "OR department_license_aggregates >= 0",
            name="ck_sync_history_license_aggregates",
        ),
        CheckConstraint(
            "unmatched_report_rows IS NULL "
            "OR unmatched_report_rows >= 0",
            name="ck_sync_history_unmatched_rows",
        ),
        CheckConstraint(
            "unmatched_report_rows IS NULL OR "
            "(copilot_usage_rows IS NOT NULL AND "
            "unmatched_report_rows <= copilot_usage_rows)",
            name="ck_sync_history_unmatched_limit",
        ),
        CheckConstraint(
            "error_code IS NULL OR error_code IN ("
            "'configuration_error', "
            "'credential_error', "
            "'graph_request_error', "
            "'data_validation_error', "
            "'database_error', "
            "'timeout', "
            "'interrupted', "
            "'unexpected_error'"
            ")",
            name="ck_sync_history_error_code",
        ),
        CheckConstraint(
            "("
            "status IN ('running', 'succeeded') "
            "AND error_code IS NULL"
            ") OR ("
            "status IN ('failed', 'interrupted') "
            "AND error_code IS NOT NULL"
            ")",
            name="ck_sync_history_error_status",
        ),
        Index(
            "ix_sync_history_source_started_at",
            "source",
            "started_at",
        ),
        Index(
            "ix_sync_history_status_started_at",
            "status",
            "started_at",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    source: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="microsoft_graph",
        server_default="microsoft_graph",
    )

    period_code: Mapped[str] = mapped_column(
        String(4),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default="running",
        server_default="running",
    )

    trigger_type: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
    )

    execution_mode: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
    )

    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    duration_seconds: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    report_refresh_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    directory_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    subscribed_skus: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    copilot_usage_rows: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    teams_activity_rows: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    organization_aggregates: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    department_aggregates: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    department_license_aggregates: Mapped[
        int | None
    ] = mapped_column(
        Integer,
        nullable=True,
    )

    unmatched_report_rows: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    error_code: Mapped[str | None] = mapped_column(
        String(64),
        nullable=True,
    )
