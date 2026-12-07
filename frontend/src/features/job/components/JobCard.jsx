import {
    MapPin,
    BriefcaseBusiness,
    CalendarDays,
    ExternalLink,
    Eye,
    Pencil,
    Trash2,
    MoreHorizontal,
    Building2,
    Send,
    Undo2,
} from "lucide-react";

import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";

import { Button } from "@/components/ui/button";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Separator } from "@/components/ui/separator";


function formatLabel(value) {
    if (!value) return "Not specified";

    return value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}


function getHiringStatusVariant(status) {
    switch (status) {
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


function JobCard({
    job,
    onView,
    onEdit,
    onDelete,
    onPublish,
    onUnpublish,
    publishing = false,
}) {
    return (
        <Card className="group flex h-full flex-col overflow-hidden rounded-2xl border-border/70 bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg">

            {/* Header */}
            <CardHeader className="space-y-4 pb-3">

                <div className="flex items-start justify-between gap-3">

                    <div className="flex min-w-0 items-start gap-3">

                        {/* Company icon */}
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-muted/50">
                            <Building2 className="size-6 text-muted-foreground" />
                        </div>

                        <div className="min-w-0 space-y-1">
                            <h3
                                className="line-clamp-2 text-base font-semibold leading-snug tracking-tight"
                                title={job.title}
                            >
                                {job.title}
                            </h3>

                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <BriefcaseBusiness className="size-3.5 shrink-0" />
                                <span className="truncate">{job.company}</span>
                            </p>
                        </div>
                    </div>

                    {/* Actions menu */}
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            type="button"
                            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                            aria-label={`Actions for ${job.title}`}
                        >
                            <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>

                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onView(job)}>
                                <Eye className="mr-2 size-4" />
                                View details
                            </DropdownMenuItem>

                            <DropdownMenuItem onClick={() => onEdit(job)}>
                                <Pencil className="mr-2 size-4" />
                                Edit job
                            </DropdownMenuItem>
                            {job.publication_status === "published" ? (
                                <DropdownMenuItem
                                    onClick={() => onUnpublish(job)}
                                    disabled={publishing}
                                >
                                    <Undo2 className="mr-2 size-4" />
                                    Unpublish job
                                </DropdownMenuItem>
                            ) : (
                                <DropdownMenuItem
                                    onClick={() => onPublish(job)}
                                    disabled={publishing}
                                >
                                    <Send className="mr-2 size-4" />
                                    Publish job
                                </DropdownMenuItem>
                            )}

                            <DropdownMenuSeparator />

                            <DropdownMenuItem
                                onClick={() => onDelete(job)}
                                className="text-destructive focus:text-destructive"
                            >
                                <Trash2 className="mr-2 size-4" />
                                Delete job
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                </div>

                {/* Hiring status */}
                <div className="flex flex-wrap gap-2">
                    <Badge variant={getHiringStatusVariant(job.hiring_status)}>
                        {formatLabel(job.hiring_status)}
                    </Badge>

                    <Badge
                        variant={
                            job.publication_status === "published"
                                ? "default"
                                : "secondary"
                        }
                    >
                        {formatLabel(job.publication_status)}
                    </Badge>
                </div>

            </CardHeader>

            {/* Job information */}
            <CardContent className="flex-1 space-y-4 pt-2">

                <div className="flex flex-wrap gap-2">

                    {job.employment_type && (
                        <Badge variant="outline" className="gap-1.5 font-normal">
                            <BriefcaseBusiness className="size-3.5" />
                            {formatLabel(job.employment_type)}
                        </Badge>
                    )}

                    {job.work_mode && (
                        <Badge variant="outline" className="gap-1.5 font-normal">
                            <MapPin className="size-3.5" />
                            {formatLabel(job.work_mode)}
                        </Badge>
                    )}

                </div>

                {job.location && (
                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                        <MapPin className="mt-0.5 size-4 shrink-0" />
                        <span className="line-clamp-2">{job.location}</span>
                    </div>
                )}

                {job.experience_level && (
                    <p className="text-sm text-muted-foreground">
                        Experience: {job.experience_level}
                    </p>
                )}

                {job.application_deadline && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CalendarDays className="size-4 shrink-0" />
                        <span>
                            Apply by{" "}
                            {new Date(
                                `${job.application_deadline.slice(0, 10)}T00:00:00`
                            ).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                            })}
                        </span>
                    </div>
                )}

            </CardContent>

            <Separator />

            {/* Footer */}
            <CardFooter className="flex items-center justify-between gap-3 py-4">

                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onView(job)}
                    className="gap-2"
                >
                    <Eye className="size-4" />
                    Details
                </Button>

                {job.url ? (
                    <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
                    >
                        View posting
                        <ExternalLink className="size-3.5" />
                    </a>
                ) : (
                    <Button size="sm" disabled>
                        No posting URL
                    </Button>
                )}

            </CardFooter>

        </Card>
    );
}

export default JobCard;
