import os
import unittest
from datetime import date, datetime, timedelta, timezone

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session

from app.applications.assessment_model import Assessment
from app.applications.interview_model import Interview, InterviewMode
from app.applications.model import Application, ApplicationStatus
from app.auth.model import User, UserRole
from app.db.database import Base
from app.job.model import (
    HiringStatus,
    Job,
    PublicationStatus,
)
from app.job.repository import JobRepository
from app.job.service import JobService
from app.resume.models import Resume
from app.resume_analysis.model import ResumeAnalysis
from app.resume.version_model import ResumeVersion
from app.saved_jobs.model import SavedJob


class JobSoftDeleteTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")

        @event.listens_for(self.engine, "connect")
        def enable_foreign_keys(connection, _record):
            cursor = connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        Base.metadata.create_all(
            self.engine,
            tables=[
                User.__table__,
                Resume.__table__,
                ResumeVersion.__table__,
                ResumeAnalysis.__table__,
                Job.__table__,
                Application.__table__,
                Assessment.__table__,
                Interview.__table__,
                SavedJob.__table__,
            ],
        )
        with self.engine.begin() as connection:
            connection.exec_driver_sql(
                "CREATE TABLE job_matches ("
                "id INTEGER PRIMARY KEY, "
                "job_id INTEGER NOT NULL REFERENCES jobs(id)"
                ")"
            )

        self.session = Session(self.engine)
        self.owner = self._create_user("owner", UserRole.RECRUITER)
        self.other_recruiter = self._create_user(
            "other-recruiter",
            UserRole.RECRUITER,
        )
        self.applicant = self._create_user("applicant", UserRole.CANDIDATE)
        self.saved_user = self._create_user("saved-user", UserRole.CANDIDATE)
        self.discovery_user = self._create_user(
            "discovery-user",
            UserRole.CANDIDATE,
        )

        self.job = Job(
            user_id=self.owner.id,
            title="Backend Engineer",
            company="Example Co",
            description="Build backend services.",
            hiring_status=HiringStatus.OPEN,
            publication_status=PublicationStatus.PUBLISHED,
        )
        self.session.add(self.job)
        self.session.flush()

        self.application = Application(
            user_id=self.applicant.id,
            job_id=self.job.id,
            status=ApplicationStatus.APPLIED,
            notes="Historical candidate application",
        )
        self.session.add(self.application)
        self.session.flush()

        self.saved_job = SavedJob(
            user_id=self.saved_user.id,
            job_id=self.job.id,
        )
        self.assessment = Assessment(
            application_id=self.application.id,
            recruiter_id=self.owner.id,
            title="Technical assessment",
        )
        self.interview = Interview(
            application_id=self.application.id,
            recruiter_id=self.owner.id,
            round_number=1,
            title="Technical interview",
            scheduled_at=datetime.now(timezone.utc) + timedelta(days=1),
            mode=InterviewMode.ONLINE,
        )
        self.session.add_all(
            [
                self.application,
                self.saved_job,
                self.assessment,
                self.interview,
            ]
        )
        self.session.flush()
        self.session.execute(
            text(
                "INSERT INTO job_matches (id, job_id) "
                "VALUES (:id, :job_id)"
            ),
            {"id": 1, "job_id": self.job.id},
        )
        self.session.commit()

        self.repository = JobRepository(self.session)
        self.service = JobService(self.repository)

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def _create_user(self, suffix, role):
        user = User(
            name=suffix,
            email="{}@example.test".format(suffix),
            password_hash="test-hash",
            role=role,
        )
        self.session.add(user)
        self.session.flush()
        return user

    def _count_rows(self, table_name):
        return self.session.execute(
            text("SELECT COUNT(*) FROM {}".format(table_name))
        ).scalar_one()

    def test_soft_delete_preserves_matches_applications_and_saved_jobs(self):
        result = self.service.delete_job(self.job.id, self.owner.id)

        self.assertTrue(result)
        self.session.expire_all()
        deleted_job = self.session.get(Job, self.job.id)
        self.assertIsNotNone(deleted_job)
        self.assertIsNotNone(deleted_job.deleted_at)
        self.assertEqual(deleted_job.hiring_status, HiringStatus.CLOSED)
        self.assertEqual(
            deleted_job.publication_status,
            PublicationStatus.DRAFT,
        )
        self.assertEqual(self._count_rows("job_matches"), 1)
        self.assertEqual(self._count_rows("applications"), 1)
        self.assertEqual(self._count_rows("saved_jobs"), 1)
        self.assertEqual(self._count_rows("assessments"), 1)
        self.assertEqual(self._count_rows("interviews"), 1)

    def test_deleted_job_is_hidden_from_public_and_recruiter_active_lists(self):
        before = self.repository.get_published_jobs(
            user_id=self.discovery_user.id
        )
        self.assertEqual([job.id for job in before], [self.job.id])

        self.service.delete_job(self.job.id, self.owner.id)

        self.assertEqual(
            self.repository.get_published_jobs(
                user_id=self.discovery_user.id
            ),
            [],
        )
        self.assertIsNone(
            self.repository.get_published_job_by_id(self.job.id)
        )
        self.assertEqual(self.repository.get_all_by_user(self.owner.id), [])

    def test_other_recruiter_cannot_delete_job(self):
        with self.assertRaisesRegex(ValueError, "Job not found"):
            self.service.delete_job(self.job.id, self.other_recruiter.id)

        self.session.expire_all()
        job = self.session.get(Job, self.job.id)
        self.assertIsNone(job.deleted_at)
        self.assertEqual(job.hiring_status, HiringStatus.OPEN)

    def test_repeated_delete_is_idempotent(self):
        self.assertTrue(self.service.delete_job(self.job.id, self.owner.id))
        self.session.expire_all()
        deleted_at = self.session.get(Job, self.job.id).deleted_at

        self.assertTrue(self.service.delete_job(self.job.id, self.owner.id))

        self.session.expire_all()
        self.assertEqual(
            self.session.get(Job, self.job.id).deleted_at,
            deleted_at,
        )

    def test_deleted_job_cannot_be_published_or_updated(self):
        self.service.delete_job(self.job.id, self.owner.id)

        with self.assertRaisesRegex(ValueError, "Job not found"):
            self.service.publish_job(self.job.id, self.owner.id)
        with self.assertRaisesRegex(ValueError, "Job not found"):
            self.service.update_job(
                self.job.id,
                self.owner.id,
                title="Reopened job",
            )

    def test_existing_job_create_publish_update_and_unpublish_work(self):
        job = self.service.create_job(
            user_id=self.owner.id,
            title="Platform Engineer",
            company="Example Co",
            description="Maintain platform services.",
            application_deadline=date(2100, 1, 1),
        )
        self.assertEqual(job.publication_status, PublicationStatus.DRAFT)

        published = self.service.publish_job(job.id, self.owner.id)
        self.assertEqual(
            published.publication_status,
            PublicationStatus.PUBLISHED,
        )
        updated = self.service.update_job(
            job.id,
            self.owner.id,
            title="Senior Platform Engineer",
        )
        self.assertEqual(updated.title, "Senior Platform Engineer")

        unpublished = self.service.unpublish_job(job.id, self.owner.id)
        self.assertEqual(
            unpublished.publication_status,
            PublicationStatus.DRAFT,
        )


if __name__ == "__main__":
    unittest.main()
