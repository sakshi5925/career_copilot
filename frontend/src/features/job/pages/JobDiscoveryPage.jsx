
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import {
    BriefcaseBusiness,
    MapPin,
    CalendarDays,
    Building2,
    RefreshCw,
    ExternalLink,
    Eye,
} from "lucide-react";

import { discoverJobs, fetchDiscoveredJob } from "../jobSlice";
import { useJobState } from "../jobHooks";

import CandidateJobFilters from "../components/CandidateJobFilters";
import JobDetailsDialog from "../components/JobDetailsDialog";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CandidateJobCard from "../components/CandidateJobCard";
import JobAnalysisDialog from "../components/JobAnalysisDialog";

import { candidateJobService } from "../candidateJobService";
import { removeDiscoveredJob } from "../jobSlice";
import { toast } from "sonner";

import {
    Card,
    CardContent,
    CardHeader,
} from "@/components/ui/card";

import { Skeleton } from "@/components/ui/skeleton";

const FILTER_STORAGE_KEY = "candidate_job_filters";

const defaultFilters = {
    employment_type: "",
    experience_level: "",
    work_mode: "",
    location: "",
};

function loadSavedFilters() {
    try {
        const saved = localStorage.getItem(FILTER_STORAGE_KEY);

        if (!saved) return defaultFilters;

        return {
            ...defaultFilters,
            ...JSON.parse(saved),
        };
    } catch {
        return defaultFilters;
    }
}

function formatLabel(value) {
    if (!value) return "Not specified";

    return String(value)
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(date) {
    if (!date) return "Not specified";

    return new Date(`${date.slice(0, 10)}T00:00:00`)
        .toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        });
}

function getPlainDescription(description = "") {
    return description
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();
}

