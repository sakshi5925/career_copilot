
from datetime import date, datetime

from pydantic import BaseModel, Field

from app.job.model import (
    HiringStatus,
    EmploymentType,
    WorkMode,
    PublicationStatus,
)


class JobCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    company: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=50000)

    location: str | None = Field(default=None, max_length=255)
    url: str | None = Field(default=None, max_length=1000)

    employment_type: EmploymentType | None = None
    work_mode: WorkMode | None = None
    experience_level: str | None = Field(default=None, max_length=100)

    application_deadline: date | None = None
    hiring_status: HiringStatus = HiringStatus.OPEN


class JobUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    company: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(
        default=None,
        min_length=1,
        max_length=50000
    )

    location: str | None = Field(default=None, max_length=255)
    url: str | None = Field(default=None, max_length=1000)

    employment_type: EmploymentType | None = None
    work_mode: WorkMode | None = None
    experience_level: str | None = Field(default=None, max_length=100)

    application_deadline: date | None = None
    hiring_status: HiringStatus | None = None


class JobResponse(BaseModel):
    id: int
    user_id: int

    title: str
    company: str
    description: str

    location: str | None
    url: str | None

    employment_type: EmploymentType | None
    work_mode: WorkMode | None
    experience_level: str | None

    application_deadline: date | None
    hiring_status: HiringStatus
    publication_status: PublicationStatus

    created_at: datetime

    class Config:
        from_attributes = True
