from datetime import datetime

from pydantic import BaseModel

class ResumeAnalysisResponse(BaseModel):
    id: int
    resume_id: int
    resume_version_id: int | None = None
    score: int

    strengths: list[str]
    weaknesses: list[str]
    missing_skills: list[str]
    recommendations: list[str]

    created_at: datetime

    model_config = {
        "from_attributes": True
    }

    