from app.ai.service import AIService

resume_text = """
Sakshi Kumar
B.Tech Information Technology

Skills:
Python, FastAPI, PostgreSQL, React

Projects:
Built an AI Career Copilot using FastAPI and React.
"""

try:
    ai_service = AIService()
    result = ai_service.analyze_resume(resume_text)
except Exception as error:
    raise SystemExit(
        f"Resume analysis failed (error_type={type(error).__name__})."
    ) from None

print("Resume analysis completed. Result type:", type(result).__name__)