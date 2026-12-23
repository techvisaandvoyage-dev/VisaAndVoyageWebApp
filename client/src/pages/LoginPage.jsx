import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Eye,
  EyeOff,
  ArrowLeft,
  KeyRound,
  RefreshCw,
  Smartphone,
  Loader2,
  AlertTriangle,
  Check,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { api, useAuthStore } from "../store/authStore";
import { useUIStore } from "../store/uiStore";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import OtpInput from "../components/ui/OtpInput";
import {
  signInWithGooglePopup,
  signInWithFacebookPopup,
  prefetchFirebaseAuth,
} from "../utils/firebaseAuth";
import { isValidEmail, parseAuthContactInput } from "../utils/authIdentifier";
import { useAuthControls } from "../hooks/useAuthControls";
import { DEFAULT_PHONE_COUNTRY_CODE } from "../utils/phoneCountryCodes";
import PhoneCountryCodeSelect from "../components/auth/PhoneCountryCodeSelect";

const sanitizeAuthIdentifierInput = (value, allowPhone = true, allowEmail = true) => {
  const raw = String(value || "");
  if (!allowPhone) {
    return raw.trim();
  }
  if (allowEmail && /[a-zA-Z@.]/.test(raw)) {
    return raw.trim();
  }
  return raw.replace(/\D/g, "").slice(0, 10);
};

const buildAuthIdentifierValue = (value, countryCode, allowPhone = true) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  if (!allowPhone) return trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, "").slice(0, 10);
  if (!digits) return "";
  return `${countryCode || DEFAULT_PHONE_COUNTRY_CODE}${digits}`;
};

const useResendTimer = (seconds = 30) => {
  const [timeLeft, setTimeLeft] = useState(0);
  const start = useCallback(() => setTimeLeft(seconds), [seconds]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setTimeout(() => setTimeLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [timeLeft]);

  return { timeLeft, start, canResend: timeLeft === 0 };
};

const slideIn = {
  initial: { opacity: 0, y: 18, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -12, scale: 0.985 },
  transition: { duration: 0.22, ease: "easeOut" },
};

const safeRedirectPath = (raw) => {
  if (!raw || typeof raw !== "string") return "/";
  const path = raw.trim().split("#")[0];
  if (!path.startsWith("/") || path.startsWith("//")) return "/";
  if (path === "/login" || path.startsWith("/login?") || path === "/register" || path.startsWith("/register?")) {
    return "/";
  }
  return path || "/";
};

const resolveFromLocation = (from) => {
  if (!from) return "";
  if (typeof from === "string") return from;
  if (typeof from === "object" && from.pathname) {
    return `${from.pathname}${from.search || ""}`;
  }
  return "";
};

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

const FacebookMark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#1877F2"
      d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
    />
  </svg>
);

