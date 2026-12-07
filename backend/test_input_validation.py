import os
import unittest
from types import SimpleNamespace
from unittest.mock import Mock

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault(
    "JWT_SECRET_KEY",
    "test-only-input-validation-secret-32-bytes-minimum"
)

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.auth.dependencies import get_current_user
from app.auth.schemas import RegisterRequest
from app.conversations.dependencies import get_conversation_service
from app.conversations.repository import ConversationRepository
from app.conversations.router import router as conversations_router
from app.conversations.schemas import ConversationCreate, MessageCreate
from app.conversations.service import ConversationService
from app.job.schemas import JobCreateRequest, JobUpdateRequest
from app.resume.dependencies import get_resume_chunk_service
from app.resume.router import router as resume_router


class InputValidationTest(unittest.TestCase):
    def test_registration_field_length_boundaries(self):
        for name_length in (254, 255):
            with self.subTest(name_length=name_length):
                RegisterRequest(
                    name="n" * name_length,
                    email="e" * 254,
                    password="p" * 72
                )

        with self.assertRaises(ValidationError):
            RegisterRequest(
                name="n" * 256,
                email="e" * 254,
                password="p" * 72
            )

        for email_length in (253, 254):
            with self.subTest(email_length=email_length):
                RegisterRequest(
                    name="Candidate",
                    email="e" * email_length,
                    password="p" * 72
                )

        with self.assertRaises(ValidationError):
            RegisterRequest(
                name="Candidate",
                email="e" * 255,
                password="p" * 72
            )

        for password in ("p" * 71, "p" * 72, "é" * 36):
            with self.subTest(password_length=len(password)):
                RegisterRequest(
                    name="Candidate",
                    email="candidate@example.test",
                    password=password
                )

        for password in ("p" * 73, "é" * 37):
            with self.subTest(password_length=len(password)):
                with self.assertRaises(ValidationError):
                    RegisterRequest(
                        name="Candidate",
                        email="candidate@example.test",
                        password=password
                    )

    def test_conversation_title_length_boundaries(self):
        self.assertEqual(len(ConversationCreate(title="t" * 199).title), 199)
        self.assertEqual(len(ConversationCreate(title="t" * 200).title), 200)

        with self.assertRaises(ValidationError):
            ConversationCreate(title="t" * 201)

        self.assertEqual(
            ConversationCreate().title,
            "New conversation"
        )

    def test_message_length_and_blank_validation(self):
        for length in (7999, 8000):
            with self.subTest(length=length):
                self.assertEqual(
                    len(MessageCreate(content="m" * length).content),
                    length
                )

        with self.assertRaises(ValidationError):
            MessageCreate(content="m" * 8001)

        for content in ("", " ", "\t\n  "):
            with self.subTest(content=repr(content)):
                with self.assertRaises(ValidationError):
                    MessageCreate(content=content)

    def test_job_description_length_boundaries_on_create_and_update(self):
        for length in (49999, 50000):
            with self.subTest(length=length):
                description = "d" * length
                JobCreateRequest(
                    title="Engineer",
                    company="Example",
                    description=description
                )
                JobUpdateRequest(description=description)

        with self.assertRaises(ValidationError):
            JobCreateRequest(
                title="Engineer",
                company="Example",
                description="d" * 50001
            )

        with self.assertRaises(ValidationError):
            JobUpdateRequest(description="d" * 50001)

        self.assertIsNone(JobUpdateRequest().description)

    def test_conversation_listing_paginates_without_changing_list_response(self):
        service = Mock()
        service.get_user_conversations.return_value = []
        app = FastAPI()
        app.include_router(conversations_router)
        app.dependency_overrides[get_current_user] = (
            lambda: SimpleNamespace(id=13)
        )
        app.dependency_overrides[get_conversation_service] = (
            lambda: service
        )
        client = TestClient(app)

        response = client.get("/conversations/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])
        service.get_user_conversations.assert_called_once_with(
            13,
            skip=0,
            limit=50
        )

        service.reset_mock()
        response = client.get(
            "/conversations/",
            params={"skip": 25, "limit": 100}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])
        service.get_user_conversations.assert_called_once_with(
            13,
            skip=25,
            limit=100
        )

        for params in (
            {"skip": -1},
            {"limit": 0},
            {"limit": 101}
        ):
            with self.subTest(params=params):
                service.reset_mock()
                response = client.get("/conversations/", params=params)
                self.assertEqual(response.status_code, 422)
                service.get_user_conversations.assert_not_called()

    def test_conversation_service_passes_pagination_to_repository(self):
        repository = Mock()
        service = ConversationService(
            conversation_repository=repository,
            message_repository=Mock(),
            version_repository=Mock(),
            resume_chunk_service=Mock()
        )

        service.get_user_conversations(7, skip=50, limit=80)

        repository.get_all_by_user_id.assert_called_once_with(
            7,
            skip=50,
            limit=80
        )

    def test_conversation_repository_applies_offset_and_limit(self):
        db = Mock()
        query = Mock()
        query.filter.return_value = query
        query.order_by.return_value = query
        query.offset.return_value = query
        query.limit.return_value = query
        query.all.return_value = []
        db.query.return_value = query
        repository = ConversationRepository(db)

        self.assertEqual(
            repository.get_all_by_user_id(9, skip=30, limit=75),
            []
        )

        query.offset.assert_called_once_with(30)
        query.limit.assert_called_once_with(75)
        query.all.assert_called_once_with()

    def test_conversation_ownership_check_remains_enforced(self):
        repository = Mock()
        repository.get_by_id.return_value = SimpleNamespace(user_id=8)
        service = ConversationService(
            conversation_repository=repository,
            message_repository=Mock(),
            version_repository=Mock(),
            resume_chunk_service=Mock()
        )

        with self.assertRaisesRegex(ValueError, "Conversation not found"):
            service.get_conversation_messages(
                conversation_id=5,
                user_id=7
            )

    def test_resume_search_and_ask_query_and_limit_boundaries(self):
        chunk_service = Mock()
        chunk_service.search_similar_chunks.return_value = []
        chunk_service.answer_question.return_value = {"answer": "ok"}
        app = FastAPI()
        app.include_router(resume_router)
        app.dependency_overrides[get_current_user] = (
            lambda: SimpleNamespace(id=4)
        )
        app.dependency_overrides[get_resume_chunk_service] = (
            lambda: chunk_service
        )
        client = TestClient(app)

        for endpoint in ("search", "ask"):
            for query_length in (1999, 2000):
                with self.subTest(endpoint=endpoint, query_length=query_length):
                    response = client.get(
                        f"/resumes/versions/2/{endpoint}",
                        params={"query": "q" * query_length}
                    )
                    self.assertEqual(response.status_code, 200)

            response = client.get(
                f"/resumes/versions/2/{endpoint}",
                params={"query": "q" * 2001}
            )
            self.assertEqual(response.status_code, 422)

            for limit in (1, 20):
                with self.subTest(endpoint=endpoint, limit=limit):
                    response = client.get(
                        f"/resumes/versions/2/{endpoint}",
                        params={"query": "query", "limit": limit}
                    )
                    self.assertEqual(response.status_code, 200)

            for limit in (0, 21):
                with self.subTest(endpoint=endpoint, limit=limit):
                    response = client.get(
                        f"/resumes/versions/2/{endpoint}",
                        params={"query": "query", "limit": limit}
                    )
                    self.assertEqual(response.status_code, 422)

        chunk_service.search_similar_chunks.assert_any_call(
            resume_version_id=2,
            user_id=4,
            query="query",
            limit=1
        )


if __name__ == "__main__":
    unittest.main()
