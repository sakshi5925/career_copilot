import os
from io import BytesIO
from types import SimpleNamespace
import unittest
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault(
    "JWT_SECRET_KEY",
    "test-only-resume-upload-secret-32-bytes-minimum"
)

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import (
    DecodedStreamObject,
    DictionaryObject,
    NameObject,
)

from app.auth.dependencies import get_current_user
from app.file_parser.service import FileParser
from app.resume.dependencies import get_resume_service
from app.resume.router import (
    MAX_UPLOAD_SIZE_BYTES,
    router as resume_router,
)


def create_pdf_with_text() -> bytes:
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)

    font = writer._add_object(
        DictionaryObject({
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        })
    )
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({
            NameObject("/F1"): font,
        }),
    })

    content = DecodedStreamObject()
    content.set_data(
        b"BT /F1 12 Tf 72 720 Td (Resume upload test) Tj ET"
    )
    page[NameObject("/Contents")] = writer._add_object(content)

    output = BytesIO()
    writer.write(output)
    return output.getvalue()


class UploadService:
    def __init__(self):
        self.file_paths = []
        self.calls = 0

    def upload_resume(self, user_id: int, filename: str, file_path: str):
        self.calls += 1
        self.file_paths.append(file_path)
        text = FileParser().parse(file_path)
        if not text.strip():
            raise ValueError("Could not extract text from the resume.")

        return {
            "id": 12,
            "user_id": user_id,
            "filename": filename,
            "resume_version_id": 34,
        }


class ResumeUploadSecurityTest(unittest.TestCase):
    def setUp(self):
        self.service = UploadService()
        app = FastAPI()
        app.include_router(resume_router)
        app.dependency_overrides[get_current_user] = (
            lambda: SimpleNamespace(id=7)
        )
        app.dependency_overrides[get_resume_service] = lambda: self.service
        self.client = TestClient(app)

    def test_valid_pdf_upload(self):
        response = self.client.post(
            "/resumes/upload",
            files={
                "file": (
                    "resume.pdf",
                    create_pdf_with_text(),
                    "application/pdf",
                )
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["resume_version_id"], 34)
        self.assertEqual(self.service.calls, 1)
        self.assertFalse(os.path.exists(self.service.file_paths[0]))

    def test_valid_utf8_text_upload(self):
        response = self.client.post(
            "/resumes/upload",
            files={
                "file": (
                    "resume.txt",
                    b"Candidate resume text",
                    "text/plain",
                )
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.service.calls, 1)

    def test_empty_upload_is_rejected(self):
        response = self.client.post(
            "/resumes/upload",
            files={"file": ("resume.pdf", b"", "application/pdf")},
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("empty", response.json()["detail"].lower())
        self.assertEqual(self.service.calls, 0)

    def test_unsupported_docx_extension_is_rejected(self):
        response = self.client.post(
            "/resumes/upload",
            files={
                "file": (
                    "resume.docx",
                    b"PK\x03\x04not-a-supported-document",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                )
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("supported", response.json()["detail"].lower())
        self.assertEqual(self.service.calls, 0)

    def test_non_pdf_content_with_pdf_extension_is_rejected(self):
        response = self.client.post(
            "/resumes/upload",
            files={
                "file": (
                    "resume.pdf",
                    b"This is not a PDF document",
                    "application/pdf",
                )
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("PDF", response.json()["detail"])
        self.assertEqual(self.service.calls, 1)
        self.assertFalse(os.path.exists(self.service.file_paths[0]))

    def test_malformed_pdf_is_rejected(self):
        response = self.client.post(
            "/resumes/upload",
            files={
                "file": (
                    "resume.pdf",
                    b"%PDF-1.7\ntruncated document",
                    "application/pdf",
                )
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.service.calls, 1)
        self.assertFalse(os.path.exists(self.service.file_paths[0]))

    def test_file_over_limit_is_rejected_and_temp_file_removed(self):
        created_paths = []
        original_named_temporary_file = (
            __import__("tempfile").NamedTemporaryFile
        )

        def track_temporary_file(*args, **kwargs):
            temp_file = original_named_temporary_file(*args, **kwargs)
            created_paths.append(temp_file.name)
            return temp_file

        oversized_file = b"%PDF-" + (
            b"x" * MAX_UPLOAD_SIZE_BYTES
        )

        with patch(
            "app.resume.router.tempfile.NamedTemporaryFile",
            side_effect=track_temporary_file,
        ):
            response = self.client.post(
                "/resumes/upload",
                files={
                    "file": (
                        "resume.pdf",
                        oversized_file,
                        "application/pdf",
                    )
                },
            )

        self.assertEqual(response.status_code, 413)
        self.assertEqual(self.service.calls, 0)
        self.assertEqual(len(created_paths), 1)
        self.assertFalse(os.path.exists(created_paths[0]))


if __name__ == "__main__":
    unittest.main()
