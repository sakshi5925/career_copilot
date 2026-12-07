
from sqlalchemy.orm import Session

from app.matching.task_model import RecommendationRefreshTask


class RecommendationRefreshTaskRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, user_id: int):
        task = RecommendationRefreshTask(
            user_id=user_id,
            status="PENDING"
        )

        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)

        return task

    def get_by_id(self, task_id, user_id: int):
        return (
            self.db.query(RecommendationRefreshTask)
            .filter(
                RecommendationRefreshTask.id == task_id,
                RecommendationRefreshTask.user_id == user_id
            )
            .first()
        )

    def update_status(
        self,
        task_id,
        status: str,
        total_jobs: int = None,
        processed_jobs: int = None,
        failed_jobs: int = None,
        completed_at=None
    ):
        task = (
            self.db.query(RecommendationRefreshTask)
            .filter(RecommendationRefreshTask.id == task_id)
            .first()
        )

        if not task:
            return None

        task.status = status

        if total_jobs is not None:
            task.total_jobs = total_jobs

        if processed_jobs is not None:
            task.processed_jobs = processed_jobs

        if failed_jobs is not None:
            task.failed_jobs = failed_jobs

        if completed_at is not None:
            task.completed_at = completed_at

        self.db.commit()
        self.db.refresh(task)

        return task
