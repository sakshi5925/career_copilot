
"""update job fields

Revision ID: 425c32cf946d
Revises: 2219a16dc814
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "425c32cf946d"
down_revision: Union[str, Sequence[str], None] = "2219a16dc814"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


employment_type_enum = postgresql.ENUM(
    "FULL_TIME",
    "PART_TIME",
    "INTERNSHIP",
    "CONTRACT",
    name="employmenttype",
    create_type=False,
)

work_mode_enum = postgresql.ENUM(
    "REMOTE",
    "HYBRID",
    "ONSITE",
    name="workmode",
    create_type=False,
)

hiring_status_enum = postgresql.ENUM(
    "OPEN",
    "CLOSED",
    "ON_HOLD",
    name="hiringstatus",
    create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()

    # Create PostgreSQL enum types first.
    employment_type_enum.create(bind, checkfirst=True)
    work_mode_enum.create(bind, checkfirst=True)
    hiring_status_enum.create(bind, checkfirst=True)

    # Add new columns.
    op.add_column(
        "jobs",
        sa.Column("employment_type", employment_type_enum, nullable=True),
    )

    op.add_column(
        "jobs",
        sa.Column("work_mode", work_mode_enum, nullable=True),
    )

    op.add_column(
        "jobs",
        sa.Column("experience_level", sa.String(100), nullable=True),
    )

    op.add_column(
        "jobs",
        sa.Column("application_deadline", sa.Date(), nullable=True),
    )

    op.add_column(
        "jobs",
        sa.Column(
            "hiring_status",
            hiring_status_enum,
            nullable=False,
            server_default=sa.text("'OPEN'::hiringstatus"),
        ),
    )

    op.alter_column(
        "jobs",
        "created_at",
        existing_type=postgresql.TIMESTAMP(timezone=True),
        nullable=False,
        existing_server_default=sa.text("now()"),
    )

    # Keep the old status column for now to avoid data loss.


def downgrade() -> None:
    # Remove columns introduced by this migration.
    op.drop_column("jobs", "hiring_status")
    op.drop_column("jobs", "application_deadline")
    op.drop_column("jobs", "experience_level")
    op.drop_column("jobs", "work_mode")
    op.drop_column("jobs", "employment_type")

    # Restore the previous nullable setting.
    op.alter_column(
        "jobs",
        "created_at",
        existing_type=postgresql.TIMESTAMP(timezone=True),
        nullable=True,
        existing_server_default=sa.text("now()"),
    )

    # Remove enum types created by this migration.
    hiring_status_enum.drop(op.get_bind(), checkfirst=True)
    work_mode_enum.drop(op.get_bind(), checkfirst=True)
    employment_type_enum.drop(op.get_bind(), checkfirst=True)
