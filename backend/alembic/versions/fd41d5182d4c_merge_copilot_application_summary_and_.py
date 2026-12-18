"""merge copilot application summary and report export history

Revision ID: fd41d5182d4c
Revises: f9644843bf89, 03ed128ed027
Create Date: 2026-12-17 17:35:57.556609

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'fd41d5182d4c'
down_revision: Union[str, Sequence[str], None] = ('f9644843bf89', '03ed128ed027')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
