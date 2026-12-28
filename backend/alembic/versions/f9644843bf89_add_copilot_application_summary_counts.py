"""add copilot application summary counts

Revision ID: f9644843bf89
Revises: d8fd167aa6eb
Create Date: 2026-12-08 15:56:53.563812

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Revision identifiers, used by Alembic.

revision: str = "f9644843bf89"

down_revision: Union[
    str, Sequence[str], None
] = "d8fd167aa6eb"

branch_labels: Union[
    str, Sequence[str], None
] = None

depends_on: Union[
    str, Sequence[str], None
] = None


def upgrade() -> None:
    """Upgrade schema."""

    # Add Microsoft Graph application summary counts.

    op.add_column(
        "copilot_usage_aggregate",
        sa.Column(
            "summary_app_active_users",
            sa.JSON(none_as_null=True),
            nullable=True,
        ),
    )

    # Restrict summary counts to organization-level
    # D90 reporting snapshots.

    op.create_check_constraint(
        "ck_copilot_aggregate_summary_scope",
        "copilot_usage_aggregate",
        "summary_app_active_users IS NULL OR "
        "(scope = 'organization' AND period_code = 'D90')",
    )


def downgrade() -> None:
    """Downgrade schema."""

    # Remove the constraint before removing the column.

    op.drop_constraint(
        "ck_copilot_aggregate_summary_scope",
        "copilot_usage_aggregate",
        type_="check",
    )

    op.drop_column(
        "copilot_usage_aggregate",
        "summary_app_active_users",
    )