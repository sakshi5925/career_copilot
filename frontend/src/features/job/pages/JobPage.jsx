
import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import {
    Plus,
    BriefcaseBusiness,
    RefreshCw,
} from "lucide-react";

import {
    fetchJobs,
    deleteJob,
    publishJob,
    unpublishJob,
} from "../jobSlice";
import { useJobState } from "../jobHooks";
import JobFormDialog from "../components/JobFormDialog";
import JobCard from "../components/JobCard";
import JobFilters from "../components/JobFilters";
import JobStats from "../components/JobStats";
import JobDetailsDialog from "../components/JobDetailsDialog";

import { Button } from "@/components/ui/button";

import {
    Card,
    CardContent,
} from "@/components/ui/card";

import { Skeleton } from "@/components/ui/skeleton";

function JobPage() {
    const dispatch = useDispatch();

    const {
        jobs = [],
        loading,
        error,
        deleting,
        publishing,
    } = useJobState();

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [workMode, setWorkMode] = useState("all");
    const [formOpen, setFormOpen] = useState(false);
    const [selectedJob, setSelectedJob] = useState(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [viewedJob, setViewedJob] = useState(null);

    useEffect(() => {
        dispatch(fetchJobs());
    }, [dispatch]);

    const filteredJobs = useMemo(() => {
        const query = search.trim().toLowerCase();

        return jobs.filter((job) => {
            const matchesSearch =
                !query ||
                job.title?.toLowerCase().includes(query) ||
                job.company?.toLowerCase().includes(query) ||
                job.location?.toLowerCase().includes(query);

            const matchesStatus =
                status === "all" ||
                job.hiring_status === status;

            const matchesWorkMode =
                workMode === "all" ||
                job.work_mode === workMode;

            return (
                matchesSearch &&
                matchesStatus &&
                matchesWorkMode
            );
        });
    }, [jobs, search, status, workMode]);

    const resetFilters = () => {
        setSearch("");
        setStatus("all");
        setWorkMode("all");
    };

    const handleView = (job) => {
        setViewedJob(job);
        setDetailsOpen(true);
    };

    const handleEdit = (job) => {
        setSelectedJob(job);
        setFormOpen(true);
    };

    const handleAddJob = () => {
        setSelectedJob(null);
        setFormOpen(true);
    };

    const handleDelete = async (job) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${job.title}"?`
        );

        if (!confirmed) return;

        try {
            await dispatch(deleteJob(job.id)).unwrap();
        } catch (err) {
            console.error("Failed to delete job:", err);
        }
    };

    const handlePublish = async (job) => {
        try {
            await dispatch(publishJob(job.id)).unwrap();
        } catch (err) {
            console.error("Failed to publish job:", err);
        }
    };

    const handleUnpublish = async (job) => {
        try {
            await dispatch(unpublishJob(job.id)).unwrap();
        } catch (err) {
            console.error("Failed to unpublish job:", err);
        }
    };

    return (
        <div className="min-h-screen bg-muted/30">
            <div className="mx-auto max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">

                {/* Page header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <BriefcaseBusiness className="size-4" />
                            Career management
                        </div>

                        <h1 className="text-3xl font-bold tracking-tight">
                            Job Tracker
                        </h1>

                        <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
                            Organize job opportunities, track hiring
                            status, and manage important deadlines.
                        </p>
                    </div>

                    <Button
                        onClick={handleAddJob}
                        className="gap-2"
                    >
                        <Plus className="size-4" />
                        Add Job
                    </Button>
                </div>

                {/* Statistics */}
                {!loading && <JobStats jobs={jobs} />}

                {loading && (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {Array.from({ length: 4 }).map((_, index) => (
                            <Skeleton
                                key={index}
                                className="h-28 rounded-xl"
                            />
                        ))}
                    </div>
                )}

                {/* Search and filters */}
                <JobFilters
                    search={search}
                    setSearch={setSearch}
                    status={status}
                    setStatus={setStatus}
                    workMode={workMode}
                    setWorkMode={setWorkMode}
                    onReset={resetFilters}
                />

                {/* Results header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-semibold tracking-tight">
                            Your Jobs
                        </h2>

                        <p className="mt-1 text-sm text-muted-foreground">
                            {filteredJobs.length}{" "}
                            {filteredJobs.length === 1 ? "job" : "jobs"} found
                        </p>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => dispatch(fetchJobs())}
                        disabled={loading}
                        className="gap-2"
                    >
                        <RefreshCw
                            className={`size-4 ${loading ? "animate-spin" : ""}`}
                        />
                        Refresh
                    </Button>
                </div>

                {/* Error state */}
                {error && (
                    <Card className="border-destructive/30">
                        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-destructive">
                                {typeof error === "string"
                                    ? error
                                    : "Unable to load jobs. Please try again."}
                            </p>

                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => dispatch(fetchJobs())}
                            >
                                Try again
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {/* Loading cards */}
                {loading && (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, index) => (
                            <Skeleton
                                key={index}
                                className="h-64 rounded-2xl"
                            />
                        ))}
                    </div>
                )}

                {/* Job grid */}
                {!loading && !error && filteredJobs.length > 0 && (
                    <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {filteredJobs.map((job) => (
                            <JobCard
                                key={job.id}
                                job={job}
                                onView={handleView}
                                onEdit={handleEdit}
                                onDelete={handleDelete}
                                onPublish={handlePublish}
                                onUnpublish={handleUnpublish}
                                publishing={publishing}
                            />
                        ))}
                    </div>
                )}

                {/* Empty state */}
                {!loading && !error && filteredJobs.length === 0 && (
                    <Card className="rounded-2xl border-dashed shadow-none">
                        <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
                            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                                <BriefcaseBusiness className="size-7 text-muted-foreground" />
                            </div>

                            <h3 className="text-lg font-semibold">
                                {jobs.length === 0
                                    ? "No jobs added yet"
                                    : "No matching jobs"}
                            </h3>

                            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                                {jobs.length === 0
                                    ? "Start building your job tracker by adding your first opportunity."
                                    : "Try changing your search or filters to find what you're looking for."}
                            </p>

                            {jobs.length === 0 ? (
                                <Button
                                    onClick={handleAddJob}
                                    className="mt-5 gap-2"
                                >
                                    <Plus className="size-4" />
                                    Add your first job
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    onClick={resetFilters}
                                    className="mt-5"
                                >
                                    Clear filters
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Delete progress */}
                {deleting && (
                    <p className="text-center text-sm text-muted-foreground">
                        Deleting job...
                    </p>
                )}

                {/* Add/Edit Job Dialog */}
                <JobFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    job={selectedJob}
                />
                <JobDetailsDialog
                    open={detailsOpen}
                    onOpenChange={setDetailsOpen}
                    job={viewedJob}
                />


            </div>
        </div>
    );
}

export default JobPage;
