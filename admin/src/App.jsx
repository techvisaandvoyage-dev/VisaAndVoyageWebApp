import { useEffect } from "react";
import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";
import AdminErrorBoundary from "./components/AdminErrorBoundary";
import { useUIStore } from "./store/uiStore";
import {
  api,
  useAuthStore,
  ADMIN_TOKEN_KEY,
  ADMIN_SESSION_EXPIRED_MESSAGE,
  getEffectiveSessionExpiresAt,
} from "./store/authStore";
import { CheckCircle, AlertCircle, Info, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

function App() {
  const { toast, hideToast, showToast } = useUIStore();
  const {
    isAuthenticated,
    sessionExpiresAt,
    enforceSessionTimeout,
    syncSessionFromServer,
    logout,
  } = useAuthStore();
  const configuredBase = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  const routerBase = configuredBase && configuredBase !== "/" ? configuredBase : undefined;

  // Recover automatically if a cached browser tab tries to load stale Vite chunks after a deploy
  useEffect(() => {
    const handleVitePreloadError = (event) => {
      try {
        const lastReload = Number(sessionStorage.getItem("vv_admin_vite_reload_at") || 0);
        if (Date.now() - lastReload < 15000) return;
        sessionStorage.setItem("vv_admin_vite_reload_at", String(Date.now()));
      } catch {
        /* ignore storage errors */
      }
      event?.preventDefault?.();
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", handleVitePreloadError);
    return () => window.removeEventListener("vite:preloadError", handleVitePreloadError);
  }, []);

  // Sync session expiration with backend once when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    syncSessionFromServer();
  }, [isAuthenticated, syncSessionFromServer]);

  // Enforce strict 24-hour Admin session timeout (timer + tab focus/wake + cross-tab sync)
  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const handleTimeoutCheck = () => {
      const expired = enforceSessionTimeout();
      if (expired) {
        showToast(ADMIN_SESSION_EXPIRED_MESSAGE, "error");
      }
      return expired;
    };

    if (handleTimeoutCheck()) return undefined;

    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    const effectiveExpiry = getEffectiveSessionExpiresAt(sessionExpiresAt, token);
    let logoutTimer;

    if (effectiveExpiry) {
      const remainingMs = Math.max(0, effectiveExpiry - Date.now());
      // Clamp to 32-bit signed max for setTimeout safety
      const safeDelay = Math.min(remainingMs, 2147483647);
      logoutTimer = window.setTimeout(handleTimeoutCheck, safeDelay);
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      handleTimeoutCheck();
    };

    const onStorageChange = (e) => {
      if (e.key === ADMIN_TOKEN_KEY && !e.newValue) {
        logout(ADMIN_SESSION_EXPIRED_MESSAGE);
      }
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("storage", onStorageChange);

    return () => {
      if (logoutTimer) window.clearTimeout(logoutTimer);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("storage", onStorageChange);
    };
  }, [
    isAuthenticated,
    sessionExpiresAt,
    enforceSessionTimeout,
    syncSessionFromServer,
    logout,
    showToast,
  ]);

  // Sync dynamic favicon from server SEO settings
  useEffect(() => {
    let active = true;
    const syncFavicon = async () => {
      try {
        const { data } = await api.get("/config/seo");
        if (!active || !data?.success || !data?.config) return;
        const iconUrl =
          data.config.favicon32Url ||
          data.config.faviconUrl ||
          data.config.favicon192Url;
        if (iconUrl) {
          const links = document.querySelectorAll("link[rel*='icon']");
          links.forEach((l) => {
            l.href = iconUrl;
          });
        }
      } catch (_) {}
    };
    syncFavicon();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast?.show) return undefined;

    const timer = window.setTimeout(() => {
      hideToast();
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [toast?.show, toast?.message, toast?.type, hideToast]);

  return (
    <BrowserRouter
      basename={routerBase}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <div className="min-h-screen bg-background text-text-primary selection:bg-cyan/30">
        <AdminErrorBoundary>
          <AppRoutes />
        </AdminErrorBoundary>

        {/* Global Toast Notification */}
        <AnimatePresence>
          {toast?.show && (
            <motion.div
              initial={{ opacity: 0, y: 50, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 20, x: "-50%" }}
              className="fixed bottom-8 left-1/2 z-[9999] min-w-[320px]"
            >
              <div className="bg-surface-2 border border-border/50 backdrop-blur-xl p-4 rounded-2xl shadow-2xl flex items-center gap-4">
                <div className={`
                  w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                  ${toast.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 
                    toast.type === 'error' ? 'bg-red-500/10 text-red-400' :
                    toast.type === 'warning' ? 'bg-amber-500/10 text-amber-400' :
                    'bg-blue-500/10 text-blue-400'}
                `}>
                  {toast.type === 'success' ? <CheckCircle size={20} /> : 
                   toast.type === 'error' ? <AlertCircle size={20} /> :
                   toast.type === 'warning' ? <AlertCircle size={20} /> :
                   <Info size={20} />}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-text-primary">{toast.message}</p>
                </div>
                <button 
                  onClick={hideToast}
                  className="p-1 hover:bg-white/5 rounded-lg transition-colors text-text-muted"
                >
                  <X size={16} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </BrowserRouter>
  );
}

export default App;
