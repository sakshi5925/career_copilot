from sqlalchemy.orm import Session
from app.applications.model import Application
from app.job.model import Job
from app.auth.model import User
from app.resume.version_model import ResumeVersion

class ApplicationRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, application: Application):
        self.db.add(application)
        self.db.commit()
        self.db.refresh(application)
        return application

    def get_by_id(self, application_id: int):
        return (
            self.db.query(Application)
            .filter(Application.id == application_id)
            .first()
        )

    def get_all_by_user_id(self, user_id: int):
        return (
            self.db.query(Application)
            .filter(Application.user_id == user_id)
            .order_by(Application.created_at.desc())
            .all()
        )

    def update(self, application: Application):
        self.db.commit()
        self.db.refresh(application)
        return application

    def delete(self, application: Application):
        self.db.delete(application)
        self.db.commit()

    def get_by_user_and_job(self, user_id: int, job_id: int):
        return (
            self.db.query(Application)
            .filter(
                Application.user_id == user_id,
                Application.job_id == job_id
            )
            .first()
        )


    def get_all_by_job_owner(self, recruiter_id: int):
        return (
            self.db.query(Application)
            .join(Job, Job.id == Application.job_id)
            .filter(Job.user_id == recruiter_id)
            .order_by(Application.created_at.desc())
            .all()
        )


    def get_by_id_for_recruiter(
        self,
        application_id: int,
        recruiter_id: int
    ):
        return (
            self.db.query(Application)
            .join(Job, Job.id == Application.job_id)
            .filter(
                Application.id == application_id,
                Job.user_id == recruiter_id
            )
            .first()
        )


    def get_applications_by_job_and_owner(
        self,
        job_id: int,
        recruiter_id: int
    ):
        return (
            self.db.query(Application)
            .join(Job, Job.id == Application.job_id)
            .filter(
                Application.job_id == job_id,
                Job.user_id == recruiter_id
            )
            .order_by(Application.created_at.desc())
            .all()
        )


    def get_applications_with_candidate_by_job(
        self,
        job_id: int,
        recruiter_id: int
    ):
        return (
            self.db.query(Application, User, ResumeVersion)
            .join(Job, Job.id == Application.job_id)
            .join(User, User.id == Application.user_id)
            .outerjoin(
                ResumeVersion,
                ResumeVersion.id == Application.resume_version_id
            )
            .filter(
                Application.job_id == job_id,
                Job.user_id == recruiter_id
            )
            .order_by(Application.created_at.desc())
            .all()
        )

    def get_application_details_for_recruiter(
        self,
        application_id: int,
        recruiter_id: int
    ):
        return (
            self.db.query(Application, User, ResumeVersion)
            .join(Job, Job.id == Application.job_id)
            .join(User, User.id == Application.user_id)
            .outerjoin(
                ResumeVersion,
                ResumeVersion.id == Application.resume_version_id
            )
            .filter(
                Application.id == application_id,
                Job.user_id == recruiter_id
            )
            .first()
        )
        