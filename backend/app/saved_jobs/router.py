from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.auth.dependencies import require_role
from app.auth.model import User, UserRole
from app.db.dependencies import get_db

from app.saved_jobs.repository import SavedJobRepository
from app.saved_jobs.service import SavedJobService
from app.saved_jobs.schemas import SavedJobCreate, SavedJobResponse

from app.job.repository import JobRepository


router = APIRouter(prefix="/saved-jobs", tags=["Saved Jobs"])


def get_saved_job_service(
    db: Session = Depends(get_db),
):
    return SavedJobService(
        saved_job_repository=SavedJobRepository(db),
        job_repository=JobRepository(db),
    )


@router.post("/", response_model=SavedJobResponse, status_code=201)
def save_job(
    data: SavedJobCreate,
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: SavedJobService = Depends(get_saved_job_service),
):
    try:
        return service.save_job(
            user_id=current_user.id,
            job_id=data.job_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/", response_model=list[SavedJobResponse])
def get_saved_jobs(
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: SavedJobService = Depends(get_saved_job_service),
):
    return service.get_saved_jobs(user_id=current_user.id)


@router.delete("/{job_id}", status_code=204)
def remove_saved_job(
    job_id: int,
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: SavedJobService = Depends(get_saved_job_service),
):
    try:
        service.remove_saved_job(
            user_id=current_user.id,
            job_id=job_id,
        )
        return Response(status_code=204)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
