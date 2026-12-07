import io
import json
import os
import runpy
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-only-secret-key-with-at-least-32-bytes-123"
os.environ["GROQ_API_KEY"] = "test-only-groq-key"

from app.ai.exceptions import AIServiceError
from app.ai.service import AIService
from app.matching.service import MatchingService
from app.matching.tasks import run_recommendation_refresh
from app.resume.chunk_service import ResumeChunkService
from app.resume.service import ResumeService


class SensitiveLoggingRedactionTests(unittest.TestCase):
    def _ai_service(self, content):
        create = Mock(
            return_value=SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(content=content)
                    )
                ]
            )
        )
        service = AIService.__new__(AIService)
        service.client = SimpleNamespace(
            chat=SimpleNamespace(
                completions=SimpleNamespace(create=create)
            )
        )
        return service, create

    def _run_script(self, filename):
        output = io.StringIO()
        script_path = Path(__file__).with_name(filename)
        with redirect_stdout(output):
            runpy.run_path(str(script_path), run_name="__main__")
        return output.getvalue()

    def test_ai_analysis_logs_status_without_prompt_or_response(self):
        prompt_secret = "PRIVATE_RESUME_PROMPT_817"
        response_secret = "PRIVATE_ANALYSIS_RESPONSE_294"
        response = json.dumps({
            "score": 82,
            "strengths": [response_secret],
            "weaknesses": [],
            "missing_skills": [],
            "recommendations": []
        })
        service, _ = self._ai_service(response)

        with self.assertLogs("app.ai.service", level="INFO") as captured:
            service.analyze_resume(prompt_secret)

        output = "\n".join(captured.output)
        self.assertIn("AI resume analysis completed", output)
        self.assertNotIn(prompt_secret, output)
        self.assertNotIn(response_secret, output)

    def test_ai_failure_logs_error_category_without_exception_message(self):
        exception_secret = "PRIVATE_PROVIDER_ERROR_517"
        service, create = self._ai_service("")
        create.side_effect = RuntimeError(exception_secret)

        with self.assertLogs("app.ai.service", level="WARNING") as captured:
            with self.assertRaises(AIServiceError):
                service.analyze_resume("PRIVATE_RESUME_PROMPT_981")

        output = "\n".join(captured.output)
        self.assertIn("error_type=RuntimeError", output)
        self.assertNotIn(exception_secret, output)
        self.assertNotIn("PRIVATE_RESUME_PROMPT_981", output)

    def test_resume_question_logs_only_ids_and_chunk_count(self):
        question_secret = "PRIVATE_QUESTION_654"
        chunk_secret = "PRIVATE_RESUME_CHUNK_379"
        answer_secret = "PRIVATE_AI_ANSWER_268"
        version_repository = Mock()
        version_repository.get_by_id_for_user.return_value = object()
        embedding_service = Mock()
        embedding_service.generate_embedding.return_value = [0.1]
        chunk_repository = Mock()
        chunk_repository.search_similar.return_value = [
            SimpleNamespace(
                content=chunk_secret,
                chunk_index=3,
                chunk_metadata={"text": "PRIVATE_METADATA_735"}
            )
        ]
        ai_service = Mock()
        ai_service.generate_resume_answer.return_value = answer_secret
        service = ResumeChunkService(
            chunk_repository=chunk_repository,
            version_repository=version_repository,
            embedding_service=embedding_service,
            ai_service=ai_service
        )

        with self.assertLogs("app.resume.chunk_service", level="INFO") as captured:
            result = service.answer_question(
                resume_version_id=42,
                user_id=17,
                question=question_secret
            )

        output = "\n".join(captured.output)
        self.assertEqual(result["answer"], answer_secret)
        self.assertIn("user_id=17", output)
        self.assertIn("resume_version_id=42", output)
        self.assertIn("chunk_count=1", output)
        for secret in (
            question_secret,
            chunk_secret,
            answer_secret,
            "PRIVATE_METADATA_735"
        ):
            self.assertNotIn(secret, output)

    def test_resume_upload_logs_metadata_not_extracted_text(self):
        resume_secret = "PRIVATE_EXTRACTED_RESUME_142"
        repository = Mock()
        repository.get_all_by_user.return_value = []
        repository.create.return_value = SimpleNamespace(
            id=28,
            resume_version_id=None
        )
        version_repository = Mock()

        def create_version(version):
            version.id = 39
            return version

        version_repository.create.side_effect = create_version
        chunk_service = Mock()
        chunk_service.create_chunks_for_version.return_value = [object(), object()]
        file_parser = Mock()
        file_parser.parse.return_value = resume_secret
        service = ResumeService(
            repository=repository,
            ai_service=Mock(),
            analysis_repository=Mock(),
            file_parser=file_parser,
            version_repository=version_repository,
            chunk_service=chunk_service
        )

        with self.assertLogs("app.resume.service", level="INFO") as captured:
            service.upload_resume(
                user_id=11,
                filename="resume.pdf",
                file_path="unused.pdf"
            )

        output = "\n".join(captured.output)
        self.assertIn("user_id=11", output)
        self.assertIn("resume_id=28", output)
        self.assertIn("resume_version_id=39", output)
        self.assertIn("chunk_count=2", output)
        self.assertNotIn(resume_secret, output)

    def test_matching_failure_logs_category_and_preserves_summary(self):
        error_secret = "PRIVATE_MATCH_EXCEPTION_603"
        job_repository = Mock()
        job_repository.get_published_jobs.return_value = [
            SimpleNamespace(id=51)
        ]
        service = MatchingService(
            version_repository=Mock(),
            job_repository=job_repository,
            match_repository=Mock(),
            ai_service=Mock()
        )
        service.match_resume_to_job = Mock(
            side_effect=RuntimeError(error_secret)
        )

        with self.assertLogs("app.matching.service", level="ERROR") as captured:
            result = service.refresh_recommendations(user_id=23)

        output = "\n".join(captured.output)
        self.assertEqual(result["failed_jobs"], 1)
        self.assertIn("job_id=51", output)
        self.assertIn("user_id=23", output)
        self.assertIn("error_type=RuntimeError", output)
        self.assertNotIn(error_secret, output)

    def test_refresh_task_marks_failure_without_logging_exception_text(self):
        error_secret = "PRIVATE_REFRESH_EXCEPTION_819"
        db = Mock()
        task_repository = Mock()
        matching_service = Mock()
        matching_service.refresh_recommendations.side_effect = RuntimeError(
            error_secret
        )

        with patch("app.matching.tasks.SessionLocal", return_value=db), \
                patch(
                    "app.matching.tasks.RecommendationRefreshTaskRepository",
                    return_value=task_repository
                ), \
                patch(
                    "app.matching.tasks.MatchingService",
                    return_value=matching_service
                ), \
                patch("app.matching.tasks.ResumeVersionRepository"), \
                patch("app.matching.tasks.JobRepository"), \
                patch("app.matching.tasks.JobMatchRepository"), \
                patch("app.matching.tasks.AIService"):
            with self.assertLogs(
                "app.matching.tasks",
                level="ERROR"
            ) as captured:
                run_recommendation_refresh(user_id=31, task_id=47)

        output = "\n".join(captured.output)
        statuses = [
            call.kwargs["status"]
            for call in task_repository.update_status.call_args_list
        ]
        self.assertEqual(statuses, ["PROCESSING", "FAILED"])
        self.assertIn("user_id=31", output)
        self.assertIn("task_id=47", output)
        self.assertIn("error_type=RuntimeError", output)
        self.assertNotIn(error_secret, output)
        db.close.assert_called_once()

    def test_password_script_does_not_print_password_or_hash(self):
        output = self._run_script("test_password.py")

        self.assertIn("Correct password verified: True", output)
        self.assertIn("Incorrect password rejected: True", output)
        self.assertNotIn("hello123", output)
        self.assertNotIn("$2", output)

    def test_parser_script_does_not_print_extracted_content(self):
        content_secret = "PRIVATE_PARSED_RESUME_467"
        with patch(
            "app.file_parser.service.FileParser.parse",
            return_value=content_secret
        ):
            output = self._run_script("test_parser.py")

        self.assertIn("Extracted character count:", output)
        self.assertNotIn(content_secret, output)

    def test_parser_script_sanitizes_failure_traceback(self):
        error_secret = "PRIVATE_PARSER_EXCEPTION_340"
        with patch(
            "app.file_parser.service.FileParser.parse",
            side_effect=RuntimeError(error_secret)
        ):
            with self.assertRaises(SystemExit) as captured:
                self._run_script("test_parser.py")

        self.assertIn("error_type=RuntimeError", str(captured.exception))
        self.assertNotIn(error_secret, str(captured.exception))

    def test_ai_script_does_not_print_analysis_content(self):
        response_secret = "PRIVATE_SCRIPT_ANALYSIS_238"
        fake_service = Mock()
        fake_service.analyze_resume.return_value = SimpleNamespace(
            strengths=[response_secret]
        )
        with patch(
            "app.ai.service.AIService",
            return_value=fake_service
        ):
            output = self._run_script("test_ai.py")

        self.assertIn("Resume analysis completed", output)
        self.assertNotIn(response_secret, output)

    def test_ai_script_sanitizes_failure_traceback(self):
        error_secret = "PRIVATE_AI_SCRIPT_EXCEPTION_692"
        fake_service = Mock()
        fake_service.analyze_resume.side_effect = RuntimeError(error_secret)

        with patch(
            "app.ai.service.AIService",
            return_value=fake_service
        ):
            with self.assertRaises(SystemExit) as captured:
                self._run_script("test_ai.py")

        self.assertIn("error_type=RuntimeError", str(captured.exception))
        self.assertNotIn(error_secret, str(captured.exception))

    def test_resume_service_script_does_not_print_analysis_content(self):
        analysis_secret = "PRIVATE_SCRIPT_RECOMMENDATION_419"
        fake_result = SimpleNamespace(
            id=71,
            resume_id=72,
            score=100,
            strengths=[analysis_secret],
            weaknesses=[analysis_secret],
            missing_skills=[analysis_secret],
            recommendations=[analysis_secret]
        )
        fake_service = Mock()
        fake_service.analyze_resume.return_value = fake_result

        with patch("app.db.database.SessionLocal", return_value=Mock()), \
                patch("app.resume.repository.ResumeRepository"), \
                patch("app.ai.service.AIService"), \
                patch("app.resume_analysis.repository.ResumeAnalysisRepository"), \
                patch(
                    "app.resume.service.ResumeService",
                    return_value=fake_service
                ):
            output = self._run_script("test_resume_service.py")

        self.assertIn("analysis_id=71", output)
        self.assertIn("resume_id=72", output)
        self.assertNotIn(analysis_secret, output)

    def test_resume_service_script_sanitizes_failure_traceback(self):
        error_secret = "PRIVATE_RESUME_SCRIPT_EXCEPTION_573"
        fake_service = Mock()
        fake_service.analyze_resume.side_effect = RuntimeError(error_secret)

        with patch("app.db.database.SessionLocal", return_value=Mock()), \
                patch("app.resume.repository.ResumeRepository"), \
                patch("app.ai.service.AIService"), \
                patch("app.resume_analysis.repository.ResumeAnalysisRepository"), \
                patch(
                    "app.resume.service.ResumeService",
                    return_value=fake_service
                ):
            with self.assertRaises(SystemExit) as captured:
                self._run_script("test_resume_service.py")

        self.assertIn("error_type=RuntimeError", str(captured.exception))
        self.assertNotIn(error_secret, str(captured.exception))

    def test_groq_script_reports_success_without_ai_response(self):
        response_secret = "PRIVATE_GROQ_RESPONSE_385"
        client = Mock()
        client.chat.completions.create.return_value = SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(content=response_secret)
                )
            ]
        )

        with patch.dict(os.environ, {"GROQ_API_KEY": "test-key"}), \
                patch("groq.Groq", return_value=client):
            output = self._run_script("test_groq.py")

        self.assertIn("Groq request succeeded", output)
        self.assertNotIn(response_secret, output)

    def test_groq_script_reports_error_category_without_details(self):
        error_secret = "PRIVATE_GROQ_ERROR_604"
        client = Mock()
        client.chat.completions.create.side_effect = RuntimeError(error_secret)

        with patch.dict(os.environ, {"GROQ_API_KEY": "test-key"}), \
                patch("groq.Groq", return_value=client):
            output = self._run_script("test_groq.py")

        self.assertIn("error_type=RuntimeError", output)
        self.assertNotIn(error_secret, output)

    def test_db_script_reports_error_category_without_exception_details(self):
        error_secret = "PRIVATE_DATABASE_ERROR_931"
        engine = Mock()
        engine.connect.side_effect = RuntimeError(error_secret)

        with patch("app.db.database.engine", engine):
            output = self._run_script("test_db.py")

        self.assertIn("error_type=RuntimeError", output)
        self.assertNotIn(error_secret, output)


if __name__ == "__main__":
    unittest.main()
