
from sqlalchemy.orm import Session

from app.saved_jobs.model import SavedJob


class SavedJobRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, saved_job: SavedJob):
        self.db.add(saved_job)
        self.db.commit()
        self.db.refresh(saved_job)
        return saved_job

    def get_by_user_and_job(self, user_id: int, job_id: int):
        return (
            self.db.query(SavedJob)
            .filter(
                SavedJob.user_id == user_id,
                SavedJob.job_id == job_id,
            )
            .first()
        )

    def get_all_by_user_id(self, user_id: int):
        return (
            self.db.query(SavedJob)
            .filter(SavedJob.user_id == user_id)
            .order_by(SavedJob.created_at.desc())
            .all()
        )

    def delete(self, saved_job: SavedJob):
        self.db.delete(saved_job)
        self.db.commit()

    def delete_by_user_and_job(self, user_id: int, job_id: int):
        saved_job = self.get_by_user_and_job(user_id, job_id)

        if saved_job:
            self.db.delete(saved_job)
            self.db.commit()

        return saved_job