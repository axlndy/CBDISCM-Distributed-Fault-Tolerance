// Wraps a page so only logged-in users (optionally of one role) can see it.
// <RequireAuth role="student"><MyGradesPage /></RequireAuth>
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAuth({ role, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to="/courses" replace />;
  return children;
}
