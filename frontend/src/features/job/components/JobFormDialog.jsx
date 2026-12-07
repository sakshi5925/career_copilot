import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { Loader2, BriefcaseBusiness } from "lucide-react";

import { createJob, updateJob } from "../jobSlice";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

const initialForm = {
    title: "",
    company: "",
    location: "",
    description: "",
    url: "",
    employment_type: "full_time",
    work_mode: "remote",
    experience_level: "",
    application_deadline: "",
    hiring_status: "open",
};

function JobFormDialog({
    open,
    onOpenChange,
    job = null,
}) {
    const dispatch = useDispatch();
    const isEditing = Boolean(job);

    const [form, setForm] = useState(initialForm);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");

    useEffect(() => {
        if (open) {
            setForm(
                job
                    ? {
                          ...initialForm,
                          ...job,
                          application_deadline:
                              job.application_deadline?.slice(0, 10) || "",
                          employment_type:
                              job.employment_type || "full_time",
                          work_mode: job.work_mode || "remote",
                          hiring_status: job.hiring_status || "open",
                      }
                    : { ...initialForm }
            );

            setFormError("");
        }
    }, [open, job]);

    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleSelectChange = (name, value) => {
        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setFormError("");

        if (!form.title.trim() || !form.company.trim()) {
            setFormError("Job title and company are required.");
            return;
        }

        const payload = {
            ...form,
            title: form.title.trim(),
            company: form.company.trim(),
            location: form.location.trim() || null,
            description: form.description.trim(),
            url: form.url.trim() || null,
            experience_level: form.experience_level.trim() || null,
            application_deadline: form.application_deadline || null,
        };

        setSubmitting(true);

        try {
            if (isEditing) {
                await dispatch(
                    updateJob({
                        jobId: job.id,
                        jobData: payload,
                    })
                ).unwrap();

                toast.success("Job updated successfully.");
            } else {
                await dispatch(createJob(payload)).unwrap();
                toast.success("Job created successfully.");
            }

            onOpenChange(false);
        } catch (error) {
            const message =
                typeof error === "string"
                    ? error
                    : error?.detail ||
                      error?.message ||
                      "Something went wrong. Please try again.";

            setFormError(message);
            toast.error(message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary/10">
                        <BriefcaseBusiness className="size-5 text-primary" />
                    </div>

                    <DialogTitle className="text-xl">
                        {isEditing ? "Edit job" : "Add a new job"}
                    </DialogTitle>

                    <DialogDescription>
                        {isEditing
                            ? "Update the job opportunity details below."
                            : "Save a job opportunity to your career tracker."}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="title">Job title *</Label>
                            <Input
                                id="title"
                                name="title"
                                placeholder="Software Engineer Intern"
                                value={form.title}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="company">Company *</Label>
                            <Input
                                id="company"
                                name="company"
                                placeholder="Company name"
                                value={form.company}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="location">Location</Label>
                            <Input
                                id="location"
                                name="location"
                                placeholder="Bengaluru, India"
                                value={form.location}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="url">Job posting URL</Label>
                            <Input
                                id="url"
                                name="url"
                                type="url"
                                placeholder="https://company.com/jobs/123"
                                value={form.url}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Employment type</Label>
                            <Select
                                value={form.employment_type}
                                onValueChange={(value) =>
                                    handleSelectChange("employment_type", value)
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select employment type" />
                                </SelectTrigger>

                                <SelectContent>
                                    <SelectItem value="full_time">
                                        Full time
                                    </SelectItem>
                                    <SelectItem value="part_time">
                                        Part time
                                    </SelectItem>
                                    <SelectItem value="internship">
                                        Internship
                                    </SelectItem>
                                    <SelectItem value="contract">
                                        Contract
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Work mode</Label>
                            <Select
                                value={form.work_mode}
                                onValueChange={(value) =>
                                    handleSelectChange("work_mode", value)
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select work mode" />
                                </SelectTrigger>

                                <SelectContent>
                                    <SelectItem value="remote">Remote</SelectItem>
                                    <SelectItem value="hybrid">Hybrid</SelectItem>
                                    <SelectItem value="onsite">On-site</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="experience_level">
                                Experience level
                            </Label>
                            <Input
                                id="experience_level"
                                name="experience_level"
                                placeholder="Entry level / 0–2 years"
                                value={form.experience_level}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="application_deadline">
                                Application deadline
                            </Label>
                            <Input
                                id="application_deadline"
                                name="application_deadline"
                                type="date"
                                value={form.application_deadline}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="space-y-2 sm:col-span-2">
                            <Label>Hiring status</Label>
                            <Select
                                value={form.hiring_status}
                                onValueChange={(value) =>
                                    handleSelectChange("hiring_status", value)
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select hiring status" />
                                </SelectTrigger>

                                <SelectContent>
                                    <SelectItem value="open">Open</SelectItem>
                                    <SelectItem value="closed">Closed</SelectItem>
                                    <SelectItem value="on_hold">
                                        On hold
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="description">Job description *</Label>
                            <Textarea
                                id="description"
                                name="description"
                                placeholder="Responsibilities, required skills, qualifications..."
                                value={form.description}
                                onChange={handleChange}
                                rows={5}
                                required
                            />
                        </div>
                    </div>

                    {formError && (
                        <p
                            role="alert"
                            className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                        >
                            {formError}
                        </p>
                    )}

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={submitting}
                        >
                            Cancel
                        </Button>

                        <Button type="submit" disabled={submitting}>
                            {submitting && (
                                <Loader2 className="mr-2 size-4 animate-spin" />
                            )}

                            {isEditing ? "Save changes" : "Create job"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export default JobFormDialog;
