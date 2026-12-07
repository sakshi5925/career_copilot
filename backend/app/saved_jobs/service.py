
from app.saved_jobs.model import SavedJob
from app.saved_jobs.repository import SavedJobRepository
from app.job.repository import JobRepository
from app.job.model import HiringStatus


class SavedJobService:
    def __init__(
        self,
        saved_job_repository: SavedJobRepository,
        job_repository: JobRepository,
    ):
        self.saved_job_repository = saved_job_repository
        self.job_repository = job_repository

    def save_job(self, user_id: int, job_id: int):
        job = self.job_repository.get_published_job_by_id(job_id)

        if job is None:
            raise ValueError("Published job not found")

        if job.hiring_status != HiringStatus.OPEN:
            raise ValueError("This job is not accepting applications")

        existing = self.saved_job_repository.get_by_user_and_job(
            user_id=user_id,
            job_id=job_id,
        )

        if existing is not None:
            raise ValueError("You have already saved this job")

        saved_job = SavedJob(
            user_id=user_id,
            job_id=job_id,
        )

        return self.saved_job_repository.create(saved_job)

    def get_saved_jobs(self, user_id: int):
        return self.saved_job_repository.get_all_by_user_id(user_id)

    def remove_saved_job(self, user_id: int, job_id: int):
        saved_job = self.saved_job_repository.get_by_user_and_job(
            user_id=user_id,
            job_id=job_id,
        )

        if saved_job is None:
            raise ValueError("Saved job not found")

        self.saved_job_repository.delete(saved_job)
