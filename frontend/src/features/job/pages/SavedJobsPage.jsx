
import { useEffect, useState } from "react";
import {
    Bookmark,
    BriefcaseBusiness,
    MapPin,
    CalendarDays,
    Trash2,
    RefreshCw,
} from "lucide-react";

import { candidateJobService } from "../candidateJobService";
import { jobService } from "../jobService";

import JobDetailsDialog from "../components/JobDetailsDialog";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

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

export default function SavedJobsPage() {
    const [savedJobs, setSavedJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [removingJobId, setRemovingJobId] = useState(null);

    const [selectedJob, setSelectedJob] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const fetchSavedJobs = async () => {
        setLoading(true);

        try {
            const savedRecords =
                await candidateJobService.getSavedJobs();

            const jobsWithDetails = await Promise.all(
                savedRecords.map(async (saved) => {
                    try {
                        const job =
                            await candidateJobService.getSavedJobDetails(
                                saved.job_id
                            );

                        return {
                            ...job,
                            saved_at: saved.created_at,
                        };
                    } catch {
                        return null;
                    }
                })
            );

            setSavedJobs(
                jobsWithDetails.filter(Boolean)
            );
        } catch (error) {
            toast.error(
                error.response?.data?.detail ||
                "Unable to load saved jobs."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSavedJobs();
    }, []);

    const handleRemove = async (job) => {
        setRemovingJobId(job.id);

        try {
            await candidateJobService.removeSavedJob(job.id);

            setSavedJobs((previous) =>
                previous.filter((item) => item.id !== job.id)
            );

            toast.success("Job removed from saved jobs.");
        } catch (error) {
            toast.error(
                error.response?.data?.detail ||
                "Unable to remove saved job."
            );
        } finally {
            setRemovingJobId(null);
        }
    };

    const handleViewDetails = async (job) => {
        setSelectedJob(job);
        setDetailsOpen(true);
        setDetailsLoading(true);

        try {
            const details = await jobService.getDiscoveredJob(job.id);
            setSelectedJob(details);
        } catch {
            toast.error("Unable to load job details.");
        } finally {
            setDetailsLoading(false);
        }
    };

    const handleApply = async (job) => {
        try {
            await candidateJobService.applyJob(job.id);

            await candidateJobService.removeSavedJob(job.id);

            setSavedJobs((previous) =>
                previous.filter((item) => item.id !== job.id)
            );

            toast.success("Application submitted successfully!");
        } catch (error) {
            toast.error(
                error.response?.data?.detail ||
                "Unable to submit your application."
            );
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Bookmark className="size-4" />
                        Your bookmarked opportunities
                    </div>

                    <h1 className="mt-2 text-3xl font-bold">
                        Saved Jobs
                    </h1>

                    <p className="mt-2 text-sm text-muted-foreground">
                        Review your saved opportunities and apply whenever
                        you're ready.
                    </p>
                </div>

                <Button
                    variant="outline"
                    onClick={fetchSavedJobs}
                    disabled={loading}
                >
                    <RefreshCw
                        className={`mr-2 size-4 ${loading ? "animate-spin" : ""
                            }`}
                    />
                    Refresh
                </Button>
            </div>

            {!loading && (
                <p className="text-sm text-muted-foreground">
                    {savedJobs.length} saved jobs
                </p>
            )}

            {loading && (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton
                            key={index}
                            className="h-64 rounded-2xl"
                        />
                    ))}
                </div>
            )}

            {!loading && savedJobs.length > 0 && (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {savedJobs.map((job) => (
                        <Card
                            key={job.id}
                            className="flex flex-col rounded-2xl"
                        >
                            <CardHeader className="space-y-3">
                                <div className="flex items-start gap-3">
                                    <div className="rounded-xl bg-muted p-3">
                                        <BriefcaseBusiness className="size-5" />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <h3 className="font-semibold">
                                            {job.title}
                                        </h3>

                                        <p className="text-sm text-muted-foreground">
                                            {job.company}
                                        </p>
                                    </div>

                                    <Badge variant="secondary">
                                        Saved
                                    </Badge>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <Badge>
                                        {formatLabel(job.employment_type)}
                                    </Badge>

                                    <Badge variant="outline">
                                        {formatLabel(job.work_mode)}
                                    </Badge>
                                </div>
                            </CardHeader>

                            <CardContent className="flex flex-1 flex-col gap-4">
                                <div className="space-y-2 text-sm text-muted-foreground">
                                    <p className="flex items-center gap-2">
                                        <MapPin className="size-4" />
                                        {job.location || "Location not specified"}
                                    </p>

                                    <p className="flex items-center gap-2">
                                        <CalendarDays className="size-4" />
                                        Saved on {formatDate(job.saved_at)}
                                    </p>

                                    <p>
                                        Experience: {job.experience_level || "Not specified"}
                                    </p>
                                </div>

                                <div className="mt-auto flex flex-wrap gap-2 border-t pt-4">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleViewDetails(job)}
                                    >
                                        View Details
                                    </Button>

                                    <Button
                                        size="sm"
                                        onClick={() => handleApply(job)}
                                    >
                                        Apply Now
                                    </Button>

                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleRemove(job)}
                                        disabled={removingJobId === job.id}
                                        title="Remove saved job"
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {!loading && savedJobs.length === 0 && (
                <Card className="rounded-2xl border-dashed">
                    <CardContent className="flex flex-col items-center px-6 py-16 text-center">
                        <Bookmark className="mb-4 size-10 text-muted-foreground" />

                        <h3 className="text-lg font-semibold">
                            No saved jobs yet
                        </h3>

                        <p className="mt-2 text-sm text-muted-foreground">
                            Visit Discover Jobs and save opportunities
                            you'd like to apply for later.
                        </p>

                        <Button
                            className="mt-5"
                            onClick={() => window.location.assign("/jobs")}
                        >
                            Discover Jobs
                        </Button>
                    </CardContent>
                </Card>
            )}

            <JobDetailsDialog
                open={detailsOpen}
                onOpenChange={setDetailsOpen}
                job={selectedJob}
            />

            {detailsLoading && (
                <p className="text-center text-sm text-muted-foreground">
                    Loading job details...
                </p>
            )}
        </div>
    );
}
