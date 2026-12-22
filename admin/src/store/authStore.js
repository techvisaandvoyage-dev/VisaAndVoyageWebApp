// ============================================================
//  Zustand Auth Store
//  Manages user authentication state globally.
//  Mock login: user@visa.com / admin@visa.com
//  Replace login() action with real API call when backend ready.
// ============================================================
import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";
import { useUIStore } from "./uiStore";
import { setCustomPresetsRegistry } from "../utils/adminPermissions";

export const ADMIN_TOKEN_KEY = "admin_token";
export const ADMIN_SESSION_TIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 hours
export const ADMIN_SESSION_EXPIRED_MESSAGE =
  "Your 24-hour admin session has expired. Please log in again to make changes.";

const PUBLIC_ADMIN_AUTH_PATHS = [
  "/admin/login",
  "/admin/auth/send-otp",
  "/admin/auth/resend-otp",
  "/admin/auth/verify-otp",
  "/admin/auth/allowed-emails",
  "/config/seo",
];

const isPublicAuthRequest = (url = "") => {
  const cleanPath = String(url).split("?")[0].replace(/^https?:\/\/[^/]+/i, "").replace(/^\/api/i, "");
  return PUBLIC_ADMIN_AUTH_PATHS.some((path) => cleanPath === path || cleanPath.endsWith(path));
};

const parseJwtPayload = (token) => {
  try {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
};

export const getEffectiveSessionExpiresAt = (sessionExpiresAt, token) => {
  const candidates = [];
  const payload = parseJwtPayload(token);

  if (payload) {
    const iat = Number(payload.iat);
    const exp = Number(payload.exp);
    if (Number.isFinite(iat) && iat > 0) {
      candidates.push(iat * 1000 + ADMIN_SESSION_TIMEOUT_MS);
    }
    if (Number.isFinite(exp) && exp > 0) {
      candidates.push(exp * 1000);
    }
  }

  const stored = Number(sessionExpiresAt);
  if (Number.isFinite(stored) && stored > 0) {
    candidates.push(stored);
  }

  if (candidates.length === 0) return null;
  return Math.min(...candidates);
};

export const resolveSessionExpiresAt = (token, serverExpiresAt) => {
  const candidates = [];
  const fromTokenOrStore = getEffectiveSessionExpiresAt(null, token);
  if (fromTokenOrStore) candidates.push(fromTokenOrStore);

  if (serverExpiresAt) {
    const parsed = Date.parse(serverExpiresAt);
    if (Number.isFinite(parsed) && parsed > 0) {
      candidates.push(parsed);
    }
  }

  candidates.push(Date.now() + ADMIN_SESSION_TIMEOUT_MS);
  return Math.min(...candidates);
};

export const isAdminSessionExpired = (sessionExpiresAt, token) => {
  if (!token) return true;
  const effectiveExpiry = getEffectiveSessionExpiresAt(sessionExpiresAt, token);
  if (!effectiveExpiry) return true;
  return Date.now() >= effectiveExpiry;
};

const clearStoredAuth = () => {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  sessionStorage.removeItem("adminAuthenticated");
  sessionStorage.removeItem("adminEmail");
  sessionStorage.removeItem("adminToken");
};

// ── Axios Instance ───────────────────────────────────────────
const normalizeServerUrl = (url) => {
  const fallback = import.meta.env.PROD ? "https://api.visavo.in" : "http://localhost:5000";
  let s = String(url ?? fallback).trim();
  if (!s) s = fallback;
  s = s.replace(/\/+$/, "");
  while (/\/api$/i.test(s)) {
    s = s.replace(/\/api$/i, "").replace(/\/+$/, "");
  }
  return s;
};

export const SERVER_URL = normalizeServerUrl(import.meta.env.VITE_API_URL);
export const API_BASE_URL = SERVER_URL ? `${SERVER_URL}/api` : "/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
});

let lastTimeoutToastAt = 0;

