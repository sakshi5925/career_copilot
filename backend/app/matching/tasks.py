
import logging
from datetime import datetime, timezone

from app.db.database import SessionLocal
from app.ai.service import AIService
from app.job.repository import JobRepository
from app.matching.repository import JobMatchRepository
from app.matching.service import MatchingService
from app.resume.version_repository import ResumeVersionRepository
from app.matching.task_repository import RecommendationRefreshTaskRepository

logger = logging.getLogger(__name__)


def run_recommendation_refresh(user_id: int, task_id):
    db = SessionLocal()

    try:
        task_repository = RecommendationRefreshTaskRepository(db)

        # Mark task as processing
        task_repository.update_status(
            task_id=task_id,
            status="PROCESSING"
        )

        # Initialize matching service
        service = MatchingService(
            version_repository=ResumeVersionRepository(db),
            job_repository=JobRepository(db),
            match_repository=JobMatchRepository(db),
            ai_service=AIService()
        )

        # Execute recommendation refresh
        result = service.refresh_recommendations(
            user_id=user_id
        )

        total_jobs = result.get("total_jobs", 0)
        processed_jobs = result.get("processed_jobs", 0)
        failed_jobs = result.get("failed_jobs", 0)

        # Determine final status
        if failed_jobs > 0 and processed_jobs == 0:
            status = "FAILED"
        else:
            status = "COMPLETED"

        task_repository.update_status(
            task_id=task_id,
            status=status,
            total_jobs=total_jobs,
            processed_jobs=processed_jobs,
            failed_jobs=failed_jobs,
            completed_at=datetime.now(timezone.utc)
        )

        logger.info(
            "Recommendation refresh finished user_id=%s task_id=%s "
            "status=%s total_jobs=%s processed_jobs=%s failed_jobs=%s",
            user_id,
            task_id,
            status,
            total_jobs,
            processed_jobs,
            failed_jobs
        )

    except Exception as error:
        logger.error(
            "Recommendation refresh failed user_id=%s task_id=%s "
            "error_type=%s",
            user_id,
            task_id,
            type(error).__name__
        )

        try:
            task_repository.update_status(
                task_id=task_id,
                status="FAILED",
                completed_at=datetime.now(timezone.utc)
            )
        except Exception as error:
            logger.error(
                "Could not update failed task status task_id=%s "
                "error_type=%s",
                task_id,
                type(error).__name__
            )

    finally:
        db.close()
