import { Search, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

function JobFilters({
    search,
    setSearch,
    status,
    setStatus,
    workMode,
    setWorkMode,
    onReset,
}) {
    const hasFilters =
        search !== "" ||
        status !== "all" ||
        workMode !== "all";

    return (
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
            {/* Search */}
            <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                    placeholder="Search by job title or company..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="pl-9"
                />
            </div>

            {/* Hiring status */}
            <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-full sm:w-[160px]">
                    <SelectValue placeholder="Hiring status" />
                </SelectTrigger>

                <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                    <SelectItem value="on_hold">On hold</SelectItem>
                </SelectContent>
            </Select>

            {/* Work mode */}
            <Select value={workMode} onValueChange={setWorkMode}>
                <SelectTrigger className="w-full sm:w-[160px]">
                    <SelectValue placeholder="Work mode" />
                </SelectTrigger>

                <SelectContent>
                    <SelectItem value="all">All work modes</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                    <SelectItem value="onsite">On-site</SelectItem>
                </SelectContent>
            </Select>

            {hasFilters && (
                <Button
                    variant="ghost"
                    onClick={onReset}
                    className="shrink-0 gap-2"
                >
                    <X className="size-4" />
                    Reset
                </Button>
            )}
        </div>
    );
}

export default JobFilters;
