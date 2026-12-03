
from datetime import date

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CopilotUsageTrend(Base):
    """
    Organization-level Microsoft 365 Copilot
    historical reporting aggregates.

    No employee identifiers or individual
    activity records are stored.

    Missing or privacy-suppressed metrics
    must remain null.
    """

    __tablename__ = "copilot_usage_trend"

    __table_args__ = (
        UniqueConstraint(
            "period_code",
            "report_refresh_date",
            "report_date",
            name="uq_copilot_trend_period_refresh_date",
        ),
        CheckConstraint(
            "period_code = 'D90'",
            name="ck_copilot_trend_period",
        ),
        CheckConstraint(
            "report_date <= report_refresh_date",
            name="ck_copilot_trend_report_date",
        ),
        CheckConstraint(
            "enabled_users >= 0",
            name="ck_copilot_trend_enabled_users",
        ),
        CheckConstraint(
            "active_users >= 0",
            name="ck_copilot_trend_active_users",
        ),
        CheckConstraint(
            "prompts_submitted >= 0",
            name="ck_copilot_trend_prompts",
        ),
        CheckConstraint(
            "teams_active_users >= 0",
            name="ck_copilot_trend_teams_users",
        ),
        CheckConstraint(
            "word_active_users >= 0",
            name="ck_copilot_trend_word_users",
        ),
        CheckConstraint(
            "excel_active_users >= 0",
            name="ck_copilot_trend_excel_users",
        ),
        CheckConstraint(
            "powerpoint_active_users >= 0",
            name="ck_copilot_trend_powerpoint_users",
        ),
        CheckConstraint(
            "outlook_active_users >= 0",
            name="ck_copilot_trend_outlook_users",
        ),
        CheckConstraint(
            "onenote_active_users >= 0",
            name="ck_copilot_trend_onenote_users",
        ),
        CheckConstraint(
            "loop_active_users >= 0",
            name="ck_copilot_trend_loop_users",
        ),
        CheckConstraint(
            "edge_active_users >= 0",
            name="ck_copilot_trend_edge_users",
        ),
        CheckConstraint(
            "microsoft_365_app_active_users >= 0",
            name="ck_copilot_trend_m365_app_users",
        ),
        CheckConstraint(
            "copilot_chat_active_users >= 0",
            name="ck_copilot_trend_chat_users",
        ),
        CheckConstraint(
            "copilot_chat_work_active_users >= 0",
            name="ck_copilot_trend_chat_work_users",
        ),
        CheckConstraint(
            "copilot_chat_web_active_users >= 0",
            name="ck_copilot_trend_chat_web_users",
        ),
    )

    # ==========================================
    # Primary identifier
    # ==========================================

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    # ==========================================
    # Reporting metadata
    # ==========================================

    report_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    report_refresh_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True,
    )

    period_code: Mapped[str] = mapped_column(
        String(4),
        nullable=False,
    )

    # ==========================================
    # Organization-level Copilot activity
    # ==========================================

    enabled_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    prompts_submitted: Mapped[int | None] = mapped_column(
        BigInteger,
        nullable=True,
    )

    # ==========================================
    # Microsoft application activity
    # ==========================================

    teams_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    word_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    excel_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    powerpoint_active_users: Mapped[int | None] = (
        mapped_column(
            Integer,
            nullable=True,
        )
    )

    outlook_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    onenote_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    loop_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    edge_active_users: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    microsoft_365_app_active_users: Mapped[int | None] = (
        mapped_column(
            Integer,
            nullable=True,
        )
    )

    # ==========================================
    # Copilot Chat activity
    # ==========================================

    copilot_chat_active_users: Mapped[int | None] = (
        mapped_column(
            Integer,
            nullable=True,
        )
    )

    copilot_chat_work_active_users: Mapped[int | None] = (
        mapped_column(
            Integer,
            nullable=True,
        )
    )

    copilot_chat_web_active_users: Mapped[int | None] = (
        mapped_column(
            Integer,
            nullable=True,
        )
    )


# ==========================================
# Data Integrity and Privacy Notes
#
# - Organization-level aggregates only.
# - No employee identifiers.
# - No individual activity records.
# - No negative usage metrics.
# - No duplicate dates within a report snapshot.
# - No conversion of missing values into zero.
# - No fabricated historical records.
# - No automatic release of stored metrics.
#
# Application active-user populations may
# overlap and must not be summed to calculate
# unique organization-level users.
#
# Microsoft Teams Copilot activity must not
# be interpreted as Teams Premium activity.
#
# Privacy validation must occur before
# persistence and API release.
# ==========================================