const notifySessionExpiredToast = (message) => {
  const now = Date.now();
  if (now - lastTimeoutToastAt > 3000) {
    lastTimeoutToastAt = now;
    useUIStore.getState().showToast(message || ADMIN_SESSION_EXPIRED_MESSAGE, "error");
  }
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY);

  if (!isPublicAuthRequest(config.url)) {
    const state = useAuthStore.getState();
    if (state.isAuthenticated || token) {
      const expired = state.enforceSessionTimeout();
      if (expired) {
        notifySessionExpiredToast(ADMIN_SESSION_EXPIRED_MESSAGE);
        const err = new axios.AxiosError(
          ADMIN_SESSION_EXPIRED_MESSAGE,
          "ERR_SESSION_EXPIRED",
          config,
          null,
          {
            status: 401,
            statusText: "Unauthorized",
            headers: {},
            config,
            data: {
              success: false,
              code: "TOKEN_EXPIRED",
              message: ADMIN_SESSION_EXPIRED_MESSAGE,
            },
          }
        );
        return Promise.reject(err);
      }
    }
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const reqUrl = error?.config?.url;
    if (status === 401 && error?.code !== "ERR_SESSION_EXPIRED" && !isPublicAuthRequest(reqUrl)) {
      const serverMsg = error?.response?.data?.message || ADMIN_SESSION_EXPIRED_MESSAGE;
      const state = useAuthStore.getState();
      if (state.isAuthenticated || localStorage.getItem(ADMIN_TOKEN_KEY)) {
        state.logout(serverMsg);
        notifySessionExpiredToast(serverMsg);
      }
    }
    return Promise.reject(error);
  }
);

