from datetime import date, datetime, timezone,timedelta
from app.applications.model import Application, ApplicationStatus
from app.job.model import HiringStatus
from app.applications.repository import ApplicationRepository
from app.job.repository import JobRepository
from app.resume.version_repository import ResumeVersionRepository
from app.matching.service import MatchingService
from app.saved_jobs.repository import  SavedJobRepository
from app.applications.event_repository import ApplicationEventRepository
from app.applications.event_model import ApplicationEvent
from app.applications.recruiter_note_model import RecruiterApplicationNote
from app.applications.recruiter_note_repository import RecruiterApplicationNoteRepository
from app.applications.assessment_repository import AssessmentRepository
from app.applications.assessment_model import Assessment, AssessmentStatus
from app.applications.interview_repository import InterviewRepository
from app.applications.interview_model import Interview, InterviewStatus, InterviewMode


class ApplicationService:
    def __init__(
        self,
        application_repository: ApplicationRepository,
        job_repository: JobRepository,
        version_repository: ResumeVersionRepository,
        matching_service: MatchingService,
        saved_job_repository: SavedJobRepository,
        event_repository: ApplicationEventRepository,
        recruiter_note_repository: RecruiterApplicationNoteRepository,
        assessment_repository: AssessmentRepository,
        interview_repository: InterviewRepository
    ):
        self.application_repository = application_repository
        self.job_repository = job_repository
        self.version_repository = version_repository
        self.matching_service = matching_service
        self.saved_job_repository = saved_job_repository
        self.event_repository = event_repository
        self.recruiter_note_repository = recruiter_note_repository
        self.assessment_repository = assessment_repository
        self.interview_repository = interview_repository
    
    
    def create_application(
        self,
        user_id: int,
        job_id: int | None = None,
        resume_version_id: int | None = None,
        status: ApplicationStatus = ApplicationStatus.SAVED,
        notes: str | None = None
        
    ):
        if job_id is None:
            raise ValueError("Job ID is required")

        job = self.job_repository.get_published_job_by_id(job_id)

        if job is None:
            raise ValueError("Published job not found")

        if job.hiring_status != HiringStatus.OPEN:
            raise ValueError("This job is not accepting applications")

        if (
            job.application_deadline is not None
            and job.application_deadline < date.today()
        ):
            raise ValueError("Application deadline has passed")

        if status not in (
            ApplicationStatus.SAVED,
            ApplicationStatus.APPLIED
        ):
            raise ValueError("Invalid initial application status")

        # Validate manually supplied resume only for saved jobs.
        if status == ApplicationStatus.SAVED and resume_version_id is not None:
            version = self.version_repository.get_by_id_for_user(
                resume_version_id,
                user_id
            )

            if version is None:
                raise ValueError("Resume version not found")

        existing_application = self.application_repository.get_by_user_and_job(
            user_id=user_id,
            job_id=job_id
        )

        if existing_application is not None:
            # Allow a saved job to become an application.
            if not (
                existing_application.status == ApplicationStatus.SAVED
                and status == ApplicationStatus.APPLIED
            ):
                raise ValueError("You have already applied to or saved this job")

        # Automatically select the best resume when applying.
        if status == ApplicationStatus.APPLIED:
            best_resume = self.matching_service.select_best_resume_for_job(
                job_id=job_id,
                user_id=user_id
            )

            if not best_resume or not best_resume.get("resume_version_id"):
                raise ValueError("No suitable resume found. Please upload a resume first.")

            resume_version_id = best_resume["resume_version_id"]

        # Convert an existing saved job into an application.

        if existing_application is not None:
            existing_application.resume_version_id = resume_version_id
            existing_application.status = ApplicationStatus.APPLIED
            existing_application.applied_at = datetime.now(timezone.utc)
            existing_application.notes = notes

            application = self.application_repository.update(
                existing_application
            )

        else:
            application = Application(
                user_id=user_id,
                job_id=job_id,
                resume_version_id=resume_version_id,
                status=status,
                applied_at=(
                    datetime.now(timezone.utc)
                    if status == ApplicationStatus.APPLIED
                    else None
                ),
                notes=notes
            )

            application = self.application_repository.create(application)

        # Remove from Saved Jobs after successful application.
        if status == ApplicationStatus.APPLIED:
            self.saved_job_repository.delete_by_user_and_job(
                user_id=user_id,
                job_id=job_id
            )


        # Record application event
        if status == ApplicationStatus.APPLIED:
            self.record_event(
                application_id=application.id,
                actor_id=user_id,
                actor_type="candidate",
                event_type="application_submitted",
                title="Application submitted",
                description="Candidate successfully submitted the job application.",
                old_status=(
                    ApplicationStatus.SAVED.value
                    if existing_application is not None
                    else None
                ),
                new_status=ApplicationStatus.APPLIED.value
            )

        elif status == ApplicationStatus.SAVED:
            self.record_event(
                application_id=application.id,
                actor_id=user_id,
                actor_type="candidate",
                event_type="application_saved",
                title="Job saved",
                description="Candidate saved this job for later.",
                new_status=ApplicationStatus.SAVED.value
            )
        return application


    def get_job_applications(self, recruiter_id: int):
        return self.application_repository.get_all_by_job_owner(
            recruiter_id=recruiter_id
        )

    def get_user_applications(self, user_id: int):
        return self.application_repository.get_all_by_user_id(user_id)

    def update_application_status(
        self,
        application_id: int,
        recruiter_id: int,
        status: ApplicationStatus
    ):
        application = self.application_repository.get_by_id_for_recruiter(
            application_id=application_id,
            recruiter_id=recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        # Define valid status transitions
        allowed_transitions = {
            ApplicationStatus.APPLIED: {
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.ASSESSMENT,
            ApplicationStatus.REJECTED,
        },
            ApplicationStatus.SHORTLISTED: {
                ApplicationStatus.ASSESSMENT,
                ApplicationStatus.INTERVIEW,
                ApplicationStatus.REJECTED,
            },
            ApplicationStatus.ASSESSMENT: {
                ApplicationStatus.INTERVIEW,
                ApplicationStatus.REJECTED,
            },
            ApplicationStatus.INTERVIEW: {
                ApplicationStatus.OFFER,
                ApplicationStatus.REJECTED,
            },
        }

        old_status = application.status

        # Avoid duplicate events
        if old_status == status:
            return application

        # Validate transition
        if status not in allowed_transitions.get(old_status, set()):
            raise ValueError(
                f"Cannot change application status "
                f"from {old_status.value} to {status.value}"
            )

        # Update application
        application.status = status
        application = self.application_repository.update(application)

        # Event titles
        status_titles = {
            ApplicationStatus.SHORTLISTED: "Candidate shortlisted",
            ApplicationStatus.ASSESSMENT: "Moved to assessment",
            ApplicationStatus.INTERVIEW: "Interview stage",
            ApplicationStatus.OFFER: "Offer received",
            ApplicationStatus.REJECTED: "Application rejected",
        }

        # Record timeline event
        self.record_event(
            application_id=application.id,
            actor_id=recruiter_id,
            actor_type="recruiter",
            event_type="status_changed",
            title=status_titles[status],
            description=(
                f"Recruiter updated application status "
                f"from {old_status.value} to {status.value}."
            ),
            old_status=old_status.value,
            new_status=status.value
        )

        return application

    def delete_application(self, application_id: int, user_id: int):
        application = self.application_repository.get_by_id(application_id)

        if application is None or application.user_id != user_id:
            raise ValueError("Application not found")

        self.application_repository.delete(application)


    
    def update_application_notes(
        self,
        application_id: int,
        user_id: int,
        notes: str | None
    ):
        application = self.application_repository.get_by_id(application_id)

        if application is None or application.user_id != user_id:
            raise ValueError("Application not found")

        application.notes = notes

        return self.application_repository.update(application)

    
    def withdraw_application(self, application_id: int, user_id: int):
        application = self.application_repository.get_by_id(application_id)

        if application is None or application.user_id != user_id:
            raise ValueError("Application not found")

        if application.status in (
            ApplicationStatus.REJECTED,
            ApplicationStatus.OFFER,
            ApplicationStatus.WITHDRAWN
        ):
            raise ValueError("Application cannot be withdrawn")

        old_status = application.status.value

        application.status = ApplicationStatus.WITHDRAWN

        updated_application = self.application_repository.update(application)

        self.record_event(
            application_id=application.id,
            actor_id=user_id,
            actor_type="candidate",
            event_type="application_withdrawn",
            title="Application withdrawn",
            description="Candidate withdrew the application.",
            old_status=old_status,
            new_status=ApplicationStatus.WITHDRAWN.value
        )

        return updated_application


    def record_event(
        self,
        application_id: int,
        actor_id: int | None,
        actor_type: str,
        event_type: str,
        title: str,
        description: str | None = None,
        old_status: str | None = None,
        new_status: str | None = None
    ):
        event = ApplicationEvent(
            application_id=application_id,
            actor_id=actor_id,
            actor_type=actor_type,
            event_type=event_type,
            title=title,
            description=description,
            old_status=old_status,
            new_status=new_status
        )

        return self.event_repository.create(event)

    
    def get_application_timeline(
        self,
        application_id: int,
        user_id: int
    ):
        application = self.application_repository.get_by_id(
            application_id
        )

        if application is None or application.user_id != user_id:
            raise ValueError("Application not found")

        return self.event_repository.get_by_application_id(
            application_id
        )


    
    
    def get_ranked_job_applications(
        self,
        job_id: int,
        recruiter_id: int
    ):
        # 1. Fetch applications with candidate and resume information
        application_data = (
            self.application_repository.get_applications_with_candidate_by_job(
                job_id=job_id,
                recruiter_id=recruiter_id
            )
        )

        if not application_data:
            return []

        # 2. Collect submitted resume version IDs
        resume_version_ids = [
            resume_version.id
            for application, candidate, resume_version in application_data
            if resume_version is not None
        ]

        # 3. Fetch matching scores in one query
        matches = self.matching_service.match_repository.get_by_versions_and_job(
            resume_version_ids=resume_version_ids,
            job_id=job_id
        )

        # 4. Build recruiter candidate response
        results = []

        for application, candidate, resume_version in application_data:

            match = (
                matches.get(resume_version.id)
                if resume_version is not None
                else None
            )

            results.append({
                "application_id": application.id,

                "candidate": {
                    "id": candidate.id,
                    "name": candidate.name,
                    "email": candidate.email
                },

                "resume": {
                    "id": resume_version.id,
                    "version_number": resume_version.version_number,
                    "filename": (
                        resume_version.resume.filename
                        if resume_version.resume
                        else None
                    )
                } if resume_version else None,

                "status": application.status.value,
                "applied_at": application.applied_at,
                "notes": application.notes,

                "matching_score": match.match_score if match else None,
                "matched_skills": match.matched_skills if match else [],
                "missing_skills": match.missing_skills if match else [],
                "strengths": match.strengths if match else [],
                "weaknesses": match.weaknesses if match else [],
                "recommendation": match.recommendation if match else None
            })

        # 5. Sort by matching score (highest first)
        results.sort(
            key=lambda item: (
                item["matching_score"] is not None,
                item["matching_score"] if item["matching_score"] is not None else 0
            ),
            reverse=True
        )

        return results


    def get_application_details_for_recruiter(
        self,
        application_id: int,
        recruiter_id: int
    ):
        # 1. Fetch application, candidate and submitted resume
        result = self.application_repository.get_application_details_for_recruiter(
            application_id=application_id,
            recruiter_id=recruiter_id
        )

        if result is None:
            raise ValueError("Application not found")

        application, candidate, resume_version = result

        # 2. Fetch matching analysis for the submitted resume
        match = None

        if resume_version is not None:
            match = self.matching_service.match_repository.get_by_version_and_job(
                resume_version_id=resume_version.id,
                job_id=application.job_id
            )

        # 3. Fetch application timeline
        events = self.event_repository.get_by_application_id(
            application_id=application.id
        )

        # 4. Prepare response
        return {
            "application_id": application.id,

            "candidate": {
                "id": candidate.id,
                "name": candidate.name,
                "email": candidate.email
            },

            "resume": {
                "id": resume_version.id,
                "version_number": resume_version.version_number,
                "filename": (
                    resume_version.resume.filename
                    if resume_version.resume else None
                )
            } if resume_version else None,

            "status": application.status.value,
            "applied_at": application.applied_at,
            "notes": application.notes,

            "matching_analysis": {
                "score": match.match_score,
                "matched_skills": match.matched_skills,
                "missing_skills": match.missing_skills,
                "strengths": match.strengths,
                "weaknesses": match.weaknesses,
                "recommendation": match.recommendation
            } if match else None,

            "timeline": [
                {
                    "id": event.id,
                    "actor_id": event.actor_id,
                    "actor_type": event.actor_type,
                    "event_type": event.event_type,
                    "title": event.title,
                    "description": event.description,
                    "old_status": event.old_status,
                    "new_status": event.new_status,
                    "created_at": event.created_at
                }
                for event in events
            ]
        }


    def create_recruiter_note(
        self,
        application_id: int,
        recruiter_id: int,
        content: str
    ):
        # Verify recruiter owns the job
        application = self.application_repository.get_by_id_for_recruiter(
            application_id=application_id,
            recruiter_id=recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        if not content or not content.strip():
            raise ValueError("Note content cannot be empty")

        note = RecruiterApplicationNote(
            application_id=application_id,
            recruiter_id=recruiter_id,
            content=content.strip()
        )

        return self.recruiter_note_repository.create(note)


    def get_recruiter_notes(
        self,
        application_id: int,
        recruiter_id: int
    ):
        # Verify ownership before returning private notes
        application = self.application_repository.get_by_id_for_recruiter(
            application_id=application_id,
            recruiter_id=recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        return self.recruiter_note_repository.get_by_application_id(
            application_id=application_id
        )


    def update_recruiter_note(
        self,
        note_id: int,
        recruiter_id: int,
        content: str
    ):
        note = self.recruiter_note_repository.get_by_id(note_id)

        if note is None:
            raise ValueError("Note not found")

        # Verify ownership of the application
        application = self.application_repository.get_by_id_for_recruiter(
            application_id=note.application_id,
            recruiter_id=recruiter_id
        )

        if application is None or note.recruiter_id != recruiter_id:
            raise ValueError("Note not found")

        if not content or not content.strip():
            raise ValueError("Note content cannot be empty")

        note.content = content.strip()

        return self.recruiter_note_repository.update(note)


    def delete_recruiter_note(
        self,
        note_id: int,
        recruiter_id: int
    ):
        note = self.recruiter_note_repository.get_by_id(note_id)

        if note is None:
            raise ValueError("Note not found")

        application = self.application_repository.get_by_id_for_recruiter(
            application_id=note.application_id,
            recruiter_id=recruiter_id
        )

        if application is None or note.recruiter_id != recruiter_id:
            raise ValueError("Note not found")

        self.recruiter_note_repository.delete(note)

        return {"message": "Recruiter note deleted successfully"}

    


    def create_assessment(
        self,
        application_id: int,
        recruiter_id: int,
        assessment_data
    ):
        # Verify that this application belongs to a job
        # posted by the recruiter.
        application = self.application_repository.get_by_id_for_recruiter(
            application_id,
            recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        if application.status not in (
            ApplicationStatus.APPLIED,
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.ASSESSMENT
        ):
            raise ValueError("Assessment cannot be assigned at this stage")

        assessment = Assessment(
            application_id=application_id,
            recruiter_id=recruiter_id,
            title=assessment_data.title.strip(),
            description=assessment_data.description,
            instructions=assessment_data.instructions,
            assessment_url=assessment_data.assessment_url,
            deadline=assessment_data.deadline,
            status=AssessmentStatus.ASSIGNED
        )

        created_assessment = self.assessment_repository.create(assessment)

        # Move application to assessment stage if needed.
        if application.status != ApplicationStatus.ASSESSMENT:
            self.update_application_status(
                application_id=application_id,
                recruiter_id=recruiter_id,
                status=ApplicationStatus.ASSESSMENT
            )

        return created_assessment


    def get_assessments_for_recruiter(
        self,
        application_id: int,
        recruiter_id: int
    ):
        application = self.application_repository.get_by_id_for_recruiter(
            application_id,
            recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        return self.assessment_repository.get_by_application_id(
            application_id
        )
    def get_candidate_assessments(self, candidate_id: int):
        return self.assessment_repository.get_all_by_candidate(
            candidate_id=candidate_id
        )


    def get_candidate_assessment_details(
        self,
        assessment_id: int,
        candidate_id: int
    ):
        assessment = self.assessment_repository.get_by_id_and_candidate(
            assessment_id=assessment_id,
            candidate_id=candidate_id
        )

        if assessment is None:
            raise ValueError("Assessment not found")

        return assessment

    def submit_assessment(
        self,
        assessment_id: int,
        candidate_id: int,
        submission_data
    ):
        # 1. Verify assessment belongs to candidate
        assessment = self.assessment_repository.get_by_id_and_candidate(
            assessment_id=assessment_id,
            candidate_id=candidate_id
        )

        if assessment is None:
            raise ValueError("Assessment not found")

        # 2. Prevent duplicate submissions
        if assessment.status in {
            AssessmentStatus.SUBMITTED,
            AssessmentStatus.UNDER_REVIEW,
            AssessmentStatus.COMPLETED
        }:
            raise ValueError("Assessment has already been submitted")

        # 3. Allow submission only for assigned or in-progress assessments
        if assessment.status not in {
            AssessmentStatus.ASSIGNED,
            AssessmentStatus.IN_PROGRESS
        }:
            raise ValueError("Assessment cannot be submitted")

        # 4. Check deadline
        now = datetime.now(timezone.utc)

        if assessment.deadline and now > assessment.deadline:
            assessment.status = AssessmentStatus.EXPIRED
            self.assessment_repository.update(assessment)
            raise ValueError("Assessment deadline has passed")

        # 5. Save candidate submission
        assessment.submission_url = submission_data.submission_url
        assessment.submission_text = submission_data.submission_text
        assessment.status = AssessmentStatus.SUBMITTED
        assessment.submitted_at = now

        return self.assessment_repository.update(assessment)


    def review_assessment(
        self,
        assessment_id: int,
        recruiter_id: int,
        review_data
    ):
        # 1. Verify that the assessment belongs to this recruiter
        assessment = self.assessment_repository.get_by_id_and_recruiter(
            assessment_id=assessment_id,
            recruiter_id=recruiter_id
        )

        if assessment is None:
            raise ValueError("Assessment not found")

        # 2. Only submitted assessments can be reviewed
        if assessment.status not in {
            AssessmentStatus.SUBMITTED,
            AssessmentStatus.UNDER_REVIEW
        }:
            raise ValueError("Assessment is not ready for review")

        # 3. Save score and feedback
        assessment.score = review_data.score
        assessment.recruiter_feedback = review_data.recruiter_feedback.strip()

        # 4. Mark assessment as completed
        assessment.status = AssessmentStatus.COMPLETED

        return self.assessment_repository.update(assessment)

    
    def create_interview(
        self,
        application_id: int,
        recruiter_id: int,
        interview_data
    ):
        # 1. Verify that the recruiter owns the application
        application = self.application_repository.get_by_id_for_recruiter(
            application_id=application_id,
            recruiter_id=recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        # 2. Validate application status
        if application.status not in {
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.ASSESSMENT,
            ApplicationStatus.INTERVIEW
        }:
            raise ValueError(
                "Interview cannot be scheduled for this application status"
            )

        # 3. Validate interview mode
        try:
            mode = InterviewMode(interview_data.mode)
        except ValueError:
            raise ValueError(
                "Invalid interview mode. Choose online, offline, or phone"
            )

        # 4. Validate interview date
        scheduled_at = interview_data.scheduled_at

        if scheduled_at.tzinfo is None or scheduled_at.utcoffset() is None:
            raise ValueError("Interview date must include a timezone")

        if scheduled_at <= datetime.now(timezone.utc):
            raise ValueError("Interview must be scheduled for a future date")

        # 5. Prevent duplicate round numbers
        existing_interviews = (
            self.interview_repository.get_by_application_id(
                application_id=application_id
            )
        )

        if any(
            interview.round_number == interview_data.round_number
            for interview in existing_interviews
        ):
            raise ValueError("This interview round already exists")

        # 6. Create interview
        interview = Interview(
            application_id=application_id,
            recruiter_id=recruiter_id,
            round_number=interview_data.round_number,
            title=interview_data.title.strip(),
            description=interview_data.description,
            scheduled_at=scheduled_at,
            duration_minutes=interview_data.duration_minutes,
            mode=mode,
            meeting_link=interview_data.meeting_link,
            location=interview_data.location,
            interviewer_name=interview_data.interviewer_name,
            interviewer_email=interview_data.interviewer_email,
            status=InterviewStatus.SCHEDULED
        )

        created_interview = self.interview_repository.create(interview)

        # Record interview scheduled event
        self.record_event(
            application_id=application_id,
            actor_id=recruiter_id,
            actor_type="recruiter",
            event_type="interview_scheduled",
            title="Interview scheduled",
            description=(
                f"Round {created_interview.round_number}: "
                f"{created_interview.title} scheduled for "
                f"{created_interview.scheduled_at}."
            )
        )

        # 7. Move application to interview stage
        if application.status != ApplicationStatus.INTERVIEW:
            self.update_application_status(
                application_id=application_id,
                recruiter_id=recruiter_id,
                status=ApplicationStatus.INTERVIEW
            )

        return created_interview



    def get_interviews_for_recruiter(
        self,
        application_id: int,
        recruiter_id: int
    ):
        application = self.application_repository.get_by_id_for_recruiter(
            application_id=application_id,
            recruiter_id=recruiter_id
        )

        if application is None:
            raise ValueError("Application not found")

        return self.interview_repository.get_by_application_id(
            application_id=application_id
        )

    def get_candidate_interviews(self, candidate_id: int):
        return self.interview_repository.get_all_by_candidate(
            candidate_id=candidate_id
        )


    def get_candidate_interview_details(
        self,
        interview_id: int,
        candidate_id: int
    ):
        interview = self.interview_repository.get_by_id_and_candidate(
            interview_id=interview_id,
            candidate_id=candidate_id
        )

        if interview is None:
            raise ValueError("Interview not found")

        return interview

    def update_interview(
        self,
        interview_id: int,
        recruiter_id: int,
        update_data
    ):
        # 1. Verify recruiter ownership
        interview = self.interview_repository.get_by_id_and_recruiter(
            interview_id=interview_id,
            recruiter_id=recruiter_id
        )

        if interview is None:
            raise ValueError("Interview not found")

        # 2. Prevent updates to finished interviews
        if interview.status != InterviewStatus.SCHEDULED:
            raise ValueError("Only scheduled interviews can be updated")

        old_scheduled_at = interview.scheduled_at

        # 3. Get only fields supplied in the request
        update_fields = update_data.model_dump(exclude_unset=True)

        if not update_fields:
            raise ValueError("No update data provided")

        # 4. Validate interview mode
        if "mode" in update_fields:
            if update_fields["mode"] is None:
                raise ValueError("Interview mode cannot be null")

            try:
                update_fields["mode"] = InterviewMode(
                    update_fields["mode"]
                )
            except ValueError:
                raise ValueError(
                    "Invalid mode. Choose online, offline, or phone"
                )

        # 5. Validate new schedule
        if "scheduled_at" in update_fields:
            scheduled_at = update_fields["scheduled_at"]

            if scheduled_at is None:
                raise ValueError("Interview date cannot be null")

            if (
                scheduled_at.tzinfo is None
                or scheduled_at.utcoffset() is None
            ):
                raise ValueError("Interview date must include a timezone")

            if scheduled_at <= datetime.now(timezone.utc):
                raise ValueError("Interview must be scheduled in the future")

        # 6. Apply updates
        for field, value in update_fields.items():
            setattr(interview, field, value)

        updated_interview = self.interview_repository.update(interview)

        # Record event only when the interview schedule changes
        if updated_interview.scheduled_at != old_scheduled_at:
            self.record_event(
                application_id=updated_interview.application_id,
                actor_id=recruiter_id,
                actor_type="recruiter",
                event_type="interview_rescheduled",
                title="Interview rescheduled",
                description=(
                    f"Round {updated_interview.round_number}: "
                    f"{updated_interview.title} rescheduled from "
                    f"{old_scheduled_at} to {updated_interview.scheduled_at}."
                )
            )

        return updated_interview


    def cancel_interview(
        self,
        interview_id: int,
        recruiter_id: int
    ):
        # 1. Verify recruiter ownership
        interview = self.interview_repository.get_by_id_and_recruiter(
            interview_id=interview_id,
            recruiter_id=recruiter_id
        )

        if interview is None:
            raise ValueError("Interview not found")

        # 2. Only scheduled interviews can be cancelled
        if interview.status != InterviewStatus.SCHEDULED:
            raise ValueError("Only scheduled interviews can be cancelled")

        interview.status = InterviewStatus.CANCELLED

        cancelled_interview = self.interview_repository.update(interview)

        self.record_event(
            application_id=cancelled_interview.application_id,
            actor_id=recruiter_id,
            actor_type="recruiter",
            event_type="interview_cancelled",
            title="Interview cancelled",
            description=(
                f"Round {cancelled_interview.round_number}: "
                f"{cancelled_interview.title} has been cancelled."
            )
        )

        return cancelled_interview

    def evaluate_interview(
        self,
        interview_id: int,
        recruiter_id: int,
        evaluation_data
    ):
        # 1. Verify recruiter ownership
        interview = self.interview_repository.get_by_id_and_recruiter(
            interview_id=interview_id,
            recruiter_id=recruiter_id
        )

        if interview is None:
            raise ValueError("Interview not found")

        # 2. Only scheduled interviews can be evaluated
        if interview.status != InterviewStatus.SCHEDULED:
            raise ValueError(
                "Only scheduled interviews can be evaluated"
            )

        # 3. Prevent evaluation before the interview ends
        now = datetime.now(timezone.utc)

        interview_end = (
            interview.scheduled_at
            + timedelta(minutes=interview.duration_minutes)
        )

        if now < interview_end:
            raise ValueError(
                "Interview cannot be evaluated before its scheduled end time"
            )

        interview.score = evaluation_data.score
        interview.feedback = evaluation_data.feedback
        interview.status = InterviewStatus.COMPLETED

        completed_interview = self.interview_repository.update(interview)

        self.record_event(
            application_id=completed_interview.application_id,
            actor_id=recruiter_id,
            actor_type="recruiter",
            event_type="interview_completed",
            title="Interview evaluation completed",
            description=(
                f"Round {completed_interview.round_number}: "
                f"{completed_interview.title} completed. "
                f"Score: {completed_interview.score}/100."
            )
        )

        return completed_interview

    def mark_interview_no_show(
        self,
        interview_id: int,
        recruiter_id: int
    ):
        # 1. Verify recruiter ownership
        interview = self.interview_repository.get_by_id_and_recruiter(
            interview_id=interview_id,
            recruiter_id=recruiter_id
        )

        if interview is None:
            raise ValueError("Interview not found")

        # 2. Only scheduled interviews can be marked as no-show
        if interview.status != InterviewStatus.SCHEDULED:
            raise ValueError(
                "Only scheduled interviews can be marked as no-show"
            )

        # 3. Verify scheduled interview has ended
        now = datetime.now(timezone.utc)

        interview_end = (
            interview.scheduled_at
            + timedelta(minutes=interview.duration_minutes)
        )

        if now < interview_end:
            raise ValueError(
                "Interview cannot be marked as no-show before its scheduled end time"
            )

        interview.status = InterviewStatus.NO_SHOW

        no_show_interview = self.interview_repository.update(interview)

        self.record_event(
            application_id=no_show_interview.application_id,
            actor_id=recruiter_id,
            actor_type="recruiter",
            event_type="interview_no_show",
            title="Interview marked as no-show",
            description=(
                f"Round {no_show_interview.round_number}: "
                f"{no_show_interview.title} was marked as no-show."
            )
        )

        return no_show_interview

            
            

            