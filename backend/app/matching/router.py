from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Any

from app.auth.dependencies import require_role
from app.auth.model import User, UserRole
from app.db.dependencies import get_db

from app.ai.service import AIService
from app.job.repository import JobRepository
from app.matching.repository import JobMatchRepository
from app.matching.schemas import ResumeMatchRankingResponse
from app.matching.service import MatchingService
from app.resume.version_repository import ResumeVersionRepository
from app.matching.task_repository import RecommendationRefreshTaskRepository
from app.matching.schemas import (
    ResumeMatchRankingResponse,
    JobMatchResponse,
    JobMatchesResponse,
    JobRecommendationsResponse,
)
from app.matching.dependencies import get_matching_service
from fastapi import BackgroundTasks
from app.matching.tasks import run_recommendation_refresh
from uuid import UUID

router = APIRouter(prefix="/matching", tags=["Matching"])



@router.post(
    "/jobs/{job_id}",
    response_model=ResumeMatchRankingResponse
)
def match_resume_to_job(
    job_id: int,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: MatchingService = Depends(get_matching_service)
) -> dict[str, Any]:
    try:
        return service.match_resume_to_job(
            job_id=job_id,
            user_id=current_user.id
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc)
        )

@router.get(
    "/jobs/{job_id}",
    response_model=JobMatchesResponse
)
def get_job_matches(
    job_id: int,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: MatchingService = Depends(get_matching_service)
):
    try:
        return service.get_job_matches(
            job_id=job_id,
            user_id=current_user.id
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc)
        )


@router.get(
    "/history",
    response_model=list[JobMatchResponse]
)
def get_matching_history(
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: MatchingService = Depends(get_matching_service)
):
    return service.get_matching_history(
        user_id=current_user.id
    )


@router.get(
    "/recommendations",
    response_model=JobRecommendationsResponse
)
def get_recommendations(
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: MatchingService = Depends(get_matching_service),
):
    recommendations = service.get_recommendations(
        user_id=current_user.id
    )

    return {
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }



@router.post("/recommendations/refresh", status_code=202)
def refresh_recommendations(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    db: Session = Depends(get_db),
):
    task_repository = RecommendationRefreshTaskRepository(db)

    # Create task record
    task = task_repository.create(
        user_id=current_user.id
    )

    # Schedule background execution
    background_tasks.add_task(
        run_recommendation_refresh,
        user_id=current_user.id,
        task_id=task.id
    )

    return {
        "message": "Recommendation refresh started successfully.",
        "task_id": str(task.id),
        "status": task.status
    }


@router.get("/recommendations/refresh/{task_id}")
def get_refresh_task_status(
    task_id: UUID,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    db: Session = Depends(get_db),
):
    task_repository = RecommendationRefreshTaskRepository(db)

    task = task_repository.get_by_id(
        task_id=task_id,
        user_id=current_user.id
    )

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Recommendation refresh task not found."
        )

    return {
        "task_id": str(task.id),
        "status": task.status,
        "total_jobs": task.total_jobs,
        "processed_jobs": task.processed_jobs,
        "failed_jobs": task.failed_jobs,
        "created_at": task.created_at,
        "completed_at": task.completed_at
    }
