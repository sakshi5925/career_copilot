from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Date,
    ForeignKey,
    Enum as SQLEnum,
)
from enum import Enum as PyEnum
from sqlalchemy.sql import func

from app.db.database import Base


class HiringStatus(str, PyEnum):
    OPEN = "open"
    CLOSED = "closed"
    ON_HOLD = "on_hold"


class PublicationStatus(str, PyEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class EmploymentType(str, PyEnum):
    FULL_TIME = "full_time"
    PART_TIME = "part_time"
    INTERNSHIP = "internship"
    CONTRACT = "contract"


class WorkMode(str, PyEnum):
    REMOTE = "remote"
    HYBRID = "hybrid"
    ONSITE = "onsite"


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
    )

    title = Column(String(255), nullable=False)
    company = Column(String(255), nullable=False)
    location = Column(String(255), nullable=True)
    description = Column(Text, nullable=False)
    url = Column(String(1000), nullable=True)

    employment_type = Column(
        SQLEnum(EmploymentType, name="employmenttype"),
        nullable=True,
    )

    work_mode = Column(
        SQLEnum(WorkMode, name="workmode"),
        nullable=True,
    )

    experience_level = Column(String(100), nullable=True)
    application_deadline = Column(Date, nullable=True)

    hiring_status = Column(
        SQLEnum(HiringStatus, name="hiringstatus"),
        nullable=False,
        default=HiringStatus.OPEN,
        server_default="open",
    )

    publication_status = Column(
        SQLEnum(
            PublicationStatus,
            name="publicationstatus",
            values_callable=lambda enum_cls: [
                status.value for status in enum_cls
            ],
        ),
        nullable=False,
        default=PublicationStatus.DRAFT,
        server_default="draft",
    )

    deleted_at = Column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
