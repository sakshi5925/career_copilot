"""remove obsolete job status column

Revision ID: 029a5956fda1
Revises: 425c32cf946d
Create Date: 2026-11-02 10:12:30.937838
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "029a5956fda1"
down_revision: Union[str, Sequence[str], None] = "425c32cf946d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Remove the obsolete status column from jobs."""
    op.drop_column("jobs", "status")


def downgrade() -> None:
    """Restore the status column."""
    op.add_column(
        "jobs",
        sa.Column("status", sa.String(), nullable=True),
    )