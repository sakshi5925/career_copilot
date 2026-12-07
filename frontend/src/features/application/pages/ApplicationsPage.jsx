
import { useEffect, useMemo, useRef, useState } from "react";
import {
    BriefcaseBusiness,
    CalendarDays,
    FileText,
    MapPin,
    Search,
    RefreshCw,
    Eye,
    XCircle,
    ClipboardList,
    History,
} from "lucide-react";

import { applicationService } from "../applicationService";
import { jobService } from "@/features/job/jobService";
import JobDetailsDialog from "@/features/job/components/JobDetailsDialog";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const STATUS_OPTIONS = [
    "applied",
    "assessment",
    "interview",
    "offer",
    "rejected",
    "withdrawn",
];

function formatLabel(value) {
    if (!value) return "Not specified";

    return String(value)
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(date) {
    if (!date) return "Not specified";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function formatDateTime(dateValue) {
    if (!dateValue) return "Date not available";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Date not available";
    }

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function getApiErrorMessage(error, fallback) {
    const detail = error.response?.data?.detail;
    return typeof detail === "string" ? detail : fallback;
}

function getAssessmentStatusVariant(status) {
    switch (status) {
        case "expired":
            return "destructive";
        case "submitted":
        case "under_review":
            return "secondary";
        case "in_progress":
        case "completed":
            return "default";
        default:
            return "outline";
    }
}

function getAssessmentActionLabel(status) {
    if (status === "assigned") return "Start assessment";
    if (status === "in_progress") return "Continue assessment";
    return "Review assessment";
}

function formatInterviewDateTime(dateValue) {
    if (!dateValue) return "Date and time unavailable";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Date and time unavailable";
    }

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
    });
}

function getInterviewStatusVariant(status) {
    switch (status) {
        case "scheduled":
            return "default";
        case "completed":
            return "secondary";
        case "cancelled":
            return "destructive";
        case "no_show":
            return "outline";
        default:
            return "outline";
    }
}

function getSafeExternalUrl(value) {
    if (!value) return null;

    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:"
            ? url.href
            : null;
    } catch {
        return null;
    }
}

function getStatusVariant(status) {
    switch (status) {
        case "offer":
            return "default";
        case "rejected":
        case "withdrawn":
            return "destructive";
        case "interview":
            return "default";
        default:
            return "secondary";
    }
}

function ApplicationActions({
    application,
    canWithdraw,
    onViewJob,
    onViewTimeline,
    onWithdraw,
    compact = false,
}) {
    const size = compact ? "icon-sm" : "sm";

    return (
        <div
            className={
                compact
                    ? "flex items-center justify-end gap-1"
                    : "grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
            }
        >
            <Button
                type="button"
                variant={compact ? "ghost" : "outline"}
                size={size}
                aria-label={`View job details for ${
                    application.job?.title || "application"
                }`}
                title="View job"
                onClick={() => onViewJob(application)}
                disabled={!application.job_id}
            >
                <Eye aria-hidden="true" />
                <span className={compact ? "sr-only" : ""}>View job</span>
            </Button>
            <Button
                type="button"
                variant="ghost"
                size={size}
                aria-label={`View timeline for ${
                    application.job?.title || "application"
                }`}
                title="View timeline"
                onClick={() => onViewTimeline(application)}
            >
                <History aria-hidden="true" />
                <span className={compact ? "sr-only" : ""}>Timeline</span>
            </Button>
            {canWithdraw && (
                <Button
                    type="button"
                    variant="destructive"
                    size={size}
                    aria-label={`Withdraw application for ${
                        application.job?.title || "this job"
                    }`}
                    title="Withdraw application"
                    onClick={() => onWithdraw(application)}
                >
                    <XCircle aria-hidden="true" />
                    <span className={compact ? "sr-only" : ""}>
                        Withdraw
                    </span>
                </Button>
            )}
        </div>
    );
}

