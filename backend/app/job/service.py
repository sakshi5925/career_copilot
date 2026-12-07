
from datetime import date

from app.job.repository import JobRepository
from app.job.model import (
    HiringStatus,
    EmploymentType,
    WorkMode,
    PublicationStatus,
)


class JobService:

    def __init__(self, repository: JobRepository):
        self.repository = repository

    def create_job(
        self,
        user_id: int,
        title: str,
        company: str,
        description: str,
        location: str | None = None,
        url: str | None = None,
        employment_type: EmploymentType | None = None,
        work_mode: WorkMode | None = None,
        experience_level: str | None = None,
        application_deadline: date | None = None,
        hiring_status: HiringStatus = HiringStatus.OPEN,
    ):
        if not title.strip():
            raise ValueError("Job title cannot be empty")

        if not company.strip():
            raise ValueError("Company name cannot be empty")

        if not description.strip():
            raise ValueError("Job description cannot be empty")

        if (
            application_deadline is not None
            and application_deadline < date.today()
        ):
            raise ValueError("Application deadline cannot be in the past")

        return self.repository.create(
            user_id=user_id,
            title=title,
            company=company,
            description=description,
            location=location,
            url=url,
            employment_type=employment_type,
            work_mode=work_mode,
            experience_level=experience_level,
            application_deadline=application_deadline,
            hiring_status=hiring_status,
        )

    def get_job(self, job_id: int, user_id: int):
        job = self.repository.get_by_id_for_user(
            job_id=job_id,
            user_id=user_id,
        )

        if job is None:
            raise ValueError("Job not found")

        return job

    def get_user_jobs(self, user_id: int):
        return self.repository.get_all_by_user(user_id)

    def get_published_jobs(
        self,
        user_id: int,
        search: str | None = None,
        employment_type: EmploymentType | None = None,
        work_mode: WorkMode | None = None,
        experience_level: str | None = None,
        location: str | None = None,
        skip: int = 0,
        limit: int = 20,
    ):
        return self.repository.get_published_jobs(
            user_id=user_id,
            search=search,
            employment_type=employment_type,
            work_mode=work_mode,
            experience_level=experience_level,
            location=location,
            skip=skip,
            limit=limit,
        )

    def get_published_job(self, job_id: int):
        job = self.repository.get_published_job_by_id(job_id)

        if job is None:
            raise ValueError("Published job not found")

        return job

    def publish_job(self, job_id: int, user_id: int):
        job = self.repository.get_by_id_for_user(
            job_id=job_id,
            user_id=user_id,
        )

        if job is None:
            raise ValueError("Job not found")

        if job.publication_status == PublicationStatus.PUBLISHED:
            raise ValueError("Job is already published")

        return self.repository.update_publication_status(
            job_id=job_id,
            user_id=user_id,
            publication_status=PublicationStatus.PUBLISHED,
        )

    def unpublish_job(self, job_id: int, user_id: int):
        job = self.repository.get_by_id_for_user(
            job_id=job_id,
            user_id=user_id,
        )

        if job is None:
            raise ValueError("Job not found")

        if job.publication_status == PublicationStatus.DRAFT:
            raise ValueError("Job is already a draft")

        return self.repository.update_publication_status(
            job_id=job_id,
            user_id=user_id,
            publication_status=PublicationStatus.DRAFT,
        )

    def delete_job(self, job_id: int, user_id: int):
        job = self.repository.get_by_id_for_user(
            job_id=job_id,
            user_id=user_id,
            include_deleted=True,
        )

        if job is None:
            raise ValueError("Job not found")

        return self.repository.soft_delete(job)

    def update_job(
        self,
        job_id: int,
        user_id: int,
        title: str | None = None,
        company: str | None = None,
        description: str | None = None,
        location: str | None = None,
        url: str | None = None,
        employment_type: EmploymentType | None = None,
        work_mode: WorkMode | None = None,
        experience_level: str | None = None,
        application_deadline: date | None = None,
        hiring_status: HiringStatus | None = None,
    ):
        job = self.repository.get_by_id_for_user(
            job_id=job_id,
            user_id=user_id,
        )

        if job is None:
            raise ValueError("Job not found")

        if title is not None and not title.strip():
            raise ValueError("Job title cannot be empty")

        if company is not None and not company.strip():
            raise ValueError("Company name cannot be empty")

        if description is not None and not description.strip():
            raise ValueError("Job description cannot be empty")

        if (
            application_deadline is not None
            and application_deadline < date.today()
        ):
            raise ValueError("Application deadline cannot be in the past")

        return self.repository.update(
            job_id=job_id,
            title=title,
            company=company,
            description=description,
            location=location,
            url=url,
            employment_type=employment_type,
            work_mode=work_mode,
            experience_level=experience_level,
            application_deadline=application_deadline,
            hiring_status=hiring_status,
        )
