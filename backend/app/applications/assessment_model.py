from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    Enum as SQLEnum
)
from sqlalchemy.sql import func
from enum import Enum as PyEnum
from app.db.database import Base


class AssessmentStatus(str, PyEnum):
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    COMPLETED = "completed"
    EXPIRED = "expired"


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(Integer, primary_key=True, index=True)

    application_id = Column(
        Integer,
        ForeignKey("applications.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    recruiter_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    title = Column(String(255), nullable=False)

    description = Column(Text, nullable=True)

    instructions = Column(Text, nullable=True)

    assessment_url = Column(String(1000), nullable=True)

    deadline = Column(DateTime(timezone=True), nullable=True)

    status = Column(
        SQLEnum(
            AssessmentStatus,
            name="assessmentstatus",
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ]
        ),
        nullable=False,
        default=AssessmentStatus.ASSIGNED
    )

    submission_url = Column(String(1000), nullable=True)

    submission_text = Column(Text, nullable=True)

    score = Column(Integer, nullable=True)

    recruiter_feedback = Column(Text, nullable=True)

    assigned_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    submitted_at = Column(DateTime(timezone=True), nullable=True)

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
