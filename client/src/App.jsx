// ============================================================
//  App.jsx — Root Entry
//  Sets up React Router and Providers
// ============================================================
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BrowserRouter, useLocation, useNavigationType } from "react-router-dom";
import Toast from "./components/ui/Toast";
import ClientErrorBoundary from "./components/ClientErrorBoundary";
import AppRoutes from "./routes/AppRoutes";
import SiteSeoManager from "./components/common/SiteSeoManager";
import SiteThemeManager from "./components/common/SiteThemeManager";
import { preloadClientConfigs } from "./utils/configCache";
import {
  isJwtTokenExpired,
  isSessionInactivityExpired,
  LAST_ACTIVE_AT_KEY,
  touchSessionActivity,
  useAuthStore,
} from "./store/authStore";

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

const SCROLL_STORAGE_KEY = "vv_scroll_positions";

const loadStoredScrollPositions = () => {
  try {
    const raw = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Map(parsed) : new Map();
  } catch {
    return new Map();
  }
};

const scrollPositions =
  typeof window !== "undefined" ? loadStoredScrollPositions() : new Map();

const getCurrentScrollY = () =>
  Math.max(
    window.scrollY || 0,
    document.documentElement?.scrollTop || 0,
    document.body?.scrollTop || 0
  );

const persistScrollPosition = (key, y) => {
  const safeY = Math.max(0, Math.round(Number(y) || 0));
  scrollPositions.set(key, safeY);
  try {
    window.sessionStorage.setItem(
      SCROLL_STORAGE_KEY,
      JSON.stringify(Array.from(scrollPositions.entries()).slice(-30))
    );
  } catch {
    /* ignore storage quota errors */
  }
};

/** Outside Suspense so lazy routes reset scroll on forward nav and restore scroll on Back (POP). */
const ScrollToTop = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const routeKey = `${location.pathname}${location.search}`;
  const isRestoringRef = useRef(false);
  const activeRouteRef = useRef(routeKey);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useLayoutEffect(() => {
    activeRouteRef.current = routeKey;
    let rafId = 0;
    let resizeObserver = null;
    let stopTimer = 0;
    let settleTimer = 0;
    let t50 = 0;
    let t150 = 0;

    const stopRestoring = () => {
      isRestoringRef.current = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (t50) {
        window.clearTimeout(t50);
        t50 = 0;
      }
      if (t150) {
        window.clearTimeout(t150);
        t150 = 0;
      }
      if (settleTimer) {
        window.clearTimeout(settleTimer);
        settleTimer = 0;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (stopTimer) {
        window.clearTimeout(stopTimer);
        stopTimer = 0;
      }
    };

    if (navigationType === "POP") {
      const savedY = scrollPositions.get(routeKey) ?? 0;
      if (savedY === 0) {
        isRestoringRef.current = false;
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      } else {
        isRestoringRef.current = true;
        const tryRestore = () => {
          if (!isRestoringRef.current) return;
          window.scrollTo({ top: savedY, left: 0, behavior: "instant" });
          if (Math.abs(getCurrentScrollY() - savedY) <= 2 && !settleTimer) {
            settleTimer = window.setTimeout(() => {
              if (isRestoringRef.current) {
                window.scrollTo({ top: savedY, left: 0, behavior: "instant" });
                stopRestoring();
              }
            }, 350);
          }
        };

        tryRestore();
        rafId = window.requestAnimationFrame(tryRestore);
        t50 = window.setTimeout(tryRestore, 50);
        t150 = window.setTimeout(tryRestore, 150);

        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(tryRestore);
          resizeObserver.observe(document.body);
          if (document.documentElement) {
            resizeObserver.observe(document.documentElement);
          }
        }

        // Stop trying after async data settles or if user interacts
        stopTimer = window.setTimeout(stopRestoring, 2000);
        window.addEventListener("wheel", stopRestoring, { once: true, passive: true });
        window.addEventListener("touchstart", stopRestoring, { once: true, passive: true });
      }
    } else {
      isRestoringRef.current = false;
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }

    const recordCurrentRouteScroll = () => {
      if (isRestoringRef.current) return;
      if (activeRouteRef.current !== routeKey) return;
      persistScrollPosition(routeKey, getCurrentScrollY());
    };
    window.addEventListener("scroll", recordCurrentRouteScroll, { passive: true });
    // Capture before any click/navigation mutates the DOM and clamps window.scrollY
    window.addEventListener("pointerdown", recordCurrentRouteScroll, { capture: true, passive: true });
    window.addEventListener("pagehide", recordCurrentRouteScroll);

    return () => {
      // Do NOT save window.scrollY in cleanup: React has already swapped the DOM
      // to the next route (often a short spinner/skeleton), clamping window.scrollY to 0.
      // recordCurrentRouteScroll already persisted the pre-navigation scrollY for this route.
      window.removeEventListener("scroll", recordCurrentRouteScroll);
      window.removeEventListener("pointerdown", recordCurrentRouteScroll, true);
      window.removeEventListener("pagehide", recordCurrentRouteScroll);
      window.removeEventListener("wheel", stopRestoring);
      window.removeEventListener("touchstart", stopRestoring);
      stopRestoring();
    };
  }, [routeKey, navigationType]);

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

    const syncAuthSession = ({ refreshProfile = true } = {}) => {
      const token = localStorage.getItem("token");
      const store = useAuthStore.getState();
      if (!token || isJwtTokenExpired(token) || isSessionInactivityExpired()) {
        if (store.isAuthenticated || token) {
          store.logout();
        }
        return false;
      }
      touchSessionActivity();
      if (refreshProfile && store.isAuthenticated) {
        store.refreshUserFromServer?.().catch(() => {});
      }
      return true;
    };

    syncAuthSession();

    let lastPreloadAt = Date.now();
    preloadClientConfigs({ criticalOnly: true });
    const cancelIdlePreload = scheduleAfterPaint(() => {
      preloadClientConfigs();
    });
    const handleRefresh = () => {
      if (document.visibilityState === "hidden") return;
      const isValid = syncAuthSession({ refreshProfile: false });
      const now = Date.now();
      if (now - lastPreloadAt < 60000) return;
      lastPreloadAt = now;
      preloadClientConfigs();
      if (isValid) {
        syncAuthSession({ refreshProfile: true });
      }
    };
    const handleUserActivity = () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      if (isJwtTokenExpired(token) || isSessionInactivityExpired()) {
        useAuthStore.getState().logout();
        return;
      }
      touchSessionActivity();
    };
    const handleStorageSync = (event) => {
      if (event.key === "token" || event.key === LAST_ACTIVE_AT_KEY || event.key === "visa-voyage-auth") {
        syncAuthSession({ refreshProfile: false });
      }
    };
    const inactivityTimer = window.setInterval(() => {
      syncAuthSession({ refreshProfile: false });
    }, 60000);

    window.addEventListener("focus", handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);
    window.addEventListener("pointerdown", handleUserActivity, { passive: true });
    window.addEventListener("keydown", handleUserActivity, { passive: true });
    window.addEventListener("storage", handleStorageSync);
    return () => {
      cancelIdlePreload?.();
      window.clearInterval(inactivityTimer);
      window.removeEventListener("vite:preloadError", handleVitePreloadError);
      window.removeEventListener("focus", handleRefresh);
      document.removeEventListener("visibilitychange", handleRefresh);
      window.removeEventListener("pointerdown", handleUserActivity);
      window.removeEventListener("keydown", handleUserActivity);
      window.removeEventListener("storage", handleStorageSync);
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
