
import { Routes, Route, Navigate } from "react-router-dom";

import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import ProtectedRoute from "./ProtectedRoute";
import JobDiscoveryPage from "@/features/job/pages/JobDiscoveryPage";
import DashboardLayout from "../layouts/DashboardLayout";
import DashboardPage from "@/features/dashboard/pages/CandidateDashboardPage";
import RecruiterDashboardPage from "@/features/recruiter/pages/RecruiterDashboardPage";
import RecruiterApplicantsPage from "@/features/recruiter/pages/RecruiterApplicantsPage";
import ResumePage from "@/features/resume/pages/ResumePage";
import JobPage from "@/features/job/pages/JobPage";
import SavedJobsPage from "@/features/job/pages/SavedJobsPage";
import ApplicationsPage from "@/features/application/pages/ApplicationsPage";
import MatchingPage from "@/features/matching/pages/MatchingPage";
import ConversationsPage from "@/features/conversations/pages/ConversationsPage";

import { useAuth } from "@/features/auth/authHooks";

function RoleBasedRedirect() {
    const { token, user, authInitialized } = useAuth();

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    if (!authInitialized) {
        return <div>Checking authentication...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return (
        <Navigate
            to={
                user.role === "recruiter"
                    ? "/recruiter/dashboard"
                    : "/dashboard"
            }
            replace
        />
    );
}

function ComingSoon({ title }) {
    return (
        <div className="flex min-h-[300px] items-center justify-center">
            <h1 className="text-xl font-semibold">
                {title} - Coming Soon
            </h1>
        </div>
    );
}

export default function AppRouter() {
    return (
        <Routes>
            <Route path="/" element={<RoleBasedRedirect />} />

            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Candidate routes */}
            <Route element={<ProtectedRoute role="candidate" />}>
                <Route element={<DashboardLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/resumes" element={<ResumePage />} />
                    <Route path="/jobs" element={<JobDiscoveryPage />} />
                    <Route path="/saved-jobs" element={<SavedJobsPage />} />
                    <Route path="/matching" element={<MatchingPage />} />
                    <Route path="/applications" element={<ApplicationsPage />} />
                    <Route path="/conversations" element={<ConversationsPage />} />
                </Route>
            </Route>

            {/* Recruiter routes */}
            <Route element={<ProtectedRoute role="recruiter" />}>
                <Route element={<DashboardLayout />}>
                    <Route
                        path="/recruiter/dashboard"
                        element={<RecruiterDashboardPage />}
                    />
                    <Route path="/recruiter/jobs" element={<JobPage />} />
                    <Route
                        path="/recruiter/applicants"
                        element={<RecruiterApplicantsPage />}
                    />
                    <Route
                        path="/recruiter/applicants/:applicationId"
                        element={<RecruiterApplicantsPage />}
                    />
                </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
