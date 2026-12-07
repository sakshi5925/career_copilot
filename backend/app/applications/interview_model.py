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


class InterviewStatus(str, PyEnum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    NO_SHOW = "no_show"


class InterviewMode(str, PyEnum):
    ONLINE = "online"
    OFFLINE = "offline"
    PHONE = "phone"


class Interview(Base):
    __tablename__ = "interviews"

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

    # Interview round information
    round_number = Column(Integer, nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)

    # Scheduling information
    scheduled_at = Column(DateTime(timezone=True), nullable=False)
    duration_minutes = Column(Integer, nullable=False, default=60)

    mode = Column(
        SQLEnum(
            InterviewMode,
            name="interviewmode",
            values_callable=lambda enum_cls: [item.value for item in enum_cls]
        ),
        nullable=False
    )

    meeting_link = Column(String(1000), nullable=True)
    location = Column(String(500), nullable=True)

    # Interviewer information
    interviewer_name = Column(String(255), nullable=True)
    interviewer_email = Column(String(255), nullable=True)

    # Interview result and feedback
    status = Column(
        SQLEnum(
            InterviewStatus,
            name="interviewstatus",
            values_callable=lambda enum_cls: [item.value for item in enum_cls]
        ),
        nullable=False,
        default=InterviewStatus.SCHEDULED
    )

    feedback = Column(Text, nullable=True)
    score = Column(Integer, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )
