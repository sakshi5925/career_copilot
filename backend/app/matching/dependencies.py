from fastapi import Depends
from sqlalchemy.orm import Session
from app.db.dependencies import get_db
from app.ai.service import AIService
from app.job.repository import JobRepository
from app.matching.repository import JobMatchRepository
from app.matching.service import MatchingService
from app.resume.version_repository import ResumeVersionRepository


def get_matching_service(
    db: Session = Depends(get_db)
) -> MatchingService:
    return MatchingService(
        version_repository=ResumeVersionRepository(db),
        job_repository=JobRepository(db),
        match_repository=JobMatchRepository(db),
        ai_service=AIService()
    )
