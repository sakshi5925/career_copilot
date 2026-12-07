
import { Search, RotateCcw, SlidersHorizontal, Filter } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import { Card, CardContent } from "@/components/ui/card";

function CandidateJobFilters({
    filters,
    onFilterChange,
    onApply,
    onReset,
    search,
    onSearchChange,
    loading,
}) {
    return (
        <Card className="rounded-2xl">
            <CardContent className="space-y-5 p-5">
                <div className="flex items-center gap-2">
                    <SlidersHorizontal className="size-5" />
                    <h2 className="font-semibold">Find your opportunity</h2>
                </div>

                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        onApply();
                    }}
                    className="space-y-5"
                >
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                            value={search}
                            onChange={(event) =>
                                onSearchChange(event.target.value)
                            }
                            placeholder="Search by job title or company..."
                            className="flex-1"
                        />

                        <Button type="submit" disabled={loading}>
                            <Search className="mr-2 size-4" />
                            Search
                        </Button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-2">
                            <Label>Employment type</Label>
                            <Select
                                value={filters.employment_type || "all"}
                                onValueChange={(value) =>
                                    onFilterChange(
                                        "employment_type",
                                        value === "all" ? "" : value
                                    )
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All types" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All types</SelectItem>
                                    <SelectItem value="internship">Internship</SelectItem>
                                    <SelectItem value="full_time">Full-time</SelectItem>
                                    <SelectItem value="part_time">Part-time</SelectItem>
                                    <SelectItem value="contract">Contract</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Experience level</Label>
                            <Select
                                value={filters.experience_level || "all"}
                                onValueChange={(value) =>
                                    onFilterChange(
                                        "experience_level",
                                        value === "all" ? "" : value
                                    )
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All levels" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All levels</SelectItem>
                                    <SelectItem value="Fresher">Fresher</SelectItem>
                                    <SelectItem value="0-1 years">0–1 years</SelectItem>
                                    <SelectItem value="1-3 years">1–3 years</SelectItem>
                                    <SelectItem value="3-5 years">3–5 years</SelectItem>
                                    <SelectItem value="5+ years">5+ years</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Work mode</Label>
                            <Select
                                value={filters.work_mode || "all"}
                                onValueChange={(value) =>
                                    onFilterChange(
                                        "work_mode",
                                        value === "all" ? "" : value
                                    )
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All work modes" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All work modes</SelectItem>
                                    <SelectItem value="remote">Remote</SelectItem>
                                    <SelectItem value="hybrid">Hybrid</SelectItem>
                                    <SelectItem value="onsite">On-site</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Location</Label>
                            <Input
                                value={filters.location}
                                onChange={(event) =>
                                    onFilterChange("location", event.target.value)
                                }
                                placeholder="e.g. India, Bangalore"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={onReset}
                        >
                            <RotateCcw className="mr-2 size-4" />
                            Clear filters
                        </Button>

                        <Button type="submit" disabled={loading}>
                            <Filter className="mr-2 size-4" />
                            Apply filters
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

export default CandidateJobFilters;
