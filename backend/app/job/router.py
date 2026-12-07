
from fastapi import APIRouter, Depends, HTTPException, Query
from app.job.model import EmploymentType, WorkMode
from app.auth.dependencies import get_current_user, require_role
from app.auth.model import User, UserRole
from app.job.dependencies import get_job_service
from app.job.schemas import (
    JobCreateRequest,
    JobResponse,
    JobUpdateRequest,
)
from app.job.service import JobService


router = APIRouter(
    prefix="/jobs",
    tags=["Jobs"],
)


# -------------------------
# Candidate and public job discovery
# -------------------------

@router.get("/discover", response_model=list[JobResponse])
def discover_jobs(
    search: str | None = Query(default=None, max_length=255),
    employment_type: EmploymentType | None = Query(default=None),
    work_mode: WorkMode | None = Query(default=None),
    experience_level: str | None = Query(default=None, max_length=100),
    location: str | None = Query(default=None, max_length=255),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: JobService = Depends(get_job_service),
):
    return service.get_published_jobs(
        user_id=current_user.id,
        search=search,
        employment_type=employment_type,
        work_mode=work_mode,
        experience_level=experience_level,
        location=location,
        skip=skip,
        limit=limit,
    )



@router.get("/discover/{job_id}", response_model=JobResponse)
def discover_job_details(
    job_id: int,
    current_user: User = Depends(get_current_user),
    service: JobService = Depends(get_job_service),
):
    try:
        return service.get_published_job(job_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# -------------------------
# Recruiter job management
# -------------------------

@router.post("/", response_model=JobResponse)
def create_job(
    data: JobCreateRequest,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    try:
        return service.create_job(
            user_id=current_user.id,
            title=data.title,
            company=data.company,
            description=data.description,
            location=data.location,
            url=data.url,
            employment_type=data.employment_type,
            work_mode=data.work_mode,
            experience_level=data.experience_level,
            application_deadline=data.application_deadline,
            hiring_status=data.hiring_status,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/", response_model=list[JobResponse])
def get_my_jobs(
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    return service.get_user_jobs(user_id=current_user.id)


@router.patch("/{job_id}/publish", response_model=JobResponse)
def publish_job(
    job_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    try:
        return service.publish_job(
            job_id=job_id,
            user_id=current_user.id,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/{job_id}/unpublish", response_model=JobResponse)
def unpublish_job(
    job_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    try:
        return service.unpublish_job(
            job_id=job_id,
            user_id=current_user.id,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{job_id}", response_model=JobResponse)
def get_job(
    job_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    try:
        return service.get_job(
            job_id=job_id,
            user_id=current_user.id,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch("/{job_id}", response_model=JobResponse)
def update_job(
    job_id: int,
    data: JobUpdateRequest,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    try:
        update_data = data.model_dump(exclude_unset=True)

        return service.update_job(
            job_id=job_id,
            user_id=current_user.id,
            **update_data
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.delete("/{job_id}")
def delete_job(
    job_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: JobService = Depends(get_job_service),
):
    try:
        service.delete_job(
            job_id=job_id,
            user_id=current_user.id,
        )
        return {"message": "Job deleted successfully"}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