const splitDisplayName = (value) => {
  const parts = String(value || "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
};

const ProfileCompletionStep = ({ values, errors, showEmail, onChange, onSubmit, loading }) => (
  <motion.div key="profile-completion" {...slideIn}>
    <div className="mb-8 text-center relative">
      <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface border border-border text-text-primary shadow-sm">
        <KeyRound size={22} />
      </div>
      <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-[32px] mb-2">
        Complete your profile
      </h1>
      <p className="text-[15px] text-text-secondary">
        Just a few details to continue your application.
      </p>
    </div>

    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Input
        label=""
        type="text"
        placeholder="First Name"
        value={values.firstName}
        onChange={(e) => onChange("firstName", e.target.value)}
        error={errors.firstName}
        className="h-[52px] rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] px-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)]"
        required
      />
      <Input
        label=""
        type="text"
        placeholder="Last Name"
        value={values.lastName}
        onChange={(e) => onChange("lastName", e.target.value)}
        error={errors.lastName}
        className="h-[52px] rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] px-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)]"
        required
      />
      {showEmail && (
        <Input
          label=""
          type="email"
          autoComplete="email"
          placeholder="Email"
          value={values.email}
          onChange={(e) => onChange("email", e.target.value)}
          error={errors.email}
          className="h-[52px] rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] px-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)]"
          required
        />
      )}
      {errors.form && (
        <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          {errors.form}
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={loading}
        className="h-[52px] rounded-2xl bg-[var(--ac,#607938)] text-white hover:brightness-95 text-[15px] font-semibold mt-2 ![box-shadow:var(--master-btn-outer-drop-shadow)] active:translate-y-[1px] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] border-none"
      >
        Continue
      </Button>
    </form>
  </motion.div>
);

const LoginPage = ({ embedded = false, onClose, onSwitchToRegister, onAuthenticated }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const postLoginPath = safeRedirectPath(
    searchParams.get("redirect") || resolveFromLocation(location.state?.from)
  );
  const registerTargetUrl =
    postLoginPath && postLoginPath !== "/"
      ? `/register?redirect=${encodeURIComponent(postLoginPath)}`
      : "/register";

  const handleBackFromLogin = () => {
    if (postLoginPath && postLoginPath !== "/") {
      navigate(postLoginPath, { replace: true });
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/");
  };

  const {
    login,
    sendLoginOtp,
    verifyLoginOtp,
    register,
    verifyOtp,
    completePendingSignup,
    loginWithFirebaseGoogle,
    loginWithFirebaseFacebook,
    loginWithFirebaseEmailPassword,
    forgotPasswordRequestOtp,
    forgotPasswordReset,
    isLoading,
    error,
    clearError,
    updateProfile,
  } = useAuthStore();
  const { showToast } = useUIStore();
  const { authControls, loading: controlsLoading } = useAuthControls();

  const [loginMethod, setLoginMethod] = useState("");
  const [otpStep, setOtpStep] = useState(1);
  const [identifier, setIdentifier] = useState("");
  const [otpIdentifier, setOtpIdentifier] = useState("");
  const [otpSentValue, setOtpSentValue] = useState("");
  const [otpSentKind, setOtpSentKind] = useState(null);
  const [otpLength, setOtpLength] = useState(6);
  const [otpChannel, setOtpChannel] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotApiIdentifier, setForgotApiIdentifier] = useState("");
  const [forgotChannel, setForgotChannel] = useState(null);
  const [forgotOtpDigits, setForgotOtpDigits] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [forgotStep, setForgotStep] = useState(1);
  const [firebaseEmail, setFirebaseEmail] = useState("");
  const [firebasePassword, setFirebasePassword] = useState("");
  const [socialLoading, setSocialLoading] = useState(null);
  const [oauthNotice, setOauthNotice] = useState(null);
  const [firebaseShowPass, setFirebaseShowPass] = useState(false);
  const [phoneCountryCode, setPhoneCountryCode] = useState(DEFAULT_PHONE_COUNTRY_CODE);
  const [otpAuthMode, setOtpAuthMode] = useState("login");
  const [completionContext, setCompletionContext] = useState(null);
  const [completionValues, setCompletionValues] = useState({ firstName: "", lastName: "", email: "" });
  const [completionErrors, setCompletionErrors] = useState({});
  const [pendingSocialToken, setPendingSocialToken] = useState(null);

  useEffect(() => {
    if (loginMethod !== "password") {
      setOauthNotice(null);
      return undefined;
    }
    const trimmed = String(identifier || "").trim();
    if (!isValidEmail(trimmed)) {
      setOauthNotice(null);
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const contactVal = trimmed.toLowerCase();
        const { data } = await api.post("/users/check-login-method", { identifier: contactVal });
        if (cancelled) return;
        if (data?.recentlyDeleted && data?.message) {
          setOauthNotice(null);
          showToast(data.message, "error");
        } else if (data?.hasPassword === false && (data?.provider === "google" || data?.provider === "facebook")) {
          setOauthNotice(data.provider);
          clearError();
        } else {
          setOauthNotice(null);
        }
      } catch {
        if (!cancelled) setOauthNotice(null);
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [identifier, loginMethod, phoneCountryCode, clearError]);

  const { timeLeft, start: startTimer, canResend } = useResendTimer(30);
  const {
    timeLeft: forgotTimeLeft,
    start: startForgotTimer,
    canResend: canResendForgot,
  } = useResendTimer(30);

  useEffect(() => {
    prefetchFirebaseAuth();
  }, []);

  const finishLogin = () => {
    if (embedded) {
      onAuthenticated?.();
      onClose?.();
      return;
    }
    navigate(postLoginPath, { replace: true });
  };

  const openProfileCompletion = ({ provider, fallbackName = "", email = "", phone = "" }) => {
    const fromName = splitDisplayName(fallbackName);
    setCompletionContext({
      provider,
      email,
      phone,
      showEmail: true,
    });
    setCompletionValues({
      firstName: fromName.firstName,
      lastName: fromName.lastName,
      email,
    });
    setCompletionErrors({});
  };

  useEffect(() => {
    if (authControls.passwordEnabled) return;
    if (loginMethod === "password" || loginMethod === "firebase_email") setLoginMethod("");
    if (forgotMode) resetForgotFlow();
  }, [authControls.passwordEnabled, loginMethod, forgotMode]);

  const otpLoginIsEmail = otpSentKind === "email";
  const isWhatsappOn = authControls.phoneOtpEnabled !== false;
  const isSmsOn = authControls.smsOtpEnabled === true;
  const otpPhoneEnabled = isWhatsappOn || isSmsOn;
  const otpEmailEnabled = authControls.emailOtpEnabled !== false;
  const otpAuthEnabled = otpPhoneEnabled || otpEmailEnabled;
  
  const phoneStr = isWhatsappOn && isSmsOn ? "WhatsApp/SMS" : isWhatsappOn ? "WhatsApp" : "SMS";
  const phoneNoStr = "Phone no.";
  const showOtpCountryCode =
    otpPhoneEnabled && !(otpEmailEnabled && /[a-zA-Z@]/.test(otpIdentifier));
  const showForgotCountryCode =
    otpPhoneEnabled && !/[a-zA-Z@]/.test(forgotEmail);

  const otpMethodLabel =
    otpPhoneEnabled && otpEmailEnabled
      ? `Log in with ${phoneStr}/Email OTP`
      : otpPhoneEnabled
        ? `Log in with ${phoneStr} OTP`
        : "Log in with email OTP";
  const otpStep2Display =
    otpSentKind === "phone" && otpSentValue
      ? `******${otpSentValue.slice(-4)}`
      : otpSentValue || "";

  const otpContactPreview = parseAuthContactInput(
    buildAuthIdentifierValue(otpIdentifier, phoneCountryCode, otpPhoneEnabled)
  );
  const otpPhonePreview = otpContactPreview?.type === "phone" ? otpContactPreview : null;
  const otpEmailPreview = otpContactPreview?.type === "email" ? otpContactPreview : null;
  const forgotContactPreview = parseAuthContactInput(
    buildAuthIdentifierValue(forgotEmail, phoneCountryCode, otpPhoneEnabled)
  );

  useEffect(() => {
    if (otpAuthEnabled) return;
    if (loginMethod === "otp") setLoginMethod("");
  }, [otpAuthEnabled, loginMethod]);

  const resetForgotFlow = () => {
    setForgotMode(false);
    setForgotStep(1);
    setForgotEmail("");
    setForgotOtpDigits(["", "", "", "", "", ""]);
    setNewPassword("");
    setForgotApiIdentifier("");
    setForgotChannel(null);
  };

  const switchToPhoneOtpLogin = () => {
    setForgotMode(false);
    setLoginMethod("otp");
    clearError();
  };

  const switchToFirebaseEmailLogin = () => {
    setForgotMode(false);
    setLoginMethod("firebase_email");
    clearError();
  };

  const handleGoogleLogin = async () => {
    if (!authControls.googleEnabled || socialLoading) return;
    clearError();
    setSocialLoading("google");
    try {
      const { idToken, user: firebaseUser } = await signInWithGooglePopup();
      const res = await loginWithFirebaseGoogle(idToken, { createIfMissing: false });
      if (res.success) {
        if (res.isNewUser || !res.user?.profileCompleted || !res.user?.firstName || !res.user?.lastName) {
          setPendingSocialToken(idToken);
          openProfileCompletion({
            provider: "google",
            fallbackName: res.user?.name || firebaseUser?.displayName || "",
            email: res.user?.email || firebaseUser?.email || "",
          });
        } else {
          showToast("Logged in with Google.");
          finishLogin();
        }
      } else if (res?.message) {
        showToast(res.message, "error");
      }
    } catch (err) {
      showToast(err.message || "Google login failed", "error");
    } finally {
      setSocialLoading(null);
    }
  };

  const handleFacebookLogin = async () => {
    if (!authControls.facebookEnabled || socialLoading) return;
    clearError();
    setSocialLoading("facebook");
    try {
      const { idToken, user: firebaseUser } = await signInWithFacebookPopup();
      const res = await loginWithFirebaseFacebook(idToken, { createIfMissing: false });
      if (res.success) {
        if (res.isNewUser || !res.user?.profileCompleted || !res.user?.firstName || !res.user?.lastName) {
          setPendingSocialToken(idToken);
          openProfileCompletion({
            provider: "facebook",
            fallbackName: res.user?.name || firebaseUser?.displayName || "",
            email: res.user?.email || firebaseUser?.email || "",
          });
        } else {
          showToast("Logged in with Facebook.");
          finishLogin();
        }
      } else if (res?.message) {
        showToast(res.message, "error");
      }
    } catch (err) {
      showToast(err.message || "Facebook login failed", "error");
    } finally {
      setSocialLoading(null);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!authControls.passwordEnabled) return;
    clearError();
    const emailInput = String(identifier || "").trim().toLowerCase();
    if (!isValidEmail(emailInput)) {
      showToast("Enter a valid email address.", "error");
      return;
    }
    const res = await login(emailInput, password);
    if (res?.success) {
      setOauthNotice(null);
      showToast("Welcome back! You're now logged in.");
      finishLogin();
      return;
    }
    if (res?.code === "OAUTH_USE_GOOGLE" || res?.provider === "google") {
      setOauthNotice("google");
      clearError();
    } else if (res?.code === "OAUTH_USE_FACEBOOK" || res?.provider === "facebook") {
      setOauthNotice("facebook");
      clearError();
    }
  };

  const handleFirebaseEmailSubmit = async (e) => {
    e.preventDefault();
    if (!authControls.passwordEnabled) return;
    clearError();
    if (!isValidEmail(firebaseEmail)) {
      showToast("Enter a valid email address.", "error");
      return;
    }
    if (!firebasePassword) {
      showToast("Enter your password.", "error");
      return;
    }
    const { success, message } = await loginWithFirebaseEmailPassword(
      firebaseEmail.trim(),
      firebasePassword
    );
    if (success) {
      showToast("Logged in.");
      finishLogin();
    } else if (message) {
      showToast(message, "error");
    }
  };

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    clearError();

    if (otpStep === 2 && !canResend) {
      showToast(`Please wait ${timeLeft}s before requesting a new OTP.`, "error");
      return;
    }

    let contact;
    let kind;
    let displayValue = "";

    if (otpStep === 2) {
      contact = otpSentValue;
      kind = otpSentKind;
      if (!contact || !kind) return;
    } else {
      const parsed = parseAuthContactInput(buildAuthIdentifierValue(otpIdentifier, phoneCountryCode));
      const allowed =
        parsed &&
        ((parsed.type === "phone" && otpPhoneEnabled) ||
          (parsed.type === "email" && otpEmailEnabled));
      if (!allowed) {
        showToast(
          otpPhoneEnabled && otpEmailEnabled
            ? "Enter a valid email address or 10-digit mobile number."
            : otpPhoneEnabled
              ? "Enter a valid 10-digit mobile number."
              : "Enter a valid email address.",
          "error"
        );
        return;
      }
      contact = parsed.value;
      kind = parsed.type;
      displayValue = parsed.type === "phone" ? parsed.value.slice(-10) : parsed.value;
    }

    let otpResult;
    if (otpStep === 2 && otpAuthMode === "signup") {
      otpResult = await register("", contact, "");
    } else {
      otpResult = await sendLoginOtp(contact);
      if (otpResult.success) {
        setOtpAuthMode("login");
      }
    }

    const {
      success,
      message: otpSendMessage,
      otpLength: sentOtpLength,
      channel,
    } = otpResult || {};
    if (success) {
      const nextLength = sentOtpLength === 4 ? 4 : 6;
      setOtpSentValue(contact);
      setOtpSentKind(kind);
      setOtpLength(nextLength);
      setOtpChannel(channel || "");
      setOtpDigits(Array.from({ length: nextLength }, () => ""));
      if (otpStep === 1) setOtpIdentifier(displayValue || contact);
      startTimer();
      setOtpStep(2);
      if (otpStep === 2 && otpAuthMode === "signup") {
        showToast(
          kind === "phone" ? "A new verification code was sent to your phone." : `A new verification code was sent to ${contact}.`,
          "success"
        );
      }
    } else if (otpSendMessage) {
      showToast(otpSendMessage, "error");
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    clearError();
    const otp = otpDigits.join("");
    if (otpAuthMode === "signup") {
      const { success } = await verifyOtp(otpSentValue, otp);
      if (success) {
        const provider = otpSentKind === "phone" ? "phoneOtp" : "emailOtp";
        showToast("OTP verified. Complete your details to continue.");
        openProfileCompletion({
          provider,
          email: otpSentKind === "email" ? otpSentValue : "",
          phone: otpSentKind === "phone" ? otpSentValue : "",
        });
      }
      return;
    }
    const { success } = await verifyLoginOtp(otpSentValue, otp);
    if (success) {
      showToast("Logged in via OTP! Welcome back.");
      finishLogin();
    }
  };

  const handleCompletionChange = (field, value) => {
    setCompletionValues((current) => ({ ...current, [field]: value }));
    setCompletionErrors((current) => ({ ...current, [field]: "", form: "" }));
  };

  const handleProfileCompletionSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const firstName = completionValues.firstName.trim();
    const lastName = completionValues.lastName.trim();
    const email = completionValues.email.trim().toLowerCase();

    if (!firstName) nextErrors.firstName = "First name is required";
    if (!lastName) nextErrors.lastName = "Last name is required";
    if (completionContext?.showEmail && !isValidEmail(email)) {
      nextErrors.email = "Enter a valid email address";
    }

    if (Object.keys(nextErrors).length) {
      setCompletionErrors(nextErrors);
      return;
    }

    if (completionContext?.provider === "google" || completionContext?.provider === "facebook") {
      if (!pendingSocialToken) {
        setCompletionErrors({ form: "Social login session expired. Please try again." });
        return;
      }
      try {
        const res = completionContext.provider === "google"
          ? await loginWithFirebaseGoogle(pendingSocialToken, { createIfMissing: true })
          : await loginWithFirebaseFacebook(pendingSocialToken, { createIfMissing: true });

        if (res.success) {
          const updateRes = await updateProfile({ 
            firstName, 
            lastName, 
            email: completionContext?.showEmail ? email : undefined 
          });
          if (!updateRes.success) {
            setCompletionErrors({ form: updateRes.message || "Could not complete profile" });
            return;
          }
          showToast("Account created successfully. You're now logged in.");
          finishLogin();
        }
      } catch (err) {
        setCompletionErrors({ form: err.response?.data?.message || "Could not save profile" });
      }
      return;
    }

    const result = await completePendingSignup({
      identifier: otpSentValue,
      otp: otpDigits.join(""),
      firstName,
      lastName,
      email: completionContext?.showEmail ? email : "",
    });
    if (!result.success) {
      setCompletionErrors({ form: result.message || "Could not complete profile" });
      return;
    }
    showToast("Account created. You're now logged in.");
    finishLogin();
  };

  const handleForgotRequestOtp = async (e) => {
    e?.preventDefault();
    if (!authControls.passwordEnabled) return;
    clearError();
    const parsed = parseAuthContactInput(buildAuthIdentifierValue(forgotEmail, phoneCountryCode, otpPhoneEnabled));
    if (!parsed || (!otpPhoneEnabled && parsed.type !== "email")) {
      showToast(
        otpPhoneEnabled
          ? "Enter a valid email or 10-digit mobile number."
          : "Enter a valid email address.",
        "error"
      );
      return;
    }
    const { success, message } = await forgotPasswordRequestOtp(parsed.value);
    if (success) {
      setForgotApiIdentifier(parsed.value);
      setForgotChannel(parsed.type);
      showToast(
        message ||
          (parsed.type === "phone" ? "OTP sent to your phone" : "OTP sent to your email"),
        "success"
      );
      startForgotTimer();
      setForgotStep(2);
    } else if (message) {
      showToast(message, "error");
    }
  };

  const handleForgotResendOtp = async () => {
    clearError();
    if (!canResendForgot || !forgotApiIdentifier) return;
    const { success, message } = await forgotPasswordRequestOtp(forgotApiIdentifier);
    if (success) {
      showToast(message || "OTP resent", "success");
      startForgotTimer();
    } else if (message) {
      showToast(message, "error");
    }
  };

  const handleForgotReset = async (e) => {
    e?.preventDefault();
    if (!authControls.passwordEnabled) return;
    clearError();
    const otp = forgotOtpDigits.join("");
    if (otp.length !== 6) {
      showToast("Please enter 6-digit OTP", "error");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      showToast("New password must be at least 8 characters", "error");
      return;
    }
    if (!forgotApiIdentifier) {
      showToast("Request a new OTP from the previous step.", "error");
      return;
    }
    const { success, message } = await forgotPasswordReset(forgotApiIdentifier, otp, newPassword);
    if (success) {
      const id = forgotApiIdentifier;
      showToast(message || "Password reset successful. Please login.", "success");
      resetForgotFlow();
      setLoginMethod("password");
      setIdentifier(id);
    } else if (message) {
      showToast(message, "error");
    }
  };

  if (controlsLoading) {
    return (
      <div className={`${embedded ? "min-h-[260px]" : "min-h-screen"} bg-[#EEDFC7] text-[#2D2B22] flex flex-col items-center justify-center px-4 py-8 font-sans relative overflow-hidden`}>
        <Loader2 className="animate-spin text-[#6E6A59]" size={32} />
      </div>
    );
  }

  return (
    <div className={`auth-page ${embedded ? "min-h-0" : "min-h-screen"} bg-[#EEDFC7] text-[#2D2B22] flex flex-col items-center justify-center px-4 ${embedded ? "py-8" : "py-10"} font-sans relative overflow-hidden`}>
      <div className="relative z-10 w-full max-w-[400px]">
        <AnimatePresence mode="wait">
          {completionContext ? (
            <ProfileCompletionStep
              values={completionValues}
              errors={completionErrors}
              showEmail={Boolean(completionContext?.showEmail)}
              onChange={handleCompletionChange}
              onSubmit={handleProfileCompletionSubmit}
              loading={isLoading}
            />
          ) : otpStep === 1 ? (
            <motion.div key="login-step-1" {...slideIn}>
              <div className="mb-8 text-center relative">
                {embedded ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="absolute -left-2 top-0 p-2 text-text-muted hover:text-text-primary transition-colors"
                    aria-label="Close login"
                  >
                    <ArrowLeft size={20} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBackFromLogin}
                    className="absolute -left-2 top-0 p-2 text-text-muted hover:text-text-primary transition-colors cursor-pointer bg-transparent border-0"
                    aria-label="Go back"
                  >
                    <ArrowLeft size={20} />
                  </button>
                )}

                <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-[32px] mt-2 mb-2">
                  Welcome back
                </h1>
              </div>

              <AnimatePresence>
                {error && !oauthNotice && (
                  <motion.div
                    key="login-error"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500 mb-4"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {!forgotMode ? (
                <div className="space-y-3">
                  {authControls.googleEnabled && (
                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={isLoading || Boolean(socialLoading)}
                      className="auth-action-btn w-full h-[52px] rounded-full border-0 bg-[var(--bg,#EEDFC7)] text-[15px] font-semibold text-[var(--ink,#2D2B22)] ![box-shadow:var(--master-btn-outer-drop-shadow)] hover:brightness-95 active:translate-y-[1px] active:![box-shadow:var(--master-inner-drop-shadow)] disabled:opacity-70 flex items-center justify-center gap-3 transition-all"
                    >
                      {socialLoading === "google" ? (
                        <Loader2 size={18} className="animate-spin text-[#607938]" />
                      ) : (
                        <GoogleMark />
                      )}
                      {socialLoading === "google" ? "Signing in with Google..." : "Continue with Google"}
                    </button>
                  )}

                  {authControls.facebookEnabled && (
                    <button
                      type="button"
                      onClick={handleFacebookLogin}
                      disabled={isLoading || Boolean(socialLoading)}
                      className="auth-action-btn w-full rounded-full border-0 bg-[var(--bg,#EEDFC7)] px-4 py-3.5 text-[15px] font-semibold text-[var(--ink,#2D2B22)] ![box-shadow:var(--master-btn-outer-drop-shadow)] transition-all hover:brightness-95 active:translate-y-[1px] active:![box-shadow:var(--master-inner-drop-shadow)] disabled:opacity-60 flex items-center justify-center gap-3"
                    >
                      {socialLoading === "facebook" ? (
                        <Loader2 size={18} className="animate-spin text-[#607938]" />
                      ) : (
                        <FacebookMark />
                      )}
                      {socialLoading === "facebook" ? "Signing in with Facebook..." : "Continue with Facebook"}
                    </button>
                  )}

                  {/* OTP Login Accordion */}
                  {otpAuthEnabled && (
                  <div className={`rounded-[26px] border-0 bg-[var(--bg,#EEDFC7)] ![box-shadow:var(--master-btn-outer-drop-shadow)] overflow-hidden transition-all has-[>.auth-action-btn:active]:translate-y-[1px] ${loginMethod === "otp" ? "" : "has-[>.auth-action-btn:active]:![box-shadow:none]"}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMethod(loginMethod === "otp" ? "" : "otp");
                        clearError();
                      }}
                      className="auth-action-btn w-full h-[52px] px-4 rounded-[26px] bg-[var(--bg,#EEDFC7)] text-[15px] font-semibold text-[var(--ink,#2D2B22)] hover:brightness-95 active:![box-shadow:var(--master-inner-drop-shadow)] flex items-center justify-center gap-3 transition-all"
                    >
                      <Smartphone size={18} className="text-[#2D2B22]" />
                      {otpMethodLabel}
                    </button>
                    <AnimatePresence>
                      {loginMethod === "otp" && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="p-4 pt-1 border-t border-border/30">
                            <form onSubmit={handleRequestOtp} className="space-y-3" noValidate>
                              <Input
                                label=""
                                type={otpEmailEnabled && !otpPhoneEnabled ? "email" : otpPhoneEnabled && !otpEmailEnabled ? "tel" : "text"}
                                inputMode={otpEmailEnabled && !otpPhoneEnabled ? "email" : otpPhoneEnabled && !otpEmailEnabled ? "tel" : "text"}
                                autoComplete={otpEmailEnabled && !otpPhoneEnabled ? "email" : otpPhoneEnabled && !otpEmailEnabled ? "tel" : "username"}
                                placeholder={
                                  otpPhoneEnabled && otpEmailEnabled
                                    ? `Enter ${phoneNoStr} or email`
                                    : otpEmailEnabled
                                      ? "Enter email"
                                      : `Enter ${phoneNoStr}`
                                }
                                value={otpIdentifier}
                                onChange={(e) => setOtpIdentifier(sanitizeAuthIdentifierInput(e.target.value, otpPhoneEnabled, otpEmailEnabled))}
                                className={`h-[52px] w-full rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] pr-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)] ${showOtpCountryCode ? "pl-14" : "pl-5"}`}
                                leftIcon={showOtpCountryCode ? <span className="font-medium text-text-primary ml-1.5">{phoneCountryCode}</span> : null}
                                required
                              />
                              {otpIdentifier.trim() && (
                                <p className={`px-4 text-[12px] leading-snug ${(otpPhonePreview && otpPhoneEnabled) || (otpEmailPreview && otpEmailEnabled) ? "text-[#3f571d] font-semibold" : "text-[#9a3412] font-semibold"}`}>
                                  {otpPhonePreview && otpPhoneEnabled
                                    ? `We'll send a code via ${phoneStr} ...${otpPhonePreview.value.slice(-4)}`
                                    : otpEmailPreview && otpEmailEnabled
                                      ? "We'll email a code to this address"
                                      : otpPhoneEnabled && otpEmailEnabled
                                        ? `Enter a valid email or 10-digit ${phoneNoStr}`
                                        : otpPhoneEnabled
                                          ? `Enter a valid 10-digit ${phoneNoStr}`
                                          : "Enter a valid email address"}
                                </p>
                              )}
                              <Button
                                type="submit"
                                variant="primary"
                                fullWidth
                                loading={isLoading}
                                className="h-[52px] rounded-2xl bg-[var(--ac,#607938)] text-white hover:brightness-95 text-[15px] font-semibold mt-2 ![box-shadow:var(--master-btn-outer-drop-shadow)] active:translate-y-[1px] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] border-none"
                              >
                                Send OTP
                              </Button>
                            </form>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  )}

                  {/* Email Login Accordion */}
                  {authControls.passwordEnabled && (
                  <div className={`rounded-[26px] border-0 bg-[var(--bg,#EEDFC7)] ![box-shadow:var(--master-btn-outer-drop-shadow)] overflow-hidden transition-all has-[>.auth-action-btn:active]:translate-y-[1px] ${loginMethod === "password" ? "" : "has-[>.auth-action-btn:active]:![box-shadow:none]"}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMethod(loginMethod === "password" ? "" : "password");
                        clearError();
                      }}
                      className="auth-action-btn w-full h-[52px] px-4 rounded-[26px] bg-[var(--bg,#EEDFC7)] text-[15px] font-semibold text-[var(--ink,#2D2B22)] hover:brightness-95 active:![box-shadow:var(--master-inner-drop-shadow)] flex items-center justify-center gap-3 transition-all"
                    >
                      <KeyRound size={18} className="text-[#2D2B22]" />
                      Continue with Email
                    </button>
                    <AnimatePresence>
                      {loginMethod === "password" && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="p-4 pt-1 border-t border-border/30">
                            <form onSubmit={handlePasswordSubmit} className="space-y-3" noValidate>
                              <Input
                                label=""
                                type="email"
                                inputMode="email"
                                placeholder="Enter email"
                                value={identifier}
                                onChange={(e) => {
                                  setIdentifier(sanitizeAuthIdentifierInput(e.target.value, false));
                                  setOauthNotice(null);
                                  clearError();
                                }}
                                autoComplete="email"
                                className="h-[52px] w-full rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] px-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)]"
                                required
                              />
                              <Input
                                label=""
                                type={showPass ? "text" : "password"}
                                placeholder="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                className="h-[52px] rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] px-5 pr-12 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)]"
                                rightIcon={
                                  <button
                                    type="button"
                                    onClick={() => setShowPass((value) => !value)}
                                    className="hover:text-text-primary text-text-muted transition-colors mr-2 mt-0.5"
                                  >
                                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                                  </button>
                                }
                                required
                              />

                              {oauthNotice && (
                                <div className="rounded-2xl border border-[#2D2B22]/15 bg-[var(--bg,#EEDFC7)] px-4 py-3.5 text-left text-[13px] text-[var(--ink,#2D2B22)] ![box-shadow:var(--master-inner-drop-shadow)]">
                                  <div className="flex items-center gap-2 font-bold text-[#9a3412] mb-2">
                                    <AlertTriangle size={16} className="shrink-0 text-[#b45309]" />
                                    <span>
                                      {oauthNotice === "facebook"
                                        ? "This account is registered with Facebook"
                                        : "This account is registered with Google"}
                                    </span>
                                  </div>
                                  <div className="space-y-1.5 text-[12.5px] leading-relaxed text-[#4f4c3f]">
                                    <p className="flex items-start gap-2">
                                      <Check size={14} className="mt-0.5 shrink-0 text-[var(--ac,#607938)]" />
                                      <span>
                                        Click{" "}
                                        <strong className="text-[var(--ink,#2D2B22)]">
                                          {oauthNotice === "facebook" ? "Continue with Facebook" : "Continue with Google"}
                                        </strong>{" "}
                                        above to log in directly.
                                      </span>
                                    </p>
                                    {otpEmailEnabled && (
                                      <p className="flex items-start gap-2">
                                        <Check size={14} className="mt-0.5 shrink-0 text-[var(--ac,#607938)]" />
                                        <span>
                                          Or click{" "}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOtpIdentifier(identifier);
                                              setLoginMethod("otp");
                                              setOauthNotice(null);
                                              clearError();
                                            }}
                                            className="font-bold text-[var(--ac,#607938)] underline underline-offset-2 hover:brightness-90 cursor-pointer bg-transparent border-0 p-0"
                                          >
                                            Use OTP to Login
                                          </button>{" "}
                                          below to log in via verification code.
                                        </span>
                                      </p>
                                    )}
                                  </div>
                                  <div className="mt-2.5 border-t border-[#2D2B22]/12 pt-2 text-[12px] text-[#6E6A59]">
                                    • Want to log in with a password in future? Go to{" "}
                                    <strong className="text-[var(--ink,#2D2B22)]">Profile &rsaquo; Security &amp; Password</strong>{" "}
                                    after logging in to create one.
                                  </div>
                                </div>
                              )}
                              <div className="flex justify-end -mt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setForgotMode(true);
                                    const trimmed = String(identifier || "").trim();
                                    setForgotEmail(isValidEmail(trimmed) ? trimmed.toLowerCase() : "");
                                    clearError();
                                  }}
                                  className="auth-helper text-[13px] text-text-muted transition-colors hover:text-text-primary font-medium"
                                >
                                  Forgot password?
                                </button>
                              </div>
                              <Button
                                type="submit"
                                variant="primary"
                                fullWidth
                                loading={isLoading}
                                className="h-[52px] rounded-2xl bg-[var(--ac,#607938)] text-white hover:brightness-95 text-[15px] font-semibold mt-2 ![box-shadow:var(--master-btn-outer-drop-shadow)] active:translate-y-[1px] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] border-none"
                              >
                                Continue
                              </Button>
                            </form>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  )}
                </div>
              ) : (
                <form
                  onSubmit={forgotStep === 1 ? handleForgotRequestOtp : handleForgotReset}
                  className="space-y-4"
                  noValidate
                >
                  <div className="space-y-4 rounded-3xl border border-border bg-surface p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[15px] font-medium text-text-primary">Forgot Password</p>
                      <button
                        type="button"
                        onClick={resetForgotFlow}
                        className="text-[13px] text-text-muted hover:text-text-primary font-medium"
                      >
                        Cancel
                      </button>
                    </div>

                    {forgotStep === 1 ? (
                      <>
                        <Input
                          label=""
                          type={otpPhoneEnabled ? "text" : "email"}
                          inputMode={otpPhoneEnabled ? "text" : "email"}
                          autoComplete={otpPhoneEnabled ? "username" : "email"}
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(sanitizeAuthIdentifierInput(e.target.value, otpPhoneEnabled))}
                          placeholder={
                            otpPhoneEnabled
                              ? `Enter ${phoneNoStr} or email`
                              : "Enter email"
                          }
                          className={`h-[52px] w-full rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] pr-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)] ${showForgotCountryCode ? "pl-14" : "pl-5"}`}
                          leftIcon={showForgotCountryCode ? <span className="font-medium text-text-primary ml-1.5">{phoneCountryCode}</span> : null}
                          required
                        />
                        {forgotEmail.trim() && (
                          <p
                            className={`px-1 text-[12px] leading-snug ${
                              forgotContactPreview && (otpPhoneEnabled || forgotContactPreview.type === "email")
                                ? "text-[#3f571d] font-semibold"
                                : "text-[#9a3412] font-semibold"
                            }`}
                          >
                            {forgotContactPreview && (otpPhoneEnabled || forgotContactPreview.type === "email")
                              ? forgotContactPreview.type === "phone"
                                ? `We'll send a code via ${phoneStr} …${forgotContactPreview.value.slice(-4)}`
                                : "We'll email a reset code to this address"
                              : !otpPhoneEnabled || forgotEmail.includes("@")
                                ? "Enter a valid email address"
                                : `Enter a valid 10-digit ${phoneNoStr}`}
                          </p>
                        )}
                        <Button
                          type="submit"
                          variant="primary"
                          fullWidth
                          loading={isLoading}
                          className="h-[52px] rounded-2xl bg-[var(--ac,#607938)] text-white hover:brightness-95 text-[15px] font-semibold ![box-shadow:var(--master-btn-outer-drop-shadow)] active:translate-y-[1px] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] border-none mt-2"
                        >
                          Send Reset OTP
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-center text-[13px] text-text-secondary px-1">
                          {forgotChannel === "phone" ? (
                            <>
                              Code sent to{" "}
                              <span className="font-semibold text-text-primary">
                                ******{forgotApiIdentifier.slice(-4)}
                              </span>
                            </>
                          ) : (
                            <>
                              Code sent to{" "}
                              <span className="font-semibold text-text-primary">{forgotApiIdentifier}</span>
                            </>
                          )}
                        </p>
                        <label className="block text-center text-[13px] font-medium text-text-secondary">
                          Enter reset OTP
                        </label>
                        <OtpInput value={forgotOtpDigits} onChange={setForgotOtpDigits} disabled={isLoading} />
                        <div className="text-center">
                          {canResendForgot ? (
                            <button
                              type="button"
                              onClick={handleForgotResendOtp}
                              disabled={isLoading}
                              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-cyan transition-colors hover:text-cyan-dim disabled:opacity-50"
                            >
                              <RefreshCw size={14} />
                              Resend reset OTP
                            </button>
                          ) : (
                            <p className="text-[13px] text-text-muted">
                              Resend available in{" "}
                              <span className="font-mono font-semibold text-text-primary">
                                0:{String(forgotTimeLeft).padStart(2, "0")}
                              </span>
                            </p>
                          )}
                        </div>
                        <Input
                          label=""
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password"
                          className="h-[52px] rounded-2xl border border-[color:color-mix(in_srgb,var(--ink,#2D2B22)_12%,transparent)] bg-[var(--bg,#EEDFC7)] px-5 text-[15px] font-medium text-[var(--ink,#2D2B22)] placeholder:text-[var(--mu,#6E6A59)] ![box-shadow:var(--master-inner-drop-shadow)] focus:outline-none focus:ring-2 focus:ring-[#607938]/25 focus:border-[var(--ac,#607938)]"
                          required
                        />
                        <div className="flex gap-2 pt-2">
                          <Button type="button" variant="ghost" fullWidth onClick={() => setForgotStep(1)} className="h-[48px] rounded-full text-[15px]">
                            Back
                          </Button>
                          <Button
                            type="submit"
                            variant="primary"
                            fullWidth
                            loading={isLoading}
                            className="h-[48px] rounded-2xl bg-[var(--ac,#607938)] text-white hover:brightness-95 text-[15px] font-semibold ![box-shadow:var(--master-btn-outer-drop-shadow)] active:translate-y-[1px] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] border-none"
                          >
                            Reset
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </form>
              )}

              <div className="mt-8 text-center text-[14px]">
                <p className="text-[#6E6A59] font-medium">
                  Don't have an account?{" "}
                  {embedded ? (
                    <button
                      type="button"
                      onClick={onSwitchToRegister}
                      className="font-bold text-[#607938] hover:text-[#4e632d] transition-colors"
                    >
                      Sign up
                    </button>
                  ) : (
                    <Link to={registerTargetUrl} state={location.state} replace className="font-bold text-[#607938] hover:text-[#4e632d] transition-colors">
                      Sign up
                    </Link>
                  )}
                </p>
              </div>
            </motion.div>
          ) : otpStep === 2 ? (
            <motion.div key="login-step-2" {...slideIn}>
              <div className="mb-8 text-center relative">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(1);
                    clearError();
                    setOtpDigits(Array.from({ length: otpLength }, () => ""));
                    setOtpSentValue("");
                    setOtpSentKind(null);
                    setOtpChannel("");
                  }}
                  className="absolute -left-2 top-0 p-2 text-text-muted hover:text-text-primary transition-colors"
                >
                  <ArrowLeft size={20} />
                </button>

                <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface border border-border text-text-primary shadow-sm">
                  <KeyRound size={22} />
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-[32px] mb-2">
                  {otpLoginIsEmail ? "Check your inbox" : "Check your phone"}
                </h1>
                <p className="text-[15px] text-text-secondary">
                  {otpLoginIsEmail ? (
                    <>
                      We emailed a {otpLength}-digit code to <br />
                      <span className="font-semibold text-text-primary">{otpStep2Display}</span>
                    </>
                  ) : (
                    <>
                      We sent a {otpLength}-digit {otpChannel ? `${otpChannel.toUpperCase()} ` : ""}code to <br />
                      <span className="font-semibold text-text-primary">{otpStep2Display}</span>
                    </>
                  )}
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <AnimatePresence>
                  {error && (
                    <motion.div
                      key="otp-error"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-[14px] text-red-500"
                    >
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="space-y-3">
                  <label className="block text-center text-[13px] font-medium text-text-secondary">
                    Enter verification code
                  </label>
                  <OtpInput value={otpDigits} onChange={setOtpDigits} disabled={isLoading} length={otpLength} />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  loading={isLoading}
                  disabled={otpDigits.join("").length !== otpLength || !otpSentValue}
                  className="h-[52px] rounded-2xl bg-[var(--ac,#607938)] text-white hover:brightness-95 text-[15px] font-semibold ![box-shadow:var(--master-btn-outer-drop-shadow)] active:translate-y-[1px] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] border-none"
                >
                  Verify
                </Button>
              </form>

              <div className="mt-6 text-center">
                {canResend ? (
                  <button
                    onClick={handleRequestOtp}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-cyan transition-colors hover:text-cyan-dim disabled:opacity-50"
                  >
                    <RefreshCw size={14} />
                    Resend code
                  </button>
                ) : (
                  <p className="text-[13px] text-text-muted">
                    Resend available in{" "}
                    <span className="font-mono font-semibold text-text-primary">
                      0:{String(timeLeft).padStart(2, "0")}
                    </span>
                  </p>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LoginPage;
