from app.db.database import SessionLocal

from app.resume.repository import ResumeRepository
from app.ai.service import AIService

from app.resume_analysis.repository import ResumeAnalysisRepository

from app.resume.service import ResumeService


db = None

try:
    db = SessionLocal()
    resume_repository = ResumeRepository(db)
    ai_service = AIService()
    analysis_repository = ResumeAnalysisRepository(db)

    resume_service = ResumeService(
        repository=resume_repository,
        ai_service=ai_service,
        analysis_repository=analysis_repository
    )

    result = resume_service.analyze_resume(1)
    print(
        "Analysis saved successfully "
        f"(analysis_id={result.id}, resume_id={result.resume_id})."
    )
except Exception as error:
    raise SystemExit(
        f"Resume analysis script failed (error_type={type(error).__name__})."
    ) from None
finally:
    if db is not None:
        db.close()