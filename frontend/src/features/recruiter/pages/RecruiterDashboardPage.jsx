
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  BriefcaseBusiness,
  Users,
  CheckCircle,
  Clock,
} from "lucide-react";

import { recruiterService } from "../recruiterService";
import { showToast } from "@/utils/toast";

export default function RecruiterDashboardPage() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    totalJobs: 0,
    publishedJobs: 0,
    totalApplicants: 0,
    newApplications: 0,
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        const [jobs, applications] = await Promise.all([
          recruiterService.getMyJobs(),
          recruiterService.getReceivedApplications(),
        ]);

        setStats({
          totalJobs: jobs.length,

          publishedJobs: jobs.filter(
            (job) => job.publication_status === "published"
          ).length,

          totalApplicants: applications.length,

          newApplications: applications.filter(
            (application) => application.status === "applied"
          ).length,
        });
      } catch (error) {
        showToast.error(
          error.response?.data?.detail ||
          "Failed to load dashboard data"
        );
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  const dashboardCards = [
    {
      title: "Total Jobs",
      value: stats.totalJobs,
      description: "Jobs created by you",
      icon: BriefcaseBusiness,
      url: "/recruiter/jobs",
    },
    {
      title: "Published Jobs",
      value: stats.publishedJobs,
      description: "Currently published jobs",
      icon: CheckCircle,
      url: "/recruiter/jobs",
    },
    {
      title: "Total Applicants",
      value: stats.totalApplicants,
      description: "Applications received",
      icon: Users,
      url: "/recruiter/applicants",
    },
    {
      title: "New Applications",
      value: stats.newApplications,
      description: "Applications awaiting review",
      icon: Clock,
      url: "/recruiter/applicants",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Recruiter Dashboard
        </h1>

        <p className="mt-2 text-muted-foreground">
          Manage your job postings and review incoming applications.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardCards.map((card) => (
          <Card
            key={card.title}
            className="cursor-pointer transition-shadow hover:shadow-md"
            onClick={() => navigate(card.url)}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {card.title}
              </CardTitle>

              <card.icon className="size-5 text-muted-foreground" />
            </CardHeader>

            <CardContent>
              <p className="text-2xl font-bold">
                {loading ? "..." : card.value}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {card.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
