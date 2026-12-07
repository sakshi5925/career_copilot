"""add shortlisted application status

Revision ID: 522d47bfc28d
Revises: f0fd70b458f9
Create Date: 2026-11-16 10:09:33.596159

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '522d47bfc28d'
down_revision: Union[str, Sequence[str], None] = 'f0fd70b458f9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.execute(
        "ALTER TYPE applicationstatus "
        "ADD VALUE IF NOT EXISTS 'shortlisted'"
    )


def downgrade():
    # PostgreSQL does not directly support removing
    # an individual value from an existing enum.
    pass
