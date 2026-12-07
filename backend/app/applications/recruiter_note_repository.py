
from sqlalchemy.orm import Session
from app.applications.recruiter_note_model import RecruiterApplicationNote


class RecruiterApplicationNoteRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, note: RecruiterApplicationNote):
        try:
            self.db.add(note)
            self.db.commit()
            self.db.refresh(note)
            return note
        except Exception:
            self.db.rollback()
            raise

    def get_by_application_id(self, application_id: int):
        return (
            self.db.query(RecruiterApplicationNote)
            .filter(
                RecruiterApplicationNote.application_id == application_id
            )
            .order_by(RecruiterApplicationNote.created_at.desc())
            .all()
        )

    def get_by_id(self, note_id: int):
        return (
            self.db.query(RecruiterApplicationNote)
            .filter(RecruiterApplicationNote.id == note_id)
            .first()
        )

    def update(self, note: RecruiterApplicationNote):
        try:
            self.db.commit()
            self.db.refresh(note)
            return note
        except Exception:
            self.db.rollback()
            raise

    def delete(self, note: RecruiterApplicationNote):
        try:
            self.db.delete(note)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
