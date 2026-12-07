import {
    BriefcaseBusiness,
    CheckCircle2,
    Globe,
    XCircle,
} from "lucide-react";

import {
    Card,
    CardContent,
} from "@/components/ui/card";

function JobStats({ jobs }) {
    const stats = [
        {
            label: "Total Jobs",
            value: jobs.length,
            icon: BriefcaseBusiness,
        },
        {
            label: "Open Positions",
            value: jobs.filter(
                (job) => job.hiring_status === "open"
            ).length,
            icon: CheckCircle2,
        },
        {
            label: "Remote Jobs",
            value: jobs.filter(
                (job) => job.work_mode === "remote"
            ).length,
            icon: Globe,
        },
        {
            label: "Closed Positions",
            value: jobs.filter(
                (job) => job.hiring_status === "closed"
            ).length,
            icon: XCircle,
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
                const Icon = stat.icon;

                return (
                    <Card
                        key={stat.label}
                        className="rounded-xl border-border/70 shadow-sm"
                    >
                        <CardContent className="flex items-center justify-between p-5">
                            <div className="space-y-1">
                                <p className="text-sm text-muted-foreground">
                                    {stat.label}
                                </p>

                                <p className="text-3xl font-semibold tracking-tight">
                                    {stat.value}
                                </p>
                            </div>

                            <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10">
                                <Icon className="size-5 text-primary" />
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}

export default JobStats;
