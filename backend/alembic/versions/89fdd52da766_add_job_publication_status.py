"""add job publication status

Revision ID: 89fdd52da766
Revises: 5fcee62f931e
Create Date: 2026-11-04 15:08:29.154289

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '89fdd52da766'
down_revision: Union[str, Sequence[str], None] = '5fcee62f931e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
