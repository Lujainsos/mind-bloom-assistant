import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useRole } from "@/hooks/useRole";

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isReady } = useAuth();
  const { isAdmin, loading } = useRole();

  if (!isReady || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground font-display">Verifying access...</div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/home" replace />;

  return <>{children}</>;
};

export default AdminRoute;
