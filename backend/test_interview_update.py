import os
import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = (
    "test-only-interview-update-secret-32-bytes-minimum"
)

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.applications.interview_model import InterviewMode, InterviewStatus
from app.applications.router import (
    get_application_service,
    router as applications_router,
)
from app.applications.schemas import InterviewUpdate
from app.applications.service import ApplicationService
from app.auth.dependencies import get_current_user
from app.auth.model import UserRole


class InterviewUpdateTest(unittest.TestCase):
    def setUp(self):
        self.old_scheduled_at = (
            datetime.now(timezone.utc) + timedelta(days=2)
        )
        self.interview = SimpleNamespace(
            id=9,
            application_id=101,
            recruiter_id=7,
            round_number=1,
            title="Technical interview",
            description=None,
            scheduled_at=self.old_scheduled_at,
            duration_minutes=60,
            mode=InterviewMode.ONLINE,
            meeting_link=None,
            location=None,
            interviewer_name=None,
            interviewer_email=None,
            status=InterviewStatus.SCHEDULED,
            feedback=None,
            score=None,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        self.interview_repository = Mock()
        self.interview_repository.get_by_id_and_recruiter.return_value = (
            self.interview
        )
        self.interview_repository.update.side_effect = lambda interview: interview
        self.event_repository = Mock()
        self.event_repository.create.side_effect = lambda event: event
        self.service = ApplicationService(
            application_repository=Mock(),
            job_repository=Mock(),
            version_repository=Mock(),
            matching_service=Mock(),
            saved_job_repository=Mock(),
            event_repository=self.event_repository,
            recruiter_note_repository=Mock(),
            assessment_repository=Mock(),
            interview_repository=self.interview_repository,
        )

    def test_reschedule_updates_time_and_records_event(self):
        new_scheduled_at = self.old_scheduled_at + timedelta(days=1)

        updated = self.service.update_interview(
            interview_id=9,
            recruiter_id=7,
            update_data=InterviewUpdate(scheduled_at=new_scheduled_at),
        )

        self.assertEqual(updated.scheduled_at, new_scheduled_at)
        self.interview_repository.update.assert_called_once_with(
            self.interview
        )
        self.event_repository.create.assert_called_once()
        event = self.event_repository.create.call_args.args[0]
        self.assertEqual(event.application_id, 101)
        self.assertEqual(event.actor_id, 7)
        self.assertEqual(event.actor_type, "recruiter")
        self.assertEqual(event.event_type, "interview_rescheduled")
        self.assertIn(str(self.old_scheduled_at), event.description)
        self.assertIn(str(new_scheduled_at), event.description)

    def test_non_schedule_update_succeeds_without_reschedule_event(self):
        updated = self.service.update_interview(
            interview_id=9,
            recruiter_id=7,
            update_data=InterviewUpdate(duration_minutes=90),
        )

        self.assertEqual(updated.duration_minutes, 90)
        self.assertEqual(updated.scheduled_at, self.old_scheduled_at)
        self.interview_repository.update.assert_called_once_with(
            self.interview
        )
        self.event_repository.create.assert_not_called()

    def test_unchanged_schedule_does_not_create_reschedule_event(self):
        updated = self.service.update_interview(
            interview_id=9,
            recruiter_id=7,
            update_data=InterviewUpdate(
                scheduled_at=self.old_scheduled_at
            ),
        )

        self.assertEqual(updated.scheduled_at, self.old_scheduled_at)
        self.interview_repository.update.assert_called_once_with(
            self.interview
        )
        self.event_repository.create.assert_not_called()

    def test_update_endpoint_returns_interview_response(self):
        app = FastAPI()
        app.include_router(applications_router)
        app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
            id=7,
            role=UserRole.RECRUITER,
        )
        app.dependency_overrides[get_application_service] = (
            lambda: self.service
        )
        client = TestClient(app)
        new_scheduled_at = self.old_scheduled_at + timedelta(days=1)

        response = client.patch(
            "/applications/interviews/9",
            json={"scheduled_at": new_scheduled_at.isoformat()},
        )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            response.json()["scheduled_at"],
            new_scheduled_at.isoformat().replace("+00:00", "Z"),
        )
        self.event_repository.create.assert_called_once()


if __name__ == "__main__":
    unittest.main()
