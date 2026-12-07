
"""add job publication status

Revision ID: 62f63d5e5f7d
Revises: 89fdd52da766
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '62f63d5e5f7d'
down_revision: Union[str, Sequence[str], None] = '89fdd52da766'
branch_labels = None
depends_on = None


def upgrade() -> None:
    publication_enum = sa.Enum(
        "draft",
        "published",
        name="publicationstatus",
    )

    publication_enum.create(op.get_bind(), checkfirst=True)

    op.add_column(
        "jobs",
        sa.Column(
            "publication_status",
            publication_enum,
            nullable=False,
            server_default="published",
        ),
    )

    # Default for newly created jobs.
    op.alter_column(
        "jobs",
        "publication_status",
        server_default="draft",
        existing_type=publication_enum,
        existing_nullable=False,
    )


def downgrade() -> None:
    op.drop_column("jobs", "publication_status")

    sa.Enum(
        "draft",
        "published",
        name="publicationstatus",
    ).drop(op.get_bind(), checkfirst=True)
