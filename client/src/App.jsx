// ============================================================
//  App.jsx — Root Entry
//  Sets up React Router and Providers
// ============================================================
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, useLocation } from "react-router-dom";
import Toast from "./components/ui/Toast";
import ClientErrorBoundary from "./components/ClientErrorBoundary";
import AppRoutes from "./routes/AppRoutes";
import SiteSeoManager from "./components/common/SiteSeoManager";
import SiteThemeManager from "./components/common/SiteThemeManager";
import { preloadClientConfigs } from "./utils/configCache";
import { isJwtTokenExpired, useAuthStore } from "./store/authStore";

// Lazy-loaded: these components render null and run side-effects only.
// Lazy loading removes their parse cost from the critical startup path.
// FirebaseGoogleRedirectHandler: Google OAuth redirect is preserved because
// the component still mounts immediately — Suspense only defers the JS parse.
const FirebaseGoogleRedirectHandler = lazy(() =>
  import("./components/auth/FirebaseGoogleRedirectHandler")
);
const ExitIntentBanner = lazy(() =>
  import("./components/common/ExitIntentBanner")
);

const scheduleAfterPaint = (callback) => {
  if (typeof window === "undefined") return undefined;
  const frame = window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(callback, { timeout: 1600 });
      } else {
        window.setTimeout(callback, 800);
      }
    });
  });
  return () => window.cancelAnimationFrame(frame);
};

import { useVisitorTracking } from "./hooks/useVisitorTracking";

/** Outside Suspense so lazy routes still reset scroll on SPA navigation. */
const ScrollToTop = () => {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname]);
  return null;
};

const VisitorTracking = () => {
  useVisitorTracking();
  return null;
};

function App() {
  const hasGoogleOAuthRedirect =
    typeof window !== "undefined" &&
    Boolean(sessionStorage.getItem("VG_GOOGLE_OAUTH_AFTER"));
  const [loadDeferredShell, setLoadDeferredShell] = useState(() => hasGoogleOAuthRedirect);

  useEffect(() => {
    const handleVitePreloadError = (event) => {
      event?.preventDefault?.();
      try {
        const lastReload = Number(sessionStorage.getItem("vv_vite_reload_at") || 0);
        if (Date.now() - lastReload < 15000) return;
        sessionStorage.setItem("vv_vite_reload_at", String(Date.now()));
      } catch {
        /* ignore storage errors */
      }
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", handleVitePreloadError);

    const syncAuthSession = () => {
      const token = localStorage.getItem("token");
      const store = useAuthStore.getState();
      if (!token || isJwtTokenExpired(token)) {
        if (store.isAuthenticated || token) {
          store.logout();
        }
        return;
      }
      if (store.isAuthenticated) {
        store.refreshUserFromServer?.().catch(() => {});
      }
    };

    syncAuthSession();

    let lastPreloadAt = Date.now();
    preloadClientConfigs({ criticalOnly: true });
    const cancelIdlePreload = scheduleAfterPaint(() => {
      preloadClientConfigs();
    });
    const handleRefresh = () => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastPreloadAt < 60000) return;
      lastPreloadAt = now;
      preloadClientConfigs();
      syncAuthSession();
    };
    window.addEventListener("focus", handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);
    return () => {
      cancelIdlePreload?.();
      window.removeEventListener("vite:preloadError", handleVitePreloadError);
      window.removeEventListener("focus", handleRefresh);
      document.removeEventListener("visibilitychange", handleRefresh);
    };
  }, []);

  useEffect(() => {
    if (loadDeferredShell) return undefined;
    return scheduleAfterPaint(() => setLoadDeferredShell(true));
  }, [loadDeferredShell]);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <VisitorTracking />
      <SiteSeoManager />
      <SiteThemeManager />
      {/* Both components render null — Suspense fallback is null so no flash */}
      {loadDeferredShell ? (
        <Suspense fallback={null}>
          {hasGoogleOAuthRedirect ? <FirebaseGoogleRedirectHandler /> : null}
          <ExitIntentBanner />
        </Suspense>
      ) : null}
      {/* Global toast notification */}
      <Toast />
      <ClientErrorBoundary>
        <AppRoutes />
      </ClientErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
