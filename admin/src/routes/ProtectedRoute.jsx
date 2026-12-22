import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  useAuthStore,
  ADMIN_TOKEN_KEY,
  isAdminSessionExpired,
} from "../store/authStore";

/**
 * @param {string} requiredRole — "user" | "admin" | undefined (any auth)
 */
const ProtectedRoute = ({ children, requiredRole }) => {
  const { isAuthenticated, user, sessionExpiresAt, enforceSessionTimeout } = useAuthStore();
  const location = useLocation();
  const token = typeof window !== "undefined" ? localStorage.getItem(ADMIN_TOKEN_KEY) : null;
  const expired = isAdminSessionExpired(sessionExpiresAt, token);

  useEffect(() => {
    if (isAuthenticated && expired) {
      enforceSessionTimeout();
    }
  }, [isAuthenticated, expired, enforceSessionTimeout]);

  // Not logged in, expired (>24h), OR session corrupted → redirect to login
  if (!isAuthenticated || !user || expired) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role mismatch → redirect appropriately
  // Normalize: if backend didn't return a role, assume "user"
  const effectiveRole = user.role || "user";

  if (requiredRole && effectiveRole !== requiredRole) {
    // Keep admin app self-contained: wrong-role users should authenticate here.
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;


