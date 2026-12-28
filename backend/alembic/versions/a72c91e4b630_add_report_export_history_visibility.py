"""Add report export history visibility."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a72c91e4b630"

down_revision: Union[str, Sequence[str], None] = (
    "fd41d5182d4c"
)

branch_labels: Union[str, Sequence[str], None] = None

depends_on: Union[str, Sequence[str], None] = None


# ============================================================
# SECTION 01 - Upgrade
# ============================================================

def upgrade() -> None:

    op.add_column(
        "report_exports",
        sa.Column(
            "history_cleared_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


# ============================================================
# SECTION 02 - Downgrade
# ============================================================

def downgrade() -> None:

    op.drop_column(
        "report_exports",
        "history_cleared_at",
    )