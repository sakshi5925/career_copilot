import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/features/auth/authHooks";

export default function ProtectedRoute({ role }) {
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

    const roleLandingPath =
        user.role === "candidate"
            ? "/dashboard"
            : user.role === "recruiter"
              ? "/recruiter/dashboard"
              : null;

    if (!roleLandingPath) {
        return <Navigate to="/login" replace />;
    }

    if (role && user.role !== role) {
        return <Navigate to={roleLandingPath} replace />;
    }

    return <Outlet />;
}