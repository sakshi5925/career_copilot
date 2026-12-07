from app.file_parser.service import FileParser

parser = FileParser()

try:
    text = parser.parse("test_resume.pdf")
except Exception as error:
    raise SystemExit(
        f"Resume parsing failed (error_type={type(error).__name__})."
    ) from None

print("Resume parsing completed. Extracted character count:", len(text))