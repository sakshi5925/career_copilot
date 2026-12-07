"""add resume version to resume analyses

Revision ID: 4a2b6c8d1e3f
Revises: 6b1936cb4ff6
Create Date: 2026-12-04 17:54:56.429000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "4a2b6c8d1e3f"
down_revision: Union[str, Sequence[str], None] = "6b1936cb4ff6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "resume_analyses",
        sa.Column("resume_version_id", sa.Integer(), nullable=True)
    )
    op.create_foreign_key(
        "fk_resume_analyses_resume_version_id_resume_versions",
        "resume_analyses",
        "resume_versions",
        ["resume_version_id"],
        ["id"],
        ondelete="CASCADE"
    )
    op.create_index(
        op.f("ix_resume_analyses_resume_version_id"),
        "resume_analyses",
        ["resume_version_id"],
        unique=False
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_resume_analyses_resume_version_id"),
        table_name="resume_analyses"
    )
    op.drop_constraint(
        "fk_resume_analyses_resume_version_id_resume_versions",
        "resume_analyses",
        type_="foreignkey"
    )
    op.drop_column("resume_analyses", "resume_version_id")