function JobDiscoveryPage() {
    const dispatch = useDispatch();

    const {
        discoveredJobs = [],
        discovering,
        discoveryError,
        discoveredJob,
        discoveredJobLoading,
    } = useJobState();

    const [filters, setFilters] = useState(loadSavedFilters);
    const [search, setSearch] = useState("");
    const [activeSearch, setActiveSearch] = useState("");

    const [detailsOpen, setDetailsOpen] = useState(false);
    const [selectedJob, setSelectedJob] = useState(null);
    const [analysisOpen, setAnalysisOpen] = useState(false);
    const [analysis, setAnalysis] = useState(null);
    const [analysisLoading, setAnalysisLoading] = useState(false);
    const [analysisError, setAnalysisError] = useState(null);

    const [savingJobId, setSavingJobId] = useState(null);
    const [applyingJobId, setApplyingJobId] = useState(null);
    const [analyzingJobId, setAnalyzingJobId] = useState(null);

    // Persist filter preferences whenever they change.
    useEffect(() => {
        localStorage.setItem(
            FILTER_STORAGE_KEY,
            JSON.stringify(filters)
        );
    }, [filters]);

    // Load jobs using previously saved preferences.
    useEffect(() => {
        dispatch(
            discoverJobs({
                ...filters,
                search: "",
                skip: 0,
                limit: 20,
            })
        );
    }, [dispatch]);

    const handleFilterChange = (name, value) => {
        setFilters((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleApplyFilters = () => {
        setActiveSearch(search.trim());

        dispatch(
            discoverJobs({
                ...filters,
                search: search.trim(),
                skip: 0,
                limit: 20,
            })
        );
    };

    const handleResetFilters = () => {
        const clearedFilters = { ...defaultFilters };

        setFilters(clearedFilters);
        setSearch("");
        setActiveSearch("");

        dispatch(
            discoverJobs({
                ...clearedFilters,
                search: "",
                skip: 0,
                limit: 20,
            })
        );
    };

    const handleRefresh = () => {
        dispatch(
            discoverJobs({
                ...filters,
                search: activeSearch,
                skip: 0,
                limit: 20,
            })
        );
    };

    const handleViewDetails = async (job) => {
        setSelectedJob(job);
        setDetailsOpen(true);

        try {
            const result = await dispatch(
                fetchDiscoveredJob(job.id)
            ).unwrap();

            setSelectedJob(result);
        } catch {
            // Keep the job-card data visible if details fetch fails.
        }
    };

    const getApiError = (error, fallback) =>
        error.response?.data?.detail || error.message || fallback;

    const handleAnalyzeJob = async (job) => {
        setSelectedJob(job);
        setAnalysis(null);
        setAnalysisError(null);
        setAnalysisOpen(true);
        setAnalysisLoading(true);
        setAnalyzingJobId(job.id);

        try {
            const result = await candidateJobService.analyzeJob(job.id);
            setAnalysis(result);
        } catch (error) {
            const message = getApiError(
                error,
                "Unable to analyze this job. Please try again."
            );

            setAnalysisError(message);
            toast.error(message);
        } finally {
            setAnalysisLoading(false);
            setAnalyzingJobId(null);
        }
    };

    const handleSaveJob = async (job) => {
        setSavingJobId(job.id);

        try {
            await candidateJobService.saveJob(job.id);

            dispatch(removeDiscoveredJob(job.id));

            toast.success("Job saved successfully!");
        } catch (error) {
            toast.error(
                getApiError(error, "Unable to save this job.")
            );
        } finally {
            setSavingJobId(null);
        }
    };

    const handleApplyJob = async (job) => {
        setApplyingJobId(job.id);

        try {
            await candidateJobService.applyJob(job.id);

            dispatch(removeDiscoveredJob(job.id));

            toast.success("Application submitted successfully!");
        } catch (error) {
            toast.error(
                getApiError(error, "Unable to submit your application.")
            );
        } finally {
            setApplyingJobId(null);
        }
    };

    return (
        <div className="min-h-screen bg-muted/30">
            <div className="mx-auto max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">

                {/* Page header */}
                <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <BriefcaseBusiness className="size-4" />
                        Career opportunities
                    </div>

                    <h1 className="text-3xl font-bold tracking-tight">
                        Discover Jobs
                    </h1>

                    <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
                        Find opportunities that match your preferences.
                    </p>
                </div>

                {/* Search and filters */}
                <CandidateJobFilters
                    filters={filters}
                    onFilterChange={handleFilterChange}
                    onApply={handleApplyFilters}
                    onReset={handleResetFilters}
                    search={search}
                    onSearchChange={setSearch}
                    loading={discovering}
                />

                {/* Results header */}
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <h2 className="text-xl font-semibold">
                            Available Opportunities
                        </h2>

                        <p className="mt-1 text-sm text-muted-foreground">
                            {discoveredJobs.length} jobs found
                        </p>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRefresh}
                        disabled={discovering}
                        className="gap-2"
                    >
                        <RefreshCw
                            className={`size-4 ${discovering ? "animate-spin" : ""
                                }`}
                        />
                        Refresh
                    </Button>
                </div>

                {/* Loading */}
                {discovering && (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, index) => (
                            <Skeleton
                                key={index}
                                className="h-72 rounded-2xl"
                            />
                        ))}
                    </div>
                )}

                {/* Error */}
                {!discovering && discoveryError && (
                    <Card className="border-destructive/30">
                        <CardContent className="flex flex-col gap-3 p-5">
                            <p className="text-sm text-destructive">
                                {typeof discoveryError === "string"
                                    ? discoveryError
                                    : "Unable to load jobs. Please try again."}
                            </p>

                            <Button
                                variant="outline"
                                className="w-fit"
                                onClick={handleRefresh}
                            >
                                Try again
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {/* Job cards */}
                {!discovering &&
                    !discoveryError &&
                    discoveredJobs.length > 0 && (
                        <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
                            {discoveredJobs.map((job) => (
                                <CandidateJobCard
                                    key={job.id}
                                    job={job}
                                    onView={handleViewDetails}
                                    onAnalyze={handleAnalyzeJob}
                                    onSave={handleSaveJob}
                                    onApply={handleApplyJob}
                                    saving={savingJobId === job.id}
                                    applying={applyingJobId === job.id}
                                    analyzing={analyzingJobId === job.id}
                                />
                            ))}
                        </div>
                    )}

                {/* Empty state */}
                {!discovering &&
                    !discoveryError &&
                    discoveredJobs.length === 0 && (
                        <Card className="rounded-2xl border-dashed">
                            <CardContent className="flex flex-col items-center px-6 py-16 text-center">
                                <BriefcaseBusiness className="mb-4 size-10 text-muted-foreground" />

                                <h3 className="text-lg font-semibold">
                                    No jobs found
                                </h3>

                                <p className="mt-2 text-sm text-muted-foreground">
                                    {activeSearch || Object.values(filters).some(Boolean)
                                        ? "Try changing your search or filters."
                                        : "There are no published jobs available right now."}
                                </p>

                                <Button
                                    variant="outline"
                                    className="mt-4"
                                    onClick={handleResetFilters}
                                >
                                    Clear filters
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                <JobDetailsDialog
                    open={detailsOpen}
                    onOpenChange={setDetailsOpen}
                    job={selectedJob || discoveredJob}
                />
                <JobAnalysisDialog
                    open={analysisOpen}
                    onOpenChange={setAnalysisOpen}
                    job={selectedJob}
                    analysis={analysis}
                    loading={analysisLoading}
                    error={analysisError}
                    onRetry={() => {
                        if (selectedJob) {
                            handleAnalyzeJob(selectedJob);
                        }
                    }}
                />

                {detailsOpen && discoveredJobLoading && (
                    <p className="text-center text-sm text-muted-foreground">
                        Loading job details...
                    </p>
                )}
            </div>
        </div>
    );
}

export default JobDiscoveryPage;
