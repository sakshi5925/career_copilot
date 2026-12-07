
from sqlalchemy.orm import Session

from app.applications.assessment_model import Assessment
from app.applications.model import Application

class AssessmentRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, assessment: Assessment):
        try:
            self.db.add(assessment)
            self.db.commit()
            self.db.refresh(assessment)
            return assessment
        except Exception:
            self.db.rollback()
            raise

    def get_by_id(self, assessment_id: int):
        return (
            self.db.query(Assessment)
            .filter(Assessment.id == assessment_id)
            .first()
        )

    def get_by_application_id(self, application_id: int):
        return (
            self.db.query(Assessment)
            .filter(Assessment.application_id == application_id)
            .order_by(Assessment.assigned_at.desc())
            .all()
        )

    def get_by_id_and_recruiter(
        self,
        assessment_id: int,
        recruiter_id: int
    ):
        return (
            self.db.query(Assessment)
            .filter(
                Assessment.id == assessment_id,
                Assessment.recruiter_id == recruiter_id
            )
            .first()
        )

    def update(self, assessment: Assessment):
        try:
            self.db.commit()
            self.db.refresh(assessment)
            return assessment
        except Exception:
            self.db.rollback()
            raise

    def delete(self, assessment: Assessment):
        try:
            self.db.delete(assessment)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise


    def get_by_id_and_candidate(
        self,
        assessment_id: int,
        candidate_id: int
    ):
        return (
            self.db.query(Assessment)
            .join(Application, Application.id == Assessment.application_id)
            .filter(
                Assessment.id == assessment_id,
                Application.user_id == candidate_id
            )
            .first()
        )

    def get_all_by_candidate(self, candidate_id: int):
        return (
            self.db.query(Assessment)
            .join(Application, Application.id == Assessment.application_id)
            .filter(Application.user_id == candidate_id)
            .order_by(Assessment.assigned_at.desc())
            .all()
        )


    def get_candidate_assessments(self, candidate_id: int):
        return self.assessment_repository.get_all_by_candidate(
            candidate_id=candidate_id
        )


    def get_candidate_assessment_details(
        self,
        assessment_id: int,
        candidate_id: int
    ):
        assessment = self.assessment_repository.get_by_id_and_candidate(
            assessment_id=assessment_id,
            candidate_id=candidate_id
        )

        if assessment is None:
            raise ValueError("Assessment not found")

        return assessment
