import {
    MapPin,
    BriefcaseBusiness,
    CalendarDays,
    ExternalLink,
    Building2,
    Clock,
    Globe,
    FileText,
} from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";


function formatLabel(value) {
    if (!value) return "Not specified";

    return String(value)
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}


function getHiringStatusVariant(status) {
    switch (String(status).toLowerCase()) {
        case "open":
            return "default";
        case "closed":
            return "destructive";
        case "on_hold":
            return "secondary";
        default:
            return "outline";
    }
}


function formatDate(dateValue) {
    if (!dateValue) return "Not specified";

    const date = new Date(
        `${String(dateValue).slice(0, 10)}T00:00:00`
    );

    if (Number.isNaN(date.getTime())) {
        return "Not specified";
    }

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}


function isValidExternalUrl(value) {
    if (!value) return false;

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" ||
            url.protocol === "http:"
        );
    } catch {
        return false;
    }
}


function DetailItem({ icon: Icon, label, value }) {
    return (
        <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-50">
                <Icon className="size-4 text-gray-600" />
            </div>

            <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-gray-500">
                    {label}
                </p>

                <p className="break-words text-sm font-semibold text-gray-900">
                    {value || "Not specified"}
                </p>
            </div>
        </div>
    );
}


function JobDetailsDialog({ open, onOpenChange, job }) {
    if (!job) return null;

    const description =
        job.description?.trim() ||
        "No job description provided.";

    const hasValidUrl = isValidExternalUrl(job.url);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="!max-h-[90vh] !w-[calc(100%-2rem)] !max-w-3xl !gap-0 !overflow-y-auto !rounded-2xl !border !border-gray-200 !bg-white !p-0 !text-gray-900 !shadow-2xl"
            >
                {/* Header */}
                <div className="border-b border-gray-200 bg-white px-6 py-6 sm:px-8">
                    <DialogHeader className="space-y-5 text-left">
                        <div className="flex items-start gap-4 pr-7">
                            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-gray-200 bg-gray-50">
                                <Building2 className="size-7 text-gray-700" />
                            </div>

                            <div className="min-w-0 flex-1 space-y-2">
                                <DialogTitle className="text-xl font-bold leading-tight text-gray-950 sm:text-2xl">
                                    {job.title}
                                </DialogTitle>

                                <DialogDescription className="flex items-center gap-2 text-sm text-gray-600">
                                    <BriefcaseBusiness className="size-4 shrink-0" />

                                    <span className="break-words">
                                        {job.company}
                                    </span>
                                </DialogDescription>
                            </div>
                        </div>

                        {/* Status badges */}
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant={getHiringStatusVariant(
                                    job.hiring_status
                                )}
                            >
                                {formatLabel(job.hiring_status)}
                            </Badge>

                            {job.employment_type && (
                                <Badge
                                    variant="outline"
                                    className="border-gray-300 bg-gray-50 text-gray-800"
                                >
                                    {formatLabel(job.employment_type)}
                                </Badge>
                            )}

                            {job.work_mode && (
                                <Badge
                                    variant="outline"
                                    className="border-gray-300 bg-gray-50 text-gray-800"
                                >
                                    {formatLabel(job.work_mode)}
                                </Badge>
                            )}
                        </div>
                    </DialogHeader>
                </div>

                {/* Main content */}
                <div className="space-y-7 bg-white px-6 py-6 sm:px-8 sm:py-7">

                    {/* Job information */}
                    <section className="space-y-5">
                        <div>
                            <h3 className="text-base font-bold text-gray-950">
                                Job Information
                            </h3>

                            <p className="mt-1 text-sm text-gray-500">
                                Important details about this opportunity.
                            </p>
                        </div>

                        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
                            <DetailItem
                                icon={MapPin}
                                label="Location"
                                value={job.location}
                            />

                            <DetailItem
                                icon={Globe}
                                label="Work Mode"
                                value={formatLabel(job.work_mode)}
                            />

                            <DetailItem
                                icon={BriefcaseBusiness}
                                label="Employment Type"
                                value={formatLabel(job.employment_type)}
                            />

                            <DetailItem
                                icon={Clock}
                                label="Experience Level"
                                value={job.experience_level}
                            />

                            <DetailItem
                                icon={CalendarDays}
                                label="Application Deadline"
                                value={formatDate(
                                    job.application_deadline
                                )}
                            />

                            <DetailItem
                                icon={CalendarDays}
                                label="Date Added"
                                value={formatDate(job.created_at)}
                            />
                        </div>
                    </section>

                    <Separator className="bg-gray-200" />

                    {/* Job description */}
                    <section className="space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-gray-100">
                                <FileText className="size-4 text-gray-700" />
                            </div>

                            <div>
                                <h3 className="text-base font-bold text-gray-950">
                                    Job Description
                                </h3>

                                <p className="text-xs text-gray-500">
                                    Full description of the opportunity
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 sm:p-5">
                            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-gray-800">
                                {description}
                            </p>
                        </div>
                    </section>

                    <Separator className="bg-gray-200" />

                    {/* Footer actions */}
                    <div className="flex flex-col-reverse gap-3 pb-1 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="border-gray-300 bg-white text-gray-800 hover:bg-gray-100"
                        >
                            Close
                        </Button>

                        {hasValidUrl ? (
                            <a
                                href={job.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-gray-800"
                            >
                                View Job Posting
                                <ExternalLink className="size-4" />
                            </a>
                        ) : (
                            <Button
                                disabled
                                className="gap-2"
                            >
                                No Posting URL
                                <ExternalLink className="size-4" />
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default JobDetailsDialog;