from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
)
from sqlalchemy.sql import func

from app.db.database import Base


class ApplicationEvent(Base):
    __tablename__ = "application_events"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    application_id = Column(
        Integer,
        ForeignKey("applications.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # Who performed this action?
    actor_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True
    )

    # candidate, recruiter, or system
    actor_type = Column(
        String(20),
        nullable=False
    )

    # Examples: application_submitted,
    # status_changed, assessment_scheduled,
    # interview_scheduled, rejected
    event_type = Column(
        String(50),
        nullable=False
    )

    title = Column(
        String(255),
        nullable=False
    )

    description = Column(
        Text,
        nullable=True
    )

    # Previous and new status, when applicable
    old_status = Column(
        String(30),
        nullable=True
    )

    new_status = Column(
        String(30),
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True
    )
