from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict, model_validator
from app.applications.model import ApplicationStatus


class ApplicationCreate(BaseModel):
    job_id: int
    resume_version_id: int | None = None
    status: ApplicationStatus = ApplicationStatus.APPLIED
    notes: str | None = None

class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus


class ApplicationResponse(BaseModel):
    id: int
    user_id: int
    job_id: int | None
    resume_version_id: int | None
    status: ApplicationStatus
    applied_at: datetime | None
    notes: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ApplicationEventResponse(BaseModel):
    id: int
    application_id: int
    actor_id: int | None
    actor_type: str
    event_type: str
    title: str
    description: str | None
    old_status: str | None
    new_status: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



class ApplicationNotesUpdate(BaseModel):
    notes: str | None = None


class RecruiterNoteCreate(BaseModel):
    content: str = Field(min_length=1, max_length=5000)


class RecruiterNoteUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=5000)


class RecruiterNoteResponse(BaseModel):
    id: int
    application_id: int
    recruiter_id: int
    content: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AssessmentCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    instructions: str | None = None
    assessment_url: str | None = Field(default=None, max_length=1000)
    deadline: datetime | None = None


class AssessmentResponse(BaseModel):
    id: int
    application_id: int
    recruiter_id: int
    title: str
    description: str | None
    instructions: str | None
    assessment_url: str | None
    deadline: datetime | None
    status: str
    submission_url: str | None
    submission_text: str | None
    score: int | None
    recruiter_feedback: str | None
    assigned_at: datetime
    submitted_at: datetime | None
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class AssessmentSubmission(BaseModel):
    submission_url: str | None = Field(
        default=None,
        max_length=1000
    )
    submission_text: str | None = None

    @model_validator(mode="after")
    def validate_submission(self):
        if not self.submission_url and not self.submission_text:
            raise ValueError(
                "Provide either a submission URL or written response"
            )
        return self

class AssessmentReview(BaseModel):
    score: int = Field(ge=0, le=100)
    recruiter_feedback: str = Field(
        min_length=1,
        max_length=5000
    )


class InterviewCreate(BaseModel):
    round_number: int = Field(ge=1)
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None

    scheduled_at: datetime
    duration_minutes: int = Field(default=60, ge=15, le=480)

    mode: str

    meeting_link: str | None = Field(default=None, max_length=1000)
    location: str | None = Field(default=None, max_length=500)

    interviewer_name: str | None = Field(default=None, max_length=255)
    interviewer_email: str | None = Field(default=None, max_length=255)


class InterviewUpdate(BaseModel):
    scheduled_at: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=15, le=480)

    mode: str | None = None
    meeting_link: str | None = Field(default=None, max_length=1000)
    location: str | None = Field(default=None, max_length=500)

    interviewer_name: str | None = Field(default=None, max_length=255)
    interviewer_email: str | None = Field(default=None, max_length=255)


class InterviewResponse(BaseModel):
    id: int
    application_id: int
    recruiter_id: int

    round_number: int
    title: str
    description: str | None

    scheduled_at: datetime
    duration_minutes: int

    mode: str
    meeting_link: str | None
    location: str | None

    interviewer_name: str | None
    interviewer_email: str | None

    status: str
    feedback: str | None
    score: int | None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)



class InterviewEvaluation(BaseModel):
    score: int = Field(ge=0, le=100)
    feedback: str = Field(
        min_length=1,
        max_length=5000
    )