
import {
    BrainCircuit,
    GraduationCap,
    BriefcaseBusiness,
    ListChecks,
    Sparkles,
    Target,
    AlertCircle,
} from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";

function AnalysisSection({ icon: Icon, title, children }) {
    return (
        <section className="space-y-3">
            <div className="flex items-center gap-2">
                <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10">
                    <Icon className="size-4 text-primary" />
                </div>

                <h3 className="font-semibold">{title}</h3>
            </div>

            {children}
        </section>
    );
}

function SkillList({ skills, emptyMessage }) {
    if (!skills?.length) {
        return (
            <p className="text-sm text-muted-foreground">
                {emptyMessage}
            </p>
        );
    }

    return (
        <div className="flex flex-wrap gap-2">
            {skills.map((skill, index) => (
                <Badge
                    key={`${skill}-${index}`}
                    variant="secondary"
                    className="rounded-lg px-3 py-1"
                >
                    {skill}
                </Badge>
            ))}
        </div>
    );
}

function JobAnalysisDialog({
    open,
    onOpenChange,
    job,
    analysis,
    loading = false,
    error = null,
    onRetry,
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">

                <DialogHeader>
                    <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary/10">
                        <BrainCircuit className="size-6 text-primary" />
                    </div>

                    <DialogTitle className="text-xl">
                        AI Job Analysis
                    </DialogTitle>

                    <DialogDescription>
                        {job?.title || "Job opportunity"}
                        {job?.company ? ` at ${job.company}` : ""}
                    </DialogDescription>
                </DialogHeader>

                {loading && (
                    <div className="flex flex-col items-center justify-center gap-3 py-14">
                        <BrainCircuit className="size-10 animate-pulse text-primary" />
                        <p className="font-medium">
                            Analyzing job requirements...
                        </p>
                        <p className="text-sm text-muted-foreground">
                            AI is extracting skills and responsibilities.
                        </p>
                    </div>
                )}

                {!loading && error && (
                    <div className="space-y-4 rounded-xl border border-destructive/30 p-5">
                        <div className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="size-5" />
                            <p className="font-medium">
                                Analysis could not be loaded
                            </p>
                        </div>

                        <p className="text-sm text-muted-foreground">
                            {typeof error === "string"
                                ? error
                                : "Please try again."}
                        </p>

                        {onRetry && (
                            <Button
                                variant="outline"
                                onClick={onRetry}
                            >
                                Try again
                            </Button>
                        )}
                    </div>
                )}

                {!loading && !error && analysis && (
                    <div className="space-y-6 py-2">

                        <AnalysisSection
                            icon={Sparkles}
                            title="Job Summary"
                        >
                            <div className="rounded-xl bg-muted/50 p-4">
                                <p className="text-sm leading-7">
                                    {analysis.summary ||
                                        "No summary available."}
                                </p>
                            </div>
                        </AnalysisSection>

                        <Separator />

                        <AnalysisSection
                            icon={Target}
                            title="Required Skills"
                        >
                            <SkillList
                                skills={analysis.required_skills}
                                emptyMessage="No required skills identified."
                            />
                        </AnalysisSection>

                        <Separator />

                        <AnalysisSection
                            icon={Sparkles}
                            title="Preferred Skills"
                        >
                            <SkillList
                                skills={analysis.preferred_skills}
                                emptyMessage="No preferred skills identified."
                            />
                        </AnalysisSection>

                        <Separator />

                        <AnalysisSection
                            icon={ListChecks}
                            title="Responsibilities"
                        >
                            {analysis.responsibilities?.length ? (
                                <ul className="list-disc space-y-2 pl-5 text-sm leading-6">
                                    {analysis.responsibilities.map(
                                        (item, index) => (
                                            <li key={index}>{item}</li>
                                        )
                                    )}
                                </ul>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    No responsibilities identified.
                                </p>
                            )}
                        </AnalysisSection>

                        <Separator />

                        <AnalysisSection
                            icon={BriefcaseBusiness}
                            title="Experience Required"
                        >
                            <p className="text-sm leading-6">
                                {analysis.experience_required ||
                                    "Not specified."}
                            </p>
                        </AnalysisSection>

                        <Separator />

                        <AnalysisSection
                            icon={GraduationCap}
                            title="Education Required"
                        >
                            <p className="text-sm leading-6">
                                {analysis.education_required ||
                                    "Not specified."}
                            </p>
                        </AnalysisSection>

                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

export default JobAnalysisDialog;
