// ============================================================
//  Zustand Auth Store
//  Manages user authentication state globally.
//  Mock login: user@visa.com
// ============================================================
import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";
import { trackEvent, identifyVisitor } from "../hooks/useVisitorTracking";

// ── Axios Instance ───────────────────────────────────────────
/** Backend origin only (no /api). Strips trailing /api so VITE_API_URL=http://host:5000/api does not become .../api/api. */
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

export const INACTIVITY_LOGOUT_MS = 24 * 60 * 60 * 1000; // 24 hours
export const LAST_ACTIVE_AT_KEY = "vv_last_active_at";
const LAST_ACTIVITY_WRITE_THROTTLE_MS = 30 * 1000;
let lastActivityWriteAt = 0;

export const isSessionInactivityExpired = () => {
  if (typeof window === "undefined") return false;
  const token = localStorage.getItem("token");
  if (!token) return false;
  const raw = localStorage.getItem(LAST_ACTIVE_AT_KEY);
  if (!raw) return false;
  const lastActiveAt = Number(raw);
  if (!Number.isFinite(lastActiveAt) || lastActiveAt <= 0) return false;
  return Date.now() - lastActiveAt > INACTIVITY_LOGOUT_MS;
};

export const touchSessionActivity = ({ force = false } = {}) => {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem("token");
  if (!token) return;
  const now = Date.now();
  if (!force && now - lastActivityWriteAt < LAST_ACTIVITY_WRITE_THROTTLE_MS) return;
  lastActivityWriteAt = now;
  try {
    localStorage.setItem(LAST_ACTIVE_AT_KEY, String(now));
  } catch {
    /* ignore storage errors */
  }
};

const persistAuthToken = (token) => {
  if (typeof window === "undefined" || !token) return;
  localStorage.setItem("token", token);
  touchSessionActivity({ force: true });
};

export const isJwtTokenExpired = (token) => {
  if (!token || typeof token !== "string") return true;
  const parts = token.split(".");
  if (parts.length !== 3) return true;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (!payload || typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now() + 5000;
  } catch {
    return true;
  }
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    if (isJwtTokenExpired(token) || isSessionInactivityExpired()) {
      useAuthStore?.getState?.()?.logout?.();
      return config;
    }
    touchSessionActivity();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const AUTH_PUBLIC_PATH_RE = /\/users\/(login|register|google|facebook|otp|forgot-password|reset-password|verify)/i;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const reqUrl = String(error?.config?.url || "");
    const hadAuthHeader = Boolean(error?.config?.headers?.Authorization);
    if (status === 401 && hadAuthHeader && !AUTH_PUBLIC_PATH_RE.test(reqUrl)) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
      }
      if (useAuthStore?.setState) {
        useAuthStore.setState({
          user: null,
          isAuthenticated: false,
          sessionAuthMethod: null,
          isLoading: false,
        });
      }
    }
    return Promise.reject(error);
  }
);

const isEmailIdentifier = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim().toLowerCase());

/** Normalize phone entered at OTP login for display when API omits user.phone */
const displayPhoneFromLoginInput = (raw) => {
  const trimmed = String(raw || "").trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 10) {
    const last10 = digits.slice(-10);
    return last10.length === 10 ? `+91 ${last10.slice(0, 5)} ${last10.slice(5)}` : `+${digits}`;
  }
  return trimmed || null;
};

/** Map GET /users/profile document to persisted auth user shape */
const mapProfileUserToAuthState = (u) => ({
  role: "user",
  id: u._id?.toString?.() ? u._id.toString() : String(u._id || u.id || ""),
  name: u.name,
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  phone: u.phone,
  authProvider: u.authProvider,
  profileCompleted: Boolean(u.profileCompleted),
  isVerified: u.isVerified,
  profileImage: u.profileImage,
  age: u.age,
  gender: u.gender,
  passportNumber: u.passportNumber,
  hasPassword: u.hasPassword,
  createdAt: u.createdAt,
});

/** When /users/profile fails, use login/verify API user payload */
const mapApiUserToAuthState = (raw) => {
  if (!raw) return null;
  return {
    role: "user",
    id: raw.id?.toString?.() ? raw.id.toString() : String(raw.id || raw._id || ""),
    name: raw.name,
    firstName: raw.firstName,
    lastName: raw.lastName,
    email: raw.email,
    phone: raw.phone,
    authProvider: raw.authProvider,
    profileCompleted: Boolean(raw.profileCompleted),
    isVerified: raw.isVerified,
    profileImage: raw.profileImage,
    age: raw.age,
    gender: raw.gender,
    passportNumber: raw.passportNumber,
    hasPassword: raw.hasPassword,
    createdAt: raw.createdAt,
  };
};

