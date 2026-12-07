import logging

from app.resume.repository import ResumeRepository
from app.ai.service import AIService
from app.resume_analysis.repository import ResumeAnalysisRepository
from app.resume_analysis.model import ResumeAnalysis as ResumeAnalysisModel
from app.resume.version_model import ResumeVersion
from app.resume.version_repository import ResumeVersionRepository
from app.file_parser.service import FileParser
from app.resume.chunk_service import ResumeChunkService


logger = logging.getLogger(__name__)

    
class ResumeService:

    def __init__(self, repository: ResumeRepository, ai_service: AIService,analysis_repository: ResumeAnalysisRepository,file_parser: FileParser, version_repository: ResumeVersionRepository, chunk_service: ResumeChunkService):
        self.repository = repository
        self.ai_service = ai_service
        self.analysis_repository = analysis_repository
        self.file_parser = file_parser
        self.version_repository=version_repository
        self.chunk_service = chunk_service


    def analyze_resume(self, resume_id: int,user_id: int):
        
        resume = self.repository.get_by_id_for_user(
            resume_id,
            user_id
        )

        if resume is None:
            raise ValueError("Resume not found")

        latest_version = self.version_repository.get_latest_by_resume_id(
            resume.id
        )

        if latest_version is None:
            raise ValueError("Resume version not found")

        analysis = self.ai_service.analyze_resume(latest_version.raw_text)

        db_analysis = ResumeAnalysisModel(
            resume_id=resume.id,
            resume_version_id=latest_version.id,
            score=analysis.score,
            strengths=analysis.strengths,
            weaknesses=analysis.weaknesses,
            missing_skills=analysis.missing_skills,
            recommendations=analysis.recommendations
        )

        saved_analysis = self.analysis_repository.create(db_analysis)

        return saved_analysis


    def get_latest_analysis(self, resume_id: int,user_id:int):
        resume = self.repository.get_by_id_for_user(
            resume_id,
            user_id
        )


        if resume is None:
            raise ValueError("Resume not found")

        latest_version = self.version_repository.get_latest_by_resume_id(
            resume.id
        )

        if latest_version is None:
            raise ValueError("Resume version not found")

        analysis = self.analysis_repository.get_latest_by_resume_version_id(
            latest_version.id
        )

        if analysis is None:
            raise ValueError("Resume analysis not found for latest version")

        return analysis

    def get_all_analyses(self, resume_id: int, user_id: int):
        resume = self.repository.get_by_id_for_user(
            resume_id,
            user_id
        )

        if resume is None:
            raise ValueError("Resume not found")

        return self.analysis_repository.get_all_by_resume_id(resume_id)


    def upload_resume(
        self,
        user_id: int,
        filename: str,
        file_path: str
    ):
        # 1. Extract text before deciding whether this is a new or updated resume.
        text = self.file_parser.parse(file_path)

        if not text or not text.strip():
            raise ValueError("Could not extract text from the resume.")

        # 2. Check whether this user already uploaded a file with the same name.
        existing_resumes = self.repository.get_all_by_user(user_id)

        for existing_resume in existing_resumes:
            if existing_resume.filename.lower() == filename.lower():
                latest_version = max(
                    existing_resume.versions,
                    key=lambda v: v.version_number,
                    default=None
                )

                next_version_number = (
                    latest_version.version_number + 1
                    if latest_version is not None
                    else 1
                )

                existing_resume = self.repository.update(
                    resume_id=existing_resume.id,
                    raw_text=text
                )

                version = ResumeVersion(
                    resume_id=existing_resume.id,
                    version_number=next_version_number,
                    raw_text=text
                )

                version = self.version_repository.create(version)

                chunks = self.chunk_service.create_chunks_for_version(
                    resume_version_id=version.id,
                    user_id=user_id
                )

                logger.info(
                    "Resume version uploaded user_id=%s resume_id=%s "
                    "resume_version_id=%s chunk_count=%s",
                    user_id,
                    existing_resume.id,
                    version.id,
                    len(chunks)
                )

                existing_resume.resume_version_id = version.id
                return existing_resume

        # 3. Save a new resume
        resume = self.repository.create(
            user_id=user_id,
            filename=filename,
            raw_text=text
        )

        # 4. Create the first resume version
        version = ResumeVersion(
            resume_id=resume.id,
            version_number=1,
            raw_text=text
        )

        version = self.version_repository.create(version)

        # 5. Create and save chunks with embeddings
        chunks = self.chunk_service.create_chunks_for_version(
            resume_version_id=version.id,
            user_id=user_id
        )

        logger.info(
            "Resume uploaded user_id=%s resume_id=%s "
            "resume_version_id=%s chunk_count=%s",
            user_id,
            resume.id,
            version.id,
            len(chunks)
        )

        # 6. Return the uploaded resume
        resume.resume_version_id = version.id

        return resume


    def remove_resume(self, resume_id: int, user_id: int):
        return self.repository.delete(
            resume_id=resume_id,
            user_id=user_id
        )

    def get_all_user_analyses(self, user_id: int):
        return self.analysis_repository.get_all_by_user_id(user_id)


    def get_user_resumes(self, user_id: int):
        resumes = self.repository.get_all_by_user(user_id)
        result = []

        for resume in resumes:
            versions = resume.versions

            latest_version = max(
                versions,
                key=lambda v: v.version_number,
                default=None,
            )

            result.append({
                "id": resume.id,
                "user_id": resume.user_id,
                "filename": resume.filename,
                "resume_version_id": (
                    latest_version.id if latest_version else None
                ),
            })

        return result