import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAppSelector } from "@/app/hooks";
import {
  BriefcaseBusiness,
  ArrowLeft,
  Eye,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { recruiterService } from "../recruiterService";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { selectCurrentUser } from "@/features/auth/authSelectors";
import { showToast } from "@/utils/toast";

const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "shortlisted",
  "assessment",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
];

const APPLICATION_STATUS_TRANSITIONS = {
  applied: ["shortlisted", "assessment", "rejected"],
  shortlisted: ["assessment", "interview", "rejected"],
  assessment: ["interview", "rejected"],
  interview: ["offer", "rejected"],
};

const SORT_OPTIONS = [
  { value: "default", label: "Original ranking" },
  { value: "score-high", label: "Match score: highest first" },
  { value: "score-low", label: "Match score: lowest first" },
  { value: "date-newest", label: "Application date: newest first" },
  { value: "date-oldest", label: "Application date: oldest first" },
];

const REVIEWABLE_ASSESSMENT_STATUSES = ["submitted", "under_review"];
const INTERVIEW_SCHEDULABLE_STATUSES = [
  "shortlisted",
  "assessment",
  "interview",
];

const APPLICANT_DETAIL_TABS = [
  { value: "overview", label: "Overview" },
  { value: "resume", label: "Resume & Match" },
  { value: "application", label: "Application" },
  { value: "notes", label: "Internal Notes" },
  { value: "assessments", label: "Assessments" },
  { value: "interviews", label: "Interviews" },
  { value: "timeline", label: "Timeline" },
];

function isValidJobId(jobId) {
  return Number.isSafeInteger(jobId) && jobId > 0;
}

function getErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

function getValidationErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc[item.loc.length - 1]
          : null;
        const message = typeof item.msg === "string" ? item.msg : null;

        if (!message) return null;
        return field
          ? `${formatLabel(field)}: ${message}`
          : message;
      })
      .filter(Boolean);

    if (messages.length > 0) {
      return messages.join("; ");
    }
  }

  return fallback;
}

function formatLabel(value) {
  if (!value) return "Not specified";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatApplicationDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getSafeHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function parseBrowserLocalDateTime(value) {
  const match =
    typeof value === "string" &&
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);

  if (!match) return null;

  const [, yearValue, monthValue, dayValue, hourValue, minuteValue] = match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const hour = Number(hourValue);
  const minute = Number(minuteValue);
  const date = new Date(value);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }

  return date;
}

