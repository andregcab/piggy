import { Navigate, useLocation } from "react-router-dom";
import { Login } from "@/pages/Login";
import { useAuth } from "@/hooks/useAuth";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }
  if (!user) {
    if (location.pathname === "/") return <Login />;
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}
