
import {
    MapPin,
    BriefcaseBusiness,
    CalendarDays,
    Building2,
    Eye,
    BrainCircuit,
    Bookmark,
    Send,
    ExternalLink,
    Loader2,
} from "lucide-react";

import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

function formatLabel(value) {
    if (!value) return "Not specified";

    return String(value)
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(value) {
    if (!value) return "Not specified";

    return new Date(`${value.slice(0, 10)}T00:00:00`)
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
        .replace(/\s+/g, " ")
        .trim();
}

function CandidateJobCard({
    job,
    onView,
    onAnalyze,
    onSave,
    onApply,
    saving = false,
    applying = false,
    analyzing = false,
    match = null,
}) {
    return (
        <Card className="group flex h-full flex-col overflow-hidden rounded-2xl border-border/70 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg">

            <CardHeader className="space-y-4 pb-3">
                <div className="flex items-start gap-3">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border bg-muted/50">
                        <Building2 className="size-6 text-muted-foreground" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <h3
                            className="line-clamp-2 font-semibold leading-snug"
                            title={job.title}
                        >
                            {job.title}
                        </h3>

                        <p className="mt-1 truncate text-sm text-muted-foreground">
                            {job.company}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">
                        {formatLabel(job.employment_type)}
                    </Badge>

                    <Badge variant="outline">
                        {formatLabel(job.work_mode)}
                    </Badge>

                    <Badge variant="outline">
                        {formatLabel(job.hiring_status)}
                    </Badge>
                </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-4 pt-2">
                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {getPlainDescription(job.description)}
                </p>
                {match && (
                    <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold">
                                Resume Match
                            </span>

                            <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                                {match.match_score}% Match
                            </Badge>
                        </div>

                        <div>
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                                Matched Skills
                            </p>

                            <div className="flex flex-wrap gap-1.5">
                                {match.matched_skills?.map((skill, index) => (
                                    <Badge key={index} variant="secondary">
                                        {skill}
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        <div>
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                                Missing Skills
                            </p>

                            <div className="flex flex-wrap gap-1.5">
                                {match.missing_skills?.map((skill, index) => (
                                    <Badge
                                        key={index}
                                        variant="outline"
                                        className="text-destructive"
                                    >
                                        {skill}
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        {match.recommendation && (
                            <p className="text-sm text-muted-foreground">
                                {match.recommendation}
                            </p>
                        )}
                    </div>
                )}

                <div className="space-y-2 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                        <MapPin className="size-4 shrink-0" />
                        <span>{job.location || "Location not specified"}</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <BriefcaseBusiness className="size-4 shrink-0" />
                        <span>
                            Experience: {job.experience_level || "Not specified"}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <CalendarDays className="size-4 shrink-0" />
                        <span>Apply by {formatDate(job.application_deadline)}</span>
                    </div>
                </div>

                <div className="mt-auto flex flex-wrap gap-2 border-t pt-4">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onView(job)}
                    >
                        <Eye className="mr-1.5 size-4" />
                        Details
                    </Button>

                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onAnalyze(job)}
                        disabled={analyzing}
                    >
                        {analyzing ? (
                            <Loader2 className="mr-1.5 size-4 animate-spin" />
                        ) : (
                            <BrainCircuit className="mr-1.5 size-4" />
                        )}
                        Analysis
                    </Button>
                </div>
            </CardContent>

            <Separator />

            <CardFooter className="flex flex-wrap gap-2 py-4">
                <Button
                    className="flex-1"
                    variant="outline"
                    onClick={() => onSave(job)}
                    disabled={saving || applying}
                >
                    {saving ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : (
                        <Bookmark className="mr-1.5 size-4" />
                    )}
                    Save
                </Button>

                <Button
                    className="flex-1"
                    onClick={() => onApply(job)}
                    disabled={applying || saving}
                >
                    {applying ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                    ) : (
                        <Send className="mr-1.5 size-4" />
                    )}
                    Apply Now
                </Button>

                {job.url && (
                    <Button
                        size="icon"
                        variant="ghost"
                        asChild
                        title="Original job posting"
                    >
                        <a
                            href={job.url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <ExternalLink className="size-4" />
                        </a>
                    </Button>
                )}
            </CardFooter>
        </Card>
    );
}

export default CandidateJobCard;
