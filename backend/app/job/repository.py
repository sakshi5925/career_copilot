from sqlalchemy.orm import Session
from app.job.model import Job, PublicationStatus, HiringStatus
from datetime import date, datetime, timezone
from app.saved_jobs.model import SavedJob
from app.applications.model import Application
from app.job.model import (
    Job,
    PublicationStatus,
    HiringStatus,
    EmploymentType,
    WorkMode,
)

class JobRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(
        self,
        user_id: int,
        title: str,
        company: str,
        description: str,
        location: str | None = None,
        url: str | None = None,
        employment_type=None,
        work_mode=None,
        experience_level: str | None = None,
        application_deadline=None,
        hiring_status=None,
    ):
        job = Job(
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
            # publication_status defaults to DRAFT in the model
        )

        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)

        return job

    def get_by_id(self, job_id: int):
        return (
            self.db.query(Job)
            .filter(Job.id == job_id)
            .first()
        )

    def get_by_id_for_user(
        self,
        job_id: int,
        user_id: int,
        include_deleted: bool = False,
    ):
        query = self.db.query(Job).filter(
            Job.id == job_id,
            Job.user_id == user_id,
        )
        if not include_deleted:
            query = query.filter(Job.deleted_at.is_(None))

        return query.first()

    def get_all_by_user(self, user_id: int):
        return (
            self.db.query(Job)
            .filter(
                Job.user_id == user_id,
                Job.deleted_at.is_(None),
            )
            .order_by(Job.created_at.desc())
            .all()
        )

    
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
        query = self.db.query(Job).filter(
            Job.deleted_at.is_(None),
            Job.publication_status == PublicationStatus.PUBLISHED,
            Job.hiring_status == HiringStatus.OPEN,
            (
                (Job.application_deadline.is_(None))
                | (Job.application_deadline >= date.today())
            ),
        )

        # Exclude jobs already saved by this candidate.
        saved_jobs = (
            self.db.query(SavedJob.id)
            .filter(
                SavedJob.user_id == user_id,
                SavedJob.job_id == Job.id,
            )
            .exists()
        )
        query = query.filter(~saved_jobs)

        # Exclude jobs already applied to by this candidate.
        applications = (
            self.db.query(Application.id)
            .filter(
                Application.user_id == user_id,
                Application.job_id == Job.id,
            )
            .exists()
        )
        query = query.filter(~applications)

        # Search by title, company, description or location.
        if search:
            term = f"%{search.strip()}%"
            query = query.filter(
                (Job.title.ilike(term))
                | (Job.company.ilike(term))
                | (Job.description.ilike(term))
                | (Job.location.ilike(term))
            )

        # Employment type filter.
        if employment_type:
            query = query.filter(
                Job.employment_type == employment_type
            )

        # Work mode filter.
        if work_mode:
            query = query.filter(
                Job.work_mode == work_mode
            )

        # Experience level filter.
        if experience_level:
            query = query.filter(
                Job.experience_level.ilike(experience_level.strip())
            )

        # Location filter.
        if location:
            query = query.filter(
                Job.location.ilike(f"%{location.strip()}%")
            )

        return (
            query
            .order_by(Job.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )


    def get_published_job_by_id(self, job_id: int):
        return (
            self.db.query(Job)
            .filter(
                Job.id == job_id,
                Job.deleted_at.is_(None),
                Job.publication_status == PublicationStatus.PUBLISHED,
            )
            .first()
        )

    def update_publication_status(
        self,
        job_id: int,
        user_id: int,
        publication_status: PublicationStatus,
    ):
        job = self.get_by_id_for_user(job_id, user_id)

        if job is None:
            return None

        job.publication_status = publication_status

        self.db.commit()
        self.db.refresh(job)

        return job

    def soft_delete(self, job: Job):
        if job.deleted_at is not None:
            return True

        job.deleted_at = datetime.now(timezone.utc)
        job.hiring_status = HiringStatus.CLOSED
        job.publication_status = PublicationStatus.DRAFT
        self.db.commit()
        self.db.refresh(job)

        return True

    def update(
        self,
        job_id: int,
        title: str | None = None,
        company: str | None = None,
        description: str | None = None,
        location: str | None = None,
        url: str | None = None,
        employment_type=None,
        work_mode=None,
        experience_level: str | None = None,
        application_deadline=None,
        hiring_status=None,
    ):
        job = self.get_by_id(job_id)

        if job is None:
            return None

        if title is not None:
            job.title = title

        if company is not None:
            job.company = company

        if description is not None:
            job.description = description

        if location is not None:
            job.location = location

        if url is not None:
            job.url = url

        if employment_type is not None:
            job.employment_type = employment_type

        if work_mode is not None:
            job.work_mode = work_mode

        if experience_level is not None:
            job.experience_level = experience_level

        if application_deadline is not None:
            job.application_deadline = application_deadline

        if hiring_status is not None:
            job.hiring_status = hiring_status

        self.db.commit()
        self.db.refresh(job)

        return job
