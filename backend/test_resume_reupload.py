import unittest
from types import SimpleNamespace
from unittest.mock import Mock

from app.resume.service import ResumeService


class ResumeReuploadTest(unittest.TestCase):
    def make_service(self, existing_resume):
        repository = Mock()
        repository.get_all_by_user.return_value = (
            [existing_resume] if existing_resume is not None else []
        )
        repository.update.side_effect = lambda resume_id, raw_text: (
            setattr(existing_resume, "raw_text", raw_text) or existing_resume
        )

        ai_service = Mock()
        analysis_repository = Mock()
        file_parser = Mock()
        file_parser.parse.return_value = "Updated resume text"
        version_repository = Mock()

        def create_version(version):
            version.id = 20
            return version

        version_repository.create.side_effect = create_version

        chunk_service = Mock()
        chunk_service.create_chunks_for_version.return_value = [object()]

        service = ResumeService(
            repository=repository,
            ai_service=ai_service,
            analysis_repository=analysis_repository,
            file_parser=file_parser,
            version_repository=version_repository,
            chunk_service=chunk_service
        )

        return service, repository, version_repository, chunk_service

    def test_same_filename_creates_new_version(self):
        latest_version = SimpleNamespace(
            id=10,
            version_number=2
        )
        resume = SimpleNamespace(
            id=7,
            filename="My Resume.pdf",
            raw_text="Old resume text",
            versions=[latest_version]
        )

        service, repository, version_repository, chunk_service = (
            self.make_service(resume)
        )

        result = service.upload_resume(
            user_id=3,
            filename="my resume.PDF",
            file_path="/tmp/resume.pdf"
        )

        repository.update.assert_called_once_with(
            resume_id=7,
            raw_text="Updated resume text"
        )
        created_version = version_repository.create.call_args.args[0]
        self.assertEqual(created_version.resume_id, 7)
        self.assertEqual(created_version.version_number, 3)
        self.assertEqual(created_version.raw_text, "Updated resume text")
        chunk_service.create_chunks_for_version.assert_called_once_with(
            resume_version_id=20,
            user_id=3
        )
        self.assertEqual(result.resume_version_id, 20)

    def test_empty_extracted_text_is_rejected(self):
        resume = SimpleNamespace(
            id=7,
            filename="My Resume.pdf",
            raw_text="Old resume text",
            versions=[]
        )
        service, repository, _, _ = self.make_service(resume)
        service.file_parser.parse.return_value = "   "

        with self.assertRaisesRegex(
            ValueError,
            "Could not extract text"
        ):
            service.upload_resume(
                user_id=3,
                filename="My Resume.pdf",
                file_path="/tmp/resume.pdf"
            )

        repository.update.assert_not_called()


if __name__ == "__main__":
    unittest.main()
