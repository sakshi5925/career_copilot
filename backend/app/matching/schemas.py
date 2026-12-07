from datetime import date, datetime
from pydantic import BaseModel, Field


class JobMatchResult(BaseModel):
    match_score: float = Field(ge=0, le=100)

    matched_skills: list[str] = Field(default_factory=list)

    missing_skills: list[str] = Field(default_factory=list)

    strengths: list[str] = Field(default_factory=list)

    weaknesses: list[str] = Field(default_factory=list)

    recommendation: str


class JobMatchResponse(BaseModel):
    id: int
    resume_id: int
    resume_version_id: int | None = None
    resume_filename: str 
    job_id: int
    match_score: float
    matched_skills: list[str]
    missing_skills: list[str]
    strengths: list[str]
    weaknesses: list[str]
    recommendation: str
    created_at: datetime | None

    class Config:
        from_attributes = True

class ResumeMatchRankingResponse(BaseModel):
    job_id: int
    total_versions_compared: int
    best_match: JobMatchResponse
    all_matches: list[JobMatchResponse]


class MatchingHistoryResponse(BaseModel):
    total_matches: int
    matches: list[JobMatchResponse]

class JobMatchesResponse(BaseModel):
    job_id: int
    total_matches: int
    matches: list[JobMatchResponse]

class JobRecommendationResponse(BaseModel):
    job_id: int
    title: str
    company: str
    location: str | None
    description: str
    employment_type: str | None
    work_mode: str | None
    experience_level: str | None
    application_deadline: date | None

    match_id: int
    resume_version_id: int
    match_score: int

    matched_skills: list[str]
    missing_skills: list[str]
    strengths: list[str]
    weaknesses: list[str]
    recommendation: str

    matched_at: datetime


class JobRecommendationsResponse(BaseModel):
    total_recommendations: int
    recommendations: list[JobRecommendationResponse]