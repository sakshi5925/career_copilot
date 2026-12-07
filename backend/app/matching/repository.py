from sqlalchemy.orm import Session, joinedload
from app.matching.model import JobMatch
from app.resume.models import Resume
from datetime import date
from app.job.model import Job, HiringStatus, PublicationStatus
from app.saved_jobs.model import SavedJob
from app.applications.model import Application
from sqlalchemy import exists

class JobMatchRepository:

    def __init__(self, db: Session):
        self.db = db

    # --------------------------------------------------
    # CREATE SINGLE MATCH
    # --------------------------------------------------

    def create(self, match: JobMatch):
        try:
            self.db.add(match)
            self.db.commit()
            self.db.refresh(match)
            return match
        except Exception:
            self.db.rollback()
            raise

    # --------------------------------------------------
    # CREATE MULTIPLE MATCHES IN ONE COMMIT
    # --------------------------------------------------

    def create_many(self, matches: list[JobMatch]):
        if not matches:
            return []

        try:
            self.db.add_all(matches)
            self.db.flush()

            self.db.commit()

            return matches

        except Exception:
            self.db.rollback()
            raise

    # --------------------------------------------------
    # GET LATEST MATCH BY RESUME AND JOB
    # --------------------------------------------------

    def get_latest_by_resume_and_job(
        self,
        resume_id: int,
        job_id: int
    ):
        return (
            self.db.query(JobMatch)
            .filter(
                JobMatch.resume_id == resume_id,
                JobMatch.job_id == job_id
            )
            .order_by(JobMatch.created_at.desc())
            .first()
        )

    # --------------------------------------------------
    # GET ALL MATCHES BY RESUME AND JOB
    # --------------------------------------------------

    def get_all_by_resume_and_job(
        self,
        resume_id: int,
        job_id: int
    ):
        return (
            self.db.query(JobMatch)
            .filter(
                JobMatch.resume_id == resume_id,
                JobMatch.job_id == job_id
            )
            .order_by(JobMatch.created_at.desc())
            .all()
        )

    # --------------------------------------------------
    # GET MATCH BY RESUME VERSION AND JOB
    # --------------------------------------------------

    def get_by_version_and_job(
        self,
        resume_version_id: int,
        job_id: int
    ):
        return (
            self.db.query(JobMatch)
            .filter(
                JobMatch.resume_version_id == resume_version_id,
                JobMatch.job_id == job_id
            )
            .first()
        )

    # --------------------------------------------------
    # GET MATCHES FOR MULTIPLE RESUME VERSIONS
    # --------------------------------------------------

    def get_by_versions_and_job(
        self,
        resume_version_ids: list[int],
        job_id: int
    ):
        if not resume_version_ids:
            return {}

        matches = (
            self.db.query(JobMatch)
            .filter(
                JobMatch.resume_version_id.in_(resume_version_ids),
                JobMatch.job_id == job_id
            )
            .all()
        )

        return {
            match.resume_version_id: match
            for match in matches
        }

    # --------------------------------------------------
    # GET ALL MATCHES FOR A USER AND JOB
    # --------------------------------------------------

    def get_all_by_user_and_job(
        self,
        user_id: int,
        job_id: int
    ):
        return (
            self.db.query(JobMatch)
            .join(Resume, Resume.id == JobMatch.resume_id)
            .options(joinedload(JobMatch.resume))
            .filter(
                Resume.user_id == user_id,
                JobMatch.job_id == job_id
            )
            .order_by(JobMatch.created_at.desc())
            .all()
        )


    # --------------------------------------------------
    # GET MATCHING HISTORY WITH PAGINATION
    # --------------------------------------------------

    def get_all_by_user_id(
        self,
        user_id: int,
        skip: int = 0,
        limit: int = 20
    ):
        return (
            self.db.query(JobMatch)
            .join(Resume, Resume.id == JobMatch.resume_id)
            .options(joinedload(JobMatch.resume))
            .filter(Resume.user_id == user_id)
            .order_by(JobMatch.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    
    def save_matches(
        self,
        new_matches: list[JobMatch],
        updated_matches: list[JobMatch]
    ):
        if not new_matches and not updated_matches:
            return []

        try:
            # Add newly created records
            if new_matches:
                self.db.add_all(new_matches)

            # Attach/update existing records
            if updated_matches:
                self.db.add_all(updated_matches)

            # Execute SQL and commit everything together
            self.db.flush()
            self.db.commit()

            return new_matches

        except Exception:
            self.db.rollback()
            raise


    def get_recommendation_candidates(
        self,
        user_id: int,
        resume_version_ids: list[int],
    ):
        if not resume_version_ids:
            return []

        saved_job_exists = exists().where(
            SavedJob.user_id == user_id,
            SavedJob.job_id == Job.id
        )

        application_exists = exists().where(
            Application.user_id == user_id,
            Application.job_id == Job.id
        )

        return (
            self.db.query(JobMatch, Job)
            .join(Resume, Resume.id == JobMatch.resume_id)
            .join(Job, Job.id == JobMatch.job_id)
            .filter(
                Resume.user_id == user_id,
                JobMatch.resume_version_id.in_(resume_version_ids),

                Job.deleted_at.is_(None),
                Job.publication_status == PublicationStatus.PUBLISHED,
                Job.hiring_status == HiringStatus.OPEN,

                (
                    Job.application_deadline.is_(None)
                    | (Job.application_deadline >= date.today())
                ),

                ~saved_job_exists,
                ~application_exists,
            )
            .order_by(
                JobMatch.match_score.desc(),
                JobMatch.created_at.desc()
            )
            .all()
        )