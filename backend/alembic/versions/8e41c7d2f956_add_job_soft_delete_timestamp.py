"""add job soft delete timestamp

Revision ID: 8e41c7d2f956
Revises: 4a2b6c8d1e3f
Create Date: 2026-12-04

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "8e41c7d2f956"
down_revision: Union[str, Sequence[str], None] = "4a2b6c8d1e3f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "jobs",
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("jobs", "deleted_at")