function toBrowserLocalDateTimeInput(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (part) => String(part).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isFutureDate(date) {
  return date.getTime() > Date.now();
}

function getInterviewEndTime(interview) {
  const scheduledAt = new Date(interview.scheduled_at);
  const durationMinutes = Number(interview.duration_minutes);

  if (
    Number.isNaN(scheduledAt.getTime()) ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return null;
  }

  return new Date(
    scheduledAt.getTime() + durationMinutes * 60_000
  );
}

function hasInterviewEnded(interview) {
  const endTime = getInterviewEndTime(interview);
  return Boolean(endTime && endTime.getTime() <= Date.now());
}

function formatMatchingScore(score) {
  if (typeof score !== "number" || !Number.isFinite(score)) {
    return null;
  }

  return new Intl.NumberFormat("en", {
    maximumFractionDigits: 1,
  }).format(score);
}

function getApplicationStatusVariant(status) {
  switch (status) {
    case "offer":
    case "shortlisted":
      return "default";
    case "rejected":
    case "withdrawn":
      return "destructive";
    case "assessment":
    case "interview":
      return "secondary";
    default:
      return "outline";
  }
}

function getInterviewStatusVariant(status) {
  switch (status) {
    case "scheduled":
      return "secondary";
    case "completed":
      return "default";
    case "cancelled":
      return "destructive";
    case "no_show":
      return "outline";
    default:
      return "outline";
  }
}

function compareNullableNumbers(first, second, direction) {
  const firstIsNumber =
    typeof first === "number" && Number.isFinite(first);
  const secondIsNumber =
    typeof second === "number" && Number.isFinite(second);

  if (!firstIsNumber && !secondIsNumber) return 0;
  if (!firstIsNumber) return 1;
  if (!secondIsNumber) return -1;

  return direction === "ascending" ? first - second : second - first;
}

function compareNullableDates(first, second, direction) {
  const firstDate = first ? Date.parse(first) : Number.NaN;
  const secondDate = second ? Date.parse(second) : Number.NaN;
  const firstIsDate = Number.isFinite(firstDate);
  const secondIsDate = Number.isFinite(secondDate);

  if (!firstIsDate && !secondIsDate) return 0;
  if (!firstIsDate) return 1;
  if (!secondIsDate) return -1;

  return direction === "ascending"
    ? firstDate - secondDate
    : secondDate - firstDate;
}

function getStringList(value) {
  return Array.isArray(value)
    ? value.filter((item) => typeof item === "string" && item.trim())
    : [];
}

export default function RecruiterApplicantsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { applicationId: applicationIdParam } = useParams();
  const currentUser = useAppSelector(selectCurrentUser);
  const initialJobId =
    location.state?.selectedJobId ?? location.state?.jobId ?? "";
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState(null);
  const jobsRequestId = useRef(0);

  const [selectedJobId, setSelectedJobId] = useState(String(initialJobId));
  const selectedJobIdRef = useRef(String(initialJobId));
  const [applicants, setApplicants] = useState([]);
  const [applicantsLoading, setApplicantsLoading] = useState(false);
  const [applicantsError, setApplicantsError] = useState(null);
  const applicantsRequestId = useRef(0);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("default");

  const [detailsTarget, setDetailsTarget] = useState(null);
  const [applicationDetails, setApplicationDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState(null);
  const detailsRequestId = useRef(0);
  const detailRouteRequestId = useRef(0);
  const [detailSection, setDetailSection] = useState("overview");
  const detailTabRefs = useRef({});
  const [showAllStrengths, setShowAllStrengths] = useState(false);
  const [showAllWeaknesses, setShowAllWeaknesses] = useState(false);
  const [statusUpdateValue, setStatusUpdateValue] = useState("");
  const [statusUpdateError, setStatusUpdateError] = useState(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const statusUpdateInFlight = useRef(false);

  const [internalNotes, setInternalNotes] = useState([]);
  const [notesApplicationId, setNotesApplicationId] = useState(null);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState(null);
  const [newNoteContent, setNewNoteContent] = useState("");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteContent, setEditingNoteContent] = useState("");
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteDeletingId, setNoteDeletingId] = useState(null);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const notesRequestId = useRef(0);
  const activeDetailsApplicationId = useRef(null);
  const noteMutationInFlight = useRef(false);

  const [applicationAssessments, setApplicationAssessments] = useState([]);
  const [assessmentsApplicationId, setAssessmentsApplicationId] =
    useState(null);
  const [assessmentsLoading, setAssessmentsLoading] = useState(false);
  const [assessmentsError, setAssessmentsError] = useState(null);
  const [assessmentTitle, setAssessmentTitle] = useState("");
  const [assessmentDescription, setAssessmentDescription] = useState("");
  const [assessmentInstructions, setAssessmentInstructions] = useState("");
  const [assessmentUrl, setAssessmentUrl] = useState("");
  const [assessmentDeadline, setAssessmentDeadline] = useState("");
  const [assessmentSubmitting, setAssessmentSubmitting] = useState(false);
  const assessmentsRequestId = useRef(0);
  const assessmentMutationInFlight = useRef(false);
  const [reviewingAssessmentId, setReviewingAssessmentId] = useState(null);
  const [reviewScore, setReviewScore] = useState("");
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const reviewMutationInFlight = useRef(false);

  const [applicationInterviews, setApplicationInterviews] = useState([]);
  const [interviewsApplicationId, setInterviewsApplicationId] = useState(null);
  const [interviewsLoading, setInterviewsLoading] = useState(false);
  const [interviewsError, setInterviewsError] = useState(null);
  const [interviewsLoaded, setInterviewsLoaded] = useState(false);
  const [interviewRoundNumber, setInterviewRoundNumber] = useState("");
  const [interviewTitle, setInterviewTitle] = useState("");
  const [interviewDescription, setInterviewDescription] = useState("");
  const [interviewScheduledAt, setInterviewScheduledAt] = useState("");
  const [interviewDuration, setInterviewDuration] = useState("60");
  const [interviewMode, setInterviewMode] = useState("online");
  const [interviewMeetingLink, setInterviewMeetingLink] = useState("");
  const [interviewLocation, setInterviewLocation] = useState("");
  const [interviewerName, setInterviewerName] = useState("");
  const [interviewerEmail, setInterviewerEmail] = useState("");
  const [interviewSubmitting, setInterviewSubmitting] = useState(false);
  const [interviewFormError, setInterviewFormError] = useState(null);
  const [editingInterview, setEditingInterview] = useState(null);
  const [interviewEditForm, setInterviewEditForm] = useState(null);
  const [interviewUpdateError, setInterviewUpdateError] = useState(null);
  const [interviewUpdating, setInterviewUpdating] = useState(false);
  const [interviewToCancel, setInterviewToCancel] = useState(null);
  const [cancellingInterviewId, setCancellingInterviewId] = useState(null);
  const [cancellationSubmitting, setCancellationSubmitting] = useState(false);
  const [evaluatingInterviewId, setEvaluatingInterviewId] = useState(null);
  const [evaluationScore, setEvaluationScore] = useState("");
  const [evaluationFeedback, setEvaluationFeedback] = useState("");
  const [evaluationError, setEvaluationError] = useState(null);
  const [evaluationSubmitting, setEvaluationSubmitting] = useState(false);
  const [interviewToMarkNoShow, setInterviewToMarkNoShow] = useState(null);
  const [noShowError, setNoShowError] = useState(null);
  const [noShowSubmitting, setNoShowSubmitting] = useState(false);
  const interviewsRequestId = useRef(0);
  const interviewMutationInFlight = useRef(false);
  const interviewMutationRequestId = useRef(0);
  const interviewUpdateInFlight = useRef(false);
  const interviewUpdateRequestId = useRef(0);
  const editingInterviewRef = useRef(null);
  const cancellationInFlight = useRef(false);
  const cancellationRequestId = useRef(0);
  const evaluationInFlight = useRef(false);
  const evaluationRequestId = useRef(0);
  const evaluatingInterviewIdRef = useRef(null);
  const noShowInFlight = useRef(false);
  const noShowRequestId = useRef(0);
  const noShowTargetRef = useRef(null);

  const fetchJobs = useCallback(async () => {
    const requestId = ++jobsRequestId.current;

    try {
      const records = await recruiterService.getMyJobs();

      if (
        !Array.isArray(records) ||
        records.some((job) => !isValidJobId(job?.id))
      ) {
        throw new Error("Unexpected jobs list response.");
      }

      if (jobsRequestId.current === requestId) {
        setJobs(records);
      }
    } catch (error) {
      if (jobsRequestId.current === requestId) {
        setJobsError(
          getErrorMessage(error, "Unable to load your jobs. Please try again.")
        );
      }
    } finally {
      if (jobsRequestId.current === requestId) {
        setJobsLoading(false);
      }
    }
  }, []);

  const handleRetryJobs = () => {
    setJobsLoading(true);
    setJobsError(null);
    fetchJobs();
  };

  const fetchRankedApplicants = useCallback(async (jobId) => {
    if (!isValidJobId(jobId)) {
      setApplicantsError("Select a valid job to load applicants.");
      setApplicantsLoading(false);
      return false;
    }

    const requestId = ++applicantsRequestId.current;
    setApplicantsLoading(true);
    setApplicantsError(null);

    try {
      const records = await recruiterService.getRankedApplications(jobId);

      if (!Array.isArray(records)) {
        throw new Error("Unexpected ranked applicants response.");
      }

      if (applicantsRequestId.current === requestId) {
        setApplicants(records);
        return true;
      }
      return false;
    } catch (error) {
      if (applicantsRequestId.current === requestId) {
        setApplicantsError(
          getErrorMessage(
            error,
            "Unable to load applicants for this job. Please try again."
          )
        );
      }
      return false;
    } finally {
      if (applicantsRequestId.current === requestId) {
        setApplicantsLoading(false);
      }
    }
  }, []);

  const fetchApplicationDetails = async (applicationId) => {
    const requestId = ++detailsRequestId.current;

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      setApplicationDetails(null);
      setDetailsError("Application details are unavailable: invalid application ID.");
      setDetailsLoading(false);
      return null;
    }

    setDetailsLoading(true);
    setDetailsError(null);

    try {
      const details =
        await recruiterService.getApplicationDetails(applicationId);

      if (!details || details.application_id !== applicationId) {
        throw new Error("Unexpected application details response.");
      }

      if (detailsRequestId.current !== requestId) {
        return null;
      }

      setApplicationDetails(details);
      return details;
    } catch (error) {
      if (detailsRequestId.current === requestId) {
        setApplicationDetails(null);
        setDetailsError(
          error.response?.status === 404
            ? "This application could not be found or is no longer available."
            : getErrorMessage(
                error,
                "Unable to load application details. Please try again."
              )
        );
      }

      return null;
    } finally {
      if (detailsRequestId.current === requestId) {
        setDetailsLoading(false);
      }
    }
  };

  const fetchInternalNotes = async (applicationId) => {
    const requestId = ++notesRequestId.current;

    if (activeDetailsApplicationId.current !== applicationId) {
      return null;
    }

    setNotesApplicationId(applicationId);
    setNotesLoading(true);
    setNotesError(null);

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      setInternalNotes([]);
      setNotesError("Internal notes are unavailable for this application.");
      setNotesLoading(false);
      return null;
    }

    try {
      const notes = await recruiterService.getRecruiterNotes(applicationId);

      if (!Array.isArray(notes)) {
        throw new Error("Unexpected internal notes response.");
      }

      if (
        notesRequestId.current !== requestId ||
        activeDetailsApplicationId.current !== applicationId
      ) {
        return null;
      }

      setInternalNotes(notes);
      return notes;
    } catch (error) {
      if (
        notesRequestId.current === requestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setInternalNotes([]);
        setNotesError(
          getErrorMessage(error, "Unable to load internal notes. Please retry.")
        );
      }

      return null;
    } finally {
      if (
        notesRequestId.current === requestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setNotesLoading(false);
      }
    }
  };

  const fetchApplicationAssessments = async (applicationId) => {
    const requestId = ++assessmentsRequestId.current;

    if (activeDetailsApplicationId.current !== applicationId) {
      return false;
    }

    setAssessmentsApplicationId(applicationId);
    setAssessmentsLoading(true);
    setAssessmentsError(null);

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      setApplicationAssessments([]);
      setAssessmentsError("Assessments are unavailable for this application.");
      setAssessmentsLoading(false);
      return false;
    }

    try {
      const records =
        await recruiterService.getApplicationAssessments(applicationId);

      if (!Array.isArray(records)) {
        throw new Error("Unexpected application assessments response.");
      }

      if (
        assessmentsRequestId.current !== requestId ||
        activeDetailsApplicationId.current !== applicationId
      ) {
        return false;
      }

      setApplicationAssessments(records);
      return true;
    } catch (error) {
      if (
        assessmentsRequestId.current === requestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setApplicationAssessments([]);
        setAssessmentsError(
          getErrorMessage(
            error,
            "Unable to load assessments. Please retry."
          )
        );
      }

      return false;
    } finally {
      if (
        assessmentsRequestId.current === requestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setAssessmentsLoading(false);
      }
    }
  };

  const fetchApplicationInterviews = async (applicationId) => {
    const requestId = ++interviewsRequestId.current;

    if (activeDetailsApplicationId.current !== applicationId) {
      return;
    }

    setInterviewsApplicationId(applicationId);
    setInterviewsLoading(true);
    setInterviewsError(null);
    setInterviewsLoaded(false);

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      setApplicationInterviews([]);
      setInterviewsError("Interviews are unavailable for this application.");
      setInterviewsLoading(false);
      return false;
    }

    try {
      const records =
        await recruiterService.getApplicationInterviews(applicationId);

      if (!Array.isArray(records)) {
        throw new Error("Unexpected application interviews response.");
      }

      if (
        interviewsRequestId.current !== requestId ||
        activeDetailsApplicationId.current !== applicationId
      ) {
        return false;
      }

      setApplicationInterviews(records);
      setInterviewsLoaded(true);
      const currentEditingInterview = editingInterviewRef.current;
      if (
        currentEditingInterview?.application_id === applicationId &&
        !records.some(
          (interview) =>
            interview.id === currentEditingInterview.id &&
            interview.status === "scheduled"
        )
      ) {
        clearInterviewEditor();
      }
      const currentNoShowTarget = noShowTargetRef.current;
      if (
        currentNoShowTarget?.application_id === applicationId &&
        !records.some(
          (interview) =>
            interview.id === currentNoShowTarget.id &&
            interview.status === "scheduled"
        )
      ) {
        clearNoShowConfirmation();
        showToast.error(
          "This interview is no longer scheduled and cannot be marked as no-show."
        );
      }
      const currentEvaluatingId = evaluatingInterviewIdRef.current;
      if (
        currentEvaluatingId !== null &&
        !records.some(
          (interview) =>
            interview.id === currentEvaluatingId &&
            interview.status === "scheduled"
        )
      ) {
        clearInterviewEvaluation();
      }
      return true;
    } catch (error) {
      if (
        interviewsRequestId.current === requestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setApplicationInterviews([]);
        setInterviewsError(
          getErrorMessage(error, "Unable to load interviews. Please retry.")
        );
      }
      return false;
    } finally {
      if (
        interviewsRequestId.current === requestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setInterviewsLoading(false);
      }
    }
  };

  const resetInterviewForm = () => {
    setInterviewRoundNumber("");
    setInterviewTitle("");
    setInterviewDescription("");
    setInterviewScheduledAt("");
    setInterviewDuration("60");
    setInterviewMode("online");
    setInterviewMeetingLink("");
    setInterviewLocation("");
    setInterviewerName("");
    setInterviewerEmail("");
    setInterviewFormError(null);
  };

  const handleCreateInterview = async (event) => {
    event.preventDefault();

    const applicationId = detailsTarget?.application_id;
    if (interviewMutationInFlight.current) return;

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      setInterviewFormError("Select an application before scheduling.");
      return;
    }

    if (
      applicationDetails?.application_id !== applicationId ||
      !INTERVIEW_SCHEDULABLE_STATUSES.includes(applicationDetails?.status)
    ) {
      setInterviewFormError(
        "Interviews can only be scheduled for shortlisted, assessment, or interview applications."
      );
      return;
    }

    if (!interviewsLoaded || interviewsApplicationId !== applicationId) {
      setInterviewFormError(
        "Load the current interview list before scheduling to check for duplicate rounds."
      );
      return;
    }

    const roundNumber = Number(interviewRoundNumber);
    if (!Number.isSafeInteger(roundNumber) || roundNumber < 1) {
      setInterviewFormError("Round number must be a whole number of at least 1.");
      return;
    }

    if (
      applicationInterviews.some(
        (interview) => interview.round_number === roundNumber
      )
    ) {
      setInterviewFormError(
        `Round ${roundNumber} already exists. Choose a different round number.`
      );
      return;
    }

    const trimmedTitle = interviewTitle.trim();
    if (!trimmedTitle || trimmedTitle.length > 255) {
      setInterviewFormError(
        "Title is required and must be no more than 255 characters."
      );
      return;
    }

    const scheduledDate = parseBrowserLocalDateTime(interviewScheduledAt);
    if (!scheduledDate) {
      setInterviewFormError(
        "Enter a valid date and time in your browser's local time."
      );
      return;
    }

    if (!isFutureDate(scheduledDate)) {
      setInterviewFormError("The interview must be scheduled in the future.");
      return;
    }

    const duration = Number(interviewDuration);
    if (
      !Number.isSafeInteger(duration) ||
      duration < 15 ||
      duration > 480
    ) {
      setInterviewFormError("Duration must be a whole number from 15 to 480 minutes.");
      return;
    }

    if (interviewMeetingLink.length > 1000) {
      setInterviewFormError("Meeting link cannot exceed 1000 characters.");
      return;
    }

    if (interviewLocation.length > 500) {
      setInterviewFormError("Location cannot exceed 500 characters.");
      return;
    }

    if (interviewerName.length > 255) {
      setInterviewFormError("Interviewer name cannot exceed 255 characters.");
      return;
    }

    if (interviewerEmail.length > 255) {
      setInterviewFormError("Interviewer email cannot exceed 255 characters.");
      return;
    }

    if (!["online", "offline", "phone"].includes(interviewMode)) {
      setInterviewFormError("Choose a valid interview mode.");
      return;
    }

    const payload = {
      round_number: roundNumber,
      title: trimmedTitle,
      description: interviewDescription.trim() || null,
      scheduled_at: scheduledDate.toISOString(),
      duration_minutes: duration,
      mode: interviewMode,
      meeting_link: interviewMeetingLink.trim() || null,
      location: interviewLocation.trim() || null,
      interviewer_name: interviewerName.trim() || null,
      interviewer_email: interviewerEmail.trim() || null,
    };

    interviewMutationInFlight.current = true;
    setInterviewSubmitting(true);
    setInterviewFormError(null);
    const mutationRequestId = interviewMutationRequestId.current;

    try {
      await recruiterService.createApplicationInterview(
        applicationId,
        payload
      );

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview scheduled for application #${applicationId}.`
        );
        return;
      }

      const [interviewsRefreshed, refreshedDetails] = await Promise.all([
        fetchApplicationInterviews(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview scheduled for application #${applicationId}.`
        );
        return;
      }

      if (interviewsRefreshed && refreshedDetails) {
        if (interviewMutationRequestId.current === mutationRequestId) {
          resetInterviewForm();
        }
        showToast.success("Interview scheduled successfully.");
      } else {
        showToast.error(
          "Interview scheduled, but the displayed interview list or application details could not be refreshed."
        );
      }
    } catch (error) {
      const message = getValidationErrorMessage(
        error,
        "Unable to schedule the interview. Please review the details and try again."
      );
      if (
        interviewMutationRequestId.current === mutationRequestId &&
        activeDetailsApplicationId.current === applicationId
      ) {
        setInterviewFormError(message);
        showToast.error(message);
      }
    } finally {
      interviewMutationInFlight.current = false;
      setInterviewSubmitting(false);
    }
  };

  const clearInterviewEditor = () => {
    interviewUpdateRequestId.current += 1;
    editingInterviewRef.current = null;
    setEditingInterview(null);
    setInterviewEditForm(null);
    setInterviewUpdateError(null);
  };

  const handleStartInterviewEdit = (interview) => {
    const applicationId = detailsTarget?.application_id;

    if (
      interview.status !== "scheduled" ||
      interview.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      interviewUpdateInFlight.current ||
      cancellationInFlight.current ||
      evaluationInFlight.current ||
      noShowInFlight.current ||
      evaluatingInterviewIdRef.current !== null ||
      noShowTargetRef.current !== null ||
      Boolean(interviewToCancel) ||
      Boolean(interviewToMarkNoShow)
    ) {
      return;
    }

    interviewUpdateRequestId.current += 1;
    editingInterviewRef.current = interview;
    setEditingInterview(interview);
    setInterviewEditForm({
      scheduledAt: toBrowserLocalDateTimeInput(interview.scheduled_at),
      durationMinutes: String(interview.duration_minutes ?? ""),
      mode: interview.mode ?? "",
      meetingLink: interview.meeting_link ?? "",
      location: interview.location ?? "",
      interviewerName: interview.interviewer_name ?? "",
      interviewerEmail: interview.interviewer_email ?? "",
    });
    setInterviewUpdateError(null);
  };

  const handleUpdateInterview = async (event, interview) => {
    event.preventDefault();

    const applicationId = detailsTarget?.application_id;
    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      activeDetailsApplicationId.current !== applicationId ||
      interview.application_id !== applicationId ||
      interviewUpdateInFlight.current ||
      cancellationInFlight.current ||
      editingInterview?.id !== interview.id ||
      !interviewEditForm ||
      evaluationInFlight.current ||
      noShowInFlight.current ||
      evaluatingInterviewIdRef.current !== null ||
      noShowTargetRef.current !== null ||
      Boolean(interviewToCancel) ||
      Boolean(interviewToMarkNoShow)
    ) {
      return;
    }

    if (interview.status !== "scheduled") {
      setInterviewUpdateError(
        "This interview is no longer scheduled and can no longer be rescheduled."
      );
      return;
    }

    const scheduleDate = parseBrowserLocalDateTime(
      interviewEditForm.scheduledAt
    );
    if (!scheduleDate) {
      setInterviewUpdateError(
        "Enter a valid date and time in your browser's local time."
      );
      return;
    }

    const originalLocalSchedule = toBrowserLocalDateTimeInput(
      interview.scheduled_at
    );
    const scheduleChanged =
      interviewEditForm.scheduledAt !== originalLocalSchedule;
    if (scheduleChanged && !isFutureDate(scheduleDate)) {
      setInterviewUpdateError("The interview must be rescheduled in the future.");
      return;
    }

    const duration = Number(interviewEditForm.durationMinutes);
    if (
      !Number.isSafeInteger(duration) ||
      duration < 15 ||
      duration > 480
    ) {
      setInterviewUpdateError(
        "Duration must be a whole number from 15 to 480 minutes."
      );
      return;
    }

    if (!["online", "offline", "phone"].includes(interviewEditForm.mode)) {
      setInterviewUpdateError("Choose a valid interview mode.");
      return;
    }

    const stringFields = [
      {
        key: "meeting_link",
        value: interviewEditForm.meetingLink,
        original: interview.meeting_link,
        maxLength: 1000,
        label: "Meeting link",
      },
      {
        key: "location",
        value: interviewEditForm.location,
        original: interview.location,
        maxLength: 500,
        label: "Location",
      },
      {
        key: "interviewer_name",
        value: interviewEditForm.interviewerName,
        original: interview.interviewer_name,
        maxLength: 255,
        label: "Interviewer name",
      },
      {
        key: "interviewer_email",
        value: interviewEditForm.interviewerEmail,
        original: interview.interviewer_email,
        maxLength: 255,
        label: "Interviewer email",
      },
    ];

    const tooLongField = stringFields.find(
      (field) => field.value.length > field.maxLength
    );
    if (tooLongField) {
      setInterviewUpdateError(
        `${tooLongField.label} cannot exceed ${tooLongField.maxLength} characters.`
      );
      return;
    }

    const payload = {};
    if (scheduleChanged) {
      payload.scheduled_at = scheduleDate.toISOString();
    }
    if (duration !== interview.duration_minutes) {
      payload.duration_minutes = duration;
    }
    if (interviewEditForm.mode !== interview.mode) {
      payload.mode = interviewEditForm.mode;
    }

    for (const field of stringFields) {
      const originalValue = field.original ?? "";
      if (field.value === originalValue) continue;

      const nextValue = field.value.trim() || null;
      const comparableOriginal = originalValue || null;
      if (nextValue !== comparableOriginal) {
        payload[field.key] = nextValue;
      }
    }

    if (Object.keys(payload).length === 0) {
      setInterviewUpdateError("Make at least one change before saving.");
      return;
    }

    interviewUpdateInFlight.current = true;
    setInterviewUpdating(true);
    setInterviewUpdateError(null);
    const requestId = interviewUpdateRequestId.current;

    try {
      await recruiterService.updateApplicationInterview(interview.id, payload);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview updated for application #${applicationId}.`
        );
        return;
      }

      if (interviewUpdateRequestId.current === requestId) {
        editingInterviewRef.current = null;
        setEditingInterview(null);
        setInterviewEditForm(null);
      }

      const [interviewsRefreshed, detailsRefreshed] = await Promise.all([
        fetchApplicationInterviews(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview updated for application #${applicationId}.`
        );
      } else if (interviewsRefreshed && detailsRefreshed) {
        showToast.success("Interview updated successfully.");
      } else {
        showToast.error(
          "Interview updated, but the displayed interview list or application details could not be refreshed."
        );
      }
    } catch (error) {
      const detail = error.response?.data?.detail;
      const noLongerScheduled =
        typeof detail === "string" &&
        /only scheduled interviews can be updated/i.test(detail);

      if (activeDetailsApplicationId.current !== applicationId) {
        return;
      }

      if (noLongerScheduled) {
        const message =
          "This interview is no longer scheduled and can no longer be rescheduled.";
        if (editingInterview?.id === interview.id) {
          clearInterviewEditor();
        }
        showToast.error(message);
        await fetchApplicationInterviews(applicationId);
        return;
      }

      if (interviewUpdateRequestId.current !== requestId) return;

      const message = getValidationErrorMessage(
        error,
        "Unable to update the interview. Please review the details and try again."
      );
      setInterviewUpdateError(message);
      showToast.error(message);
    } finally {
      interviewUpdateInFlight.current = false;
      setInterviewUpdating(false);
    }
  };

  const clearInterviewCancellation = () => {
    cancellationRequestId.current += 1;
    setInterviewToCancel(null);
  };

  const handleRequestInterviewCancellation = (interview) => {
    const applicationId = detailsTarget?.application_id;

    if (
      interview.status !== "scheduled" ||
      interview.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      cancellationInFlight.current ||
      interviewUpdateInFlight.current ||
      evaluationInFlight.current ||
      noShowInFlight.current ||
      evaluatingInterviewIdRef.current !== null ||
      noShowTargetRef.current !== null ||
      Boolean(interviewToCancel) ||
      Boolean(interviewToMarkNoShow)
    ) {
      return;
    }

    cancellationRequestId.current += 1;
    setInterviewToCancel(interview);
  };

  const handleCancelInterview = async () => {
    const interview = interviewToCancel;
    const applicationId = detailsTarget?.application_id;

    if (
      !interview ||
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      interview.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      interview.status !== "scheduled" ||
      cancellationInFlight.current ||
      interviewUpdateInFlight.current ||
      evaluationInFlight.current ||
      noShowInFlight.current ||
      evaluatingInterviewIdRef.current !== null ||
      noShowTargetRef.current !== null ||
      Boolean(interviewToMarkNoShow)
    ) {
      return;
    }

    cancellationInFlight.current = true;
    setCancellationSubmitting(true);
    setCancellingInterviewId(interview.id);
    const requestId = cancellationRequestId.current;

    try {
      await recruiterService.cancelApplicationInterview(interview.id);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview cancelled for application #${applicationId}.`
        );
        return;
      }

      if (cancellationRequestId.current === requestId) {
        setInterviewToCancel(null);
      }
      showToast.success("Interview cancelled successfully.");

      const [interviewsRefreshed, detailsRefreshed] = await Promise.all([
        fetchApplicationInterviews(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (
        activeDetailsApplicationId.current === applicationId &&
        (!interviewsRefreshed || !detailsRefreshed)
      ) {
        showToast.error(
          "Interview cancelled, but the displayed interview list or application details could not be refreshed."
        );
      }
    } catch (error) {
      if (
        activeDetailsApplicationId.current !== applicationId ||
        cancellationRequestId.current !== requestId
      ) {
        return;
      }

      const detail = error.response?.data?.detail;
      if (
        typeof detail === "string" &&
        /only scheduled interviews can be cancelled/i.test(detail)
      ) {
        setInterviewToCancel(null);
        showToast.error(
          "This interview is no longer scheduled and cannot be cancelled."
        );
        await fetchApplicationInterviews(applicationId);
      } else {
        showToast.error(
          getValidationErrorMessage(
            error,
            "Unable to cancel the interview. Please try again."
          )
        );
      }
    } finally {
      cancellationInFlight.current = false;
      setCancellationSubmitting(false);
      setCancellingInterviewId(null);
    }
  };

  const clearInterviewEvaluation = () => {
    evaluationRequestId.current += 1;
    evaluatingInterviewIdRef.current = null;
    setEvaluatingInterviewId(null);
    setEvaluationScore("");
    setEvaluationFeedback("");
    setEvaluationError(null);
  };

  const handleStartInterviewEvaluation = (interview) => {
    const applicationId = detailsTarget?.application_id;

    if (
      interview.status !== "scheduled" ||
      !hasInterviewEnded(interview) ||
      interview.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      evaluationInFlight.current ||
      cancellationInFlight.current ||
      interviewUpdateInFlight.current ||
      noShowInFlight.current ||
      noShowTargetRef.current !== null ||
      Boolean(editingInterviewRef.current) ||
      Boolean(interviewToCancel) ||
      Boolean(interviewToMarkNoShow) ||
      (evaluatingInterviewIdRef.current !== null &&
        evaluatingInterviewIdRef.current !== interview.id)
    ) {
      return;
    }

    evaluationRequestId.current += 1;
    evaluatingInterviewIdRef.current = interview.id;
    setEvaluatingInterviewId(interview.id);
    setEvaluationScore("");
    setEvaluationFeedback("");
    setEvaluationError(null);
  };

  const handleEvaluateInterview = async (event, interview) => {
    event.preventDefault();

    const applicationId = detailsTarget?.application_id;
    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      activeDetailsApplicationId.current !== applicationId ||
      interview.application_id !== applicationId ||
      interview.status !== "scheduled" ||
      evaluatingInterviewIdRef.current !== interview.id ||
      evaluationInFlight.current ||
      cancellationInFlight.current ||
      interviewUpdateInFlight.current ||
      noShowInFlight.current ||
      noShowTargetRef.current !== null ||
      Boolean(editingInterviewRef.current) ||
      Boolean(interviewToCancel) ||
      Boolean(interviewToMarkNoShow)
    ) {
      return;
    }

    if (!hasInterviewEnded(interview)) {
      const message =
        "Evaluation is available only after the scheduled interview end time.";
      setEvaluationError(message);
      showToast.error(message);
      return;
    }

    if (!evaluationScore.trim()) {
      setEvaluationError("Score is required and must be an integer from 0 to 100.");
      return;
    }

    const score = Number(evaluationScore);
    if (!Number.isSafeInteger(score) || score < 0 || score > 100) {
      setEvaluationError("Score must be an integer from 0 to 100.");
      return;
    }

    if (evaluationFeedback.length > 5000) {
      setEvaluationError("Feedback cannot exceed 5000 characters.");
      return;
    }

    const feedback = evaluationFeedback.trim();
    if (!feedback) {
      setEvaluationError("Feedback is required.");
      return;
    }

    evaluationInFlight.current = true;
    setEvaluationSubmitting(true);
    setEvaluationError(null);
    const requestId = evaluationRequestId.current;

    try {
      await recruiterService.evaluateApplicationInterview(interview.id, {
        score,
        feedback,
      });

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview evaluation saved for application #${applicationId}.`
        );
        return;
      }

      if (evaluationRequestId.current === requestId) {
        clearInterviewEvaluation();
      }
      showToast.success("Interview evaluation saved.");

      const [interviewsRefreshed, detailsRefreshed] = await Promise.all([
        fetchApplicationInterviews(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (
        activeDetailsApplicationId.current === applicationId &&
        (!interviewsRefreshed || !detailsRefreshed)
      ) {
        showToast.error(
          "Interview evaluation saved, but the displayed interview list or application details could not be refreshed."
        );
      }
    } catch (error) {
      if (
        activeDetailsApplicationId.current !== applicationId ||
        evaluationRequestId.current !== requestId
      ) {
        return;
      }

      const detail = error.response?.data?.detail;
      if (
        typeof detail === "string" &&
        /only scheduled interviews can be evaluated/i.test(detail)
      ) {
        const message =
          "This interview is no longer scheduled and cannot be evaluated.";
        clearInterviewEvaluation();
        showToast.error(message);
        await fetchApplicationInterviews(applicationId);
      } else if (
        typeof detail === "string" &&
        /cannot be evaluated before its scheduled end time/i.test(detail)
      ) {
        const message =
          "The interview cannot be evaluated until its scheduled end time has passed.";
        setEvaluationError(message);
        showToast.error(message);
      } else {
        const message = getValidationErrorMessage(
          error,
          "Unable to evaluate the interview. Please review the score and feedback."
        );
        setEvaluationError(message);
        showToast.error(message);
      }
    } finally {
      evaluationInFlight.current = false;
      setEvaluationSubmitting(false);
    }
  };

  const clearNoShowConfirmation = () => {
    noShowRequestId.current += 1;
    noShowTargetRef.current = null;
    setInterviewToMarkNoShow(null);
    setNoShowError(null);
  };

  const handleRequestNoShow = (interview) => {
    const applicationId = detailsTarget?.application_id;

    if (
      interview.status !== "scheduled" ||
      interview.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      noShowInFlight.current ||
      evaluationInFlight.current ||
      cancellationInFlight.current ||
      interviewUpdateInFlight.current ||
      Boolean(interviewToCancel) ||
      evaluatingInterviewIdRef.current !== null ||
      Boolean(editingInterviewRef.current) ||
      noShowTargetRef.current !== null
    ) {
      return;
    }

    if (!hasInterviewEnded(interview)) {
      showToast.error(
        "No-show can be marked only after the scheduled interview end time."
      );
      return;
    }

    noShowRequestId.current += 1;
    noShowTargetRef.current = interview;
    setInterviewToMarkNoShow(interview);
    setNoShowError(null);
  };

  const handleMarkInterviewNoShow = async () => {
    const interview = interviewToMarkNoShow;
    const applicationId = detailsTarget?.application_id;

    if (
      !interview ||
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      interview.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      interview.status !== "scheduled" ||
      noShowInFlight.current ||
      evaluationInFlight.current ||
      cancellationInFlight.current ||
      interviewUpdateInFlight.current ||
      evaluatingInterviewIdRef.current !== null ||
      Boolean(editingInterviewRef.current) ||
      Boolean(interviewToCancel) ||
      noShowTargetRef.current !== interview
    ) {
      return;
    }

    if (!hasInterviewEnded(interview)) {
      const message =
        "No-show can be marked only after the scheduled interview end time.";
      setNoShowError(message);
      showToast.error(message);
      return;
    }

    noShowInFlight.current = true;
    setNoShowSubmitting(true);
    setNoShowError(null);
    const requestId = noShowRequestId.current;

    try {
      await recruiterService.markApplicationInterviewNoShow(interview.id);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success(
          `Interview marked as no-show for application #${applicationId}.`
        );
        return;
      }

      if (noShowRequestId.current === requestId) {
        noShowTargetRef.current = null;
        setInterviewToMarkNoShow(null);
      }
      if (evaluatingInterviewIdRef.current === interview.id) {
        clearInterviewEvaluation();
      }
      showToast.success("Interview marked as no-show.");

      const [interviewsRefreshed, detailsRefreshed] = await Promise.all([
        fetchApplicationInterviews(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (
        activeDetailsApplicationId.current === applicationId &&
        (!interviewsRefreshed || !detailsRefreshed)
      ) {
        showToast.error(
          "Interview marked as no-show, but the displayed interview list or application details could not be refreshed."
        );
      }
    } catch (error) {
      if (
        activeDetailsApplicationId.current !== applicationId ||
        noShowRequestId.current !== requestId
      ) {
        return;
      }

      const detail = error.response?.data?.detail;
      if (
        typeof detail === "string" &&
        /only scheduled interviews can be marked as no-show/i.test(detail)
      ) {
        noShowTargetRef.current = null;
        setInterviewToMarkNoShow(null);
        showToast.error(
          "This interview is no longer scheduled and cannot be marked as no-show."
        );
        await fetchApplicationInterviews(applicationId);
      } else if (
        typeof detail === "string" &&
        /cannot be marked as no-show before its scheduled end time/i.test(
          detail
        )
      ) {
        const message =
          "The interview cannot be marked as no-show until its scheduled end time has passed.";
        setNoShowError(message);
        showToast.error(message);
      } else {
        const message = getValidationErrorMessage(
          error,
          "Unable to mark the interview as no-show. Please try again."
        );
        setNoShowError(message);
        showToast.error(message);
      }
    } finally {
      noShowInFlight.current = false;
      setNoShowSubmitting(false);
    }
  };

  const resetAssessmentForm = () => {
    setAssessmentTitle("");
    setAssessmentDescription("");
    setAssessmentInstructions("");
    setAssessmentUrl("");
    setAssessmentDeadline("");
  };

  const handleCreateAssessment = async (event) => {
    event.preventDefault();
    const applicationId = detailsTarget?.application_id;

    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      activeDetailsApplicationId.current !== applicationId ||
      assessmentMutationInFlight.current
    ) {
      return;
    }

    if (!assessmentTitle.trim()) {
      showToast.error("Assessment title is required.");
      return;
    }
    if (assessmentTitle.trim().length > 255) {
      showToast.error("Assessment title cannot exceed 255 characters.");
      return;
    }
    if (assessmentUrl.length > 1000) {
      showToast.error("Assessment URL cannot exceed 1000 characters.");
      return;
    }

    let deadline = null;
    if (assessmentDeadline) {
      const parsedDeadline = new Date(assessmentDeadline);
      if (Number.isNaN(parsedDeadline.getTime())) {
        showToast.error("Enter a valid assessment deadline.");
        return;
      }
      deadline = parsedDeadline.toISOString();
    }

    const payload = {
      title: assessmentTitle.trim(),
      ...(assessmentDescription.trim()
        ? { description: assessmentDescription }
        : {}),
      ...(assessmentInstructions.trim()
        ? { instructions: assessmentInstructions }
        : {}),
      ...(assessmentUrl.trim()
        ? { assessment_url: assessmentUrl.trim() }
        : {}),
      ...(deadline ? { deadline } : {}),
    };

    assessmentMutationInFlight.current = true;
    setAssessmentSubmitting(true);

    try {
      await recruiterService.createApplicationAssessment(
        applicationId,
        payload
      );
      resetAssessmentForm();

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success("Assessment assigned successfully.");
        return;
      }

      const [listRefreshed, details] = await Promise.all([
        fetchApplicationAssessments(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success("Assessment assigned successfully.");
        return;
      }

      if (listRefreshed && details) {
        showToast.success("Assessment assigned successfully.");
      } else {
        showToast.warning(
          "Assessment assigned successfully, but the assessment list or application details could not be refreshed."
        );
      }
    } catch (error) {
      showToast.error(
        getValidationErrorMessage(
          error,
          "Unable to assign the assessment. Please check the details and try again."
        )
      );
    } finally {
      assessmentMutationInFlight.current = false;
      setAssessmentSubmitting(false);
    }
  };

  const resetAssessmentReviewForm = () => {
    setReviewingAssessmentId(null);
    setReviewScore("");
    setReviewFeedback("");
  };

  const handleReviewAssessment = async (event, assessment) => {
    event.preventDefault();
    const applicationId = detailsTarget?.application_id;

    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      assessment.application_id !== applicationId ||
      assessment.recruiter_id !== currentUser?.id ||
      activeDetailsApplicationId.current !== applicationId ||
      !REVIEWABLE_ASSESSMENT_STATUSES.includes(assessment.status) ||
      reviewMutationInFlight.current
    ) {
      return;
    }

    const score = Number(reviewScore);
    if (
      reviewScore.trim() === "" ||
      !Number.isInteger(score) ||
      score < 0 ||
      score > 100
    ) {
      showToast.error("Score must be an integer from 0 to 100.");
      return;
    }
    if (!reviewFeedback.trim()) {
      showToast.error("Recruiter feedback cannot be empty.");
      return;
    }
    if (reviewFeedback.length > 5000) {
      showToast.error("Recruiter feedback cannot exceed 5000 characters.");
      return;
    }

    reviewMutationInFlight.current = true;
    setReviewSubmitting(true);

    try {
      await recruiterService.reviewApplicationAssessment(assessment.id, {
        score,
        recruiter_feedback: reviewFeedback.trim(),
      });

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success("Assessment review saved.");
        return;
      }

      resetAssessmentReviewForm();
      const [listRefreshed, details] = await Promise.all([
        fetchApplicationAssessments(applicationId),
        fetchApplicationDetails(applicationId),
      ]);

      if (activeDetailsApplicationId.current !== applicationId) {
        showToast.success("Assessment review saved.");
        return;
      }

      if (listRefreshed && details) {
        showToast.success("Assessment review saved.");
      } else {
        showToast.warning(
          "Assessment review was saved, but the displayed assessment list or application details could not be refreshed."
        );
      }
    } catch (error) {
      showToast.error(
        getValidationErrorMessage(
          error,
          "Unable to save the assessment review. Please check the score and feedback."
        )
      );
    } finally {
      reviewMutationInFlight.current = false;
      setReviewSubmitting(false);
    }
  };

  const handleCreateInternalNote = async (event) => {
    event.preventDefault();
    const applicationId = detailsTarget?.application_id;
    const content = newNoteContent;

    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      activeDetailsApplicationId.current !== applicationId ||
      noteMutationInFlight.current
    ) {
      return;
    }
    if (!content.trim()) {
      showToast.error("Internal note cannot be empty.");
      return;
    }
    if (content.length > 5000) {
      showToast.error("Internal notes cannot exceed 5000 characters.");
      return;
    }

    noteMutationInFlight.current = true;
    setNoteSubmitting(true);

    try {
      await recruiterService.createRecruiterNote(applicationId, content);
      showToast.success("Internal note created.");

      if (activeDetailsApplicationId.current === applicationId) {
        setNewNoteContent("");
        await fetchInternalNotes(applicationId);
      }
    } catch (error) {
      showToast.error(
        getErrorMessage(error, "Unable to create the internal note.")
      );
    } finally {
      noteMutationInFlight.current = false;
      setNoteSubmitting(false);
    }
  };

  const handleUpdateInternalNote = async (event, note) => {
    event.preventDefault();
    const applicationId = detailsTarget?.application_id;
    const content = editingNoteContent;

    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      note.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      noteMutationInFlight.current
    ) {
      return;
    }
    if (note.recruiter_id !== currentUser?.id) {
      showToast.error("You can only edit notes you created.");
      return;
    }
    if (!content.trim()) {
      showToast.error("Internal note cannot be empty.");
      return;
    }
    if (content.length > 5000) {
      showToast.error("Internal notes cannot exceed 5000 characters.");
      return;
    }

    noteMutationInFlight.current = true;
    setNoteSubmitting(true);

    try {
      await recruiterService.updateRecruiterNote(note.id, content);
      showToast.success("Internal note updated.");

      if (activeDetailsApplicationId.current === applicationId) {
        setEditingNoteId(null);
        setEditingNoteContent("");
        await fetchInternalNotes(applicationId);
      }
    } catch (error) {
      showToast.error(
        getErrorMessage(error, "Unable to update the internal note.")
      );
    } finally {
      noteMutationInFlight.current = false;
      setNoteSubmitting(false);
    }
  };

  const handleDeleteInternalNote = async () => {
    const note = noteToDelete;
    const applicationId = detailsTarget?.application_id;

    if (
      !note ||
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      note.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      noteMutationInFlight.current
    ) {
      return;
    }
    if (note.recruiter_id !== currentUser?.id) {
      showToast.error("You can only delete notes you created.");
      setNoteToDelete(null);
      return;
    }

    noteMutationInFlight.current = true;
    setNoteSubmitting(true);
    setNoteDeletingId(note.id);

    try {
      await recruiterService.deleteRecruiterNote(note.id);
      showToast.success("Internal note deleted.");

      if (activeDetailsApplicationId.current === applicationId) {
        setNoteToDelete(null);
        if (editingNoteId === note.id) {
          setEditingNoteId(null);
          setEditingNoteContent("");
        }
        await fetchInternalNotes(applicationId);
      }
    } catch (error) {
      showToast.error(
        getErrorMessage(error, "Unable to delete the internal note.")
      );
    } finally {
      noteMutationInFlight.current = false;
      setNoteSubmitting(false);
      setNoteDeletingId(null);
    }
  };

  const initializeDetails = (applicant) => {
    const applicationId = applicant.application_id;
    const jobId = applicant.job_id;
    setDetailsTarget(applicant);
    setApplicationDetails(null);
    setDetailsError(null);
    setStatusUpdateValue("");
    setStatusUpdateError(null);
    setDetailsLoading(false);
    setDetailSection("overview");
    setShowAllStrengths(false);
    setShowAllWeaknesses(false);
    activeDetailsApplicationId.current = applicationId;
    notesRequestId.current += 1;
    assessmentsRequestId.current += 1;
    interviewsRequestId.current += 1;
    interviewMutationRequestId.current += 1;
    clearInterviewEditor();
    clearInterviewCancellation();
    clearInterviewEvaluation();
    clearNoShowConfirmation();
    setInternalNotes([]);
    setNotesApplicationId(applicationId);
    setNotesLoading(false);
    setNotesError(null);
    setNewNoteContent("");
    setEditingNoteId(null);
    setEditingNoteContent("");
    setNoteToDelete(null);
    setApplicationAssessments([]);
    setAssessmentsApplicationId(applicationId);
    setAssessmentsLoading(false);
    setAssessmentsError(null);
    setApplicationInterviews([]);
    setInterviewsApplicationId(applicationId);
    setInterviewsLoading(false);
    setInterviewsError(null);
    setInterviewsLoaded(false);
    resetInterviewForm();
    resetAssessmentForm();
    resetAssessmentReviewForm();
    if (isValidJobId(jobId)) {
      selectedJobIdRef.current = String(jobId);
      setSelectedJobId(String(jobId));
      fetchRankedApplicants(jobId);
    }
    fetchApplicationDetails(applicationId);
    fetchInternalNotes(applicationId);
    fetchApplicationAssessments(applicationId);
    fetchApplicationInterviews(applicationId);
  };

  const handleOpenDetails = (applicant) => {
    if (!Number.isSafeInteger(applicant?.application_id)) return;

    const jobId = selectedJobIdNumber;
    navigate(`/recruiter/applicants/${applicant.application_id}`, {
      state: {
        applicant: {
          ...applicant,
          ...(isValidJobId(jobId) ? { job_id: jobId } : {}),
        },
        jobId,
        selectedJobId: jobId,
      },
    });
  };

  const resolveDetailsRoute = async (routeId, routeState) => {
    const requestId = ++detailRouteRequestId.current;
    const applicationId = Number(routeId);

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      activeDetailsApplicationId.current = null;
      setDetailsTarget({ application_id: routeId });
      setDetailsLoading(false);
      setDetailsError("This application link is invalid.");
      return;
    }

    const routeApplicant = routeState?.applicant;
    const routeJobId = Number(routeState?.jobId ?? routeApplicant?.job_id);
    if (
      routeApplicant?.application_id === applicationId &&
      isValidJobId(routeJobId)
    ) {
      initializeDetails({ ...routeApplicant, job_id: routeJobId });
      return;
    }

    activeDetailsApplicationId.current = applicationId;
    setDetailsTarget({ application_id: applicationId });
    setApplicationDetails(null);
    setDetailsLoading(true);
    setDetailsError(null);

    try {
      const receivedApplications =
        await recruiterService.getReceivedApplications();
      if (detailRouteRequestId.current !== requestId) return;
      if (!Array.isArray(receivedApplications)) {
        throw new Error("Unexpected applications response.");
      }

      const application = receivedApplications.find(
        (record) =>
          (record.id ?? record.application_id) === applicationId
      );
      if (!application || !isValidJobId(application.job_id)) {
        activeDetailsApplicationId.current = null;
        setDetailsLoading(false);
        setDetailsError(
          "This application could not be found or is no longer available."
        );
        return;
      }

      initializeDetails({
        ...application,
        application_id: application.application_id ?? application.id,
        job_id: application.job_id,
      });
    } catch (error) {
      if (detailRouteRequestId.current === requestId) {
        activeDetailsApplicationId.current = null;
        setDetailsLoading(false);
        setDetailsError(
          getErrorMessage(
            error,
            "Unable to resolve this application. Please try again."
          )
        );
      }
    }
  };

  const resolveDetailsRouteFromEffect = useEffectEvent(
    (routeId, routeState) => resolveDetailsRoute(routeId, routeState)
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchJobs();
    });

    return () => {
      cancelled = true;
      jobsRequestId.current += 1;
      applicantsRequestId.current += 1;
    };
  }, [fetchJobs]);

  useEffect(() => {
    if (!applicationIdParam) {
      activeDetailsApplicationId.current = null;
      return undefined;
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        resolveDetailsRouteFromEffect(applicationIdParam, location.state);
      }
    });

    return () => {
      cancelled = true;
      detailRouteRequestId.current += 1;
      detailsRequestId.current += 1;
      notesRequestId.current += 1;
      assessmentsRequestId.current += 1;
      interviewsRequestId.current += 1;
      activeDetailsApplicationId.current = null;
    };
  }, [applicationIdParam, location.state]);

  const selectedJob = jobs.find(
    (job) => String(job.id) === selectedJobId
  );
  const selectedJobIdNumber = selectedJob?.id;
  const hasValidSelectedJob = isValidJobId(selectedJobIdNumber);

  useEffect(() => {
    if (
      applicationIdParam ||
      jobsLoading ||
      !selectedJobId ||
      applicantsRequestId.current !== 0
    ) {
      return;
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled || applicantsRequestId.current !== 0) return;

      const job = jobs.find(
        (record) => String(record.id) === selectedJobId
      );
      if (job && isValidJobId(job.id)) {
        fetchRankedApplicants(job.id);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    applicationIdParam,
    fetchRankedApplicants,
    jobs,
    jobsLoading,
    selectedJobId,
  ]);

  const handleJobChange = (value) => {
    const nextJob = jobs.find(
      (job) => String(job.id) === value && isValidJobId(job.id)
    );

    applicantsRequestId.current += 1;
    selectedJobIdRef.current = nextJob ? value : "";
    setSelectedJobId(nextJob ? value : "");
    setApplicants([]);
    setApplicantsError(null);
    setApplicantsLoading(false);
    setSearch("");
    setStatusFilter("all");
    setSortBy("default");

    if (nextJob) {
      fetchRankedApplicants(nextJob.id);
    }
  };

  const handleRefreshApplicants = () => {
    if (hasValidSelectedJob) {
      fetchRankedApplicants(selectedJobIdNumber);
    }
  };

  const handleUpdateApplicationStatus = async (event) => {
    event.preventDefault();

    const applicationId = detailsTarget?.application_id;
    const nextStatus = statusUpdateValue;
    const jobId = detailsTarget?.job_id ?? selectedJobIdNumber;
    const allowedTransitions =
      APPLICATION_STATUS_TRANSITIONS[applicationDetails?.status] || [];

    if (
      !Number.isSafeInteger(applicationId) ||
      applicationId <= 0 ||
      applicationDetails?.application_id !== applicationId ||
      activeDetailsApplicationId.current !== applicationId ||
      statusUpdateInFlight.current
    ) {
      return;
    }

    if (!allowedTransitions.includes(nextStatus)) {
      const message = "Choose a valid next status for this application.";
      setStatusUpdateError(message);
      showToast.error(message);
      return;
    }

    if (!isValidJobId(jobId)) {
      const message = "Select a valid job before updating application status.";
      setStatusUpdateError(message);
      showToast.error(message);
      return;
    }

    statusUpdateInFlight.current = true;
    setStatusSubmitting(true);
    setStatusUpdateError(null);

    try {
      await recruiterService.updateApplicationStatus(applicationId, nextStatus);

      if (selectedJobIdRef.current === String(jobId)) {
        const [detailsRefreshed, applicantsRefreshed] = await Promise.all([
          activeDetailsApplicationId.current === applicationId
            ? fetchApplicationDetails(applicationId)
            : Promise.resolve(null),
          fetchRankedApplicants(jobId),
        ]);

        if (activeDetailsApplicationId.current !== applicationId) {
          showToast.success(
            `Application #${applicationId} status updated.`
          );
          return;
        }

        setStatusUpdateValue("");
        if (detailsRefreshed && applicantsRefreshed) {
          showToast.success("Application status updated.");
        } else {
          showToast.warning(
            "Application status updated, but the displayed applicant list or application details could not be refreshed."
          );
        }
      } else if (activeDetailsApplicationId.current === applicationId) {
        const detailsRefreshed =
          await fetchApplicationDetails(applicationId);
        setStatusUpdateValue("");
        if (detailsRefreshed) {
          showToast.success("Application status updated.");
        } else {
          showToast.warning(
            "Application status updated, but the application details could not be refreshed."
          );
        }
      } else {
        showToast.success(
          `Application #${applicationId} status updated.`
        );
      }
    } catch (error) {
      if (activeDetailsApplicationId.current !== applicationId) {
        return;
      }

      const detail = error.response?.data?.detail;
      const isTransitionConflict =
        error.response?.status === 400 &&
        typeof detail === "string" &&
        detail.startsWith("Cannot change application status");
      const message = isTransitionConflict
        ? "The application status changed before this update could be applied. Refreshing the current data."
        : getValidationErrorMessage(
            error,
            "Unable to update the application status. Please try again."
          );

      setStatusUpdateError(message);
      showToast.error(message);

      if (isTransitionConflict) {
        setStatusUpdateValue("");
        const [detailsRefreshed, applicantsRefreshed] = await Promise.all([
          fetchApplicationDetails(applicationId),
          selectedJobIdRef.current === String(jobId)
            ? fetchRankedApplicants(jobId)
            : Promise.resolve(false),
        ]);

        if (
          activeDetailsApplicationId.current === applicationId &&
          (!detailsRefreshed || !applicantsRefreshed)
        ) {
          showToast.warning(
            "The latest application data could not be fully refreshed."
          );
        }
      }
    } finally {
      statusUpdateInFlight.current = false;
      setStatusSubmitting(false);
    }
  };

  const resetControls = () => {
    setSearch("");
    setStatusFilter("all");
    setSortBy("default");
  };

  const visibleApplicants = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = applicants.filter((applicant) => {
      const name = applicant.candidate?.name || "";
      const email = applicant.candidate?.email || "";
      const matchesSearch =
        !query ||
        name.toLowerCase().includes(query) ||
        email.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "all" || applicant.status === statusFilter;

      return matchesSearch && matchesStatus;
    });

    if (sortBy === "default") {
      return filtered;
    }

    return filtered
      .map((applicant, index) => ({ applicant, index }))
      .sort((first, second) => {
        let comparison = 0;

        if (sortBy === "score-high" || sortBy === "score-low") {
          comparison = compareNullableNumbers(
            first.applicant.matching_score,
            second.applicant.matching_score,
            sortBy === "score-high" ? "descending" : "ascending"
          );
        } else {
          comparison = compareNullableDates(
            first.applicant.applied_at,
            second.applicant.applied_at,
            sortBy === "date-newest" ? "descending" : "ascending"
          );
        }

        return comparison || first.index - second.index;
      })
      .map(({ applicant }) => applicant);
  }, [applicants, search, sortBy, statusFilter]);

  const hasActiveControls =
    search.trim() !== "" || statusFilter !== "all" || sortBy !== "default";
  const matchingAnalysis = applicationDetails?.matching_analysis;
  const notesBelongToSelectedApplication =
    notesApplicationId === detailsTarget?.application_id;
  const displayedInternalNotes = notesBelongToSelectedApplication
    ? internalNotes
    : [];
  const displayedNotesLoading =
    notesBelongToSelectedApplication && notesLoading;
  const displayedNotesError = notesBelongToSelectedApplication
    ? notesError
    : null;
  const assessmentsBelongToSelectedApplication =
    assessmentsApplicationId === detailsTarget?.application_id;
  const displayedAssessments = assessmentsBelongToSelectedApplication
    ? applicationAssessments
    : [];
  const displayedAssessmentsLoading =
    assessmentsBelongToSelectedApplication && assessmentsLoading;
  const displayedAssessmentsError =
    assessmentsBelongToSelectedApplication ? assessmentsError : null;
  const interviewsBelongToSelectedApplication =
    interviewsApplicationId === detailsTarget?.application_id;
  const displayedInterviews = interviewsBelongToSelectedApplication
    ? applicationInterviews
    : [];
  const displayedInterviewsLoading =
    interviewsBelongToSelectedApplication && interviewsLoading;
  const displayedInterviewsError = interviewsBelongToSelectedApplication
    ? interviewsError
    : null;
  const displayedInterviewsLoaded =
    interviewsBelongToSelectedApplication && interviewsLoaded;
  const availableStatusTransitions =
    APPLICATION_STATUS_TRANSITIONS[applicationDetails?.status] || [];
  const canUpdateApplicationStatus =
    applicationDetails?.application_id === detailsTarget?.application_id &&
    availableStatusTransitions.length > 0;
  const canScheduleInterview =
    applicationDetails?.application_id === detailsTarget?.application_id &&
    INTERVIEW_SCHEDULABLE_STATUSES.includes(applicationDetails?.status);
  const canAssignAssessment = [
    "applied",
    "shortlisted",
    "assessment",
  ].includes(applicationDetails?.status);
  const matchingScoreValue =
    typeof matchingAnalysis?.score === "number" &&
    Number.isFinite(matchingAnalysis.score)
      ? matchingAnalysis.score
      : null;
  const matchedSkillItems = getStringList(
    matchingAnalysis?.matched_skills
  );
  const missingSkillItems = getStringList(
    matchingAnalysis?.missing_skills
  );
  const matchingStrengths = getStringList(matchingAnalysis?.strengths);
  const matchingWeaknesses = getStringList(matchingAnalysis?.weaknesses);
  const routeApplicationIdNumber = Number(applicationIdParam);
  const detailsTargetMatchesRoute =
    Boolean(applicationIdParam) &&
    (detailsTarget?.application_id === routeApplicationIdNumber ||
      detailsTarget?.application_id === applicationIdParam);
  const displayApplicationDetails =
    detailsTargetMatchesRoute &&
    applicationDetails?.application_id === routeApplicationIdNumber
      ? applicationDetails
      : null;
  const displayDetailsLoading =
    Boolean(applicationIdParam) &&
    (!detailsTargetMatchesRoute || detailsLoading);
  const displayDetailsError = detailsTargetMatchesRoute
    ? detailsError
    : null;

  const handleDetailTabKeyDown = (event, currentTab) => {
    const currentIndex = APPLICANT_DETAIL_TABS.findIndex(
      (tab) => tab.value === currentTab
    );
    let nextIndex;

    switch (event.key) {
      case "ArrowRight":
        nextIndex = (currentIndex + 1) % APPLICANT_DETAIL_TABS.length;
        break;
      case "ArrowLeft":
        nextIndex =
          (currentIndex - 1 + APPLICANT_DETAIL_TABS.length) %
          APPLICANT_DETAIL_TABS.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = APPLICANT_DETAIL_TABS.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = APPLICANT_DETAIL_TABS[nextIndex];
    setDetailSection(nextTab.value);
    detailTabRefs.current[nextTab.value]?.focus();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {!applicationIdParam && (
        <>
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="size-4" />
              Recruiter workspace
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              Applicants
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Find, compare, and manage candidates across your job openings.
            </p>
          </div>

      {jobsLoading && (
        <div className="space-y-3" role="status" aria-label="Loading jobs">
          <Skeleton className="h-10 w-full max-w-xl rounded-lg" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      )}

      {!jobsLoading && jobsError && (
        <Card className="border-destructive/30">
          <CardContent
            className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <p className="text-sm text-destructive">{jobsError}</p>
            <Button
              variant="outline"
              onClick={handleRetryJobs}
              className="gap-2"
            >
              <RefreshCw className="size-4" />
              Retry loading jobs
            </Button>
          </CardContent>
        </Card>
      )}

      {!jobsLoading && !jobsError && jobs.length === 0 && (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <BriefcaseBusiness className="mb-4 size-10 text-muted-foreground" />
            <h2 className="font-semibold">No jobs available</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Create a job before reviewing its applicants.
            </p>
          </CardContent>
        </Card>
      )}

      {!jobsLoading && !jobsError && jobs.length > 0 && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Select a job</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Label htmlFor="recruiter-applicant-job">Job</Label>
              <Select
                value={selectedJobId}
                onValueChange={handleJobChange}
              >
                <SelectTrigger
                  id="recruiter-applicant-job"
                  className="w-full max-w-xl"
                >
                  <SelectValue placeholder="Choose one of your jobs" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => (
                    <SelectItem key={job.id} value={String(job.id)}>
                      {job.title}
                      {job.company ? ` · ${job.company}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {!hasValidSelectedJob && (
            <Card className="rounded-2xl border-dashed">
              <CardContent className="px-6 py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  Select a job to load its ranked applicants.
                </p>
              </CardContent>
            </Card>
          )}

          {hasValidSelectedJob && (
            <section className="space-y-5 border-t pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">
                    {selectedJob.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {applicantsLoading
                      ? "Loading ranked applicants..."
                      : applicantsError
                        ? "Applicant list unavailable"
                        : `${applicants.length} ${
                            applicants.length === 1
                              ? "applicant"
                              : "applicants"
                          }`}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={handleRefreshApplicants}
                  disabled={applicantsLoading}
                  className="gap-2"
                >
                  <RefreshCw
                    className={`size-4 ${
                      applicantsLoading ? "animate-spin" : ""
                    }`}
                  />
                  Refresh applicants
                </Button>
              </div>

              {!applicantsError && (
                <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    label: "Total applicants",
                    value: applicants.length,
                  },
                  {
                    label: "New applications",
                    value: applicants.filter(
                      (applicant) => applicant.status === "applied"
                    ).length,
                  },
                  {
                    label: "Shortlisted or later",
                    value: applicants.filter((applicant) =>
                      [
                        "shortlisted",
                        "assessment",
                        "interview",
                        "offer",
                      ].includes(applicant.status)
                    ).length,
                  },
                ].map((metric) => (
                  <Card key={metric.label}>
                    <CardContent className="p-4">
                      <p className="text-sm text-muted-foreground">
                        {metric.label}
                      </p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums">
                        {applicantsLoading ? "—" : metric.value}
                      </p>
                    </CardContent>
                  </Card>
                ))}
                </div>
              )}

              {applicantsLoading && (
                <div
                  className="grid gap-4 lg:grid-cols-2"
                  role="status"
                  aria-label="Loading applicants"
                >
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton
                      key={index}
                      className="h-64 rounded-2xl"
                    />
                  ))}
                </div>
              )}

              {!applicantsLoading && applicantsError && (
                <Card className="border-destructive/30">
                  <CardContent
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                    role="alert"
                  >
                    <p className="text-sm text-destructive">
                      {applicantsError}
                    </p>
                    <Button
                      variant="outline"
                      onClick={handleRefreshApplicants}
                      className="gap-2"
                    >
                      <RefreshCw className="size-4" />
                      Retry applicants
                    </Button>
                  </CardContent>
                </Card>
              )}

              {!applicantsLoading &&
                !applicantsError &&
                applicants.length === 0 && (
                  <Card className="rounded-2xl border-dashed">
                    <CardContent className="px-6 py-10 text-center">
                      <h3 className="font-semibold">
                        No applicants for this job
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Applicants will appear here when they apply.
                      </p>
                    </CardContent>
                  </Card>
                )}

              {!applicantsLoading &&
                !applicantsError &&
                applicants.length > 0 && (
                  <>
                    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 lg:flex-row lg:items-end">
                      <div className="relative flex-1">
                        <Label
                          htmlFor="applicant-search"
                          className="mb-2 block"
                        >
                          Search applicants
                        </Label>
                        <Search className="absolute left-3 top-[2.4rem] size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="applicant-search"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Search by candidate name or email"
                          className="pl-9"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="applicant-status-filter">
                          Application status
                        </Label>
                        <Select
                          value={statusFilter}
                          onValueChange={setStatusFilter}
                        >
                          <SelectTrigger
                            id="applicant-status-filter"
                            className="w-full lg:w-48"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All statuses</SelectItem>
                            {APPLICATION_STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {formatLabel(status)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="applicant-sort">Sort applicants</Label>
                        <Select value={sortBy} onValueChange={setSortBy}>
                          <SelectTrigger
                            id="applicant-sort"
                            className="w-full lg:w-64"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SORT_OPTIONS.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {hasActiveControls && (
                        <Button
                          variant="ghost"
                          onClick={resetControls}
                          className="shrink-0"
                        >
                          Reset filters and sort
                        </Button>
                      )}
                    </div>

                    {visibleApplicants.length === 0 ? (
                      <Card className="rounded-2xl border-dashed">
                        <CardContent className="px-6 py-10 text-center">
                          <h3 className="font-semibold">
                            No applicants match these filters
                          </h3>
                          <p className="mt-2 text-sm text-muted-foreground">
                            Try another search or status, or reset the controls.
                          </p>
                          <Button
                            variant="outline"
                            onClick={resetControls}
                            className="mt-4"
                          >
                            Reset filters and sort
                          </Button>
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="grid items-stretch gap-4 lg:grid-cols-2">
                        {visibleApplicants.map((applicant) => {
                          const candidate = applicant.candidate;
                          const matchingScore = formatMatchingScore(
                            applicant.matching_score
                          );

                          return (
                            <Card
                              key={applicant.application_id}
                              className="flex h-full flex-col rounded-2xl"
                            >
                              <CardHeader className="space-y-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <h3 className="break-words font-semibold">
                                      {candidate?.name ||
                                        (candidate?.id
                                          ? `Candidate #${candidate.id}`
                                          : "Candidate name unavailable")}
                                    </h3>
                                    <p className="mt-1 break-all text-sm text-muted-foreground">
                                      {candidate?.email ||
                                        "Email unavailable"}
                                    </p>
                                  </div>
                                  <Badge
                                    variant={getApplicationStatusVariant(
                                      applicant.status
                                    )}
                                  >
                                    {formatLabel(applicant.status)}
                                  </Badge>
                                </div>
                              </CardHeader>

                              <CardContent className="flex-1 space-y-4">
                                <p className="text-sm text-muted-foreground">
                                  Applied for{" "}
                                  <span className="font-medium text-foreground">
                                    {selectedJob.title}
                                  </span>
                                </p>
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <div className="rounded-xl bg-muted/50 p-3">
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Match score (out of 100)
                                    </p>
                                    <p className="mt-1 text-xl font-bold tabular-nums">
                                      {matchingScore === null
                                        ? "Not available"
                                        : `${matchingScore} / 100`}
                                    </p>
                                  </div>
                                  <div className="rounded-xl bg-muted/50 p-3">
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Applied
                                    </p>
                                    <p className="mt-1 text-sm font-medium">
                                      {formatApplicationDate(
                                        applicant.applied_at
                                      )}
                                    </p>
                                  </div>
                                </div>

                                {applicant.resume && (
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Submitted resume
                                    </p>
                                    <p className="mt-1 break-words text-sm">
                                      {applicant.resume.filename ||
                                        "Filename unavailable"}
                                    </p>
                                  </div>
                                )}

                                <Button
                                  variant="outline"
                                  onClick={() =>
                                    handleOpenDetails(applicant)
                                  }
                                  className="gap-2"
                                >
                                  <Eye className="size-4" />
                                  View application details
                                </Button>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
            </section>
          )}
        </>
      )}

        </>
      )}

      {applicationIdParam && (
        <section className="space-y-6" aria-labelledby="applicant-details-title">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-3">
              <Button
                type="button"
                variant="ghost"
                className="-ml-3 w-fit gap-2"
                onClick={() =>
                  navigate("/recruiter/applicants", {
                    state: {
                      selectedJobId:
                        detailsTarget?.job_id ?? selectedJobId,
                    },
                  })
                }
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back to applicants
              </Button>
              <div>
                <p className="text-sm text-muted-foreground">
                  Applicant workspace
                </p>
                <h1
                  id="applicant-details-title"
                  className="mt-1 text-3xl font-bold tracking-tight"
                >
                  {displayApplicationDetails?.candidate?.name ||
                    `Application #${applicationIdParam}`}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {detailsTargetMatchesRoute
                    ? selectedJob?.title ||
                      (detailsTarget?.job_id
                        ? `Job #${detailsTarget.job_id}`
                        : "Loading job information")
                    : "Loading job information"}
                  {detailsTargetMatchesRoute && selectedJob?.company
                    ? ` · ${selectedJob.company}`
                    : ""}
                </p>
              </div>
            </div>
          </div>

          <nav
            role="tablist"
            aria-label="Applicant detail sections"
            className="flex gap-2 overflow-x-auto border-b pb-3"
          >
            {APPLICANT_DETAIL_TABS.map(({ value, label }) => (
              <button
                key={value}
                ref={(element) => {
                  detailTabRefs.current[value] = element;
                }}
                id={`applicant-detail-tab-${value}`}
                type="button"
                role="tab"
                aria-selected={detailSection === value}
                aria-controls="applicant-details-tabpanel"
                tabIndex={detailSection === value ? 0 : -1}
                onClick={() => setDetailSection(value)}
                onKeyDown={(event) =>
                  handleDetailTabKeyDown(event, value)
                }
                className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  detailSection === value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {displayDetailsLoading && (
            <div
              className="space-y-3 py-2"
              role="status"
              aria-label="Loading application details"
            >
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-36 rounded-xl" />
              <Skeleton className="h-32 rounded-xl" />
            </div>
          )}

          {!displayDetailsLoading && displayDetailsError && (
            <div
              className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-6 text-center"
              role="alert"
            >
              <p className="text-sm text-destructive">{detailsError}</p>
              <Button
                variant="outline"
                onClick={() => {
                  if (isValidJobId(detailsTarget?.job_id)) {
                    fetchApplicationDetails(detailsTarget.application_id);
                  } else {
                    resolveDetailsRoute(
                      applicationIdParam,
                      location.state
                    );
                  }
                }}
              >
                Retry
              </Button>
            </div>
          )}

          {!displayDetailsLoading &&
            !displayDetailsError &&
            !displayApplicationDetails &&
            detailsTarget && (
              <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                Application details are unavailable.
              </p>
            )}

          {!displayDetailsLoading &&
            !displayDetailsError &&
            displayApplicationDetails && (
              <div
                id="applicant-details-tabpanel"
                role="tabpanel"
                aria-labelledby={`applicant-detail-tab-${detailSection}`}
                tabIndex={0}
                className="space-y-5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {detailSection === "overview" && (
                  <Card id="applicant-overview">
                    <CardHeader>
                      <CardTitle className="text-base">
                        Candidate overview
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">
                      <DetailField label="Name">
                        {applicationDetails.candidate?.name ||
                          "Not available"}
                      </DetailField>
                      <DetailField label="Email">
                        {applicationDetails.candidate?.email ||
                          "Not available"}
                      </DetailField>
                      {applicationDetails.candidate?.id !== null &&
                        applicationDetails.candidate?.id !== undefined && (
                          <DetailField label="Candidate ID">
                            #{applicationDetails.candidate.id}
                          </DetailField>
                        )}
                      <DetailField label="Applied job">
                        {selectedJob?.title ||
                          (detailsTarget?.job_id
                            ? `Job #${detailsTarget.job_id}`
                            : "Not available")}
                      </DetailField>
                      <DetailField label="Application status">
                        <Badge
                          variant={getApplicationStatusVariant(
                            applicationDetails.status
                          )}
                        >
                          {formatLabel(applicationDetails.status)}
                        </Badge>
                      </DetailField>
                      <DetailField label="Application date">
                        {formatDateTime(applicationDetails.applied_at)}
                      </DetailField>
                      <DetailField label="Matching score">
                        {formatMatchingScore(matchingAnalysis?.score) === null
                          ? "Not available"
                          : `${formatMatchingScore(
                              matchingAnalysis.score
                            )} / 100`}
                      </DetailField>
                      <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
                        <DetailField label="Submitted resume">
                          {applicationDetails.resume?.filename ||
                            "Resume filename unavailable"}
                        </DetailField>
                        {applicationDetails.resume?.filename && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled
                            title="Resume files are not exposed by the current recruiter API."
                          >
                            View resume
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {detailSection === "interviews" && (
                  <Card id="interview-management">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <CardTitle className="text-base">Interviews</CardTitle>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={displayedInterviewsLoading}
                        onClick={() =>
                          detailsTarget &&
                          fetchApplicationInterviews(
                            detailsTarget.application_id
                          )
                        }
                      >
                        <RefreshCw
                          className={`mr-2 size-4 ${
                            displayedInterviewsLoading ? "animate-spin" : ""
                          }`}
                        />
                        Refresh
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {canScheduleInterview && (
                      <form
                        className="space-y-4 rounded-xl border bg-background p-4"
                        onSubmit={handleCreateInterview}
                      >
                        <div>
                          <h3 className="font-semibold">Schedule Interview</h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Scheduling is available for shortlisted,
                            assessment, or interview applications. Round
                            numbers are checked against the loaded interviews
                            and validated again by the server.
                          </p>
                        </div>

                        {interviewFormError && (
                          <p
                            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                            role="alert"
                          >
                            {interviewFormError}
                          </p>
                        )}

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="interview-round-number">
                              Round number
                            </Label>
                            <Input
                              id="interview-round-number"
                              type="number"
                              min="1"
                              step="1"
                              value={interviewRoundNumber}
                              onChange={(event) =>
                                setInterviewRoundNumber(event.target.value)
                              }
                              required
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interview-title">Title</Label>
                            <Input
                              id="interview-title"
                              value={interviewTitle}
                              onChange={(event) =>
                                setInterviewTitle(event.target.value)
                              }
                              maxLength={255}
                              required
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="interview-description">
                              Description (optional)
                            </Label>
                            <Textarea
                              id="interview-description"
                              value={interviewDescription}
                              onChange={(event) =>
                                setInterviewDescription(event.target.value)
                              }
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interview-scheduled-at">
                              Date and time (your browser&apos;s local time)
                            </Label>
                            <Input
                              id="interview-scheduled-at"
                              type="datetime-local"
                              value={interviewScheduledAt}
                              onChange={(event) =>
                                setInterviewScheduledAt(event.target.value)
                              }
                              required
                              disabled={interviewSubmitting}
                            />
                            <p className="text-xs text-muted-foreground">
                              Submitted as an ISO 8601 UTC timestamp with an
                              explicit Z timezone designator.
                            </p>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interview-duration">
                              Duration (minutes)
                            </Label>
                            <Input
                              id="interview-duration"
                              type="number"
                              min="15"
                              max="480"
                              step="1"
                              value={interviewDuration}
                              onChange={(event) =>
                                setInterviewDuration(event.target.value)
                              }
                              required
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interview-mode">Mode</Label>
                            <Select
                              value={interviewMode}
                              onValueChange={setInterviewMode}
                            >
                              <SelectTrigger
                                id="interview-mode"
                                disabled={interviewSubmitting}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="online">Online</SelectItem>
                                <SelectItem value="offline">Offline</SelectItem>
                                <SelectItem value="phone">Phone</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interview-meeting-link">
                              Meeting link (optional)
                            </Label>
                            <Input
                              id="interview-meeting-link"
                              value={interviewMeetingLink}
                              onChange={(event) =>
                                setInterviewMeetingLink(event.target.value)
                              }
                              maxLength={1000}
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interview-location">
                              Location (optional)
                            </Label>
                            <Input
                              id="interview-location"
                              value={interviewLocation}
                              onChange={(event) =>
                                setInterviewLocation(event.target.value)
                              }
                              maxLength={500}
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interviewer-name">
                              Interviewer name (optional)
                            </Label>
                            <Input
                              id="interviewer-name"
                              value={interviewerName}
                              onChange={(event) =>
                                setInterviewerName(event.target.value)
                              }
                              maxLength={255}
                              disabled={interviewSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="interviewer-email">
                              Interviewer email (optional)
                            </Label>
                            <Input
                              id="interviewer-email"
                              type="email"
                              value={interviewerEmail}
                              onChange={(event) =>
                                setInterviewerEmail(event.target.value)
                              }
                              maxLength={255}
                              disabled={interviewSubmitting}
                            />
                          </div>
                        </div>

                        {!displayedInterviewsLoaded && (
                          <p className="text-sm text-muted-foreground">
                            {displayedInterviewsLoading
                              ? "Loading existing interview rounds…"
                              : "Load the interview list before scheduling."}
                          </p>
                        )}

                        <Button
                          type="submit"
                          disabled={
                            interviewSubmitting ||
                            displayedInterviewsLoading ||
                            !displayedInterviewsLoaded
                          }
                        >
                          {interviewSubmitting
                            ? "Scheduling..."
                            : "Schedule interview"}
                        </Button>
                      </form>
                    )}

                    {displayedInterviewsLoading && (
                      <div
                        className="space-y-2"
                        role="status"
                        aria-label="Loading interviews"
                      >
                        <Skeleton className="h-28 rounded-xl" />
                        <Skeleton className="h-28 rounded-xl" />
                      </div>
                    )}

                    {!displayedInterviewsLoading &&
                      displayedInterviewsError && (
                        <div
                          className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-4 text-center"
                          role="alert"
                        >
                          <p className="text-sm text-destructive">
                            {displayedInterviewsError}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              detailsTarget &&
                              fetchApplicationInterviews(
                                detailsTarget.application_id
                              )
                            }
                          >
                            Retry interviews
                          </Button>
                        </div>
                      )}

                    {!displayedInterviewsLoading &&
                      !displayedInterviewsError &&
                      displayedInterviews.length === 0 && (
                        <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                          No interviews are scheduled for this application.
                        </p>
                      )}

                    {!displayedInterviewsLoading &&
                      !displayedInterviewsError &&
                      displayedInterviews.length > 0 && (
                        <div className="space-y-3">
                          {displayedInterviews.map((interview) => {
                            const meetingUrl = getSafeHttpUrl(
                              interview.meeting_link
                            );
                            const interviewEnded =
                              interview.status === "scheduled" &&
                              hasInterviewEnded(interview);
                            const interviewEndTime =
                              getInterviewEndTime(interview);

                            return (
                              <article
                                key={interview.id}
                                className="space-y-4 rounded-xl border bg-background p-4"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <h3 className="break-words font-semibold">
                                      {interview.title ||
                                        "Interview title unavailable"}
                                    </h3>
                                    {interview.round_number !== null &&
                                      interview.round_number !== undefined && (
                                        <p className="mt-1 text-sm text-muted-foreground">
                                          Round {interview.round_number}
                                        </p>
                                      )}
                                  </div>
                                  <div className="flex flex-wrap items-center justify-end gap-2">
                                    <Badge
                                      variant={getInterviewStatusVariant(
                                        interview.status
                                      )}
                                    >
                                      {formatLabel(interview.status)}
                                    </Badge>
                                    {interview.status === "scheduled" &&
                                      editingInterview?.id !== interview.id && (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          disabled={
                                            interviewUpdating ||
                                            cancellationSubmitting ||
                                            evaluationSubmitting ||
                                            noShowSubmitting ||
                                            Boolean(evaluatingInterviewId) ||
                                            Boolean(interviewToMarkNoShow) ||
                                            Boolean(interviewToCancel) ||
                                            Boolean(interviewToMarkNoShow) ||
                                            Boolean(editingInterview)
                                          }
                                          onClick={() =>
                                            handleStartInterviewEdit(interview)
                                          }
                                        >
                                          Reschedule/Edit
                                        </Button>
                                      )}
                                    {interview.status === "scheduled" && (
                                      <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        disabled={
                                          interviewUpdating ||
                                          cancellationSubmitting ||
                                          evaluationSubmitting ||
                                          noShowSubmitting ||
                                          Boolean(evaluatingInterviewId) ||
                                          Boolean(interviewToMarkNoShow)
                                        }
                                        onClick={() =>
                                          handleRequestInterviewCancellation(
                                            interview
                                          )
                                        }
                                      >
                                        {cancellingInterviewId === interview.id
                                          ? "Cancelling..."
                                          : "Cancel interview"}
                                      </Button>
                                    )}
                                    {interview.status === "scheduled" &&
                                      evaluatingInterviewId !==
                                        interview.id && (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          disabled={
                                            !interviewEnded ||
                                            evaluationSubmitting ||
                                            noShowSubmitting ||
                                            cancellationSubmitting ||
                                            interviewUpdating ||
                                            Boolean(evaluatingInterviewId) ||
                                            Boolean(editingInterview) ||
                                            Boolean(interviewToMarkNoShow) ||
                                            Boolean(interviewToCancel)
                                          }
                                          onClick={() =>
                                            handleStartInterviewEvaluation(
                                              interview
                                            )
                                          }
                                        >
                                          Evaluate
                                        </Button>
                                      )}
                                    {interview.status === "scheduled" && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={
                                          !interviewEnded ||
                                          noShowSubmitting ||
                                          evaluationSubmitting ||
                                          cancellationSubmitting ||
                                          interviewUpdating ||
                                          Boolean(evaluatingInterviewId) ||
                                          Boolean(editingInterview) ||
                                          Boolean(interviewToMarkNoShow) ||
                                          Boolean(interviewToCancel)
                                        }
                                        onClick={() =>
                                          handleRequestNoShow(interview)
                                        }
                                      >
                                        Mark no-show
                                      </Button>
                                    )}
                                  </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                  <DetailField label="Scheduled (browser local time)">
                                    {formatDateTime(interview.scheduled_at)}
                                  </DetailField>
                                  <DetailField label="Duration">
                                    {typeof interview.duration_minutes ===
                                    "number"
                                      ? `${interview.duration_minutes} minutes`
                                      : "Not available"}
                                  </DetailField>
                                  <DetailField label="Mode">
                                    {formatLabel(interview.mode)}
                                  </DetailField>
                                  {interview.interviewer_name && (
                                    <DetailField label="Interviewer">
                                      {interview.interviewer_name}
                                    </DetailField>
                                  )}
                                  {interview.interviewer_email && (
                                    <DetailField label="Interviewer email">
                                      {interview.interviewer_email}
                                    </DetailField>
                                  )}

                                  {interview.mode === "online" &&
                                    interview.meeting_link && (
                                      <div className="sm:col-span-2">
                                        <DetailField label="Meeting link">
                                          {meetingUrl ? (
                                            <a
                                              className="break-all text-sm text-primary underline underline-offset-4"
                                              href={meetingUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                            >
                                              {interview.meeting_link}
                                            </a>
                                          ) : (
                                            <p className="break-all text-sm">
                                              {interview.meeting_link}
                                            </p>
                                          )}
                                        </DetailField>
                                      </div>
                                    )}

                                  {interview.mode === "offline" &&
                                    interview.location && (
                                      <div className="sm:col-span-2">
                                        <DetailField label="Location">
                                          {interview.location}
                                        </DetailField>
                                      </div>
                                    )}

                                  {interview.status === "completed" &&
                                    interview.score !== null &&
                                    interview.score !== undefined && (
                                      <DetailField label="Score">
                                        {interview.score}
                                      </DetailField>
                                    )}
                                  {interview.status === "completed" &&
                                    interview.feedback && (
                                      <div className="sm:col-span-2">
                                        <DetailField label="Feedback">
                                          <p className="whitespace-pre-wrap break-words text-sm">
                                            {interview.feedback}
                                          </p>
                                        </DetailField>
                                      </div>
                                    )}
                                </div>

                                {interview.status === "scheduled" &&
                                    !interviewEnded && (
                                      <p className="text-xs text-muted-foreground">
                                        {interviewEndTime
                                          ? `Evaluation and no-show actions become available after ${formatDateTime(
                                              interviewEndTime.toISOString()
                                            )} (browser local time). Refresh interviews to update action availability.`
                                          : "Evaluation and no-show actions are unavailable because the scheduled end time cannot be determined."}
                                      </p>
                                    )}

                                {interview.status === "scheduled" &&
                                    evaluatingInterviewId === interview.id && (
                                      <form
                                        className="space-y-4 border-t pt-4"
                                        onSubmit={(event) =>
                                          handleEvaluateInterview(
                                            event,
                                            interview
                                          )
                                        }
                                      >
                                        <h4 className="font-semibold">
                                          Evaluate interview
                                        </h4>

                                        {evaluationError && (
                                          <p
                                            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                                            role="alert"
                                          >
                                            {evaluationError}
                                          </p>
                                        )}

                                        <div className="space-y-2">
                                          <Label
                                            htmlFor={`interview-score-${interview.id}`}
                                          >
                                            Score (0–100)
                                          </Label>
                                          <Input
                                            id={`interview-score-${interview.id}`}
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="1"
                                            value={evaluationScore}
                                            onChange={(event) =>
                                              setEvaluationScore(
                                                event.target.value
                                              )
                                            }
                                            required
                                            disabled={evaluationSubmitting}
                                          />
                                        </div>

                                        <div className="space-y-2">
                                          <Label
                                            htmlFor={`interview-feedback-${interview.id}`}
                                          >
                                            Feedback
                                          </Label>
                                          <Textarea
                                            id={`interview-feedback-${interview.id}`}
                                            value={evaluationFeedback}
                                            onChange={(event) =>
                                              setEvaluationFeedback(
                                                event.target.value
                                              )
                                            }
                                            maxLength={5000}
                                            required
                                            disabled={evaluationSubmitting}
                                          />
                                          <p className="text-right text-xs text-muted-foreground">
                                            {evaluationFeedback.length}/5000
                                          </p>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                          <Button
                                            type="submit"
                                            disabled={evaluationSubmitting}
                                          >
                                            {evaluationSubmitting
                                              ? "Saving evaluation..."
                                              : "Save evaluation"}
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            disabled={evaluationSubmitting}
                                            onClick={clearInterviewEvaluation}
                                          >
                                            Close evaluation
                                          </Button>
                                        </div>
                                      </form>
                                    )}

                                {interview.status === "scheduled" &&
                                    editingInterview?.id === interview.id &&
                                    interviewEditForm && (
                                      <form
                                        className="space-y-4 border-t pt-4"
                                        onSubmit={(event) =>
                                          handleUpdateInterview(
                                            event,
                                            interview
                                          )
                                        }
                                      >
                                        <h4 className="font-semibold">
                                          Reschedule/Edit interview
                                        </h4>

                                        {interviewUpdateError && (
                                          <p
                                            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                                            role="alert"
                                          >
                                            {interviewUpdateError}
                                          </p>
                                        )}

                                        <div className="grid gap-4 sm:grid-cols-2">
                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-scheduled-at-${interview.id}`}
                                            >
                                              Date and time (your browser&apos;s
                                              local time)
                                            </Label>
                                            <Input
                                              id={`interview-edit-scheduled-at-${interview.id}`}
                                              type="datetime-local"
                                              value={
                                                interviewEditForm.scheduledAt
                                              }
                                              onChange={(event) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        scheduledAt:
                                                          event.target.value,
                                                      }
                                                    : current
                                                )
                                              }
                                              disabled={interviewUpdating}
                                            />
                                            <p className="text-xs text-muted-foreground">
                                              A changed schedule is submitted as
                                              an ISO 8601 UTC timestamp.
                                            </p>
                                          </div>

                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-duration-${interview.id}`}
                                            >
                                              Duration (minutes)
                                            </Label>
                                            <Input
                                              id={`interview-edit-duration-${interview.id}`}
                                              type="number"
                                              min="15"
                                              max="480"
                                              step="1"
                                              value={
                                                interviewEditForm.durationMinutes
                                              }
                                              onChange={(event) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        durationMinutes:
                                                          event.target.value,
                                                      }
                                                    : current
                                                )
                                              }
                                              disabled={interviewUpdating}
                                            />
                                          </div>

                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-mode-${interview.id}`}
                                            >
                                              Mode
                                            </Label>
                                            <Select
                                              value={interviewEditForm.mode}
                                              onValueChange={(value) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        mode: value,
                                                      }
                                                    : current
                                                )
                                              }
                                            >
                                              <SelectTrigger
                                                id={`interview-edit-mode-${interview.id}`}
                                                disabled={interviewUpdating}
                                              >
                                                <SelectValue />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="online">
                                                  Online
                                                </SelectItem>
                                                <SelectItem value="offline">
                                                  Offline
                                                </SelectItem>
                                                <SelectItem value="phone">
                                                  Phone
                                                </SelectItem>
                                              </SelectContent>
                                            </Select>
                                          </div>

                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-meeting-link-${interview.id}`}
                                            >
                                              Meeting link
                                            </Label>
                                            <Input
                                              id={`interview-edit-meeting-link-${interview.id}`}
                                              value={
                                                interviewEditForm.meetingLink
                                              }
                                              onChange={(event) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        meetingLink:
                                                          event.target.value,
                                                      }
                                                    : current
                                                )
                                              }
                                              maxLength={1000}
                                              disabled={interviewUpdating}
                                            />
                                          </div>

                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-location-${interview.id}`}
                                            >
                                              Location
                                            </Label>
                                            <Input
                                              id={`interview-edit-location-${interview.id}`}
                                              value={interviewEditForm.location}
                                              onChange={(event) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        location:
                                                          event.target.value,
                                                      }
                                                    : current
                                                )
                                              }
                                              maxLength={500}
                                              disabled={interviewUpdating}
                                            />
                                          </div>

                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-interviewer-name-${interview.id}`}
                                            >
                                              Interviewer name
                                            </Label>
                                            <Input
                                              id={`interview-edit-interviewer-name-${interview.id}`}
                                              value={
                                                interviewEditForm.interviewerName
                                              }
                                              onChange={(event) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        interviewerName:
                                                          event.target.value,
                                                      }
                                                    : current
                                                )
                                              }
                                              maxLength={255}
                                              disabled={interviewUpdating}
                                            />
                                          </div>

                                          <div className="space-y-2">
                                            <Label
                                              htmlFor={`interview-edit-interviewer-email-${interview.id}`}
                                            >
                                              Interviewer email
                                            </Label>
                                            <Input
                                              id={`interview-edit-interviewer-email-${interview.id}`}
                                              value={
                                                interviewEditForm.interviewerEmail
                                              }
                                              onChange={(event) =>
                                                setInterviewEditForm((current) =>
                                                  current
                                                    ? {
                                                        ...current,
                                                        interviewerEmail:
                                                          event.target.value,
                                                      }
                                                    : current
                                                )
                                              }
                                              maxLength={255}
                                              disabled={interviewUpdating}
                                            />
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                          <Button
                                            type="submit"
                                            disabled={interviewUpdating}
                                          >
                                            {interviewUpdating
                                              ? "Saving..."
                                              : "Save changes"}
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            disabled={interviewUpdating}
                                            onClick={clearInterviewEditor}
                                          >
                                            Cancel
                                          </Button>
                                        </div>
                                      </form>
                                    )}
                              </article>
                            );
                          })}
                        </div>
                      )}
                  </CardContent>
                </Card>

                )}
                {detailSection === "application" && (
                <Card id="application-management">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Application information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 sm:grid-cols-2">
                    <DetailField label="Applied job">
                      {selectedJob?.title ||
                        (detailsTarget?.job_id
                          ? `Job #${detailsTarget.job_id}`
                          : "Not available")}
                    </DetailField>
                    <DetailField label="Application ID">
                      {applicationDetails.application_id ?? "Not available"}
                    </DetailField>
                    <DetailField label="Status">
                      <Badge
                        variant={getApplicationStatusVariant(
                          applicationDetails.status
                        )}
                      >
                        {formatLabel(applicationDetails.status)}
                      </Badge>
                    </DetailField>
                    {statusUpdateError && (
                      <p
                        className="sm:col-span-2 text-sm text-destructive"
                        role="alert"
                      >
                        {statusUpdateError}
                      </p>
                    )}
                    {canUpdateApplicationStatus && (
                      <div className="sm:col-span-2 space-y-3">
                        <form
                          className="flex flex-col gap-3 sm:flex-row sm:items-end"
                          onSubmit={handleUpdateApplicationStatus}
                        >
                          <div className="w-full space-y-2 sm:max-w-sm">
                            <Label htmlFor="application-status-transition">
                              Update application status
                            </Label>
                            <Select
                              value={statusUpdateValue}
                              onValueChange={(value) => {
                                setStatusUpdateValue(value);
                                setStatusUpdateError(null);
                              }}
                            >
                              <SelectTrigger
                                id="application-status-transition"
                                disabled={statusSubmitting}
                              >
                                <SelectValue placeholder="Choose a new status" />
                              </SelectTrigger>
                              <SelectContent>
                                {availableStatusTransitions.map((status) => (
                                  <SelectItem key={status} value={status}>
                                    {formatLabel(status)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            type="submit"
                            disabled={statusSubmitting || !statusUpdateValue}
                          >
                            {statusSubmitting ? "Updating..." : "Update status"}
                          </Button>
                        </form>
                        {availableStatusTransitions.some(
                          (status) =>
                            status === "assessment" || status === "interview"
                        ) && (
                          <p className="text-xs text-muted-foreground">
                            Changing to Assessment or Interview updates only
                            the application status. It does not assign an
                            assessment or schedule an interview.
                          </p>
                        )}
                      </div>
                    )}
                    <DetailField label="Application date">
                      {formatDateTime(applicationDetails.applied_at)}
                    </DetailField>
                    <div className="sm:col-span-2">
                      <DetailField label="Application-provided notes">
                        <p className="mb-1 text-xs text-muted-foreground">
                          These are application notes, not private recruiter
                          notes.
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm">
                          {applicationDetails.notes ||
                            "No application-provided notes."}
                        </p>
                      </DetailField>
                    </div>
                  </CardContent>
                </Card>

                )}
                {detailSection === "notes" && (
                <Card
                  id="internal-notes"
                  className="border-primary/20 bg-primary/[0.02]"
                >
                  <CardHeader>
                    <CardTitle className="text-base">
                      Internal Recruiter Notes
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Private notes for recruiters, separate from the
                      candidate-provided application notes above.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {displayedNotesLoading && (
                      <div
                        className="space-y-2"
                        role="status"
                        aria-label="Loading internal notes"
                      >
                        <Skeleton className="h-20 rounded-xl" />
                        <Skeleton className="h-20 rounded-xl" />
                      </div>
                    )}

                    {!displayedNotesLoading && displayedNotesError && (
                      <div
                        className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-4 text-center"
                        role="alert"
                      >
                        <p className="text-sm text-destructive">
                          {displayedNotesError}
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            detailsTarget &&
                            fetchInternalNotes(
                              detailsTarget.application_id
                            )
                          }
                        >
                          Retry notes
                        </Button>
                      </div>
                    )}

                    {!displayedNotesLoading &&
                      !displayedNotesError &&
                      displayedInternalNotes.length === 0 && (
                        <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                          No internal recruiter notes yet.
                        </p>
                      )}

                    {!displayedNotesLoading &&
                      !displayedNotesError &&
                      displayedInternalNotes.length > 0 && (
                        <div className="space-y-3">
                          {displayedInternalNotes.map((note) => {
                            const canManageNote =
                              note.recruiter_id === currentUser?.id;
                            const isEditing = editingNoteId === note.id;

                            return (
                              <article
                                key={note.id}
                                className="space-y-3 rounded-xl border bg-background p-4"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="space-y-1 text-xs text-muted-foreground">
                                    <p>
                                      Created:{" "}
                                      {formatDateTime(note.created_at)}
                                    </p>
                                    {note.updated_at && (
                                      <p>
                                        Updated:{" "}
                                        {formatDateTime(note.updated_at)}
                                      </p>
                                    )}
                                  </div>

                                  {canManageNote && !isEditing && (
                                    <div className="flex gap-2">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={noteSubmitting}
                                        onClick={() => {
                                          setEditingNoteId(note.id);
                                          setEditingNoteContent(
                                            note.content || ""
                                          );
                                        }}
                                      >
                                        Edit
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        disabled={noteSubmitting}
                                        onClick={() =>
                                          setNoteToDelete(note)
                                        }
                                      >
                                        Delete
                                      </Button>
                                    </div>
                                  )}
                                </div>

                                {isEditing ? (
                                  <form
                                    className="space-y-3"
                                    onSubmit={(event) =>
                                      handleUpdateInternalNote(event, note)
                                    }
                                  >
                                    <Label htmlFor={`edit-note-${note.id}`}>
                                      Edit internal note
                                    </Label>
                                    <Textarea
                                      id={`edit-note-${note.id}`}
                                      value={editingNoteContent}
                                      onChange={(event) =>
                                        setEditingNoteContent(
                                          event.target.value
                                        )
                                      }
                                      maxLength={5000}
                                      rows={4}
                                      disabled={noteSubmitting}
                                    />
                                    <p className="text-right text-xs text-muted-foreground">
                                      {editingNoteContent.length}/5000
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                      <Button
                                        type="submit"
                                        size="sm"
                                        disabled={noteSubmitting}
                                      >
                                        {noteSubmitting
                                          ? "Saving..."
                                          : "Save changes"}
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={noteSubmitting}
                                        onClick={() => {
                                          setEditingNoteId(null);
                                          setEditingNoteContent("");
                                        }}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </form>
                                ) : (
                                  <p className="whitespace-pre-wrap break-words text-sm">
                                    {note.content || "Note content unavailable."}
                                  </p>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      )}

                    {!displayedNotesError && (
                      <form
                        className="space-y-3 border-t pt-4"
                        onSubmit={handleCreateInternalNote}
                      >
                        <Label htmlFor="new-internal-note">
                          Add an internal note
                        </Label>
                        <Textarea
                          id="new-internal-note"
                          value={newNoteContent}
                          onChange={(event) =>
                            setNewNoteContent(event.target.value)
                          }
                          maxLength={5000}
                          rows={4}
                          placeholder="Write a private note for the recruiting team..."
                          disabled={noteSubmitting}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs text-muted-foreground">
                            {newNoteContent.length}/5000 characters
                          </p>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={noteSubmitting}
                          >
                            {noteSubmitting ? "Saving..." : "Add note"}
                          </Button>
                        </div>
                      </form>
                    )}
                  </CardContent>
                </Card>

                )}
                {detailSection === "assessments" && (
                <Card id="assessment-management">
                  <CardHeader>
                    <CardTitle className="text-base">Assessments</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Assigned assessments and submission information for this
                      application.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {displayedAssessmentsLoading && (
                      <div
                        className="space-y-2"
                        role="status"
                        aria-label="Loading assessments"
                      >
                        <Skeleton className="h-24 rounded-xl" />
                        <Skeleton className="h-24 rounded-xl" />
                      </div>
                    )}

                    {!displayedAssessmentsLoading &&
                      displayedAssessmentsError && (
                        <div
                          className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-4 text-center"
                          role="alert"
                        >
                          <p className="text-sm text-destructive">
                            {displayedAssessmentsError}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              detailsTarget &&
                              fetchApplicationAssessments(
                                detailsTarget.application_id
                              )
                            }
                          >
                            Retry assessments
                          </Button>
                        </div>
                      )}

                    {!displayedAssessmentsLoading &&
                      !displayedAssessmentsError &&
                      displayedAssessments.length === 0 && (
                        <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                          No assessments have been assigned to this
                          application.
                        </p>
                      )}

                    {!displayedAssessmentsLoading &&
                      !displayedAssessmentsError &&
                      displayedAssessments.length > 0 && (
                        <div className="space-y-3">
                          {displayedAssessments.map((assessment) => (
                            <article
                              key={assessment.id}
                              className="space-y-4 rounded-xl border bg-background p-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h3 className="break-words font-semibold">
                                    {assessment.title || "Untitled assessment"}
                                  </h3>
                                  {assessment.description && (
                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                                      {assessment.description}
                                    </p>
                                  )}
                                </div>
                                <Badge
                                  variant={getApplicationStatusVariant(
                                    assessment.status
                                  )}
                                >
                                  {formatLabel(assessment.status)}
                                </Badge>
                              </div>

                              <div className="grid gap-4 sm:grid-cols-2">
                                <DetailField label="Assigned (browser local time)">
                                  {formatDateTime(assessment.assigned_at)}
                                </DetailField>
                                {assessment.deadline && (
                                  <DetailField label="Deadline (browser local time)">
                                    {formatDateTime(assessment.deadline)}
                                  </DetailField>
                                )}
                                {assessment.assessment_url && (
                                  <div className="sm:col-span-2">
                                    <DetailField label="Assessment URL">
                                      <p className="break-all text-sm">
                                        {assessment.assessment_url}
                                      </p>
                                    </DetailField>
                                  </div>
                                )}
                                {assessment.submission_url && (
                                  <div className="sm:col-span-2">
                                    <DetailField label="Submission URL">
                                      <p className="break-all text-sm">
                                        {assessment.submission_url}
                                      </p>
                                    </DetailField>
                                  </div>
                                )}
                                {assessment.submission_text && (
                                  <div className="sm:col-span-2">
                                    <DetailField label="Submission text">
                                      <p className="whitespace-pre-wrap break-words text-sm">
                                        {assessment.submission_text}
                                      </p>
                                    </DetailField>
                                  </div>
                                )}
                                {assessment.submitted_at && (
                                  <DetailField label="Submitted (browser local time)">
                                    {formatDateTime(assessment.submitted_at)}
                                  </DetailField>
                                )}
                                {assessment.score !== null &&
                                  assessment.score !== undefined && (
                                    <DetailField label="Score">
                                      {assessment.score}
                                    </DetailField>
                                  )}
                                {assessment.recruiter_feedback && (
                                  <div className="sm:col-span-2">
                                    <DetailField label="Recruiter feedback">
                                      <p className="whitespace-pre-wrap break-words text-sm">
                                        {assessment.recruiter_feedback}
                                      </p>
                                    </DetailField>
                                  </div>
                                )}
                              </div>

                              {assessment.recruiter_id === currentUser?.id &&
                                REVIEWABLE_ASSESSMENT_STATUSES.includes(
                                  assessment.status
                                ) && (
                                <div className="border-t pt-4">
                                  {reviewingAssessmentId ===
                                  assessment.id ? (
                                    <form
                                      className="space-y-4"
                                      onSubmit={(event) =>
                                        handleReviewAssessment(
                                          event,
                                          assessment
                                        )
                                      }
                                    >
                                      <h4 className="font-semibold">
                                        Review assessment
                                      </h4>
                                      <div className="space-y-2">
                                        <Label
                                          htmlFor={`assessment-score-${assessment.id}`}
                                        >
                                          Score (0–100)
                                        </Label>
                                        <Input
                                          id={`assessment-score-${assessment.id}`}
                                          type="number"
                                          min="0"
                                          max="100"
                                          step="1"
                                          value={reviewScore}
                                          onChange={(event) =>
                                            setReviewScore(
                                              event.target.value
                                            )
                                          }
                                          disabled={reviewSubmitting}
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label
                                          htmlFor={`assessment-feedback-${assessment.id}`}
                                        >
                                          Recruiter feedback
                                        </Label>
                                        <Textarea
                                          id={`assessment-feedback-${assessment.id}`}
                                          value={reviewFeedback}
                                          onChange={(event) =>
                                            setReviewFeedback(
                                              event.target.value
                                            )
                                          }
                                          maxLength={5000}
                                          rows={4}
                                          disabled={reviewSubmitting}
                                        />
                                        <p className="text-right text-xs text-muted-foreground">
                                          {reviewFeedback.length}/5000
                                        </p>
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        <Button
                                          type="submit"
                                          disabled={reviewSubmitting}
                                        >
                                          {reviewSubmitting
                                            ? "Saving review..."
                                            : "Save review"}
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          disabled={reviewSubmitting}
                                          onClick={resetAssessmentReviewForm}
                                        >
                                          Cancel
                                        </Button>
                                      </div>
                                    </form>
                                  ) : (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      disabled={
                                        reviewSubmitting ||
                                        reviewingAssessmentId !== null
                                      }
                                      onClick={() => {
                                        setReviewingAssessmentId(
                                          assessment.id
                                        );
                                        setReviewScore("");
                                        setReviewFeedback("");
                                      }}
                                    >
                                      Review assessment
                                    </Button>
                                  )}
                                </div>
                              )}
                            </article>
                          ))}
                        </div>
                      )}

                    <div className="space-y-4 border-t pt-5">
                      <div>
                        <h3 className="font-semibold">
                          Assign an assessment
                        </h3>
                        {!canAssignAssessment && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            Assignment is unavailable while this application
                            is {formatLabel(applicationDetails.status)}.
                            Assessments can be assigned only when the status
                            is Applied, Shortlisted, or Assessment.
                          </p>
                        )}
                      </div>

                      {canAssignAssessment && (
                        <form
                          className="space-y-4"
                          onSubmit={handleCreateAssessment}
                        >
                          <div className="space-y-2">
                            <Label htmlFor="assessment-title">
                              Title
                            </Label>
                            <Input
                              id="assessment-title"
                              value={assessmentTitle}
                              onChange={(event) =>
                                setAssessmentTitle(event.target.value)
                              }
                              maxLength={255}
                              required
                              disabled={assessmentSubmitting}
                            />
                            <p className="text-right text-xs text-muted-foreground">
                              {assessmentTitle.length}/255
                            </p>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="assessment-description">
                              Description (optional)
                            </Label>
                            <Textarea
                              id="assessment-description"
                              value={assessmentDescription}
                              onChange={(event) =>
                                setAssessmentDescription(event.target.value)
                              }
                              rows={3}
                              disabled={assessmentSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="assessment-instructions">
                              Instructions (optional)
                            </Label>
                            <Textarea
                              id="assessment-instructions"
                              value={assessmentInstructions}
                              onChange={(event) =>
                                setAssessmentInstructions(event.target.value)
                              }
                              rows={4}
                              disabled={assessmentSubmitting}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="assessment-url">
                              Assessment URL (optional)
                            </Label>
                            <Input
                              id="assessment-url"
                              value={assessmentUrl}
                              onChange={(event) =>
                                setAssessmentUrl(event.target.value)
                              }
                              maxLength={1000}
                              disabled={assessmentSubmitting}
                            />
                            <p className="text-right text-xs text-muted-foreground">
                              {assessmentUrl.length}/1000
                            </p>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="assessment-deadline">
                              Deadline (your browser&apos;s local time,
                              optional)
                            </Label>
                            <Input
                              id="assessment-deadline"
                              type="datetime-local"
                              value={assessmentDeadline}
                              onChange={(event) =>
                                setAssessmentDeadline(event.target.value)
                              }
                              disabled={assessmentSubmitting}
                            />
                            <p className="text-xs text-muted-foreground">
                              The selected local time is sent as an ISO 8601
                              UTC timestamp.
                            </p>
                          </div>

                          <Button
                            type="submit"
                            disabled={assessmentSubmitting}
                          >
                            {assessmentSubmitting
                              ? "Assigning..."
                              : "Assign assessment"}
                          </Button>
                        </form>
                      )}
                    </div>
                  </CardContent>
                </Card>

                )}
                {detailSection === "resume" && (
                  <>
                    <Card id="resume-information">
                      <CardHeader>
                        <CardTitle className="text-base">
                          Submitted resume
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {applicationDetails.resume ? (
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <DetailField label="Filename">
                              {applicationDetails.resume.filename ||
                                "Not available"}
                            </DetailField>
                            {applicationDetails.resume.filename && (
                              <div className="space-y-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled
                                  title="Resume files are not exposed by the current recruiter API."
                                >
                                  View resume
                                </Button>
                                <p className="text-xs text-muted-foreground">
                                  File preview is unavailable in the current
                                  recruiter API.
                                </p>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            Submitted resume metadata is unavailable.
                          </p>
                        )}
                      </CardContent>
                    </Card>

                    <Card id="matching-analysis">
                      <CardHeader>
                        <CardTitle className="text-base">
                          Matching analysis
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                          A structured view of the existing candidate-to-job
                          match.
                        </p>
                      </CardHeader>
                      <CardContent className="space-y-5">
                        {matchingAnalysis &&
                        typeof matchingAnalysis === "object" ? (
                          <>
                            <section className="space-y-3 rounded-xl border bg-muted/30 p-4">
                              <div className="flex flex-wrap items-end justify-between gap-3">
                                <div>
                                  <p className="text-sm font-medium text-muted-foreground">
                                    Match score
                                  </p>
                                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">
                                    {formatMatchingScore(matchingScoreValue) ??
                                      "—"}
                                    <span className="ml-1 text-base font-medium text-muted-foreground">
                                      / 100
                                    </span>
                                  </p>
                                </div>
                                {matchingScoreValue !== null && (
                                  <span className="text-sm text-muted-foreground">
                                    Match strength
                                  </span>
                                )}
                              </div>
                              {matchingScoreValue !== null && (
                                <div
                                  className="h-2.5 overflow-hidden rounded-full bg-muted"
                                  role="meter"
                                  aria-label="Matching score"
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={Math.min(
                                    100,
                                    Math.max(0, matchingScoreValue)
                                  )}
                                >
                                  <div
                                    className="h-full rounded-full bg-primary transition-[width]"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(0, matchingScoreValue)
                                      )}%`,
                                    }}
                                  />
                                </div>
                              )}
                            </section>

                            <div className="grid gap-4 sm:grid-cols-2">
                              <AnalysisSkillGroup
                                title="Matched skills"
                                items={matchedSkillItems}
                                variant="default"
                              />
                              <AnalysisSkillGroup
                                title="Missing skills"
                                items={missingSkillItems}
                                variant="outline"
                              />
                              <ExpandableAnalysisList
                                title="Strengths"
                                items={matchingStrengths}
                                expanded={showAllStrengths}
                                onToggle={() =>
                                  setShowAllStrengths((current) => !current)
                                }
                              />
                              <ExpandableAnalysisList
                                title="Weaknesses"
                                items={matchingWeaknesses}
                                expanded={showAllWeaknesses}
                                onToggle={() =>
                                  setShowAllWeaknesses((current) => !current)
                                }
                              />
                            </div>

                            {typeof matchingAnalysis.recommendation ===
                              "string" &&
                              matchingAnalysis.recommendation && (
                                <section className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                                  <h3 className="text-sm font-semibold">
                                    Recommendation
                                  </h3>
                                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
                                    {matchingAnalysis.recommendation}
                                  </p>
                                </section>
                              )}
                          </>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No matching analysis is available for this
                            application.
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </>
                )}

                {detailSection === "timeline" && (
                <Card id="application-timeline">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Application timeline
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Array.isArray(applicationDetails.timeline) &&
                    applicationDetails.timeline.length > 0 ? (
                      <ol className="space-y-3">
                        {applicationDetails.timeline.map((event, index) => (
                          <li
                            key={event.id ?? index}
                            className="space-y-2 rounded-xl border p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="font-semibold">
                                  {event.title ||
                                    (event.event_type
                                      ? formatLabel(event.event_type)
                                      : "Timeline event")}
                                </h3>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {formatDateTime(event.created_at)}
                                </p>
                              </div>
                              {event.event_type && (
                                <Badge variant="outline">
                                  {formatLabel(event.event_type)}
                                </Badge>
                              )}
                            </div>

                            {event.description && (
                              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                                {event.description}
                              </p>
                            )}

                            {(event.old_status || event.new_status) && (
                              <p className="text-sm">
                                <span className="font-medium">Status:</span>{" "}
                                {event.old_status
                                  ? formatLabel(event.old_status)
                                  : "Not specified"}{" "}
                                to{" "}
                                {event.new_status
                                  ? formatLabel(event.new_status)
                                  : "Not specified"}
                              </p>
                            )}

                            {(event.actor_type ||
                              (event.actor_id !== null &&
                                event.actor_id !== undefined)) && (
                              <p className="text-xs text-muted-foreground">
                                By{" "}
                                {event.actor_type
                                  ? formatLabel(event.actor_type)
                                  : "Unknown actor"}
                                {event.actor_id !== null &&
                                event.actor_id !== undefined
                                  ? ` (#${event.actor_id})`
                                  : ""}
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No timeline events are available.
                      </p>
                    )}
                  </CardContent>
                </Card>
                )}
              </div>
            )}
        </section>
      )}

      <AlertDialog
        open={Boolean(interviewToCancel) && detailsTargetMatchesRoute}
        onOpenChange={(open) => {
          if (!open && !cancellationSubmitting) {
            clearInterviewCancellation();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this interview?</AlertDialogTitle>
            <AlertDialogDescription>
              {interviewToCancel
                ? `Cancel round ${interviewToCancel.round_number}: ${interviewToCancel.title}?`
                : "This will cancel the scheduled interview."}
              {" "}Only scheduled interviews can be cancelled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancellationSubmitting}>
              Keep interview
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={cancellationSubmitting}
              onClick={(event) => {
                event.preventDefault();
                handleCancelInterview();
              }}
            >
              {cancellationSubmitting ? "Cancelling..." : "Cancel interview"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(interviewToMarkNoShow) && detailsTargetMatchesRoute}
        onOpenChange={(open) => {
          if (!open && !noShowSubmitting) {
            clearNoShowConfirmation();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mark candidate as no-show?</AlertDialogTitle>
            <AlertDialogDescription>
              {interviewToMarkNoShow
                ? `Mark round ${interviewToMarkNoShow.round_number}: ${interviewToMarkNoShow.title} as no-show?`
                : "This will mark the candidate as no-show for the interview."}
              {" "}The scheduled interview end time must have passed.
            </AlertDialogDescription>
            {noShowError && (
              <p className="text-sm text-destructive" role="alert">
                {noShowError}
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={noShowSubmitting}>
              Keep interview
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={noShowSubmitting}
              onClick={(event) => {
                event.preventDefault();
                handleMarkInterviewNoShow();
              }}
            >
              {noShowSubmitting ? "Marking..." : "Mark no-show"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(noteToDelete) && detailsTargetMatchesRoute}
        onOpenChange={(open) => {
            if (!open && !noteSubmitting) {
              setNoteToDelete(null);
            }
        }}
      >
        <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete internal note?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes the note. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={noteSubmitting}>
                Keep note
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={noteSubmitting}
                onClick={(event) => {
                  event.preventDefault();
                  handleDeleteInternalNote();
                }}
              >
                {noteDeletingId ? "Deleting..." : "Delete note"}
              </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DetailField({ label, children }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="break-words">{children}</div>
    </div>
  );
}

function AnalysisSkillGroup({ title, items, variant }) {
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item, index) => (
            <Badge key={`${item}-${index}`} variant={variant}>
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No items listed.</p>
      )}
    </section>
  );
}

function ExpandableAnalysisList({ title, items, expanded, onToggle }) {
  const visibleItems = expanded ? items : items.slice(0, 4);
  const listId = `analysis-${title.toLowerCase().replaceAll(" ", "-")}`;

  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length > 0 ? (
        <ul id={listId} className="space-y-2 text-sm leading-relaxed">
          {visibleItems.map((item, index) => (
            <li
              key={`${item}-${index}`}
              className="border-l-2 border-muted pl-3"
            >
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No items listed.</p>
      )}
      {items.length > 4 && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={onToggle}
          className="-ml-2"
        >
          {expanded ? "Show less" : `Show more (${items.length - 4})`}
        </Button>
      )}
    </section>
  );
}
