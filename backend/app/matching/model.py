from sqlalchemy import Column, String, Integer, Text, Float, DateTime, ForeignKey,Index,UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.database import Base



class JobMatch(Base):
    __tablename__ = "job_matches"

    __table_args__ = (
        UniqueConstraint(
            "resume_version_id",
            "job_id",
            name="uq_job_match_resume_version_job"
        ),
        Index(
            "ix_job_matches_job_resume_version",
            "job_id",
            "resume_version_id"
        ),
        Index(
            "ix_job_matches_resume_created",
            "resume_id",
            "created_at"
        ),
    )


    id = Column(Integer, primary_key=True, index=True)
    

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id"),
        nullable=False
    )

    resume_version_id = Column(
        Integer,
        ForeignKey("resume_versions.id"),
        nullable=True
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.id"),
        nullable=False
    )

    job_content_hash = Column(
        String(64),
        nullable=True
    )

    match_score = Column(
        Float,
        nullable=False
    )

    matched_skills = Column(
        JSONB,
        nullable=False
    )

    missing_skills = Column(
        JSONB,
        nullable=False
    )

    strengths = Column(
        JSONB,
        nullable=False
    )

    weaknesses = Column(
        JSONB,
        nullable=False
    )

    recommendation = Column(
        Text,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    resume = relationship("Resume")