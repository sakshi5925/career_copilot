
from sqlalchemy.orm import Session

from app.applications.interview_model import Interview
from app.applications.model import Application


class InterviewRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, interview: Interview):
        try:
            self.db.add(interview)
            self.db.commit()
            self.db.refresh(interview)
            return interview
        except Exception:
            self.db.rollback()
            raise

    def get_by_id(self, interview_id: int):
        return (
            self.db.query(Interview)
            .filter(Interview.id == interview_id)
            .first()
        )

    def get_by_application_id(self, application_id: int):
        return (
            self.db.query(Interview)
            .filter(Interview.application_id == application_id)
            .order_by(Interview.round_number.asc())
            .all()
        )

    def get_by_id_and_recruiter(
        self,
        interview_id: int,
        recruiter_id: int
    ):
        return (
            self.db.query(Interview)
            .filter(
                Interview.id == interview_id,
                Interview.recruiter_id == recruiter_id
            )
            .first()
        )

    def get_all_by_candidate(self, candidate_id: int):
        return (
            self.db.query(Interview)
            .join(
                Application,
                Application.id == Interview.application_id
            )
            .filter(Application.user_id == candidate_id)
            .order_by(Interview.scheduled_at.asc())
            .all()
        )

    def get_by_id_and_candidate(
        self,
        interview_id: int,
        candidate_id: int
    ):
        return (
            self.db.query(Interview)
            .join(
                Application,
                Application.id == Interview.application_id
            )
            .filter(
                Interview.id == interview_id,
                Application.user_id == candidate_id
            )
            .first()
        )

    def update(self, interview: Interview):
        try:
            self.db.commit()
            self.db.refresh(interview)
            return interview
        except Exception:
            self.db.rollback()
            raise

    def delete(self, interview: Interview):
        try:
            self.db.delete(interview)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
