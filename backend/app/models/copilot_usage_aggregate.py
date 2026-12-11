from datetime import date

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    Integer,
    String,
    JSON,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CopilotUsageAggregate(Base):
    __tablename__ = "copilot_usage_aggregate"

    __table_args__ = (
        UniqueConstraint(
            "scope",
            "scope_key",
            "period_code",
            "report_refresh_date",
            name="uq_copilot_aggregate_scope_period",
        ),
        CheckConstraint(
            "scope IN ('organization', 'department')",
            name="ck_copilot_aggregate_scope",
        ),
        CheckConstraint(
            "period_code IN ('D7', 'D90', 'D180')",
            name="ck_copilot_aggregate_period",
        ),
        CheckConstraint(
            "reported_users >= 0",
            name="ck_copilot_aggregate_reported_users",
        ),
        CheckConstraint(
            "active_users >= 0 AND active_users <= reported_users",
            name="ck_copilot_aggregate_active_users",
        ),
        CheckConstraint(
            "prompts_all_apps >= 0",
            name="ck_copilot_aggregate_prompts_all",
        ),
        CheckConstraint(
            "prompts_chat_work >= 0",
            name="ck_copilot_aggregate_prompts_work",
        ),
        CheckConstraint(
            "prompts_chat_web >= 0",
            name="ck_copilot_aggregate_prompts_web",
        ),
        CheckConstraint(
            "total_active_days >= 0",
            name="ck_copilot_aggregate_active_days",
        ),
        CheckConstraint(
            "summary_app_active_users IS NULL OR "
            "(scope = 'organization' AND period_code = 'D90')",
            name="ck_copilot_aggregate_summary_scope",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    scope: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    scope_key: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    period_code: Mapped[str] = mapped_column(
        String(4),
        nullable=False,
    )

    report_refresh_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    reported_users: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    prompts_all_apps: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    prompts_chat_work: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    prompts_chat_web: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    total_active_days: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    app_active_users: Mapped[dict[str, int | None]] = (
        mapped_column(
            JSON,
            default=dict,
            nullable=False,
        )
    )

    # Organization-level observed application counts.
    # No employee identifiers or individual activity dates.

    observed_app_active_users: Mapped[
        dict[str, int | None] | None
    ] = (
        mapped_column(
            JSON,
            nullable=True,
        )
    )

    # Microsoft Graph organization-level D90 summary counts.
    # Store only privacy-validated application aggregates.
    # Keep summary counts separate from observed counts.
    # Unavailable or suppressed values remain null.

    summary_app_active_users: Mapped[
        dict[str, int | None] | None
    ] = (
        mapped_column(
            JSON(none_as_null=True),
            nullable=True,
        )
    )