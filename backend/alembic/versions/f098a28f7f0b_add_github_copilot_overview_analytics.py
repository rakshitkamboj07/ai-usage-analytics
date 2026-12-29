"""add github copilot overview analytics

Revision ID: f098a28f7f0b
Revises: a72c91e4b630
Create Date: 2026-12-28 16:25:17.240426

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f098a28f7f0b'
down_revision: Union[str, Sequence[str], None] = 'a72c91e4b630'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create GitHub Copilot overview analytics tables."""

    from sqlalchemy.dialects import postgresql

    # ========================================================
    # 01 - Enterprise Snapshots
    # ========================================================

    op.create_table(
        "github_copilot_snapshots",

        sa.Column(
            "id",
            sa.Integer(),
            primary_key=True,
            autoincrement=True,
        ),

        sa.Column(
            "enterprise",
            sa.String(length=255),
            nullable=False,
        ),

        sa.Column(
            "report_start",
            sa.Date(),
            nullable=False,
        ),

        sa.Column(
            "report_end",
            sa.Date(),
            nullable=False,
        ),

        sa.Column(
            "observed_days",
            sa.Integer(),
            nullable=False,
        ),

        sa.Column(
            "current_assigned_seats",
            sa.Integer(),
            nullable=False,
        ),

        sa.Column(
            "inventory_retrieved_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),

        sa.Column(
            "period_totals",
            postgresql.JSONB(none_as_null=True),
            nullable=False,
        ),

        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),

        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),

        sa.UniqueConstraint(
            "enterprise",
            "report_start",
            "report_end",
            name="uq_ghcp_snapshot_period",
        ),

        sa.CheckConstraint(
            "current_assigned_seats >= 0",
            name="ck_ghcp_snapshot_seats",
        ),

        sa.CheckConstraint(
            "report_end = report_start + 27",
            name="ck_ghcp_snapshot_period",
        ),

        sa.CheckConstraint(
            "observed_days BETWEEN 1 AND 28",
            name="ck_ghcp_snapshot_observed_days",
        ),

        sa.CheckConstraint(
            "length(trim(enterprise)) > 0",
            name="ck_ghcp_snapshot_enterprise",
        ),

        sa.CheckConstraint(
            "jsonb_typeof(period_totals) = 'object'",
            name="ck_ghcp_snapshot_totals",
        ),
    )

    op.create_index(
        "ix_ghcp_snapshot_enterprise_end",
        "github_copilot_snapshots",
        ["enterprise", "report_end"],
        unique=False,
    )

    # ========================================================
    # 02 - Daily Usage
    # ========================================================

    op.create_table(
        "github_copilot_daily_usage",

        sa.Column(
            "id",
            sa.Integer(),
            primary_key=True,
            autoincrement=True,
        ),

        sa.Column(
            "snapshot_id",
            sa.Integer(),
            sa.ForeignKey(
                "github_copilot_snapshots.id",
                ondelete="CASCADE",
            ),
            nullable=False,
        ),

        sa.Column(
            "usage_date",
            sa.Date(),
            nullable=False,
        ),

        sa.Column(
            "observed",
            sa.Boolean(),
            nullable=False,
        ),

        sa.Column(
            "daily_active_users",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "monthly_active_users",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "monthly_active_chat_users",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "monthly_active_agent_users",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "monthly_active_cli_users",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "code_generation_activity_count",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "code_acceptance_activity_count",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "loc_added_sum",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "loc_deleted_sum",
            sa.Integer(),
            nullable=True,
        ),

        sa.Column(
            "additional_metrics",
            postgresql.JSONB(none_as_null=True),
            nullable=True,
        ),

        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),

        sa.UniqueConstraint(
            "snapshot_id",
            "usage_date",
            name="uq_ghcp_daily_snapshot_date",
        ),

        sa.CheckConstraint(
            "daily_active_users IS NULL "
            "OR daily_active_users >= 0",
            name="ck_ghcp_daily_active_users",
        ),

        sa.CheckConstraint(
            "monthly_active_users IS NULL "
            "OR monthly_active_users >= 0",
            name="ck_ghcp_monthly_active_users",
        ),

        sa.CheckConstraint(
            "monthly_active_chat_users IS NULL "
            "OR monthly_active_chat_users >= 0",
            name="ck_ghcp_chat_users",
        ),

        sa.CheckConstraint(
            "monthly_active_agent_users IS NULL "
            "OR monthly_active_agent_users >= 0",
            name="ck_ghcp_agent_users",
        ),

        sa.CheckConstraint(
            "monthly_active_cli_users IS NULL "
            "OR monthly_active_cli_users >= 0",
            name="ck_ghcp_cli_users",
        ),

        sa.CheckConstraint(
            "code_generation_activity_count IS NULL "
            "OR code_generation_activity_count >= 0",
            name="ck_ghcp_generation_count",
        ),

        sa.CheckConstraint(
            "code_acceptance_activity_count IS NULL "
            "OR code_acceptance_activity_count >= 0",
            name="ck_ghcp_acceptance_count",
        ),

        sa.CheckConstraint(
            "loc_added_sum IS NULL "
            "OR loc_added_sum >= 0",
            name="ck_ghcp_loc_added",
        ),

        sa.CheckConstraint(
            "loc_deleted_sum IS NULL "
            "OR loc_deleted_sum >= 0",
            name="ck_ghcp_loc_deleted",
        ),

        sa.CheckConstraint(
            "additional_metrics IS NULL "
            "OR jsonb_typeof(additional_metrics) = 'object'",
            name="ck_ghcp_daily_additional_metrics",
        ),

        sa.CheckConstraint(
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
    )

    op.create_index(
        "ix_ghcp_daily_usage_date",
        "github_copilot_daily_usage",
        ["usage_date"],
        unique=False,
    )


def downgrade() -> None:
    """Remove GitHub Copilot overview analytics tables."""

    op.drop_index(
        "ix_ghcp_daily_usage_date",
        table_name="github_copilot_daily_usage",
    )

    op.drop_table(
        "github_copilot_daily_usage",
    )

    op.drop_index(
        "ix_ghcp_snapshot_enterprise_end",
        table_name="github_copilot_snapshots",
    )

    op.drop_table(
        "github_copilot_snapshots",
    )
