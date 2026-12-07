
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
    MapPin,
    CalendarDays,
    Bookmark,
    Send,
    Loader2,
    Building2,
    Sparkles,
    X,
    Eye,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

import RefreshRecommendationsButton from "../components/RefreshRecommendationsButton";
import { loadRecommendations } from "../matchingHooks";

import {
    selectRecommendations,
    selectTotalRecommendations,
} from "../matchingSelectors";

import { candidateJobService } from "@/features/job/candidateJobService";
import { toast } from "sonner";

// Format application deadline
function formatDate(value) {
    if (!value) return "Not specified";

    return new Date(`${value.slice(0, 10)}T00:00:00`)
        .toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
}

// Matched and missing skill badges
function SkillBadges({ skills, type }) {
    if (!skills?.length) {
        return (
            <span className="text-xs text-muted-foreground">
                None identified
            </span>
        );
    }

    const colors =
        type === "matched"
            ? "border-green-200 bg-green-100 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
            : "border-red-200 bg-red-100 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300";

    return (
        <div className="flex flex-wrap gap-1.5">
            {skills.map((skill, index) => (
                <span
                    key={index}
                    className={`rounded-full border px-2 py-1 text-xs font-medium ${colors}`}
                >
                    {skill}
                </span>
            ))}
        </div>
    );
}

