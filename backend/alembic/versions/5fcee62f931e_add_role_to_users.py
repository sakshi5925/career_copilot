"""add role to users

Revision ID: 5fcee62f931e
Revises: a31a31c347d0
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '5fcee62f931e'
down_revision: Union[str, Sequence[str], None] = 'a31a31c347d0'
branch_labels = None
depends_on = None


def upgrade() -> None:
    user_role = sa.Enum(
        "candidate",
        "recruiter",
        name="userrole"
    )

    user_role.create(op.get_bind(), checkfirst=True)

    op.add_column(
        "users",
        sa.Column(
            "role",
            user_role,
            nullable=False,
            server_default="candidate"
        )
    )


def downgrade() -> None:
    op.drop_column("users", "role")

    user_role = sa.Enum(
        "candidate",
        "recruiter",
        name="userrole"
    )

    user_role.drop(op.get_bind(), checkfirst=True)