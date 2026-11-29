
"""add Graph reporting tables

Revision ID: 03f834f2a3ad
Revises: 7f91453bbd16
Create Date: 2026-11-17 16:14:21.274719

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Revision identifiers, used by Alembic.
revision: str = "03f834f2a3ad"
down_revision: Union[str, Sequence[str], None] = "7f91453bbd16"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_GRAPH_SKU_UNIQUE_CONSTRAINT = "tools_graph_sku_id_key"


def upgrade() -> None:
    """Upgrade schema."""

    op.create_table(
        "copilot_usage_period",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "period_code",
            sa.String(length=4),
            nullable=False,
        ),
        sa.Column(
            "report_refresh_date",
            sa.Date(),
            nullable=False,
        ),
        sa.Column(
            "prompts_all_apps",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "prompts_chat_work",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "prompts_chat_web",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "active_days",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "last_activity_date",
            sa.Date(),
            nullable=True,
        ),
        sa.Column(
            "app_last_activity",
            sa.JSON(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "active_days >= 0",
            name="ck_copilot_usage_period_active_days_nonnegative",
        ),
        sa.CheckConstraint(
            "prompts_all_apps >= 0",
            name="ck_copilot_usage_period_prompts_all_nonnegative",
        ),
        sa.CheckConstraint(
            "prompts_chat_web >= 0",
            name="ck_copilot_usage_period_prompts_web_nonnegative",
        ),
        sa.CheckConstraint(
            "prompts_chat_work >= 0",
            name="ck_copilot_usage_period_prompts_work_nonnegative",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "period_code",
            "report_refresh_date",
            name="uq_copilot_usage_period_user_window_refresh",
        ),
    )

    op.create_index(
        op.f("ix_copilot_usage_period_id"),
        "copilot_usage_period",
        ["id"],
        unique=False,
    )

    op.create_index(
        op.f("ix_copilot_usage_period_report_refresh_date"),
        "copilot_usage_period",
        ["report_refresh_date"],
        unique=False,
    )

    op.create_index(
        op.f("ix_copilot_usage_period_user_id"),
        "copilot_usage_period",
        ["user_id"],
        unique=False,
    )

    op.create_table(
        "teams_activity_period",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("tool_id", sa.Integer(), nullable=False),
        sa.Column(
            "period_code",
            sa.String(length=4),
            nullable=False,
        ),
        sa.Column(
            "report_refresh_date",
            sa.Date(),
            nullable=False,
        ),
        sa.Column(
            "last_activity_date",
            sa.Date(),
            nullable=True,
        ),
        sa.Column(
            "meeting_count",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "meetings_organized",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "meetings_attended",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "call_count",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "team_chat_messages",
            sa.Integer(),
            nullable=False,
        ),
        sa.Column(
            "private_chat_messages",
            sa.Integer(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "meeting_count >= 0",
            name="ck_teams_activity_period_meetings_nonnegative",
        ),
        sa.CheckConstraint(
            "meetings_attended >= 0",
            name="ck_teams_activity_period_attended_nonnegative",
        ),
        sa.CheckConstraint(
            "meetings_organized >= 0",
            name="ck_teams_activity_period_organized_nonnegative",
        ),
        sa.ForeignKeyConstraint(
            ["tool_id"],
            ["tools.id"],
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "period_code",
            "report_refresh_date",
            name="uq_teams_activity_period_user_window_refresh",
        ),
    )

    op.create_index(
        op.f("ix_teams_activity_period_id"),
        "teams_activity_period",
        ["id"],
        unique=False,
    )

    op.create_index(
        op.f("ix_teams_activity_period_report_refresh_date"),
        "teams_activity_period",
        ["report_refresh_date"],
        unique=False,
    )

    op.create_index(
        op.f("ix_teams_activity_period_tool_id"),
        "teams_activity_period",
        ["tool_id"],
        unique=False,
    )

    op.create_index(
        op.f("ix_teams_activity_period_user_id"),
        "teams_activity_period",
        ["user_id"],
        unique=False,
    )

    op.add_column(
        "license_inventory",
        sa.Column(
            "consumed_seats",
            sa.Integer(),
            server_default="0",
            nullable=False,
        ),
    )

    op.add_column(
        "licenses",
        sa.Column(
            "source",
            sa.String(length=50),
            server_default="manual",
            nullable=False,
        ),
    )

    op.add_column(
        "tools",
        sa.Column(
            "graph_sku_id",
            sa.String(length=36),
            nullable=True,
        ),
    )

    # Preserve the constraint name already assigned by
    # PostgreSQL in existing databases.
    op.create_unique_constraint(
        op.f(_GRAPH_SKU_UNIQUE_CONSTRAINT),
        "tools",
        ["graph_sku_id"],
    )


def downgrade() -> None:
    """Downgrade schema."""

    op.drop_constraint(
        op.f(_GRAPH_SKU_UNIQUE_CONSTRAINT),
        "tools",
        type_="unique",
    )

    op.drop_column(
        "tools",
        "graph_sku_id",
    )

    op.drop_column(
        "licenses",
        "source",
    )

    op.drop_column(
        "license_inventory",
        "consumed_seats",
    )

    op.drop_index(
        op.f("ix_teams_activity_period_user_id"),
        table_name="teams_activity_period",
    )

    op.drop_index(
        op.f("ix_teams_activity_period_tool_id"),
        table_name="teams_activity_period",
    )

    op.drop_index(
        op.f("ix_teams_activity_period_report_refresh_date"),
        table_name="teams_activity_period",
    )

    op.drop_index(
        op.f("ix_teams_activity_period_id"),
        table_name="teams_activity_period",
    )

    op.drop_table("teams_activity_period")

    op.drop_index(
        op.f("ix_copilot_usage_period_user_id"),
        table_name="copilot_usage_period",
    )

    op.drop_index(
        op.f("ix_copilot_usage_period_report_refresh_date"),
        table_name="copilot_usage_period",
    )

    op.drop_index(
        op.f("ix_copilot_usage_period_id"),
        table_name="copilot_usage_period",
    )

    op.drop_table("copilot_usage_period")
