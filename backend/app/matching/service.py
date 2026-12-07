from app.ai.service import AIService
from app.job.repository import JobRepository
from app.matching.model import JobMatch
from app.matching.repository import JobMatchRepository
# from app.resume.repository import ResumeRepository
from app.resume.version_repository import ResumeVersionRepository
from app.matching.utils import generate_job_hash
import logging
logger = logging.getLogger(__name__)

class MatchingService:
    def __init__(
        self,
        version_repository: ResumeVersionRepository,
        job_repository: JobRepository,
        match_repository: JobMatchRepository,
        ai_service: AIService
    ):
        self.version_repository = version_repository
        self.job_repository = job_repository
        self.match_repository = match_repository
        self.ai_service = ai_service
    
    
    def match_resume_to_job(
        self,
        job_id: int,
        user_id: int
    ):
        # 1. Validate job
        job = self.job_repository.get_published_job_by_id(job_id)

        if job is None:
            raise ValueError("Published job not found")

        # 2. Generate current job content hash
        current_job_hash = generate_job_hash(
            title=job.title,
            description=job.description
        )

        # 3. Fetch latest 5 resume versions
        resume_versions = self.version_repository.get_latest_versions_by_user_id(
            user_id=user_id,
            limit=5
        )

        if not resume_versions:
            raise ValueError(
                "No resume versions found. Please upload a resume first."
            )

        # 4. Fetch existing matches in ONE query
        resume_version_ids = [
            version.id for version in resume_versions
        ]

        existing_matches = self.match_repository.get_by_versions_and_job(
            resume_version_ids=resume_version_ids,
            job_id=job.id
        )

        # 5. Identify missing and outdated matches
        new_matches = []
        updated_matches = []

        for resume_version in resume_versions:

            cached_match = existing_matches.get(resume_version.id)

            # Reuse valid cached match
            if (
                cached_match is not None
                and cached_match.job_content_hash == current_job_hash
            ):
                continue

            # Generate fresh AI match
            ai_match = self.ai_service.match_resume_to_job(
                resume_text=resume_version.raw_text,
                job_description=job.description
            )

            if cached_match is not None:

                # Update existing record
                cached_match.job_content_hash = current_job_hash
                cached_match.match_score = ai_match.match_score
                cached_match.matched_skills = ai_match.matched_skills
                cached_match.missing_skills = ai_match.missing_skills
                cached_match.strengths = ai_match.strengths
                cached_match.weaknesses = ai_match.weaknesses
                cached_match.recommendation = ai_match.recommendation

                updated_matches.append(cached_match)

            else:

                # Create a new record
                db_match = JobMatch(
                    resume_id=resume_version.resume_id,
                    resume_version_id=resume_version.id,
                    job_id=job.id,
                    job_content_hash=current_job_hash,
                    match_score=ai_match.match_score,
                    matched_skills=ai_match.matched_skills,
                    missing_skills=ai_match.missing_skills,
                    strengths=ai_match.strengths,
                    weaknesses=ai_match.weaknesses,
                    recommendation=ai_match.recommendation
                )

                new_matches.append(db_match)

        # 6. Save all changes in ONE transaction
        if new_matches or updated_matches:

            self.match_repository.save_matches(
                new_matches=new_matches,
                updated_matches=updated_matches
            )

            # Add newly created matches to the cache dictionary
            for match in new_matches:
                existing_matches[match.resume_version_id] = match

        # 7. Prepare results
        results = []

        for resume_version in resume_versions:

            db_match = existing_matches[resume_version.id]

            results.append({
                "id": db_match.id,
                "resume_id": db_match.resume_id,
                "resume_version_id": resume_version.id,
                "resume_filename": resume_version.resume.filename,
                "job_id": db_match.job_id,
                "match_score": db_match.match_score,
                "matched_skills": db_match.matched_skills,
                "missing_skills": db_match.missing_skills,
                "strengths": db_match.strengths,
                "weaknesses": db_match.weaknesses,
                "recommendation": db_match.recommendation,
                "created_at": db_match.created_at
            })

        # 8. Rank results by match score
        results.sort(
            key=lambda item: item["match_score"],
            reverse=True
        )

        return {
            "job_id": job.id,
            "total_versions_compared": len(results),
            "best_match": results[0],
            "all_matches": results
        }




    
    def get_job_matches(self, job_id: int, user_id: int):
        # Verify that the job exists and is published
        job = self.job_repository.get_published_job_by_id(job_id)

        if job is None:
            raise ValueError("Published job not found")

        matches = self.match_repository.get_all_by_user_and_job(
            user_id=user_id,
            job_id=job_id
        )

        return {
            "job_id": job_id,
            "total_matches": len(matches),
            "matches": [
                {
                    "id": match.id,
                    "resume_id": match.resume_id,
                    "resume_version_id": match.resume_version_id,
                    "resume_filename": match.resume.filename,
                    "job_id": match.job_id,
                    "match_score": match.match_score,
                    "matched_skills": match.matched_skills,
                    "missing_skills": match.missing_skills,
                    "strengths": match.strengths,
                    "weaknesses": match.weaknesses,
                    "recommendation": match.recommendation,
                    "created_at": match.created_at
                }
                for match in matches
            ]
        }

    def get_matching_history(self, user_id: int):
        matches = self.match_repository.get_all_by_user_id(
            user_id=user_id
        )

        return [
            {
                "id": match.id,
                "resume_id": match.resume_id,
                "resume_version_id": match.resume_version_id,
                "resume_filename": match.resume.filename,
                "job_id": match.job_id,
                "match_score": match.match_score,
                "matched_skills": match.matched_skills,
                "missing_skills": match.missing_skills,
                "strengths": match.strengths,
                "weaknesses": match.weaknesses,
                "recommendation": match.recommendation,
                "created_at": match.created_at
            }
            for match in matches
        ]



    def select_best_resume_for_job(
        self,
        job_id: int,
        user_id: int
    ):
        result = self.match_resume_to_job(
            job_id=job_id,
            user_id=user_id
        )

        best_match = result["best_match"]

        return {
            "job_id": job_id,
            "resume_id": best_match["resume_id"],
            "resume_version_id": best_match["resume_version_id"],
            "resume_filename": best_match["resume_filename"],
            "match_score": best_match["match_score"],
            "recommendation": best_match["recommendation"],
            "total_versions_compared": result["total_versions_compared"]
        }
        

    def get_recommendations(self, user_id: int):
        # 1. Get the candidate's latest 5 resume versions
        resume_versions = (
            self.version_repository.get_latest_versions_by_user_id(
                user_id=user_id,
                limit=5
            )
        )

        if not resume_versions:
            return []

        resume_version_ids = [version.id for version in resume_versions]

        # 2. Fetch cached matches for these resume versions
        candidates = self.match_repository.get_recommendation_candidates(
            user_id=user_id,
            resume_version_ids=resume_version_ids
        )

        # 3. Keep only valid matches and select the best match per job
        best_matches = {}

        for match, job in candidates:

            # Check whether the job content has changed
            current_hash = generate_job_hash(
                title=job.title,
                description=job.description
            )

            if match.job_content_hash != current_hash:
                continue

            # Keep only the highest-scoring match for each job
            if (
                job.id not in best_matches
                or match.match_score > best_matches[job.id]["match_score"]
            ):
                best_matches[job.id] = {
                    "job_id": job.id,
                    "title": job.title,
                    "company": job.company,
                    "location": job.location,
                    "description": job.description,
                    "employment_type": job.employment_type,
                    "work_mode": job.work_mode,
                    "experience_level": job.experience_level,
                    "application_deadline": job.application_deadline,
                    "match_id": match.id,
                    "resume_version_id": match.resume_version_id,
                    "match_score": match.match_score,
                    "matched_skills": match.matched_skills,
                    "missing_skills": match.missing_skills,
                    "strengths": match.strengths,
                    "weaknesses": match.weaknesses,
                    "recommendation": match.recommendation,
                    "matched_at": match.created_at,
                }

        # 4. Sort jobs by highest match score
        recommendations = sorted(
            best_matches.values(),
            key=lambda item: item["match_score"],
            reverse=True
        )

        return recommendations

    def refresh_recommendations(self, user_id: int):
        # 1. Fetch eligible jobs for this candidate
        jobs = self.job_repository.get_published_jobs(
            user_id=user_id,
            skip=0,
            limit=20
        )

        if not jobs:
            return {
                "total_jobs": 0,
                "processed_jobs": 0,
                "message": "No eligible jobs found."
            }

        processed_jobs = 0
        failed_jobs = 0

        # 2. Match each job against the candidate's latest resumes
        for job in jobs:
            try:
                self.match_resume_to_job(
                    job_id=job.id,
                    user_id=user_id
                )
                processed_jobs += 1

            except Exception as error:
                failed_jobs += 1
                logger.error(
                    "Recommendation matching failed job_id=%s user_id=%s "
                    "error_type=%s",
                    job.id,
                    user_id,
                    type(error).__name__
                )

        # 3. Return processing summary
        return {
            "total_jobs": len(jobs),
            "processed_jobs": processed_jobs,
            "failed_jobs": failed_jobs,
            "message": "Recommendation refresh completed."
        }