// ── Auth Store Definition ──────────────────────────────────
export const useAuthStore = create(
  // persist middleware: saves auth state to localStorage
  persist(
    (set, get) => ({
      // ── State ──────────────────────────────────────────
      user: null,             // Current user object or null
      isAuthenticated: false, // Whether user is logged in
      /** Last successful log-in: "password" | "otp" | null (shown on dashboard) */
      sessionAuthMethod: null,
      isLoading: false,       // Loading state for login action
      error: null,            // Error message from login failure
      pendingSignup: null,

      // ── Actions ────────────────────────────────────────

      /**
       * refreshUserFromServer() — Sync user from DB after token is set
       */
      refreshUserFromServer: async (opts = {}) => {
        try {
          const { data } = await api.get("/users/profile");
          if (!data.success || !data.user) return null;
          const userObj = mapProfileUserToAuthState(data.user);
          set(() => ({
            user: userObj,
            isAuthenticated: true,
            ...(opts.sessionAuthMethod != null ? { sessionAuthMethod: opts.sessionAuthMethod } : {}),
          }));
          if (userObj?.id) {
            identifyVisitor(userObj.id);
          }
          return userObj;
        } catch {
          return null;
        }
      },
      
      /**
       * login() — Authenticate a user
       */
      login: async (identifier, password) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/login", { 
            identifier, 
            email: identifier, 
            password,
            visitorId: localStorage.getItem("visitorId") || undefined
          });
          
          if (data.success) {
            if (!data.token) {
              set({ isLoading: false });
              return { success: true, verified: true, needsProfile: true };
            }
            persistAuthToken(data.token);
            const refreshed = await get().refreshUserFromServer({ sessionAuthMethod: "password" });
            if (!refreshed) {
              const fallback = mapApiUserToAuthState(data.user || data.admin);
              if (fallback) {
                set({ user: fallback, isAuthenticated: true, sessionAuthMethod: "password" });
              }
            }
            set({ isLoading: false });
            try {
              if (data.visitorId) {
                localStorage.setItem("visitorId", data.visitorId);
              }
              const uId = data.user?._id || data.admin?._id;
              if (uId) trackEvent("login_completed", { userId: uId });
            } catch(e) {}
            return { success: true, role: "user" };
          }
          set({ isLoading: false });
          return { success: false, role: null };
        } catch (error) {
          const respData = error.response?.data || {};
          const message = respData.message || "Login failed";
          set({ error: message, isLoading: false });
          return {
            success: false,
            role: null,
            code: respData.code || null,
            provider: respData.provider || null,
            message,
          };
        }
      },

      /**
       * verifyOtp() — Verify OTP for signup contact without creating the account yet
       */
      verifyOtp: async (identifier, otp, options = {}) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/verify-otp", {
            identifier,
            otp,
            purpose: "auth",
            visitorId: localStorage.getItem("visitorId") || undefined
          });
          if (data.success) {
            if (data.userExists === true) {
              const message = "Account already exists. Please log in.";
              set({ error: message, isLoading: false, pendingSignup: null });
              return { success: false, role: null, userExists: true, message };
            }
            if (options.keepPendingSignup === false) {
              set({ pendingSignup: null });
            }
            set({ isLoading: false });
            return {
              success: true,
              verified: true,
              role: data.token ? "user" : null,
              userExists: false,
              message: data.message,
            };
          }
          set({ isLoading: false });
          return { success: false };
        } catch (error) {
          const message = error.response?.data?.message || "OTP verification failed";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      completePendingSignup: async ({ identifier, otp, firstName, lastName, email }) => {
        set({ isLoading: true, error: null });
        try {
          const pending = get().pendingSignup;
          if (!pending?.identifier || pending.identifier !== identifier) {
            const message = "Your signup session expired. Please request a new OTP.";
            set({ isLoading: false, error: message, pendingSignup: null });
            return { success: false, message };
          }

          const fullName = `${String(firstName || "").trim()} ${String(lastName || "").trim()}`.trim();
          const payload = {
            identifier,
            otp,
            purpose: "auth",
            completeSignup: true,
            name: fullName,
            firstName: String(firstName || "").trim(),
            lastName: String(lastName || "").trim(),
            email: String(email || "").trim().toLowerCase(),
            password: pending.password || "",
            visitorId: localStorage.getItem("visitorId") || undefined
          };

          const { data } = await api.post("/auth/verify-otp", payload);
          if (data.success && data.token) {
            persistAuthToken(data.token);
            const refreshed = await get().refreshUserFromServer({ sessionAuthMethod: "otp" });
            if (!refreshed) {
              const fallback = mapApiUserToAuthState(data.user);
              if (fallback) {
                set({ user: fallback, isAuthenticated: true, sessionAuthMethod: "otp" });
              }
            }
            set({ isLoading: false, pendingSignup: null });
            try {
              if (data.visitorId) {
                localStorage.setItem("visitorId", data.visitorId);
              }
              const uId = data.user?._id || data.user?.id;
              if (uId) trackEvent("registration_completed", { userId: uId });
            } catch(e) {}
            return { success: true, role: "user" };
          }

          const message = data.message || "Could not complete signup";
          const field = data.field;
          set({ isLoading: false, error: message });
          return { success: false, message, field };
        } catch (error) {
          const message = error.response?.data?.message || "Could not complete signup";
          const field = error.response?.data?.field;
          set({ isLoading: false, error: message });
          return { success: false, message, field };
        }
      },

      /**
       * sendLoginOtp() — Send OTP to existing user for passwordless login
       * @param {string} identifier — email or phone
       * @param {{ otpLength?: 4 | 6, suppressError?: boolean }} [opts] — default 6; use 4 for short apply/login flows
       */
      sendLoginOtp: async (identifier, opts = {}) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/send-otp", {
            identifier,
            channel: opts.channel || "auto",
            purpose: "auth",
          });
          if (data.success) {
            set({ isLoading: false });
            return { success: true, channel: data.channel, otpLength: data.otpLength };
          }
          const failMsg = data.message || "Failed to send OTP";
          set({ error: opts.suppressError ? null : failMsg, isLoading: false });
          return { success: false, message: failMsg };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send OTP";
          set({ error: opts.suppressError ? null : message, isLoading: false });
          return { success: false, message };
        }
      },

      /**
       * verifyLoginOtp() — Verify OTP for existing user login (does NOT touch isVerified)
       */
      verifyLoginOtp: async (identifier, otp) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/verify-otp", { 
            identifier, 
            otp, 
            purpose: "auth",
            visitorId: localStorage.getItem("visitorId") || undefined
          });
          if (data.success) {
            persistAuthToken(data.token);
            let userFromProfile = await get().refreshUserFromServer({ sessionAuthMethod: "otp" });
            if (!userFromProfile) {
              const fallback = mapApiUserToAuthState(data.user);
              if (fallback) {
                set({ user: fallback, isAuthenticated: true, sessionAuthMethod: "otp" });
                userFromProfile = fallback;
              }
            }
            const id = String(identifier || "").trim();
            if (
              userFromProfile &&
              !userFromProfile.phone &&
              !isEmailIdentifier(id) &&
              id.replace(/\D/g, "").length >= 10
            ) {
              const shown = displayPhoneFromLoginInput(id);
              if (shown) {
                set({ user: { ...get().user, phone: shown } });
              }
            }
            if (data.visitorId) {
              localStorage.setItem("visitorId", data.visitorId);
            }
            set({ isLoading: false });
            return { success: true, role: "user" };
          }
          set({ isLoading: false });
          return { success: false };
        } catch (error) {
          const message = error.response?.data?.message || "OTP verification failed";
          set({ error: message, isLoading: false });
          return { success: false };
        }
      },

      /**
       * forgotPasswordRequestOtp() — Send reset OTP to email
       */
      /**
       * Exchange Firebase ID token for app JWT (Google, Email/Password, etc.).
       *
       * Perf: the /firebase-auth response already returns the user document we need to
       * navigate (id/name/email/phone/profileImage/isVerified), so we set auth state and
       * resolve immediately. The full profile (age/gender/passport, etc.) is enriched in
       * the background. This shaves one full server roundtrip off the perceived sign-in
       * time — important on mobile + Render free-tier where the second hop was the visible
       * 2–5s spinner after the Google popup closed.
       *
       * @param {"google"|"facebook"|"firebase"} sessionAuthMethod
       */
      loginWithFirebaseIdToken: async (idToken, sessionAuthMethod = "firebase", options = {}) => {
        set({ isLoading: true, error: null });
        try {
          const { createIfMissing = true } = options;
          const visitorId = localStorage.getItem("visitorId") || undefined;
          const { data } = await api.post("/users/firebase-auth", { idToken, createIfMissing, visitorId });
          if (data.success) {
            if (data.user === null) {
              set({ isLoading: false });
              return { success: true, isNewUser: true, user: null };
            }
            persistAuthToken(data.token);
            const initial = mapApiUserToAuthState(data.user);
            if (initial) {
              set({
                user: initial,
                isAuthenticated: true,
                sessionAuthMethod,
                isLoading: false,
              });
              get()
                .refreshUserFromServer({ sessionAuthMethod })
                .catch(() => {});
              try {
                if (data.visitorId) {
                  localStorage.setItem("visitorId", data.visitorId);
                }
                if (data.isNewUser) trackEvent("registration_completed", { userId: data.user._id });
                else trackEvent("login_completed", { userId: data.user._id });
              } catch(e) {}
              return { success: true, role: "user", isNewUser: data.isNewUser, user: initial };
            }
            const refreshed = await get().refreshUserFromServer({ sessionAuthMethod });
            set({ isLoading: false });
            try {
              if (data.visitorId) {
                localStorage.setItem("visitorId", data.visitorId);
              }
              if (refreshed) {
                if (data.isNewUser) trackEvent("registration_completed", { userId: refreshed._id });
                else trackEvent("login_completed", { userId: refreshed._id });
              }
            } catch(e) {}
            return { success: !!refreshed, role: refreshed ? "user" : null, isNewUser: data.isNewUser, user: refreshed };
          }
          set({ isLoading: false });
          return { success: false, role: null };
        } catch (error) {
          const status = error.response?.status;
          const serverMsg = error.response?.data?.message;
          const message =
            status === 404
              ? serverMsg ||
                "API returned 404. Set VITE_API_URL in client/.env to your backend origin (e.g. http://localhost:5000) so /api/users/firebase-auth is reachable."
              : serverMsg || error.message || "Firebase log-in failed";
          set({ error: message, isLoading: false });
          return { success: false, role: null, message };
        }
      },

      loginWithFirebaseGoogle: async (idToken, options = {}) => {
        return get().loginWithFirebaseIdToken(idToken, "google", options);
      },

      loginWithFirebaseFacebook: async (idToken, options = {}) => {
        return get().loginWithFirebaseIdToken(idToken, "facebook", options);
      },

      loginWithFirebaseEmailPassword: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { signInWithFirebaseEmail } = await import("../utils/firebaseAuth");
          const token = await signInWithFirebaseEmail(email, password);
          return await get().loginWithFirebaseIdToken(token, "firebase");
        } catch (error) {
          const message = error?.message || "Firebase log-in failed";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      registerWithFirebaseEmail: async (name, email, password) => {
        set({ isLoading: true, error: null });
        try {
          const { signUpWithFirebaseEmail } = await import("../utils/firebaseAuth");
          const token = await signUpWithFirebaseEmail(email, password, name);
          return await get().loginWithFirebaseIdToken(token, "firebase");
        } catch (error) {
          const message = error?.message || "Firebase sign-up failed";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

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
      register: async (name, identifier, password) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/send-otp", {
            identifier,
            purpose: "auth",
            channel: "auto",
            rejectExisting: true,
          });
          if (data.success) {
            set({ isLoading: false, pendingSignup: { name, identifier, password } });
            return {
              success: true,
              channel: data.channel,
              otpLength: data.otpLength,
            };
          }
          const message = data.message || "Registration failed";
          const field = data.field;
          set({ error: message, isLoading: false });
          return { success: false, message, field };
        } catch (error) {
          const message = error.response?.data?.message || "Registration failed";
          const field = error.response?.data?.field;
          set({ error: message, isLoading: false });
          return { success: false, message, field };
        }
      },

      /**
       * logout() — Clear auth state
       */
      logout: () => {
        localStorage.removeItem("token");
        localStorage.removeItem("visitorId");
        localStorage.removeItem(LAST_ACTIVE_AT_KEY);
        sessionStorage.removeItem("sessionId");
        lastActivityWriteAt = 0;
        set({ user: null, isAuthenticated: false, error: null, sessionAuthMethod: null, isLoading: false });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("vv-visitor-reset"));
        }
      },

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
          if (data.success && data.user) {
            const mapped = mapProfileUserToAuthState(data.user);
            set({ user: { ...get().user, ...mapped }, isLoading: false });
            return { success: true };
          }
        } catch (error) {
          const message = error.response?.data?.message || "Update failed";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
        set({ isLoading: false });
        return { success: false, message: "Update failed" };
      },

      completeProfile: async (updates) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.put("/users/profile/complete", updates);
          if (data.success && data.user) {
            const mapped = mapProfileUserToAuthState(data.user);
            set({ user: { ...get().user, ...mapped }, isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false, message: data.message || "Could not complete profile" };
        } catch (error) {
          const message = error.response?.data?.message || "Could not complete profile";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * requestProfilePhoneOtp() - Trigger OTP before saving profile phone
       */
      requestProfilePhoneOtp: async (phone, channel = "auto") => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/profile/phone/request-otp", {
            phone,
            channel,
          });
          set({ isLoading: false });
          return {
            success: !!data.success,
            message: data.message,
            channel: data.channel,
            otpLength: data.otpLength,
          };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send OTP";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      verifyProfilePhoneOtp: async (phone, otp) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/profile/phone/verify-otp", {
            phone,
            otp,
          });
          if (data.success && data.user) {
            const mapped = mapProfileUserToAuthState(data.user);
            set({ user: { ...get().user, ...mapped }, isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false, message: data.message || "Could not update mobile number" };
        } catch (error) {
          const message = error.response?.data?.message || "Could not update mobile number";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      /**
       * requestProfileEmailOtp() - Trigger OTP before saving profile email
       */
      requestProfileEmailOtp: async (email) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/profile/email/request-otp", {
            email,
          });
          set({ isLoading: false });
          return {
            success: !!data.success,
            message: data.message,
            channel: data.channel,
            otpLength: data.otpLength,
          };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send OTP";
          set({ isLoading: false, error: message });
          return { success: false, message };
        }
      },

      verifyProfileEmailOtp: async (email, otp) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/profile/email/verify-otp", {
            email,
            otp,
          });
          if (data.success && data.user) {
            const mapped = mapProfileUserToAuthState(data.user);
            set({ user: { ...get().user, ...mapped }, isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false, message: data.message || "Could not verify email address" };
        } catch (error) {
          const message = error.response?.data?.message || "Could not verify email address";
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
       * changeUserPassword() — User changes their password
       */
      changeUserPassword: async (currentPassword, newPassword) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.put("/users/change-password", { currentPassword, newPassword });
          set({
            isLoading: false,
            user: get().user ? { ...get().user, hasPassword: true } : get().user,
          });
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
        } catch {
          set({ isLoading: false, error: "Upload failed" });
          return { success: false };
        }
      },

      /**
       * removeProfileImage()
       */
      removeProfileImage: async () => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.delete("/users/profile/remove-image");
          if (data?.success) {
            set({ user: { ...get().user, profileImage: "" }, isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false };
        } catch {
          set({ isLoading: false, error: "Failed to remove image" });
          return { success: false };
        }
      },

      /**
       * Popup Auth Methods
       */
      popupCheckPhone: async (phone) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/check-phone", { phone });
          set({ isLoading: false });
          return { success: true, exists: data.exists === true };
        } catch (error) {
          const message = error.response?.data?.message || "Could not check phone number";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      popupRequestOtp: async (phone, channel = "auto") => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/send-otp", {
            identifier: phone,
            purpose: "auth",
            channel,
            popupFlow: true,
          });
          set({ isLoading: false });
          return { success: true, channel: data.channel, otpLength: data.otpLength };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send OTP";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      popupVerifyOtp: async (phone, otp) => {
        set({ isLoading: true, error: null });
        try {
          const visitorId = localStorage.getItem("visitorId") || undefined;
          const { data } = await api.post("/auth/verify-otp", { identifier: phone, otp, purpose: "auth", visitorId });
          if (data.success && data.userExists) {
            persistAuthToken(data.token);
            let userFromProfile = await get().refreshUserFromServer({ sessionAuthMethod: "otp" });
            if (!userFromProfile) {
              const fallback = mapApiUserToAuthState(data.user);
              if (fallback) {
                set({ user: fallback, isAuthenticated: true, sessionAuthMethod: "otp" });
              }
            }
            if (data.visitorId) {
              localStorage.setItem("visitorId", data.visitorId);
            }
            try {
              trackEvent("login_completed", { userId: data.user.id || data.user._id });
            } catch(e) {}
            set({ isLoading: false });
            return { success: true, userExists: true };
          }
          set({ isLoading: false });
          return { success: true, userExists: false };
        } catch (error) {
          const message = error.response?.data?.message || "OTP verification failed";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      popupCompleteSignup: async (phone, otp, firstName, lastName, email) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/auth/verify-otp", {
            identifier: phone,
            otp,
            firstName,
            lastName,
            email,
            completeSignup: true,
            purpose: "auth",
            visitorId: localStorage.getItem("visitorId") || undefined,
          });
          if (data.success) {
            persistAuthToken(data.token);
            let userFromProfile = await get().refreshUserFromServer({ sessionAuthMethod: "otp" });
            if (!userFromProfile) {
              const fallback = mapApiUserToAuthState(data.user);
              if (fallback) {
                set({ user: fallback, isAuthenticated: true, sessionAuthMethod: "otp" });
              }
            }
            if (data.visitorId) {
              localStorage.setItem("visitorId", data.visitorId);
            }
            try {
              trackEvent("registration_completed", { userId: data.user.id || data.user._id });
            } catch(e) {}
            set({ isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false };
        } catch (error) {
          const message = error.response?.data?.message || "Signup failed";
          const field = error.response?.data?.field;
          set({ error: message, isLoading: false });
          return { success: false, message, field };
        }
      },

      sendDeleteOtp: async (identifier) => {
        set({ isLoading: true, error: null });
        try {
          const clean = String(identifier || "").trim();
          const payload = clean.includes("@")
            ? { identifier: clean, email: clean }
            : { identifier: clean, phone: clean };
          const { data } = await api.post("/users/profile/delete/send-otp", payload);
          set({ isLoading: false });
          return {
            success: true,
            message: data.message,
            channel: data.channel,
          };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to send OTP";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      verifyDeleteOtp: async (identifier, otp) => {
        set({ isLoading: true, error: null });
        try {
          const clean = String(identifier || "").trim();
          const payload = clean.includes("@")
            ? { identifier: clean, email: clean, otp }
            : { identifier: clean, phone: clean, otp };
          const { data } = await api.post("/users/profile/delete/verify-otp", payload);
          set({ isLoading: false });
          return { success: true, deleteToken: data.deleteToken };
        } catch (error) {
          const message = error.response?.data?.message || "Invalid OTP";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      generateCaptcha: async () => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.get("/users/profile/delete/security-check");
          set({ isLoading: false });
          return { success: true, captchaId: data.captchaId, image: data.image };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to generate CAPTCHA";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      verifyCaptcha: async (captchaId, captchaText) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post("/users/profile/delete/verify-security-check", { captchaId, captchaText });
          set({ isLoading: false });
          return { success: true, message: data.message };
        } catch (error) {
          const message = error.response?.data?.message || "Invalid CAPTCHA";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },

      deleteAccount: async (payload) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.delete("/users/profile", { data: payload });
          if (data.success) {
            get().logout();
            set({ isLoading: false });
            return { success: true, message: data.message };
          }
          set({ isLoading: false });
          return { success: false, message: data.message || "Failed to delete account" };
        } catch (error) {
          const message = error.response?.data?.message || "Failed to delete account";
          set({ error: message, isLoading: false });
          return { success: false, message };
        }
      },
    }),
    {
      name: "visa-voyage-auth",          // localStorage key
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        sessionAuthMethod: state.sessionAuthMethod,
      }),
      // Auto-heal corrupted or 24h-idle sessions synchronously on boot so
      // Navbar shows "Sign In" immediately without flashing authenticated UI.
      onRehydrateStorage: () => (state) => {
        const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
        const idleExpired = isSessionInactivityExpired();
        if (
          idleExpired ||
          (state && state.isAuthenticated && (!state.user || !token || isJwtTokenExpired(token)))
        ) {
          if (state) {
            state.isAuthenticated = false;
            state.user = null;
            state.sessionAuthMethod = null;
            state.error = null;
            state.isLoading = false;
          }
          if (typeof window !== "undefined") {
            localStorage.removeItem("token");
            localStorage.removeItem("visitorId");
            localStorage.removeItem(LAST_ACTIVE_AT_KEY);
            sessionStorage.removeItem("sessionId");
          }
          return;
        }
        if (token && !isJwtTokenExpired(token)) {
          touchSessionActivity({ force: true });
        }
      },
    }
  )
);