// AI insight list
function InsightList({ title, items, color }) {
    return (
        <div>
            <h5 className={`mb-2 text-xs font-semibold ${color}`}>
                {title}
            </h5>

            {items?.length ? (
                <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-slate-700">
                    {items.map((item, index) => (
                        <li key={index}>{item}</li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-slate-500">
                    None identified.
                </p>
            )}
        </div>
    );
}

// Reusable job card content
function JobCardContent({ job, expanded = false }) {
    return (
        <CardContent className={`space-y-4 ${expanded ? "p-6" : "p-4"}`}>

            {/* Job title and match score */}
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <Building2 className="size-5 text-muted-foreground" />
                    </div>

                    <div className="min-w-0">
                        <h3
                            className="line-clamp-2 text-sm font-bold"
                            title={job.title}
                        >
                            {job.title}
                        </h3>

                        <p className="mt-1 truncate text-xs text-muted-foreground">
                            {job.company}
                        </p>
                    </div>
                </div>

                <div className="shrink-0 rounded-lg bg-green-50 px-2.5 py-1.5 text-center dark:bg-green-950">
                    <p className="text-lg font-bold leading-tight text-green-700 dark:text-green-400">
                        {job.match_score}%
                    </p>

                    <p className="text-[10px] font-medium text-green-700 dark:text-green-400">
                        Resume Match
                    </p>
                </div>
            </div>

            {/* Job information */}
            <div className="flex flex-wrap gap-1.5">
                {job.employment_type && (
                    <Badge variant="secondary" className="text-[10px]">
                        {job.employment_type}
                    </Badge>
                )}

                {job.work_mode && (
                    <Badge variant="outline" className="text-[10px]">
                        {job.work_mode}
                    </Badge>
                )}

                {job.experience_level && (
                    <Badge variant="outline" className="text-[10px]">
                        {job.experience_level}
                    </Badge>
                )}
            </div>

            {/* Location and deadline */}
            <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                    <MapPin className="size-3.5 shrink-0" />
                    {job.location || "Location not specified"}
                </span>

                <span className="flex items-center gap-1">
                    <CalendarDays className="size-3.5 shrink-0" />
                    Apply by {formatDate(job.application_deadline)}
                </span>
            </div>

            {/* Skills */}
            <div className="space-y-3 border-t pt-4">
                <div>
                    <p className="mb-1.5 text-xs font-semibold">
                        Matched Skills
                    </p>

                    <SkillBadges
                        skills={job.matched_skills}
                        type="matched"
                    />
                </div>

                <div>
                    <p className="mb-1.5 text-xs font-semibold">
                        Missing Skills
                    </p>

                    <SkillBadges
                        skills={job.missing_skills}
                        type="missing"
                    />
                </div>
            </div>

            {/* AI insights - only inside See More popup */}
            {expanded && (
                <div className="space-y-5 border-t pt-5">

                    <div className="flex items-center gap-2">
                        <Sparkles className="size-5 text-primary" />

                        <h4 className="text-base font-semibold text-slate-900">
                            AI Match Insights
                        </h4>
                    </div>

                    <InsightList
                        title="Strengths"
                        items={job.strengths}
                        color="text-green-700"
                    />

                    <InsightList
                        title="Areas to Improve"
                        items={job.weaknesses}
                        color="text-orange-600"
                    />

                    {/* AI Recommendation */}
                    <div className="rounded-xl border border-blue-100 bg-slate-50 p-4">
                        <div className="mb-2 flex items-center gap-2">
                            <Sparkles className="size-4 text-primary" />

                            <h5 className="text-sm font-semibold text-slate-900">
                                AI Recommendation
                            </h5>
                        </div>

                        <p className="text-sm leading-relaxed text-slate-700">
                            {job.recommendation ||
                                "No recommendation available."}
                        </p>
                    </div>
                </div>
            )}
        </CardContent>
    );
}

export default function MatchingPage() {
    const dispatch = useDispatch();

    const recommendations = useSelector(selectRecommendations);
    const totalRecommendations = useSelector(selectTotalRecommendations);

    const [savingJobId, setSavingJobId] = useState(null);
    const [applyingJobId, setApplyingJobId] = useState(null);
    const [selectedJob, setSelectedJob] = useState(null);

    useEffect(() => {
        dispatch(loadRecommendations());
    }, [dispatch]);

    // Close popup with Escape key
    useEffect(() => {
        if (!selectedJob) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setSelectedJob(null);
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [selectedJob]);

    const getApiError = (error, fallback) =>
        error.response?.data?.detail ||
        error.message ||
        fallback;

    // Save job
    const handleSaveJob = async (job) => {
        setSavingJobId(job.job_id);

        try {
            await candidateJobService.saveJob(job.job_id);

            toast.success("Job saved successfully!");
            setSelectedJob(null);

            await dispatch(loadRecommendations());
        } catch (error) {
            toast.error(
                getApiError(error, "Unable to save this job.")
            );
        } finally {
            setSavingJobId(null);
        }
    };

    // Apply for job
    const handleApplyJob = async (job) => {
        setApplyingJobId(job.job_id);

        try {
            await candidateJobService.applyJob(job.job_id);

            toast.success("Application submitted successfully!");
            setSelectedJob(null);

            await dispatch(loadRecommendations());
        } catch (error) {
            toast.error(
                getApiError(error, "Unable to submit your application.")
            );
        } finally {
            setApplyingJobId(null);
        }
    };

    const isActionLoading =
        savingJobId !== null || applyingJobId !== null;

    return (
        <div className="min-h-screen bg-muted/30">

            <div className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-8">

                {/* Header */}
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">
                        Recommended Jobs
                    </h1>

                    <p className="mt-2 text-sm text-muted-foreground">
                        Find opportunities that best match your resume.
                    </p>
                </div>

                {/* Refresh */}
                <Card className="rounded-xl">
                    <CardContent className="p-5">
                        <h2 className="mb-3 font-semibold">
                            Update Your Matches
                        </h2>

                        <RefreshRecommendationsButton />
                    </CardContent>
                </Card>

                {/* Recommendations */}
                <section>
                    <div className="mb-5 flex items-center justify-between">
                        <h2 className="text-xl font-semibold">
                            Your Resume Matches
                        </h2>

                        <Badge variant="secondary">
                            {totalRecommendations} jobs found
                        </Badge>
                    </div>

                    {/* Empty state */}
                    {recommendations.length === 0 ? (
                        <Card className="rounded-xl">
                            <CardContent className="p-10 text-center">
                                <h3 className="font-semibold">
                                    No recommendations available
                                </h3>

                                <p className="mt-2 text-sm text-muted-foreground">
                                    Refresh recommendations to discover
                                    suitable opportunities.
                                </p>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid items-start gap-6 sm:grid-cols-2 xl:grid-cols-3">

                            {recommendations.map((job) => (
                                <Card
                                    key={job.job_id}
                                    className="
                                        overflow-hidden rounded-xl
                                        border-border/70 bg-card
                                        shadow-sm
                                        transition-all duration-200
                                        hover:-translate-y-1
                                        hover:border-primary/30
                                        hover:shadow-lg
                                    "
                                >
                                    <JobCardContent job={job} />

                                    {/* Card actions */}
                                    <div className="flex items-center gap-2 border-t px-4 py-3">

                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => setSelectedJob(job)}
                                        >
                                            <Eye className="mr-1.5 size-4" />
                                            See More
                                        </Button>

                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => handleSaveJob(job)}
                                            disabled={isActionLoading}
                                        >
                                            {savingJobId === job.job_id ? (
                                                <Loader2 className="mr-1.5 size-4 animate-spin" />
                                            ) : (
                                                <Bookmark className="mr-1.5 size-4" />
                                            )}

                                            Save Job
                                        </Button>

                                        <Button
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => handleApplyJob(job)}
                                            disabled={isActionLoading}
                                        >
                                            {applyingJobId === job.job_id ? (
                                                <Loader2 className="mr-1.5 size-4 animate-spin" />
                                            ) : (
                                                <Send className="mr-1.5 size-4" />
                                            )}

                                            Apply
                                        </Button>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            {/* See More Dialog */}
            {selectedJob && (
                <div
                    className="
                        fixed inset-0 z-[100]
                        flex items-center justify-center
                        bg-black/40
                        p-4
                        backdrop-blur-md
                        animate-in fade-in duration-200
                    "
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setSelectedJob(null);
                        }
                    }}
                >
                    {/* Main popup - solid white */}
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="job-preview-title"
                        className="
                            relative isolate
                            flex w-full max-w-2xl flex-col
                            max-h-[88vh]
                            overflow-hidden
                            rounded-2xl
                            border border-slate-200
                            !bg-white
                            text-slate-900
                            shadow-2xl
                            opacity-100
                            animate-in zoom-in-95 duration-200
                        "
                    >
                        {/* Dialog header */}
                        <div className="
                            sticky top-0 z-20
                            flex shrink-0 items-center justify-between
                            border-b border-slate-200
                            !bg-white
                            px-6 py-4
                        ">
                            <div className="flex items-center gap-2">
                                <Sparkles className="size-5 text-primary" />

                                <h3
                                    id="job-preview-title"
                                    className="font-semibold text-slate-900"
                                >
                                    Job Match Details
                                </h3>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedJob(null)}
                                className="
                                    rounded-full p-2
                                    text-slate-500
                                    transition-colors
                                    hover:bg-slate-100
                                    hover:text-slate-900
                                "
                                aria-label="Close dialog"
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        {/* Scrollable dialog content */}
                        <div className="
                            min-h-0 flex-1
                            overflow-y-auto
                            !bg-white
                        ">
                            <JobCardContent
                                job={selectedJob}
                                expanded
                            />
                        </div>

                        {/* Dialog footer */}
                        <div className="
                            sticky bottom-0 z-20
                            flex shrink-0 gap-3
                            border-t border-slate-200
                            !bg-white
                            px-6 py-4
                        ">
                            <Button
                                variant="outline"
                                className="flex-1"
                                onClick={() => handleSaveJob(selectedJob)}
                                disabled={isActionLoading}
                            >
                                {savingJobId === selectedJob.job_id ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                ) : (
                                    <Bookmark className="mr-2 size-4" />
                                )}

                                Save Job
                            </Button>

                            <Button
                                className="flex-1"
                                onClick={() => handleApplyJob(selectedJob)}
                                disabled={isActionLoading}
                            >
                                {applyingJobId === selectedJob.job_id ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                ) : (
                                    <Send className="mr-2 size-4" />
                                )}

                                Apply Now
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
