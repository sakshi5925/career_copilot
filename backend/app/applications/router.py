
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from app.matching.dependencies import get_matching_service
from app.auth.dependencies import require_role
from app.auth.model import User, UserRole
from app.db.dependencies import get_db
from app.saved_jobs.repository import SavedJobRepository
from app.applications.model import ApplicationStatus
from app.applications.repository import ApplicationRepository
from app.applications.service import ApplicationService
from app.applications.interview_repository import InterviewRepository
from app.applications.schemas import (
    ApplicationCreate,
    ApplicationStatusUpdate,
    ApplicationResponse,
    ApplicationNotesUpdate,
    RecruiterNoteCreate,
    RecruiterNoteUpdate,
    RecruiterNoteResponse,
    AssessmentCreate,
    AssessmentResponse,
    AssessmentSubmission,
    AssessmentReview,
    InterviewCreate,
    InterviewResponse,
    InterviewUpdate,
    InterviewEvaluation
)



from app.applications.schemas import ApplicationEventResponse
from app.applications.event_repository import ApplicationEventRepository
from app.job.repository import JobRepository
from app.resume.version_repository import ResumeVersionRepository
from app.applications.assessment_repository import AssessmentRepository
from app.applications.recruiter_note_repository import RecruiterApplicationNoteRepository
from fastapi import Query



router = APIRouter(
    prefix="/applications",
    tags=["Applications"]
)


def get_application_service(db: Session = Depends(get_db)):
    return ApplicationService(
        application_repository=ApplicationRepository(db),
        job_repository=JobRepository(db),
        version_repository=ResumeVersionRepository(db),
        matching_service=get_matching_service(db),
        saved_job_repository=SavedJobRepository(db),
        event_repository=ApplicationEventRepository(db),
        recruiter_note_repository=RecruiterApplicationNoteRepository(db),
        assessment_repository=AssessmentRepository(db),
        interview_repository=InterviewRepository(db)
        
    )


@router.post("/", response_model=ApplicationResponse, status_code=201)
def create_application(
    data: ApplicationCreate,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.create_application(
            user_id=current_user.id,
            job_id=data.job_id,
            resume_version_id=data.resume_version_id,
            status=data.status,
            notes=data.notes
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))