export default function ApplicationsPage() {
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeSection, setActiveSection] = useState("applications");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [selectedJob, setSelectedJob] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const [withdrawTarget, setWithdrawTarget] = useState(null);
    const [withdrawing, setWithdrawing] = useState(false);

    const [timelineTarget, setTimelineTarget] = useState(null);
    const [timelineEvents, setTimelineEvents] = useState([]);
    const [timelineLoading, setTimelineLoading] = useState(false);
    const [timelineError, setTimelineError] = useState(null);
    const timelineRequestId = useRef(0);

    const [assessments, setAssessments] = useState([]);
    const [assessmentsLoading, setAssessmentsLoading] = useState(true);
    const [assessmentsError, setAssessmentsError] = useState(null);
    const assessmentListRequestId = useRef(0);

    const [assessmentTarget, setAssessmentTarget] = useState(null);
    const [assessmentDetails, setAssessmentDetails] = useState(null);
    const [assessmentDetailsLoading, setAssessmentDetailsLoading] =
        useState(false);
    const [assessmentDetailsError, setAssessmentDetailsError] =
        useState(null);
    const assessmentDetailsRequestId = useRef(0);

    const [submissionUrl, setSubmissionUrl] = useState("");
    const [submissionText, setSubmissionText] = useState("");
    const [submissionError, setSubmissionError] = useState(null);
    const [assessmentSubmitting, setAssessmentSubmitting] = useState(false);
    const [assessmentConfirmationOpen, setAssessmentConfirmationOpen] =
        useState(false);

    const [interviews, setInterviews] = useState([]);
    const [interviewsLoadedAt, setInterviewsLoadedAt] = useState(null);
    const [interviewsLoading, setInterviewsLoading] = useState(true);
    const [interviewsError, setInterviewsError] = useState(null);
    const interviewListRequestId = useRef(0);

    const [interviewTarget, setInterviewTarget] = useState(null);
    const [interviewDetails, setInterviewDetails] = useState(null);
    const [interviewDetailsLoading, setInterviewDetailsLoading] =
        useState(false);
    const [interviewDetailsError, setInterviewDetailsError] =
        useState(null);
    const interviewDetailsRequestId = useRef(0);

    const fetchApplications = async () => {
        setLoading(true);
        setError(null);

        try {
            const records = await applicationService.getApplications();

            const applicationsWithJobs = await Promise.all(
                records.map(async (application) => {
                    if (!application.job_id) {
                        return {
                            ...application,
                            job: null,
                        };
                    }

                    try {
                        const job = await jobService.getDiscoveredJob(
                            application.job_id
                        );

                        return {
                            ...application,
                            job,
                        };
                    } catch {
                        return {
                            ...application,
                            job: null,
                        };
                    }
                })
            );

            setApplications(applicationsWithJobs);
        } catch (err) {
            const message =
                err.response?.data?.detail ||
                "Unable to load your applications.";

            setError(
                typeof message === "string"
                    ? message
                    : "Unable to load your applications."
            );

            toast.error("Failed to load applications.");
        } finally {
            setLoading(false);
        }
    };

    const fetchCandidateAssessments = async () => {
        const requestId = ++assessmentListRequestId.current;
        setAssessmentsLoading(true);
        setAssessmentsError(null);

        try {
            const records = await applicationService.getCandidateAssessments();

            if (!Array.isArray(records)) {
                throw new Error("Unexpected assessment list response.");
            }

            if (assessmentListRequestId.current === requestId) {
                setAssessments(records);
            }
        } catch (err) {
            if (assessmentListRequestId.current === requestId) {
                setAssessmentsError(
                    getApiErrorMessage(
                        err,
                        "Unable to load your assessments."
                    )
                );
            }
        } finally {
            if (assessmentListRequestId.current === requestId) {
                setAssessmentsLoading(false);
            }
        }
    };

    const fetchCandidateInterviews = async () => {
        const requestId = ++interviewListRequestId.current;
        setInterviewsLoading(true);
        setInterviewsError(null);

        try {
            const records = await applicationService.getCandidateInterviews();

            if (!Array.isArray(records)) {
                throw new Error("Unexpected interview list response.");
            }

            if (interviewListRequestId.current === requestId) {
                setInterviews(records);
                setInterviewsLoadedAt(Date.now());
            }
        } catch (err) {
            if (interviewListRequestId.current === requestId) {
                setInterviewsError(
                    getApiErrorMessage(
                        err,
                        "Unable to load your interviews."
                    )
                );
            }
        } finally {
            if (interviewListRequestId.current === requestId) {
                setInterviewsLoading(false);
            }
        }
    };

    useEffect(() => {
        fetchApplications();
        fetchCandidateAssessments();
        fetchCandidateInterviews();
    }, []);

    const filteredApplications = useMemo(() => {
        return applications.filter((application) => {
            const job = application.job;

            const matchesSearch =
                !search.trim() ||
                job?.title?.toLowerCase().includes(search.toLowerCase()) ||
                job?.company?.toLowerCase().includes(search.toLowerCase());

            const matchesStatus =
                statusFilter === "all" ||
                application.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [applications, search, statusFilter]);

    const counts = useMemo(() => {
        return {
            total: applications.length,
            applied: applications.filter(
                (item) => item.status === "applied"
            ).length,
            interviews: applications.filter(
                (item) => item.status === "interview"
            ).length,
            offers: applications.filter(
                (item) => item.status === "offer"
            ).length,
        };
    }, [applications]);

    const pendingAssessmentsCount = useMemo(
        () =>
            assessments.filter((assessment) =>
                ["assigned", "in_progress"].includes(assessment.status)
            ).length,
        [assessments]
    );

    const upcomingInterviews = useMemo(() => {
        if (interviewsLoadedAt === null) return [];

        return interviews.filter((interview) => {
            const scheduledAt = new Date(interview.scheduled_at).getTime();
            return (
                interview.status === "scheduled" &&
                !Number.isNaN(scheduledAt) &&
                scheduledAt >= interviewsLoadedAt
            );
        });
    }, [interviews, interviewsLoadedAt]);

    const sortedInterviews = useMemo(() => {
        const upcomingIds = new Set(
            upcomingInterviews.map((interview) => interview.id)
        );
        return [...interviews].sort((left, right) => {
            const leftUpcoming = upcomingIds.has(left.id);
            const rightUpcoming = upcomingIds.has(right.id);
            if (leftUpcoming !== rightUpcoming) {
                return leftUpcoming ? -1 : 1;
            }
            if (!leftUpcoming) return 0;
            return (
                new Date(left.scheduled_at).getTime() -
                new Date(right.scheduled_at).getTime()
            );
        });
    }, [interviews, upcomingInterviews]);

    const handleViewDetails = async (application) => {
        if (!application.job_id) {
            toast.error("Job details are unavailable.");
            return;
        }

        setSelectedJob(application.job);
        setDetailsOpen(true);
        setDetailsLoading(true);

        try {
            const job = await jobService.getDiscoveredJob(
                application.job_id
            );

            setSelectedJob(job);
        } catch {
            toast.error("Unable to load job details.");
        } finally {
            setDetailsLoading(false);
        }
    };

    const handleWithdraw = async () => {
        if (!withdrawTarget) return;

        setWithdrawing(true);

        try {
            await applicationService.withdrawApplication(
                withdrawTarget.id
            );

            setApplications((previous) =>
                previous.map((application) =>
                    application.id === withdrawTarget.id
                        ? { ...application, status: "withdrawn" }
                        : application
                )
            );

            toast.success("Application withdrawn successfully.");
            setWithdrawTarget(null);
        } catch (err) {
            toast.error(
                err.response?.data?.detail ||
                "Unable to withdraw application."
            );
        } finally {
            setWithdrawing(false);
        }
    };

    const loadTimeline = async (applicationId) => {
        const requestId = ++timelineRequestId.current;
        setTimelineEvents([]);
        setTimelineError(null);
        setTimelineLoading(true);

        try {
            const events = await applicationService.getApplicationTimeline(
                applicationId
            );

            if (timelineRequestId.current === requestId) {
                setTimelineEvents(events);
            }
        } catch (err) {
            if (timelineRequestId.current === requestId) {
                const message =
                    err.response?.data?.detail ||
                    "Unable to load the application timeline.";

                setTimelineError(
                    typeof message === "string"
                        ? message
                        : "Unable to load the application timeline."
                );
            }
        } finally {
            if (timelineRequestId.current === requestId) {
                setTimelineLoading(false);
            }
        }
    };

    const handleOpenTimeline = (application) => {
        setTimelineTarget(application);
        loadTimeline(application.id);
    };

    const handleTimelineOpenChange = (open) => {
        if (!open) {
            timelineRequestId.current += 1;
            setTimelineTarget(null);
            setTimelineEvents([]);
            setTimelineError(null);
            setTimelineLoading(false);
        }
    };

    const fetchAssessmentDetails = async (assessmentId) => {
        const requestId = ++assessmentDetailsRequestId.current;
        setAssessmentDetailsLoading(true);
        setAssessmentDetailsError(null);

        try {
            const details = await applicationService.getAssessmentDetails(
                assessmentId
            );

            if (!details || details.id !== assessmentId) {
                throw new Error("Unexpected assessment details response.");
            }

            if (assessmentDetailsRequestId.current !== requestId) {
                return null;
            }

            setAssessmentDetails(details);
            setSubmissionUrl(details.submission_url || "");
            setSubmissionText(details.submission_text || "");
            return details;
        } catch (err) {
            if (assessmentDetailsRequestId.current === requestId) {
                setAssessmentDetails(null);
                setAssessmentDetailsError(
                    err.response?.status === 404
                        ? "This assessment could not be found or is no longer available."
                        : getApiErrorMessage(
                              err,
                              "Unable to load this assessment. Check your connection and try again."
                          )
                );
            }

            return null;
        } finally {
            if (assessmentDetailsRequestId.current === requestId) {
                setAssessmentDetailsLoading(false);
            }
        }
    };

    const handleOpenAssessment = (assessment) => {
        setAssessmentTarget(assessment);
        setAssessmentDetails(null);
        setAssessmentDetailsError(null);
        setSubmissionUrl("");
        setSubmissionText("");
        setSubmissionError(null);
        setAssessmentConfirmationOpen(false);
        fetchAssessmentDetails(assessment.id);
    };

    const handleAssessmentDialogOpenChange = (open) => {
        if (!open) {
            if (assessmentSubmitting) return;

            assessmentDetailsRequestId.current += 1;
            setAssessmentTarget(null);
            setAssessmentDetails(null);
            setAssessmentDetailsError(null);
            setSubmissionUrl("");
            setSubmissionText("");
            setSubmissionError(null);
            setAssessmentConfirmationOpen(false);
            setAssessmentDetailsLoading(false);
        }
    };

    const handleRequestAssessmentSubmission = (event) => {
        event.preventDefault();
        setSubmissionError(null);

        if (!submissionUrl.trim() && !submissionText.trim()) {
            setSubmissionError(
                "Enter a submission URL, a written response, or both."
            );
            return;
        }

        setAssessmentConfirmationOpen(true);
    };

    const handleSubmitAssessment = async () => {
        if (
            !assessmentDetails ||
            assessmentDetails.id !== assessmentTarget?.id ||
            !["assigned", "in_progress"].includes(assessmentDetails.status)
        ) {
            setAssessmentConfirmationOpen(false);
            return;
        }

        const assessmentId = assessmentDetails.id;
        const payload = {
            submission_url: submissionUrl.trim() || null,
            submission_text: submissionText.trim() || null,
        };

        setAssessmentConfirmationOpen(false);
        setSubmissionError(null);
        setAssessmentSubmitting(true);

        try {
            await applicationService.submitAssessment(assessmentId, payload);
            toast.success("Assessment submitted successfully.");

            await Promise.all([
                fetchAssessmentDetails(assessmentId),
                fetchCandidateAssessments(),
            ]);
        } catch (err) {
            const errorMessage =
                err.response?.status === 404
                    ? "This assessment could not be found or is no longer available."
                    : err.response?.status === 400
                      ? getApiErrorMessage(
                            err,
                            "This assessment could not be submitted."
                        )
                      : !err.response
                        ? "Unable to submit the assessment. Check your connection and try again."
                        : getApiErrorMessage(
                              err,
                              "An unexpected error prevented the assessment from being submitted."
                          );

            setSubmissionError(errorMessage);

            const [refreshedAssessment] = await Promise.all([
                fetchAssessmentDetails(assessmentId),
                fetchCandidateAssessments(),
            ]);

            if (refreshedAssessment?.status === "expired") {
                setSubmissionError(
                    "The deadline has passed. This assessment is now marked expired."
                );
            }
        } finally {
            setAssessmentSubmitting(false);
        }
    };

    const canWithdraw = (status) =>
        !["rejected", "offer", "withdrawn"].includes(status);

    const canSubmitSelectedAssessment =
        assessmentDetails &&
        assessmentDetails.id === assessmentTarget?.id &&
        ["assigned", "in_progress"].includes(assessmentDetails.status);

    const interviewApplication = interviewDetails
        ? applications.find(
              (application) =>
                  application.id === interviewDetails.application_id
          )
        : null;

    const fetchInterviewDetails = async (interviewId) => {
        const requestId = ++interviewDetailsRequestId.current;
        setInterviewDetailsLoading(true);
        setInterviewDetailsError(null);

        try {
            const details = await applicationService.getInterviewDetails(
                interviewId
            );

            if (!details || details.id !== interviewId) {
                throw new Error("Unexpected interview details response.");
            }

            if (interviewDetailsRequestId.current !== requestId) {
                return null;
            }

            setInterviewDetails(details);
            return details;
        } catch (err) {
            if (interviewDetailsRequestId.current === requestId) {
                setInterviewDetails(null);
                setInterviewDetailsError(
                    err.response?.status === 404
                        ? "This interview could not be found or is no longer available."
                        : getApiErrorMessage(
                              err,
                              "Unable to load this interview. Check your connection and try again."
                          )
                );
            }

            return null;
        } finally {
            if (interviewDetailsRequestId.current === requestId) {
                setInterviewDetailsLoading(false);
            }
        }
    };

    const handleOpenInterview = (interview) => {
        setInterviewTarget(interview);
        setInterviewDetails(null);
        setInterviewDetailsError(null);
        fetchInterviewDetails(interview.id);
    };

    const handleInterviewDialogOpenChange = (open) => {
        if (!open) {
            interviewDetailsRequestId.current += 1;
            setInterviewTarget(null);
            setInterviewDetails(null);
            setInterviewDetailsError(null);
            setInterviewDetailsLoading(false);
        }
    };

    return (
        <div className="min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <ClipboardList className="size-4" />
                        Track your job applications
                    </div>

                    <h1 className="mt-2 text-3xl font-bold tracking-tight">
                        My Applications
                    </h1>

                    <p className="mt-2 text-sm text-muted-foreground">
                        Keep track of your applications and hiring progress.
                    </p>
                </div>

                <Button
                    variant="outline"
                    onClick={fetchApplications}
                    disabled={loading}
                >
                    <RefreshCw
                        className={`mr-2 size-4 ${
                            loading ? "animate-spin" : ""
                        }`}
                    />
                    Refresh
                </Button>
            </div>

            {/* Summary cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <SummaryCard
                    title="Total Applications"
                    value={counts.total}
                    icon={BriefcaseBusiness}
                />

                <SummaryCard
                    title="Applied"
                    value={counts.applied}
                    icon={ClipboardList}
                />

                <SummaryCard
                    title="Interviews"
                    value={counts.interviews}
                    icon={CalendarDays}
                />

                <SummaryCard
                    title="Offers"
                    value={counts.offers}
                    icon={FileText}
                />
            </div>

            <div
                role="group"
                aria-label="Choose applications section"
                className="flex flex-wrap gap-2"
            >
                {[
                    {
                        id: "applications",
                        label: "Applications",
                        count: applications.length,
                        icon: ClipboardList,
                    },
                    {
                        id: "assessments",
                        label: "Assessments",
                        count: assessments.length,
                        icon: FileText,
                    },
                    {
                        id: "interviews",
                        label: "Interviews",
                        count: interviews.length,
                        icon: CalendarDays,
                    },
                ].map(({ id, label, count, icon: Icon }) => (
                    <Button
                        key={id}
                        type="button"
                        variant={activeSection === id ? "secondary" : "ghost"}
                        aria-pressed={activeSection === id}
                        aria-controls={`${id}-section`}
                        onClick={() => setActiveSection(id)}
                        className={
                            activeSection === id
                                ? "border border-primary/20 bg-primary/10 text-primary hover:bg-primary/15"
                                : "text-muted-foreground"
                        }
                    >
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                        <span className="ml-1 rounded-full bg-background/70 px-1.5 py-0.5 text-xs tabular-nums">
                            {count}
                        </span>
                    </Button>
                ))}
            </div>

            {activeSection === "applications" && (
                <section
                    id="applications-section"
                    aria-labelledby="applications-section-title"
                    className="space-y-4"
                >
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <h2
                                id="applications-section-title"
                                className="text-xl font-semibold tracking-tight"
                            >
                                Applications
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Follow each application and review its activity.
                            </p>
                        </div>
                        <div className="flex w-full flex-col gap-3 sm:flex-row xl:max-w-xl">
                            <div className="relative min-w-0 flex-1">
                                <Search
                                    aria-hidden="true"
                                    className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                                />
                                <Input
                                    aria-label="Search applications by job title or company"
                                    placeholder="Search title or company..."
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                value={statusFilter}
                                onValueChange={setStatusFilter}
                            >
                                <SelectTrigger
                                    aria-label="Filter applications by status"
                                    className="w-full sm:w-48"
                                >
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        All statuses
                                    </SelectItem>
                                    {STATUS_OPTIONS.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {formatLabel(status)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {loading && (
                        <div
                            className="space-y-3"
                            role="status"
                            aria-label="Loading applications"
                        >
                            {Array.from({ length: 4 }).map((_, index) => (
                                <Skeleton
                                    key={index}
                                    className="h-16 rounded-xl"
                                />
                            ))}
                        </div>
                    )}

                    {!loading && error && (
                        <Alert
                            variant="destructive"
                            className="gap-3 sm:grid-cols-[1fr_auto] sm:items-center"
                        >
                            <div>
                                <AlertTitle>
                                    Unable to load applications
                                </AlertTitle>
                                <AlertDescription>{error}</AlertDescription>
                            </div>
                            <Button
                                variant="outline"
                                onClick={fetchApplications}
                            >
                                Try again
                            </Button>
                        </Alert>
                    )}

                    {!loading &&
                        !error &&
                        filteredApplications.length > 0 && (
                            <>
                                <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
                                    <Table className="min-w-[760px]">
                                        <TableHeader>
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead scope="col">
                                                    Job
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Applied
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Status
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="text-right"
                                                >
                                                    <span className="sr-only">
                                                        Actions
                                                    </span>
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredApplications.map(
                                                (application) => {
                                                    const job =
                                                        application.job;
                                                    const appliedDate =
                                                        application.applied_at ||
                                                        application.created_at;

                                                    return (
                                                        <TableRow
                                                            key={application.id}
                                                        >
                                                            <TableCell className="max-w-[420px] whitespace-normal">
                                                                <p className="font-medium">
                                                                    {job?.title ||
                                                                        "Job details unavailable"}
                                                                </p>
                                                                <p className="mt-0.5 text-sm text-muted-foreground">
                                                                    {job?.company ||
                                                                        "Company unavailable"}
                                                                    {job?.location
                                                                        ? ` · ${job.location}`
                                                                        : ""}
                                                                </p>
                                                                <p className="mt-1 text-xs text-muted-foreground">
                                                                    {application.resume_version_id
                                                                        ? `Resume version #${application.resume_version_id}`
                                                                        : "No resume attached"}
                                                                </p>
                                                                {application.notes && (
                                                                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                                                                        {application.notes}
                                                                    </p>
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <time
                                                                    dateTime={
                                                                        appliedDate
                                                                    }
                                                                >
                                                                    {formatDate(
                                                                        appliedDate
                                                                    )}
                                                                </time>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge
                                                                    variant={getStatusVariant(
                                                                        application.status
                                                                    )}
                                                                >
                                                                    {formatLabel(
                                                                        application.status
                                                                    )}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell>
                                                                <ApplicationActions
                                                                    application={
                                                                        application
                                                                    }
                                                                    canWithdraw={canWithdraw(
                                                                        application.status
                                                                    )}
                                                                    onViewJob={
                                                                        handleViewDetails
                                                                    }
                                                                    onViewTimeline={
                                                                        handleOpenTimeline
                                                                    }
                                                                    onWithdraw={
                                                                        setWithdrawTarget
                                                                    }
                                                                    compact
                                                                />
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                }
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="space-y-3 md:hidden">
                                    {filteredApplications.map(
                                        (application) => {
                                            const job = application.job;
                                            const appliedDate =
                                                application.applied_at ||
                                                application.created_at;

                                            return (
                                                <Card
                                                    key={application.id}
                                                    className="rounded-xl border shadow-none ring-0"
                                                >
                                                    <CardContent className="space-y-4 p-4">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="min-w-0">
                                                                <h3 className="font-semibold">
                                                                    {job?.title ||
                                                                        "Job details unavailable"}
                                                                </h3>
                                                                <p className="mt-1 text-sm text-muted-foreground">
                                                                    {job?.company ||
                                                                        "Company unavailable"}
                                                                </p>
                                                            </div>
                                                            <Badge
                                                                variant={getStatusVariant(
                                                                    application.status
                                                                )}
                                                            >
                                                                {formatLabel(
                                                                    application.status
                                                                )}
                                                            </Badge>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                                            <div>
                                                                <p className="text-xs text-muted-foreground">
                                                                    Applied
                                                                </p>
                                                                <p className="mt-1">
                                                                    {formatDate(
                                                                        appliedDate
                                                                    )}
                                                                </p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs text-muted-foreground">
                                                                    Location
                                                                </p>
                                                                <p className="mt-1 flex items-center gap-1">
                                                                    <MapPin
                                                                        aria-hidden="true"
                                                                        className="size-3.5 shrink-0"
                                                                    />
                                                                    {job?.location ||
                                                                        "Not specified"}
                                                                </p>
                                                            </div>
                                                            <div className="col-span-2">
                                                                <p className="text-xs text-muted-foreground">
                                                                    Resume
                                                                </p>
                                                                <p className="mt-1">
                                                                    {application.resume_version_id
                                                                        ? `Version #${application.resume_version_id}`
                                                                        : "No resume attached"}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {application.notes && (
                                                            <p className="whitespace-pre-wrap break-words border-t pt-3 text-sm text-muted-foreground">
                                                                {application.notes}
                                                            </p>
                                                        )}

                                                        <ApplicationActions
                                                            application={
                                                                application
                                                            }
                                                            canWithdraw={canWithdraw(
                                                                application.status
                                                            )}
                                                            onViewJob={
                                                                handleViewDetails
                                                            }
                                                            onViewTimeline={
                                                                handleOpenTimeline
                                                            }
                                                            onWithdraw={
                                                                setWithdrawTarget
                                                            }
                                                        />
                                                    </CardContent>
                                                </Card>
                                            );
                                        }
                                    )}
                                </div>
                            </>
                        )}

                    {!loading &&
                        !error &&
                        filteredApplications.length === 0 && (
                            <Card className="rounded-xl border-dashed shadow-none ring-0">
                                <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                                    <ClipboardList
                                        aria-hidden="true"
                                        className="mb-3 size-8 text-muted-foreground"
                                    />
                                    <h3 className="font-semibold">
                                        {applications.length === 0
                                            ? "No applications yet"
                                            : "No matching applications"}
                                    </h3>
                                    <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                        {applications.length === 0
                                            ? "Your submitted job applications will appear here."
                                            : "Try changing your search or status filter."}
                                    </p>
                                </CardContent>
                            </Card>
                        )}
                </section>
            )}

            {activeSection === "assessments" && (
                <section
                    id="assessments-section"
                    aria-labelledby="assessments-section-title"
                    className="space-y-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2
                                id="assessments-section-title"
                                className="text-xl font-semibold tracking-tight"
                            >
                                Assessments
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Review and submit assessments assigned to your applications.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">
                                {pendingAssessmentsCount} pending
                            </span>
                            <Button
                                variant="outline"
                                onClick={fetchCandidateAssessments}
                                disabled={assessmentsLoading}
                            >
                                <RefreshCw
                                    aria-hidden="true"
                                    className={`mr-2 size-4 ${
                                        assessmentsLoading ? "animate-spin" : ""
                                    }`}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>

                    {assessmentsLoading && (
                        <div
                            className="space-y-3"
                            role="status"
                            aria-label="Loading assessments"
                        >
                            {Array.from({ length: 3 }).map((_, index) => (
                                <Skeleton
                                    key={index}
                                    className="h-16 rounded-xl"
                                />
                            ))}
                        </div>
                    )}

                    {!assessmentsLoading && assessmentsError && (
                        <Alert
                            variant="destructive"
                            className="gap-3 sm:grid-cols-[1fr_auto] sm:items-center"
                        >
                            <div>
                                <AlertTitle>
                                    Unable to load assessments
                                </AlertTitle>
                                <AlertDescription>
                                    {assessmentsError}
                                </AlertDescription>
                            </div>
                            <Button
                                variant="outline"
                                onClick={fetchCandidateAssessments}
                            >
                                Try again
                            </Button>
                        </Alert>
                    )}

                    {!assessmentsLoading &&
                        !assessmentsError &&
                        assessments.length === 0 && (
                            <Card className="rounded-xl border-dashed shadow-none ring-0">
                                <CardContent className="px-6 py-12 text-center">
                                    <h3 className="font-semibold">
                                        No assessments assigned
                                    </h3>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Assessments assigned to your applications will appear here.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                    {!assessmentsLoading &&
                        !assessmentsError &&
                        assessments.length > 0 && (
                            <>
                                <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
                                    <Table className="min-w-[760px]">
                                        <TableHeader>
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead scope="col">
                                                    Assessment
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Related job
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Deadline
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Status
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="text-right"
                                                >
                                                    <span className="sr-only">
                                                        Actions
                                                    </span>
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {assessments.map((assessment) => {
                                                const relatedApplication =
                                                    applications.find(
                                                        (application) =>
                                                            application.id ===
                                                            assessment.application_id
                                                    );
                                                const pending = [
                                                    "assigned",
                                                    "in_progress",
                                                ].includes(assessment.status);

                                                return (
                                                    <TableRow
                                                        key={assessment.id}
                                                    >
                                                        <TableCell className="max-w-[300px] whitespace-normal">
                                                            <p className="font-medium">
                                                                {assessment.title}
                                                            </p>
                                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                                Assessment #
                                                                {assessment.id}
                                                                {" · "}
                                                                Application #
                                                                {assessment.application_id}
                                                            </p>
                                                            {assessment.description && (
                                                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                                                    {assessment.description}
                                                                </p>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            {relatedApplication?.job
                                                                ?.title ||
                                                                "Job details unavailable"}
                                                        </TableCell>
                                                        <TableCell>
                                                            <p>
                                                                {assessment.deadline
                                                                    ? formatDateTime(
                                                                          assessment.deadline
                                                                      )
                                                                    : "No deadline"}
                                                            </p>
                                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                                Assigned{" "}
                                                                {formatDate(
                                                                    assessment.assigned_at
                                                                )}
                                                            </p>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge
                                                                variant={getAssessmentStatusVariant(
                                                                    assessment.status
                                                                )}
                                                            >
                                                                {formatLabel(
                                                                    assessment.status
                                                                )}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Button
                                                                size="sm"
                                                                variant={
                                                                    pending
                                                                        ? "default"
                                                                        : "outline"
                                                                }
                                                                onClick={() =>
                                                                    handleOpenAssessment(
                                                                        assessment
                                                                    )
                                                                }
                                                            >
                                                                {getAssessmentActionLabel(
                                                                    assessment.status
                                                                )}
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="space-y-3 md:hidden">
                                    {assessments.map((assessment) => {
                                        const relatedApplication =
                                            applications.find(
                                                (application) =>
                                                    application.id ===
                                                    assessment.application_id
                                            );
                                        const pending = [
                                            "assigned",
                                            "in_progress",
                                        ].includes(assessment.status);

                                        return (
                                            <Card
                                                key={assessment.id}
                                                className={`rounded-xl border shadow-none ring-0 ${
                                                    pending
                                                        ? "border-primary/40"
                                                        : ""
                                                }`}
                                            >
                                                <CardContent className="space-y-4 p-4">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <h3 className="font-semibold">
                                                                {assessment.title}
                                                            </h3>
                                                            <p className="mt-1 text-sm text-muted-foreground">
                                                                {relatedApplication
                                                                    ?.job?.title ||
                                                                    "Job details unavailable"}
                                                            </p>
                                                        </div>
                                                        <Badge
                                                            variant={getAssessmentStatusVariant(
                                                                assessment.status
                                                            )}
                                                        >
                                                            {formatLabel(
                                                                assessment.status
                                                            )}
                                                        </Badge>
                                                    </div>
                                                    {assessment.description && (
                                                        <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                                                            {assessment.description}
                                                        </p>
                                                    )}
                                                    <div className="grid grid-cols-2 gap-3 text-sm">
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">
                                                                Deadline
                                                            </p>
                                                            <p className="mt-1">
                                                                {assessment.deadline
                                                                    ? formatDateTime(
                                                                          assessment.deadline
                                                                      )
                                                                    : "No deadline"}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">
                                                                Assigned
                                                            </p>
                                                            <p className="mt-1">
                                                                {formatDate(
                                                                    assessment.assigned_at
                                                                )}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        className="w-full"
                                                        variant={
                                                            pending
                                                                ? "default"
                                                                : "outline"
                                                        }
                                                        onClick={() =>
                                                            handleOpenAssessment(
                                                                assessment
                                                            )
                                                        }
                                                    >
                                                        {getAssessmentActionLabel(
                                                            assessment.status
                                                        )}
                                                    </Button>
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                </section>
            )}

            {activeSection === "interviews" && (
                <section
                    id="interviews-section"
                    aria-labelledby="interviews-section-title"
                    className="space-y-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2
                                id="interviews-section-title"
                                className="text-xl font-semibold tracking-tight"
                            >
                                Interviews
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Times are shown in your browser&apos;s local timezone.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            {upcomingInterviews.length > 0 && (
                                <span className="text-sm font-medium text-primary">
                                    {upcomingInterviews.length} upcoming
                                </span>
                            )}
                            <Button
                                variant="outline"
                                onClick={fetchCandidateInterviews}
                                disabled={interviewsLoading}
                            >
                                <RefreshCw
                                    aria-hidden="true"
                                    className={`mr-2 size-4 ${
                                        interviewsLoading ? "animate-spin" : ""
                                    }`}
                                />
                                Refresh
                            </Button>
                        </div>
                    </div>

                    {interviewsLoading && (
                        <div
                            className="space-y-3"
                            role="status"
                            aria-label="Loading interviews"
                        >
                            {Array.from({ length: 3 }).map((_, index) => (
                                <Skeleton
                                    key={index}
                                    className="h-16 rounded-xl"
                                />
                            ))}
                        </div>
                    )}

                    {!interviewsLoading && interviewsError && (
                        <Alert
                            variant="destructive"
                            className="gap-3 sm:grid-cols-[1fr_auto] sm:items-center"
                        >
                            <div>
                                <AlertTitle>
                                    Unable to load interviews
                                </AlertTitle>
                                <AlertDescription>
                                    {interviewsError}
                                </AlertDescription>
                            </div>
                            <Button
                                variant="outline"
                                onClick={fetchCandidateInterviews}
                            >
                                Try again
                            </Button>
                        </Alert>
                    )}

                    {!interviewsLoading &&
                        !interviewsError &&
                        interviews.length === 0 && (
                            <Card className="rounded-xl border-dashed shadow-none ring-0">
                                <CardContent className="px-6 py-12 text-center">
                                    <h3 className="font-semibold">
                                        No interviews scheduled
                                    </h3>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Interviews for your applications will appear here.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                    {!interviewsLoading &&
                        !interviewsError &&
                        interviews.length > 0 && (
                            <>
                                <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
                                    <Table className="min-w-[760px]">
                                        <TableHeader>
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead scope="col">
                                                    Interview
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Related job
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Scheduled
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Mode
                                                </TableHead>
                                                <TableHead scope="col">
                                                    Status
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="text-right"
                                                >
                                                    <span className="sr-only">
                                                        Actions
                                                    </span>
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {sortedInterviews.map(
                                                (interview) => {
                                                    const relatedApplication =
                                                        applications.find(
                                                            (application) =>
                                                                application.id ===
                                                                interview.application_id
                                                        );
                                                    const isUpcoming =
                                                        upcomingInterviews.some(
                                                            (item) =>
                                                                item.id ===
                                                                interview.id
                                                        );

                                                    return (
                                                        <TableRow
                                                            key={interview.id}
                                                        >
                                                            <TableCell className="max-w-[260px] whitespace-normal">
                                                                <p className="font-medium">
                                                                    {interview.title ||
                                                                        "Interview"}
                                                                </p>
                                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                                    Interview #
                                                                    {interview.id}
                                                                    {interview.round_number !==
                                                                        null &&
                                                                    interview.round_number !==
                                                                        undefined
                                                                        ? ` · Round ${interview.round_number}`
                                                                        : ""}
                                                                </p>
                                                            </TableCell>
                                                            <TableCell>
                                                                <p>
                                                                    {relatedApplication
                                                                        ?.job?.title ||
                                                                        "Job details unavailable"}
                                                                </p>
                                                                {interview.application_id !==
                                                                    null &&
                                                                    interview.application_id !==
                                                                        undefined && (
                                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                                            Application #
                                                                            {interview.application_id}
                                                                        </p>
                                                                    )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <time
                                                                    dateTime={
                                                                        interview.scheduled_at
                                                                    }
                                                                >
                                                                    {formatInterviewDateTime(
                                                                        interview.scheduled_at
                                                                    )}
                                                                </time>
                                                                {interview.duration_minutes !=
                                                                    null && (
                                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                                            {interview.duration_minutes}{" "}
                                                                            minutes
                                                                        </p>
                                                                    )}
                                                            </TableCell>
                                                            <TableCell>
                                                                {formatLabel(
                                                                    interview.mode
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    {isUpcoming && (
                                                                        <Badge variant="secondary">
                                                                            Upcoming
                                                                        </Badge>
                                                                    )}
                                                                    <Badge
                                                                        variant={getInterviewStatusVariant(
                                                                            interview.status
                                                                        )}
                                                                    >
                                                                        {formatLabel(
                                                                            interview.status
                                                                        )}
                                                                    </Badge>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() =>
                                                                        handleOpenInterview(
                                                                            interview
                                                                        )
                                                                    }
                                                                >
                                                                    View details
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                }
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="space-y-3 md:hidden">
                                    {sortedInterviews.map((interview) => {
                                        const relatedApplication =
                                            applications.find(
                                                (application) =>
                                                    application.id ===
                                                    interview.application_id
                                            );
                                        const isUpcoming =
                                            upcomingInterviews.some(
                                                (item) =>
                                                    item.id === interview.id
                                            );

                                        return (
                                            <Card
                                                key={interview.id}
                                                className="rounded-xl border shadow-none ring-0"
                                            >
                                                <CardContent className="space-y-4 p-4">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <h3 className="font-semibold">
                                                                {interview.title ||
                                                                    "Interview"}
                                                            </h3>
                                                            <p className="mt-1 text-sm text-muted-foreground">
                                                                {relatedApplication
                                                                    ?.job?.title ||
                                                                    "Job details unavailable"}
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap justify-end gap-1.5">
                                                            {isUpcoming && (
                                                                <Badge variant="secondary">
                                                                    Upcoming
                                                                </Badge>
                                                            )}
                                                            <Badge
                                                                variant={getInterviewStatusVariant(
                                                                    interview.status
                                                                )}
                                                            >
                                                                {formatLabel(
                                                                    interview.status
                                                                )}
                                                            </Badge>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-3 text-sm">
                                                        <div className="col-span-2">
                                                            <p className="text-xs text-muted-foreground">
                                                                Scheduled (local time)
                                                            </p>
                                                            <p className="mt-1">
                                                                {formatInterviewDateTime(
                                                                    interview.scheduled_at
                                                                )}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">
                                                                Mode
                                                            </p>
                                                            <p className="mt-1">
                                                                {formatLabel(
                                                                    interview.mode
                                                                )}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">
                                                                Duration
                                                            </p>
                                                            <p className="mt-1">
                                                                {interview.duration_minutes ??
                                                                    "Not provided"}
                                                                {interview.duration_minutes !=
                                                                null
                                                                    ? " minutes"
                                                                    : ""}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        className="w-full"
                                                        variant="outline"
                                                        onClick={() =>
                                                            handleOpenInterview(
                                                                interview
                                                            )
                                                        }
                                                    >
                                                        View interview details
                                                    </Button>
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                </section>
            )}

            {/* Job details dialog */}
            <JobDetailsDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                job={selectedJob}
            />

            <Dialog
                open={Boolean(timelineTarget)}
                onOpenChange={handleTimelineOpenChange}
            >
                <DialogContent className="!max-h-[90vh] !w-[calc(100%-2rem)] !max-w-2xl !overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            Application timeline
                            {timelineTarget?.job?.title
                                ? `: ${timelineTarget.job.title}`
                                : ""}
                        </DialogTitle>
                        <DialogDescription>
                            {timelineTarget?.status === "withdrawn"
                                ? "This application has been withdrawn. Its recorded activity is shown below."
                                : "Review the activity recorded for this application."}
                        </DialogDescription>
                    </DialogHeader>

                    {timelineLoading && (
                        <div
                            className="space-y-3 py-2"
                            role="status"
                            aria-label="Loading application timeline"
                        >
                            <Skeleton className="h-24 rounded-xl" />
                            <Skeleton className="h-24 rounded-xl" />
                        </div>
                    )}

                    {!timelineLoading && timelineError && (
                        <div
                            className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-6 text-center"
                            role="alert"
                        >
                            <p className="text-sm text-destructive">
                                {timelineError}
                            </p>
                            <Button
                                variant="outline"
                                onClick={() =>
                                    timelineTarget &&
                                    loadTimeline(timelineTarget.id)
                                }
                            >
                                Retry
                            </Button>
                        </div>
                    )}

                    {!timelineLoading &&
                        !timelineError &&
                        timelineEvents.length === 0 && (
                            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                                {timelineTarget?.status === "withdrawn"
                                    ? "This application is withdrawn. No timeline events are available."
                                    : "No activity has been recorded for this application yet."}
                            </p>
                        )}

                    {!timelineLoading &&
                        !timelineError &&
                        timelineEvents.length > 0 && (
                            <ol
                                className="space-y-3"
                                aria-label="Application activity timeline"
                            >
                                {timelineEvents.map((event) => (
                                    <li
                                        key={event.id}
                                        className="space-y-2 rounded-xl border p-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <h3 className="font-semibold">
                                                    {event.title}
                                                </h3>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    {formatDateTime(
                                                        event.created_at
                                                    )}
                                                </p>
                                            </div>
                                            {event.event_type && (
                                                <Badge variant="outline">
                                                    {formatLabel(
                                                        event.event_type
                                                    )}
                                                </Badge>
                                            )}
                                        </div>

                                        {event.description && (
                                            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                                                {event.description}
                                            </p>
                                        )}

                                        {(event.old_status ||
                                            event.new_status) && (
                                            <p className="text-sm">
                                                <span className="font-medium">
                                                    Status:
                                                </span>{" "}
                                                {event.old_status
                                                    ? formatLabel(
                                                          event.old_status
                                                      )
                                                    : "—"}{" "}
                                                →{" "}
                                                {event.new_status
                                                    ? formatLabel(
                                                          event.new_status
                                                      )
                                                    : "—"}
                                            </p>
                                        )}

                                        {(event.actor_type ||
                                            (event.actor_id !== null &&
                                                event.actor_id !==
                                                    undefined)) && (
                                            <p className="text-xs text-muted-foreground">
                                                By{" "}
                                                {event.actor_type
                                                    ? formatLabel(
                                                          event.actor_type
                                                      )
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
                        )}
                </DialogContent>
            </Dialog>

            <Dialog
                open={Boolean(assessmentTarget)}
                onOpenChange={handleAssessmentDialogOpenChange}
            >
                <DialogContent className="!max-h-[90vh] !w-[calc(100%-2rem)] !max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>
                            {assessmentDetails?.title ||
                                assessmentTarget?.title ||
                                "Assessment details"}
                        </DialogTitle>
                        <DialogDescription>
                            {assessmentDetails
                                ? `Assessment #${assessmentDetails.id} · Application #${assessmentDetails.application_id}`
                                : "Loading the latest assessment details."}
                        </DialogDescription>
                    </DialogHeader>

                    {assessmentDetailsLoading && (
                        <div
                            className="space-y-3 py-2"
                            role="status"
                            aria-label="Loading assessment details"
                        >
                            <Skeleton className="h-20 rounded-xl" />
                            <Skeleton className="h-32 rounded-xl" />
                        </div>
                    )}

                    {!assessmentDetailsLoading &&
                        assessmentDetailsError && (
                            <div
                                className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-6 text-center"
                                role="alert"
                            >
                                <p className="text-sm text-destructive">
                                    {assessmentDetailsError}
                                </p>
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        assessmentTarget &&
                                        fetchAssessmentDetails(
                                            assessmentTarget.id
                                        )
                                    }
                                >
                                    Retry
                                </Button>
                            </div>
                        )}

                    {!assessmentDetailsLoading &&
                        !assessmentDetailsError &&
                        assessmentDetails &&
                        assessmentDetails.id === assessmentTarget?.id && (
                            <div className="space-y-5">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <AssessmentInfo label="Assessment ID">
                                        #{assessmentDetails.id}
                                    </AssessmentInfo>
                                    <AssessmentInfo label="Application ID">
                                        #{assessmentDetails.application_id}
                                    </AssessmentInfo>
                                    <AssessmentInfo label="Status">
                                        <Badge
                                            variant={getAssessmentStatusVariant(
                                                assessmentDetails.status
                                            )}
                                        >
                                            {formatLabel(
                                                assessmentDetails.status
                                            )}
                                        </Badge>
                                    </AssessmentInfo>
                                    <AssessmentInfo label="Deadline">
                                        {assessmentDetails.deadline
                                            ? formatDateTime(
                                                  assessmentDetails.deadline
                                              )
                                            : "No deadline"}
                                    </AssessmentInfo>
                                    <AssessmentInfo label="Assigned">
                                        {formatDateTime(
                                            assessmentDetails.assigned_at
                                        )}
                                    </AssessmentInfo>
                                    {assessmentDetails.submitted_at && (
                                        <AssessmentInfo label="Submitted">
                                            {formatDateTime(
                                                assessmentDetails.submitted_at
                                            )}
                                        </AssessmentInfo>
                                    )}
                                </div>

                                {assessmentDetails.description && (
                                    <AssessmentInfo label="Description">
                                        <p className="whitespace-pre-wrap break-words text-sm">
                                            {assessmentDetails.description}
                                        </p>
                                    </AssessmentInfo>
                                )}

                                {assessmentDetails.instructions && (
                                    <AssessmentInfo label="Instructions">
                                        <p className="whitespace-pre-wrap break-words text-sm">
                                            {assessmentDetails.instructions}
                                        </p>
                                    </AssessmentInfo>
                                )}

                                {assessmentDetails.assessment_url && (
                                    <AssessmentInfo label="Assessment URL">
                                        {getSafeExternalUrl(
                                            assessmentDetails.assessment_url
                                        ) ? (
                                            <a
                                                href={getSafeExternalUrl(
                                                    assessmentDetails.assessment_url
                                                )}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="break-all text-primary underline"
                                            >
                                                {assessmentDetails.assessment_url}
                                            </a>
                                        ) : (
                                            <p className="break-all text-sm">
                                                {assessmentDetails.assessment_url}
                                            </p>
                                        )}
                                    </AssessmentInfo>
                                )}

                                {(assessmentDetails.submission_url ||
                                    assessmentDetails.submission_text) && (
                                    <div className="space-y-3 rounded-xl border p-4">
                                        <h3 className="font-semibold">
                                            Your submission
                                        </h3>
                                        {assessmentDetails.submission_url && (
                                            <AssessmentInfo label="Submission URL">
                                                <p className="break-all text-sm">
                                                    {
                                                        assessmentDetails.submission_url
                                                    }
                                                </p>
                                            </AssessmentInfo>
                                        )}
                                        {assessmentDetails.submission_text && (
                                            <AssessmentInfo label="Written response">
                                                <p className="whitespace-pre-wrap break-words text-sm">
                                                    {
                                                        assessmentDetails.submission_text
                                                    }
                                                </p>
                                            </AssessmentInfo>
                                        )}
                                    </div>
                                )}

                                {assessmentDetails.score !== null &&
                                    assessmentDetails.score !== undefined && (
                                        <AssessmentInfo label="Score">
                                            {assessmentDetails.score}
                                        </AssessmentInfo>
                                    )}

                                {assessmentDetails.recruiter_feedback && (
                                    <AssessmentInfo label="Recruiter feedback">
                                        <p className="whitespace-pre-wrap break-words text-sm">
                                            {
                                                assessmentDetails.recruiter_feedback
                                            }
                                        </p>
                                    </AssessmentInfo>
                                )}

                                {assessmentDetails.status === "expired" && (
                                    <p
                                        className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                                        role="status"
                                    >
                                        The deadline has passed. This assessment can no longer be submitted.
                                    </p>
                                )}

                                {submissionError && (
                                    <p
                                        className="text-sm text-destructive"
                                        role="alert"
                                    >
                                        {submissionError}
                                    </p>
                                )}

                                {canSubmitSelectedAssessment && (
                                    <form
                                        onSubmit={
                                            handleRequestAssessmentSubmission
                                        }
                                        className="space-y-4 border-t pt-5"
                                    >
                                        <div className="space-y-2">
                                            <Label htmlFor="assessment-submission-url">
                                                Submission URL
                                            </Label>
                                            <Input
                                                id="assessment-submission-url"
                                                type="url"
                                                maxLength={1000}
                                                value={submissionUrl}
                                                onChange={(event) =>
                                                    setSubmissionUrl(
                                                        event.target.value
                                                    )
                                                }
                                                disabled={assessmentSubmitting}
                                                placeholder="https://..."
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <Label htmlFor="assessment-submission-text">
                                                Written submission
                                            </Label>
                                            <Textarea
                                                id="assessment-submission-text"
                                                value={submissionText}
                                                onChange={(event) =>
                                                    setSubmissionText(
                                                        event.target.value
                                                    )
                                                }
                                                disabled={assessmentSubmitting}
                                                placeholder="Enter your response"
                                                rows={6}
                                            />
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={assessmentSubmitting}
                                        >
                                            Review and submit
                                        </Button>
                                    </form>
                                )}
                            </div>
                        )}
                </DialogContent>
            </Dialog>

            <Dialog
                open={Boolean(interviewTarget)}
                onOpenChange={handleInterviewDialogOpenChange}
            >
                <DialogContent className="!max-h-[90vh] !w-[calc(100%-2rem)] !max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>
                            {interviewDetails?.title ||
                                interviewTarget?.title ||
                                "Interview details"}
                        </DialogTitle>
                        <DialogDescription>
                            {interviewDetails
                                ? `Interview #${interviewDetails.id} · Application #${interviewDetails.application_id}`
                                : "Loading the latest interview details."}
                            {" "}
                            Times are displayed in your browser&apos;s local
                            timezone, not necessarily the interviewer&apos;s.
                        </DialogDescription>
                    </DialogHeader>

                    {interviewDetailsLoading && (
                        <div
                            className="space-y-3 py-2"
                            role="status"
                            aria-label="Loading interview details"
                        >
                            <Skeleton className="h-20 rounded-xl" />
                            <Skeleton className="h-32 rounded-xl" />
                        </div>
                    )}

                    {!interviewDetailsLoading && interviewDetailsError && (
                        <div
                            className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 p-6 text-center"
                            role="alert"
                        >
                            <p className="text-sm text-destructive">
                                {interviewDetailsError}
                            </p>
                            <Button
                                variant="outline"
                                onClick={() =>
                                    interviewTarget &&
                                    fetchInterviewDetails(interviewTarget.id)
                                }
                            >
                                Retry
                            </Button>
                        </div>
                    )}

                    {!interviewDetailsLoading &&
                        !interviewDetailsError &&
                        interviewDetails &&
                        interviewDetails.id === interviewTarget?.id && (
                            <div className="space-y-5">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <InterviewInfo label="Interview ID">
                                        #{interviewDetails.id}
                                    </InterviewInfo>
                                    <InterviewInfo label="Application">
                                        {interviewDetails.application_id !==
                                        null &&
                                        interviewDetails.application_id !==
                                            undefined
                                            ? `Application #${interviewDetails.application_id}`
                                            : "Application details unavailable"}
                                        {interviewApplication?.job?.title
                                            ? ` · ${interviewApplication.job.title}`
                                            : ""}
                                    </InterviewInfo>
                                    {interviewDetails.round_number !== null &&
                                        interviewDetails.round_number !==
                                            undefined && (
                                            <InterviewInfo label="Round">
                                                {interviewDetails.round_number}
                                            </InterviewInfo>
                                        )}
                                    <InterviewInfo label="Status">
                                        <Badge
                                            variant={getInterviewStatusVariant(
                                                interviewDetails.status
                                            )}
                                        >
                                            {formatLabel(
                                                interviewDetails.status
                                            )}
                                        </Badge>
                                    </InterviewInfo>
                                    <InterviewInfo label="Scheduled (your local time)">
                                        {formatInterviewDateTime(
                                            interviewDetails.scheduled_at
                                        )}
                                    </InterviewInfo>
                                    <InterviewInfo label="Duration">
                                        {interviewDetails.duration_minutes ??
                                            "Not provided"}
                                        {interviewDetails.duration_minutes !=
                                        null
                                            ? " minutes"
                                            : ""}
                                    </InterviewInfo>
                                    <InterviewInfo label="Mode">
                                        {formatLabel(interviewDetails.mode)}
                                    </InterviewInfo>
                                </div>

                                {interviewDetails.description && (
                                    <InterviewInfo label="Description">
                                        <p className="whitespace-pre-wrap break-words text-sm">
                                            {interviewDetails.description}
                                        </p>
                                    </InterviewInfo>
                                )}

                                {(interviewDetails.meeting_link ||
                                    interviewDetails.location) && (
                                    <div className="space-y-3 rounded-xl border p-4">
                                        <h3 className="font-semibold">
                                            Meeting details
                                        </h3>
                                        {interviewDetails.meeting_link && (
                                            <InterviewInfo label="Meeting link">
                                                {getSafeExternalUrl(
                                                    interviewDetails.meeting_link
                                                ) ? (
                                                    <a
                                                        href={getSafeExternalUrl(
                                                            interviewDetails.meeting_link
                                                        )}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="break-all text-primary underline"
                                                    >
                                                        {
                                                            interviewDetails.meeting_link
                                                        }
                                                    </a>
                                                ) : (
                                                    <p className="break-all text-sm">
                                                        {
                                                            interviewDetails.meeting_link
                                                        }
                                                    </p>
                                                )}
                                            </InterviewInfo>
                                        )}
                                        {interviewDetails.location && (
                                            <InterviewInfo label="Location">
                                                <p className="whitespace-pre-wrap break-words text-sm">
                                                    {
                                                        interviewDetails.location
                                                    }
                                                </p>
                                            </InterviewInfo>
                                        )}
                                    </div>
                                )}

                                {!interviewDetails.meeting_link &&
                                    !interviewDetails.location && (
                                        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                                            Meeting details not provided yet.
                                        </p>
                                    )}

                                {(interviewDetails.interviewer_name ||
                                    interviewDetails.interviewer_email) && (
                                    <div className="space-y-3 rounded-xl border p-4">
                                        <h3 className="font-semibold">
                                            Interviewer
                                        </h3>
                                        {interviewDetails.interviewer_name && (
                                            <InterviewInfo label="Name">
                                                {interviewDetails.interviewer_name}
                                            </InterviewInfo>
                                        )}
                                        {interviewDetails.interviewer_email && (
                                            <InterviewInfo label="Email">
                                                <p className="break-all text-sm">
                                                    {
                                                        interviewDetails.interviewer_email
                                                    }
                                                </p>
                                            </InterviewInfo>
                                        )}
                                    </div>
                                )}

                                {interviewDetails.score !== null &&
                                    interviewDetails.score !== undefined && (
                                        <InterviewInfo label="Score">
                                            {interviewDetails.score}
                                        </InterviewInfo>
                                    )}

                                {interviewDetails.feedback && (
                                    <InterviewInfo label="Recruiter feedback">
                                        <p className="whitespace-pre-wrap break-words text-sm">
                                            {interviewDetails.feedback}
                                        </p>
                                    </InterviewInfo>
                                )}

                                <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
                                    <InterviewInfo label="Created (your local time)">
                                        {formatInterviewDateTime(
                                            interviewDetails.created_at
                                        )}
                                    </InterviewInfo>
                                    <InterviewInfo label="Updated (your local time)">
                                        {formatInterviewDateTime(
                                            interviewDetails.updated_at
                                        )}
                                    </InterviewInfo>
                                </div>
                            </div>
                        )}
                </DialogContent>
            </Dialog>

            <AlertDialog
                open={assessmentConfirmationOpen}
                onOpenChange={setAssessmentConfirmationOpen}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Submit this assessment?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            You can submit an assessment only once. Confirm
                            that your URL or written response is ready.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={assessmentSubmitting}>
                            Go back
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(event) => {
                                event.preventDefault();
                                handleSubmitAssessment();
                            }}
                            disabled={assessmentSubmitting}
                        >
                            {assessmentSubmitting
                                ? "Submitting..."
                                : "Submit assessment"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {detailsLoading && (
                <p className="text-center text-sm text-muted-foreground">
                    Loading job details...
                </p>
            )}

            {/* Withdraw confirmation */}
            <AlertDialog
                open={Boolean(withdrawTarget)}
                onOpenChange={(open) => {
                    if (!open && !withdrawing) {
                        setWithdrawTarget(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Withdraw application?
                        </AlertDialogTitle>

                        <AlertDialogDescription>
                            Are you sure you want to withdraw your application
                            for{" "}
                            <strong>
                                {withdrawTarget?.job?.title || "this job"}
                            </strong>
                            ? This action will update its status to Withdrawn.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={withdrawing}>
                            Cancel
                        </AlertDialogCancel>

                        <AlertDialogAction
                            onClick={(event) => {
                                event.preventDefault();
                                handleWithdraw();
                            }}
                            disabled={withdrawing}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {withdrawing ? "Withdrawing..." : "Yes, withdraw"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function SummaryCard({ title, value, icon: Icon }) {
    return (
        <Card
            size="sm"
            className="rounded-xl border border-border shadow-none ring-0"
        >
            <CardContent className="flex items-center justify-between p-3">
                <div>
                    <p className="text-xs font-medium text-muted-foreground">
                        {title}
                    </p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                        {value}
                    </p>
                </div>
                <div className="flex size-9 items-center justify-center rounded-lg bg-muted">
                    <Icon
                        aria-hidden="true"
                        className="size-4 text-muted-foreground"
                    />
                </div>
            </CardContent>
        </Card>
    );
}

function AssessmentInfo({ label, children }) {
    return (
        <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
                {label}
            </p>
            <div className="break-words">{children}</div>
        </div>
    );
}

function InterviewInfo({ label, children }) {
    return (
        <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
                {label}
            </p>
            <div className="break-words">{children}</div>
        </div>
    );
}