// ── Auth Store Definition ──────────────────────────────────
export const useAuthStore = create(
  // persist middleware: saves auth state to localStorage
  persist(
    (set, get) => ({
      // ── State ──────────────────────────────────────────
      user: null,                 // Current user object or null
      isAuthenticated: false,     // Whether user is logged in
      sessionExpiresAt: null,     // Unix ms timestamp (strict 24h after login)
      sessionExpiredReason: null, // Message shown on login page after timeout
      isLoading: false,           // Loading state for login action
      error: null,                // Error message from login failure

      // ── Actions ────────────────────────────────────────
      
      /**
       * login() — Authenticate a user
       */
      login: async (identifier, password) => {
        set({ isLoading: true, error: null });
        try {
          let endpoint = "/users/login";
          if (identifier.toLowerCase().includes("admin")) {
            endpoint = "/admin/login";
          }

          const { data } = await api.post(endpoint, { identifier, email: identifier, password });
          
          if (data.success) {
            const rawUser = data.user || data.admin;
            const userObj = { role: "user", ...rawUser };
            const sessionExpiresAt = resolveSessionExpiresAt(data.token, data.expiresAt);
            localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
            set({
              user: userObj,
              isAuthenticated: true,
              sessionExpiresAt,
              sessionExpiredReason: null,
              isLoading: false,
            });
            return { success: true, role: userObj.role };
          }
        } catch (error) {
          const message = error.response?.data?.message || "Login failed";
          set({ error: message, isLoading: false });
          return { success: false, role: null };
        }
      },

      /**
       * loginAdmin() — Dedicated Admin login, sends clean { email, password }
       */
      loginAdmin: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/admin/login", { email, password });
          if (data.success) {
            const userObj = { ...data.admin, role: "admin" };
            const sessionExpiresAt = resolveSessionExpiresAt(data.token, data.expiresAt);
            localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
            sessionStorage.setItem("adminAuthenticated", "true");
            sessionStorage.setItem("adminEmail", email);
            sessionStorage.setItem("adminToken", data.token);
            set({
              user: userObj,
              isAuthenticated: true,
              sessionExpiresAt,
              sessionExpiredReason: null,
              isLoading: false,
            });
            return { success: true };
          }
        } catch (error) {
          const message = error.response?.data?.message || "Invalid credentials";
          set({ error: message, isLoading: false });
          return { success: false };
        }
      },

      /**
       * sendAdminOtp() — Request OTP for authorized admin email
       */
      sendAdminOtp: async (email) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/admin/auth/send-otp", { email });
          set({ isLoading: false, error: null });
          return {
            success: true,
            message: data.message,
            cooldownSeconds: data.cooldownSeconds || 30,
            expiresInSeconds: data.expiresInSeconds || 120,
          };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send verification code";
          const cooldownRemaining = error.response?.data?.cooldownRemaining;
          set({ error: message, isLoading: false });
          return { success: false, message, cooldownRemaining };
        }
      },

      /**
       * resendAdminOtp() — Resend OTP to authorized admin email
       */
      resendAdminOtp: async (email) => {
        try {
          const { data } = await api.post("/admin/auth/resend-otp", { email });
          return {
            success: true,
            message: data.message,
            cooldownSeconds: data.cooldownSeconds || 30,
            expiresInSeconds: data.expiresInSeconds || 120,
          };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to resend verification code";
          const cooldownRemaining = error.response?.data?.cooldownRemaining;
          return { success: false, message, cooldownRemaining };
        }
      },

      /**
       * verifyAdminOtp() — Verify OTP and sign in as Admin
       */
      verifyAdminOtp: async (email, otp) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/admin/auth/verify-otp", { email, otp });
          if (data.success) {
            const userObj = { ...data.admin, role: "admin" };
            const sessionExpiresAt = resolveSessionExpiresAt(data.token, data.expiresAt);
            localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
            sessionStorage.setItem("adminAuthenticated", "true");
            sessionStorage.setItem("adminEmail", email);
            sessionStorage.setItem("adminToken", data.token);
            set({
              user: userObj,
              isAuthenticated: true,
              sessionExpiresAt,
              sessionExpiredReason: null,
              isLoading: false,
              error: null,
            });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false, message: data.message || "Verification failed" };
        } catch (error) {
          const message = error.response?.data?.message || "Invalid verification code";
          set({ error: message, isLoading: false });
          return {
            success: false,
            message,
            remainingAttempts: error.response?.data?.remainingAttempts,
            isLocked: error.response?.data?.isLocked,
          };
        }
      },

      /**
       * getAllowedAdminEmails() — Fetch whitelist from server
       */
      getAllowedAdminEmails: async () => {
        try {
          const { data } = await api.get("/admin/auth/allowed-emails");
          if (data.success && Array.isArray(data.emails) && data.emails.length > 0) {
            return data.emails.map((e) => String(e).trim().toLowerCase());
          }
        } catch (_) {}
        return [];
      },

      /**
       * verifyOtp() — Verify OTP for NEW user signup
       */
      verifyOtp: async (identifier, otp) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/verify-otp", { identifier, otp });
          if (data.success) {
            const userObj = { role: "user", ...data.user };
            const sessionExpiresAt = resolveSessionExpiresAt(data.token, data.expiresAt);
            localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
            set({
              user: userObj,
              isAuthenticated: true,
              sessionExpiresAt,
              sessionExpiredReason: null,
              isLoading: false,
            });
            return { success: true, role: userObj.role };
          }
        } catch (error) {
          const message = error.response?.data?.message || "OTP verification failed";
          set({ error: message, isLoading: false });
          return { success: false };
        }
      },

      /**
       * sendLoginOtp() — Send OTP to existing user for passwordless login
       */
      sendLoginOtp: async (identifier) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/send-login-otp", { identifier });
          if (data.success) {
            set({ isLoading: false });
            return { success: true };
          }
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send OTP";
          set({ error: message, isLoading: false });
          return { success: false };
        }
      },

      /**
       * verifyLoginOtp() — Verify OTP for existing user login (does NOT touch isVerified)
       */
      verifyLoginOtp: async (identifier, otp) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/verify-login-otp", { identifier, otp });
          if (data.success) {
            const userObj = { role: "user", ...data.user };
            const sessionExpiresAt = resolveSessionExpiresAt(data.token, data.expiresAt);
            localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
            set({
              user: userObj,
              isAuthenticated: true,
              sessionExpiresAt,
              sessionExpiredReason: null,
              isLoading: false,
            });
            return { success: true, role: userObj.role };
          }
        } catch (error) {
          const message = error.response?.data?.message || "OTP verification failed";
          set({ error: message, isLoading: false });
          return { success: false };
        }
      },

      /**
       * forgotPasswordRequestOtp() — Send reset OTP to email
       */
      forgotPasswordRequestOtp: async (identifier) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/forgot-password/request-otp", { identifier });
          set({ isLoading: false });
          return {
            success: !!data.success,
            message: data.message,
          };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send reset OTP";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * forgotPasswordReset() — Verify OTP and reset password
       */
      forgotPasswordReset: async (identifier, otp, newPassword) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/forgot-password/reset", {
            identifier,
            otp,
            newPassword,
          });
          set({ isLoading: false });
          return { success: !!data.success, message: data.message };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to reset password";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * register() - Create a new account
       */
      register: async (name, email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/signup", { name, identifier: email, password });
          if (data.success) {
            set({ isLoading: false });
            return { success: true };
          }
        } catch (error) {
          const message = error.response?.data?.message || "Registration failed";
          set({ error: message, isLoading: false });
          return { success: false };
        }
      },

      /**
       * logout() — Clear auth state
       */
      logout: (reason = null) => {
        clearStoredAuth();
        set({
          user: null,
          isAuthenticated: false,
          sessionExpiresAt: null,
          sessionExpiredReason: typeof reason === "string" && reason.trim() ? reason : null,
          error: null,
        });
      },

      /**
       * enforceSessionTimeout() — Force logout if 24-hour admin session has elapsed
       * Returns true when session was expired and logged out.
       */
      enforceSessionTimeout: () => {
        const { isAuthenticated, sessionExpiresAt } = get();
        const token = localStorage.getItem(ADMIN_TOKEN_KEY);
        if (!isAuthenticated && !token) return false;

        if (isAdminSessionExpired(sessionExpiresAt, token)) {
          get().logout(ADMIN_SESSION_EXPIRED_MESSAGE);
          return true;
        }

        const effectiveExpiry = getEffectiveSessionExpiresAt(sessionExpiresAt, token);
        if (effectiveExpiry && effectiveExpiry !== sessionExpiresAt) {
          set({ sessionExpiresAt: effectiveExpiry });
        }
        return false;
      },

      /**
       * syncSessionFromServer() — Validate active session against server 24h cap
       */
      syncSessionFromServer: async () => {
        const { isAuthenticated } = get();
        const token = localStorage.getItem(ADMIN_TOKEN_KEY);
        if (!isAuthenticated || !token) return false;
        if (get().enforceSessionTimeout()) return false;

        try {
          const { data } = await api.get("/admin/auth/me");
          if (data?.success) {
            const updates = {};
            if (data.expiresAt) {
              const nextExpiry = resolveSessionExpiresAt(token, data.expiresAt);
              if (nextExpiry !== get().sessionExpiresAt) {
                updates.sessionExpiresAt = nextExpiry;
              }
            }
            if (Array.isArray(data.customPresets)) {
              setCustomPresetsRegistry(data.customPresets);
            }
            if (data.admin && typeof data.admin === "object") {
              updates.user = {
                ...(get().user || {}),
                ...data.admin,
                role: "admin",
              };
            }
            if (Object.keys(updates).length > 0) {
              set(updates);
            }
          }
          return true;
        } catch {
          return false;
        }
      },

      clearSessionExpiredReason: () => set({ sessionExpiredReason: null }),

      /**
       * clearError() — Dismiss the error message
       */
      clearError: () => set({ error: null }),

      /**
       * updateProfile() — Update user profile fields
       */
      updateProfile: async (updates) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.put("/users/profile/update", updates);
          if (data.success) {
            set({ user: { ...get().user, ...data.user }, isLoading: false });
            return { success: true };
          }
        } catch (error) {
          const message = error.response?.data?.message || "Update failed";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * resetPasswordRequest() — Trigger reset OTP
       */
      resetPasswordRequest: async () => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/profile/reset-request");
          set({ isLoading: false });
          return { success: true, message: data.message };
        } catch (error) {
          const message = error.response?.data?.message || "Reset request failed";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * changeAdminPassword() — Admin changes their password
       */
      changeAdminPassword: async (currentPassword, newPassword) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.put("/admin/change-password", { currentPassword, newPassword });
          set({ isLoading: false });
          return { success: true, message: data.message };
        } catch (error) {
          const message = error.response?.data?.message || "Password change failed";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * changeUserPassword() — User changes their password
       */
      changeUserPassword: async (currentPassword, newPassword) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.put("/users/change-password", { currentPassword, newPassword });
          set({ isLoading: false });
          return { success: true, message: data.message };
        } catch (error) {
          const message = error.response?.data?.message || "Password change failed";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * uploadProfileImage()
       */
      uploadProfileImage: async (file) => {
        set({ isLoading: true, error: null });
        try {
          const formData = new FormData();
          formData.append("profileImage", file);
          const { data } = await api.post("/users/profile/upload-image", formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          if (data.success) {
            set({ user: { ...get().user, profileImage: data.profileImage }, isLoading: false });
            return { success: true, url: data.profileImage };
          }
        } catch (error) {
          set({ isLoading: false, error: "Upload failed" });
          return { success: false };
        }
      },
    }),
    {
      name: "visa-voyage-admin-auth",          // localStorage key
      partialize: (state) => ({   // Persist user + auth status + 24h expiry timestamp
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        sessionExpiresAt: state.sessionExpiresAt,
      }),
      // Auto-heal corrupted or expired state on rehydrate
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const token = localStorage.getItem(ADMIN_TOKEN_KEY);
        if (state.isAuthenticated) {
          if (!state.user || isAdminSessionExpired(state.sessionExpiresAt, token)) {
            clearStoredAuth();
            state.user = null;
            state.isAuthenticated = false;
            state.sessionExpiresAt = null;
            state.sessionExpiredReason = ADMIN_SESSION_EXPIRED_MESSAGE;
          } else {
            const effectiveExpiry = getEffectiveSessionExpiresAt(state.sessionExpiresAt, token);
            if (effectiveExpiry) {
              state.sessionExpiresAt = effectiveExpiry;
            }
          }
        } else if (token) {
          clearStoredAuth();
        }
      },
    }
  )
);


