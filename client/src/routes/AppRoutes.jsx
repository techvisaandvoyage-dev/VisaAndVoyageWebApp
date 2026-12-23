import { Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import AtlasLoader from "../components/ui/AtlasLoader";
import { getAdminAppUrl } from "../utils/adminAppUrl";
import { fetchAndCacheConfig } from "../utils/configCache";
import { lazyWithRetry } from "../utils/lazyWithRetry";
import LandingPage from "../pages/LandingPage";

// ── Lazy loaded Pages ───────────────────────────────────────────
const LoginPage              = lazyWithRetry(() => import("../pages/LoginPage"));
const RegisterPage           = lazyWithRetry(() => import("../pages/RegisterPage"));
const UserDashboard          = lazyWithRetry(() => import("../pages/UserDashboard"));
const ProfilePage            = lazyWithRetry(() => import("../pages/ProfilePage"));
const ApplicationDetails     = lazyWithRetry(() => import("../pages/ApplicationDetails"));
const ApplicationSummaryPage = lazyWithRetry(() => import("../pages/ApplicationSummaryPage"));
const ApplicationForm        = lazyWithRetry(() => import("../pages/ApplicationForm"));
const CountryDetails         = lazyWithRetry(() => import("../pages/CountryDetails"));
const StaticPage             = lazyWithRetry(() => import("../pages/StaticPage"));
const BlogListingPage        = lazyWithRetry(() => import("../pages/BlogListingPage"));
const BlogDetailsPage        = lazyWithRetry(() => import("../pages/BlogDetailsPage"));
const MaintenancePage        = lazyWithRetry(() => import("../pages/MaintenancePage"));
const SupportChatLauncher    = lazyWithRetry(() => import("../components/common/SupportChatLauncher"));

const scheduleAfterPaint = (callback) => {
  if (typeof window === "undefined") return undefined;
  const frame = window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(callback, { timeout: 1800 });
      } else {
        window.setTimeout(callback, 600);
      }
    });
  });
  return () => window.cancelAnimationFrame(frame);
};

// ── Fallback Loader ────────────────────────────────────────
const PageLoader = () => <AtlasLoader />;

const AdminAppRedirect = () => {
  const location = useLocation();

  useEffect(() => {
    const adminPath = location.pathname.replace(/^\/admin/, "") || "/";
    const fullPath = `${adminPath}${location.search}${location.hash}`;
    window.location.replace(getAdminAppUrl(fullPath));
  }, [location]);

  return <PageLoader />;
};


// ── 404 Not Found ──────────────────────────────────────────
const NotFound = () => (
  <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
    <div className="text-8xl mb-6">🛂</div>
    <h1 className="text-4xl font-bold text-text-primary mb-3">404 — Page Not Found</h1>
    <p className="text-text-secondary mb-8 max-w-md">
      The page you're looking for doesn't exist or has been moved.
    </p>
    <a
      href="/"
      className="px-6 py-3 bg-cyan text-background font-semibold rounded-xl hover:bg-cyan-dim transition-colors"
    >
      Return Home
    </a>
  </div>
);

// ── Routes Map ──────────────────────────────────────────────
const AppRoutes = () => {
  const location = useLocation();
  const shouldShowChat = !location.pathname.startsWith("/admin");
  const [loadChatWidget, setLoadChatWidget] = useState(false);
  const [siteStateLoading, setSiteStateLoading] = useState(false);
  const [maintenanceModeEnabled, setMaintenanceModeEnabled] = useState(false);

  useEffect(() => {
    if (!shouldShowChat || loadChatWidget) return undefined;
    return scheduleAfterPaint(() => setLoadChatWidget(true));
  }, [shouldShowChat, loadChatWidget]);

  useEffect(() => {
    let cancelled = false;

    const loadSiteState = async () => {
      try {
        const cfg = await fetchAndCacheConfig(
          "site-state",
          "/config/site-state",
          (d) => (d?.config ? d.config : null)
        );
        if (cancelled) return;
        setMaintenanceModeEnabled(cfg?.maintenanceModeEnabled === true);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load site state:", error);
          setMaintenanceModeEnabled(false);
        }
      } finally {
        if (!cancelled) setSiteStateLoading(false);
      }
    };

    const cancelSchedule = scheduleAfterPaint(loadSiteState);
    return () => {
      cancelled = true;
      cancelSchedule?.();
    };
  }, []);

  if (!siteStateLoading && maintenanceModeEnabled && !location.pathname.startsWith("/admin")) {
    return (
      <Suspense fallback={<PageLoader />}>
        <MaintenancePage />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
        <div className="w-full">
          <main id="main-content">
            <Routes location={location}>
        {/* ── Public routes ── */}
        <Route path="/" element={<LandingPage />} />
      <Route path="/destinations" element={<Navigate to="/" replace />} />
      <Route path="/destination/:countryId" element={<CountryDetails />} />
      <Route path="/blog" element={<BlogListingPage />} />
      <Route path="/blog/:slug" element={<BlogDetailsPage />} />
      <Route path="/page/:slug" element={<StaticPage />} />
      {/* Fixed-URL alias for the Terms & Conditions CMS page. Admin can edit
          the body from CMS → Static Pages → "Terms and Conditions". */}
      <Route path="/terms" element={<StaticPage slugOverride="terms-and-conditions" />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* ── User-protected routes ── */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute requiredRole="user">
            <UserDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/profile"
        element={
          <ProtectedRoute requiredRole="user">
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/application/:id"
        element={
          <ProtectedRoute requiredRole="user">
            <ApplicationDetails />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/application/:id/summary"
        element={
          <ProtectedRoute requiredRole="user">
            <ApplicationSummaryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/application/summary"
        element={
          <ProtectedRoute requiredRole="user">
            <ApplicationSummaryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/destination/:countryId/summary"
        element={
          <ProtectedRoute requiredRole="user">
            <ApplicationSummaryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/*"
        element={
          <ProtectedRoute requiredRole="user">
            <UserDashboard />
          </ProtectedRoute>
        }
      />

      {/* Application form — accessible by any authenticated user */}
      <Route
        path="/apply"
        element={
          <ProtectedRoute>
            <ApplicationForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/apply/:countryId"
        element={
          <ProtectedRoute>
            <ApplicationForm />
          </ProtectedRoute>
        }
      />



      {/* ── 404 fallback ── */}
      {/* Redirect old client-side admin URLs to the dedicated admin app */}
      <Route path="/admin/*" element={<AdminAppRedirect />} />

      <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
        </div>
      {shouldShowChat && loadChatWidget && (
        <Suspense fallback={null}>
          <SupportChatLauncher />
        </Suspense>
      )}
    </Suspense>
  );
};

export default AppRoutes;