@router.get("/", response_model=list[ApplicationResponse])
def get_applications(
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    return service.get_user_applications(current_user.id)




@router.get("/received", response_model=list[ApplicationResponse])
def get_received_applications(
    current_user: User = Depends(
        require_role(UserRole.RECRUITER)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    return service.get_job_applications(
        recruiter_id=current_user.id
    )



@router.patch(
    "/{application_id}/status",
    response_model=ApplicationResponse
)
def update_application_status(
    application_id: int,
    data: ApplicationStatusUpdate,
    current_user: User = Depends(
        require_role(UserRole.RECRUITER)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.update_application_status(
            application_id=application_id,
            recruiter_id=current_user.id,
            status=data.status
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))




@router.patch(
    "/{application_id}/withdraw",
    response_model=ApplicationResponse
)
def withdraw_application(
    application_id: int,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.withdraw_application(
            application_id=application_id,
            user_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))




@router.delete("/{application_id}", status_code=204)
def delete_application(
    application_id: int,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        service.delete_application(
            application_id,
            current_user.id
        )
        return Response(status_code=204)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))




@router.patch(
    "/{application_id}/notes",
    response_model=ApplicationResponse
)
def update_application_notes(
    application_id: int,
    payload: ApplicationNotesUpdate,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.update_application_notes(
            application_id=application_id,
            user_id=current_user.id,
            notes=payload.notes
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))



@router.get(
    "/{application_id}/timeline",
    response_model=list[ApplicationEventResponse]
)
def get_application_timeline(
    application_id: int,
    current_user: User = Depends(
        require_role(UserRole.CANDIDATE)
    ),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_application_timeline(
            application_id=application_id,
            user_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))



@router.get("/received/ranked")
def get_ranked_job_applications(
    job_id: int = Query(..., gt=0),
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    return service.get_ranked_job_applications(
        job_id=job_id,
        recruiter_id=current_user.id
    )


@router.get("/{application_id}/details")
def get_application_details_for_recruiter(
    application_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_application_details_for_recruiter(
            application_id=application_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# CREATE INTERNAL RECRUITER NOTE
@router.post(
    "/{application_id}/notes/internal",
    response_model=RecruiterNoteResponse
)
def create_recruiter_note(
    application_id: int,
    data: RecruiterNoteCreate,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.create_recruiter_note(
            application_id=application_id,
            recruiter_id=current_user.id,
            content=data.content
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# GET INTERNAL RECRUITER NOTES
@router.get(
    "/{application_id}/notes/internal",
    response_model=list[RecruiterNoteResponse]
)
def get_recruiter_notes(
    application_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_recruiter_notes(
            application_id=application_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# UPDATE INTERNAL RECRUITER NOTE
@router.patch(
    "/notes/internal/{note_id}",
    response_model=RecruiterNoteResponse
)
def update_recruiter_note(
    note_id: int,
    data: RecruiterNoteUpdate,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.update_recruiter_note(
            note_id=note_id,
            recruiter_id=current_user.id,
            content=data.content
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# DELETE INTERNAL RECRUITER NOTE
@router.delete("/notes/internal/{note_id}")
def delete_recruiter_note(
    note_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.delete_recruiter_note(
            note_id=note_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post(
    "/{application_id}/assessments",
    response_model=AssessmentResponse,
    status_code=201
)
def create_assessment(
    application_id: int,
    assessment_data: AssessmentCreate,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.create_assessment(
            application_id=application_id,
            recruiter_id=current_user.id,
            assessment_data=assessment_data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get(
    "/{application_id}/assessments",
    response_model=list[AssessmentResponse]
)
def get_assessments_for_recruiter(
    application_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_assessments_for_recruiter(
            application_id=application_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))



@router.get(
    "/assessments/me",
    response_model=list[AssessmentResponse]
)
def get_candidate_assessments(
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: ApplicationService = Depends(get_application_service)
):
    return service.get_candidate_assessments(
        candidate_id=current_user.id
    )


@router.get(
    "/assessments/{assessment_id}",
    response_model=AssessmentResponse
)
def get_candidate_assessment_details(
    assessment_id: int,
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_candidate_assessment_details(
            assessment_id=assessment_id,
            candidate_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post(
    "/assessments/{assessment_id}/submit",
    response_model=AssessmentResponse
)
def submit_assessment(
    assessment_id: int,
    submission_data: AssessmentSubmission,
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.submit_assessment(
            assessment_id=assessment_id,
            candidate_id=current_user.id,
            submission_data=submission_data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.patch(
    "/assessments/{assessment_id}/review",
    response_model=AssessmentResponse
)
def review_assessment(
    assessment_id: int,
    review_data: AssessmentReview,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.review_assessment(
            assessment_id=assessment_id,
            recruiter_id=current_user.id,
            review_data=review_data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post(
    "/{application_id}/interviews",
    response_model=InterviewResponse,
    status_code=201
)
def create_interview(
    application_id: int,
    interview_data: InterviewCreate,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.create_interview(
            application_id=application_id,
            recruiter_id=current_user.id,
            interview_data=interview_data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get(
    "/{application_id}/interviews",
    response_model=list[InterviewResponse]
)
def get_interviews_for_recruiter(
    application_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_interviews_for_recruiter(
            application_id=application_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get(
    "/interviews/me",
    response_model=list[InterviewResponse]
)
def get_candidate_interviews(
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: ApplicationService = Depends(get_application_service)
):
    return service.get_candidate_interviews(
        candidate_id=current_user.id
    )

@router.get(
    "/interviews/{interview_id}",
    response_model=InterviewResponse
)
def get_candidate_interview_details(
    interview_id: int,
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.get_candidate_interview_details(
            interview_id=interview_id,
            candidate_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch(
    "/interviews/{interview_id}",
    response_model=InterviewResponse
)
def update_interview(
    interview_id: int,
    update_data: InterviewUpdate,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.update_interview(
            interview_id=interview_id,
            recruiter_id=current_user.id,
            update_data=update_data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch(
    "/interviews/{interview_id}/cancel",
    response_model=InterviewResponse
)
def cancel_interview(
    interview_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.cancel_interview(
            interview_id=interview_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch(
    "/interviews/{interview_id}/evaluate",
    response_model=InterviewResponse
)
def evaluate_interview(
    interview_id: int,
    evaluation_data: InterviewEvaluation,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.evaluate_interview(
            interview_id=interview_id,
            recruiter_id=current_user.id,
            evaluation_data=evaluation_data
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.patch(
    "/interviews/{interview_id}/no-show",
    response_model=InterviewResponse
)
def mark_interview_no_show(
    interview_id: int,
    current_user: User = Depends(require_role(UserRole.RECRUITER)),
    service: ApplicationService = Depends(get_application_service)
):
    try:
        return service.mark_interview_no_show(
            interview_id=interview_id,
            recruiter_id=current_user.id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))