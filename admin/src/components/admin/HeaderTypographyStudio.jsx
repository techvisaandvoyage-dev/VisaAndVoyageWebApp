import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  Car,
  CheckCircle,
  ChevronDown,
  Clipboard,
  CreditCard,
  Download,
  Eye,
  FileText,
  Info,
  KeyRound,
  Laptop,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  MousePointerClick,
  Phone,
  Plane,
  PlusCircle,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Smartphone as MobileIcon,
  Type,
  Upload,
  User,
  Users,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import {
  APP_DETAILS_TOKENS,
  AUTH_TOKENS,
  DASHBOARD_TOKENS,
  DEFAULT_FRONTEND_TYPOGRAPHY,
  FOOTER_TOKENS,
  NAVBAR_TOKENS,
  NOTIF_TOKENS,
  PROFILE_TOKENS,
  computeMobilePreviewPx,
  sanitizeFrontendTypographyState,
} from "../../constants/typographyConfig";
import {
  PreviewTarget,
  TokenControlCard,
  buildPreviewPalette,
} from "./TypographyControlsShared";

const MODE_META = {
  navbar: {
    tokens: NAVBAR_TOKENS,
    url: "https://visavo.in/",
    heading: "Navbar Font Size & Preview",
    subtitle: "Control top navigation buttons, navbar search input, and account dropdown items with live Desktop & Mobile preview.",
    controlsLabel: "Navbar Controls",
    previewTitle: "Live Preview — Header Navbar & Account Menu",
    resetLabel: "Reset Navbar Defaults",
    saveToast: "Navbar font sizes saved.",
  },
  auth: {
    tokens: AUTH_TOKENS,
    url: "https://visavo.in/login",
    heading: "Login & Signup — Font Size & Preview",
    subtitle: "Control Welcome/Create headings, social & OTP buttons, email/phone inputs, and helper links.",
    controlsLabel: "Login / Signup Controls",
    previewTitle: "Live Preview — /login & /signup",
    resetLabel: "Reset Auth Defaults",
    saveToast: "Login & Signup font sizes saved.",
  },
  notifications: {
    tokens: NOTIF_TOKENS,
    url: "https://visavo.in/ (Notifications)",
    heading: "User Notifications UI — Font Size & Preview",
    subtitle: "Control notification popover heading, item titles, update descriptions, timestamps & Mark all read action.",
    controlsLabel: "Notification Panel Controls",
    previewTitle: "Live Preview — Notification Bell Popover",
    resetLabel: "Reset Notification Defaults",
    saveToast: "Notification UI font sizes saved.",
  },
  profile: {
    tokens: PROFILE_TOKENS,
    url: "https://visavo.in/dashboard/profile",
    heading: "User Profile Page — Font Size & Preview",
    subtitle: "Control user profile name, sidebar tabs, section card headings, form labels, inputs & overview rows.",
    controlsLabel: "Profile Page Controls",
    previewTitle: "Live Preview — /dashboard/profile",
    resetLabel: "Reset Profile Defaults",
    saveToast: "Profile page font sizes saved.",
  },
  dashboard: {
    tokens: DASHBOARD_TOKENS,
    url: "https://visavo.in/dashboard",
    heading: "Applications Dashboard — Font Size & Preview",
    subtitle: "Control dashboard headline, filter tabs, boarding pass country & price, metadata rows, and the 5-step progress tracker.",
    controlsLabel: "Dashboard Controls",
    previewTitle: "Live Preview — /dashboard (With Progress Bar)",
    resetLabel: "Reset Dashboard Defaults",
    saveToast: "Dashboard font sizes saved.",
  },
  "application-details": {
    tokens: APP_DETAILS_TOKENS,
    url: "https://visavo.in/dashboard/application/1045610",
    heading: "Application Details — Font Size & Preview",
    subtitle: "Control sticky summary card, total payable display, 5-step Application progress bar, traveler rows & action buttons.",
    controlsLabel: "Application Details Controls",
    previewTitle: "Live Preview — /dashboard/application/:id (With Progress Bar)",
    resetLabel: "Reset Details Defaults",
    saveToast: "Application Details font sizes saved.",
  },
  footer: {
    tokens: FOOTER_TOKENS,
    url: "https://visavo.in/ (Footer)",
    heading: "Footer Font Size & Preview",
    subtitle: "Control brand description, column headings, navigation links, and copyright/trust badges with live Desktop & Mobile preview.",
    controlsLabel: "Footer Controls",
    previewTitle: "Live Preview — Website Footer",
    resetLabel: "Reset Footer Defaults",
    saveToast: "Footer font sizes saved.",
  },
};

const STEPS_PROGRESS = ["Applied", "Payment", "Documents", "Review", "Visa"];

export default function HeaderTypographyStudio({
  mode = "navbar",
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
}) {
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [zoomMode, setZoomMode] = useState("fit");
  const [inspectedKey, setInspectedKey] = useState(null);
  const controlRefs = useRef({});
  const controlsScrollRef = useRef(null);
  const viewportWrapRef = useRef(null);
  const canvasInnerRef = useRef(null);
  const [viewportWidth, setViewportWidth] = useState(760);
  const [canvasHeight, setCanvasHeight] = useState(640);

  const meta = MODE_META[mode] || MODE_META.navbar;
  const activeTokens = meta.tokens;

  // Always start controls list, preview viewport scroll, and page top cleanly when switching tabs
  useEffect(() => {
    setInspectedKey(null);
    if (controlsScrollRef.current) controlsScrollRef.current.scrollTop = 0;
    if (viewportWrapRef.current) {
      viewportWrapRef.current.scrollTop = 0;
      viewportWrapRef.current.scrollLeft = 0;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [mode]);

  const typo = useMemo(
    () => sanitizeFrontendTypographyState(settingsForm.frontendTypography),
    [settingsForm.frontendTypography]
  );

  const pv = useMemo(
    () => buildPreviewPalette(settingsForm.frontendTheme),
    [settingsForm.frontendTheme]
  );

  const desktopCanvasWidth = 1140;
  const previewScale =
    previewDevice === "desktop" && zoomMode === "fit"
      ? Math.min(1, Math.max(0.35, (viewportWidth - 28) / desktopCanvasWidth))
      : 1;

  useEffect(() => {
    const wrapEl = viewportWrapRef.current;
    const innerEl = canvasInnerRef.current;
    if (!wrapEl && !innerEl) return;

    const updateDims = () => {
      if (viewportWrapRef.current) {
        setViewportWidth(viewportWrapRef.current.clientWidth || 760);
      }
      if (canvasInnerRef.current) {
        setCanvasHeight(canvasInnerRef.current.scrollHeight || 640);
      }
    };
    updateDims();

    const observer = new ResizeObserver(updateDims);
    if (wrapEl) observer.observe(wrapEl);
    if (innerEl) observer.observe(innerEl);
    return () => observer.disconnect();
  }, [mode, previewDevice, zoomMode, typo]);

  const modifiedCount = useMemo(
    () =>
      activeTokens.filter(
        (t) => Number(typo[t.key] ?? DEFAULT_FRONTEND_TYPOGRAPHY[t.key]) !== DEFAULT_FRONTEND_TYPOGRAPHY[t.key]
      ).length,
    [activeTokens, typo]
  );

  const isSaving = savingSettingsKey === "frontend-typography";
  const siteLogoSrc = settingsForm.footerLogo || "/images/visa-voyage-logo.webp";

  const updateTypography = (updater) => {
    setSettingsForm((prev) => {
      const current = sanitizeFrontendTypographyState(prev.frontendTypography);
      const nextRaw = typeof updater === "function" ? updater(current) : updater;
      return {
        ...prev,
        frontendTypography: sanitizeFrontendTypographyState(nextRaw),
      };
    });
  };

  const handleTokenChange = (key, nextVal) => {
    updateTypography((cur) => ({ ...cur, preset: "custom", [key]: nextVal }));
  };

  const handleResetToken = (key) => {
    updateTypography((cur) => ({
      ...cur,
      preset: "custom",
      [key]: DEFAULT_FRONTEND_TYPOGRAPHY[key],
    }));
  };

  const handleResetSection = () => {
    updateTypography((cur) => {
      const next = { ...cur, preset: "custom" };
      for (const token of activeTokens) {
        next[token.key] = DEFAULT_FRONTEND_TYPOGRAPHY[token.key];
      }
      return next;
    });
  };

  const handleSave = () => {
    saveSettingsPartial("frontend-typography", { frontendTypography: typo }, meta.saveToast);
  };

  const handleSelectFromPreview = (tokenKey) => {
    setInspectedKey(tokenKey);
    controlRefs.current[tokenKey]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const sp = {
    typo,
    previewDevice,
    inspectedKey,
    onHover: setInspectedKey,
    onSelect: handleSelectFromPreview,
  };

  const isMob = previewDevice === "mobile";

  return (
    <div className="space-y-4 w-full">
      {/* Contextual Toolbar */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-cyan/12 border border-cyan/25 text-cyan grid place-items-center shrink-0">
              <Type size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-text-primary">{meta.heading}</h2>
                {modifiedCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-[#eff4ff] border border-[#cfe0ff] px-2.5 py-0.5 text-[11px] font-bold text-[#2563eb]">
                    {modifiedCount} customized
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw size={14} />}
              disabled={modifiedCount === 0 || isSaving}
              onClick={handleResetSection}
            >
              {meta.resetLabel}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Save size={15} />}
              loading={isSaving}
              onClick={handleSave}
            >
              Save Font Sizes
            </Button>
          </div>
        </div>
      </Card>

      {/* Spacious 4 : 8 Dual Pane (fixed viewport height; both panes scroll internally) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Focused Controls (4 cols) */}
        <Card className="xl:col-span-4 flex flex-col space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border shrink-0">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
              {meta.controlsLabel} ({activeTokens.length})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-600">
              Auto-Responsive
            </span>
          </div>

          <div
            ref={controlsScrollRef}
            className="space-y-2.5 max-h-[520px] xl:h-[calc(100vh-315px)] xl:min-h-[380px] xl:max-h-[640px] overflow-y-auto pr-1"
          >
            {activeTokens.map((token) => (
              <TokenControlCard
                key={token.key}
                token={token}
                value={Number(typo[token.key] ?? DEFAULT_FRONTEND_TYPOGRAPHY[token.key])}
                mobilePx={computeMobilePreviewPx(typo, token)}
                previewDevice={previewDevice}
                isInspected={inspectedKey === token.key}
                onInspect={setInspectedKey}
                onChange={handleTokenChange}
                onResetToken={handleResetToken}
                registerRef={(k, el) => {
                  controlRefs.current[k] = el;
                }}
              />
            ))}
          </div>
        </Card>

        {/* Right: 8-Col Live 1:1 Storefront Preview */}
        <Card className="xl:col-span-8 flex flex-col space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-text-primary">{meta.previewTitle}</h3>
                <span className="rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                  1:1 Layout Replica
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
                <MousePointerClick size={12} className="text-[#2563eb]" />
                <span>Click any text in the preview below to highlight &amp; edit its exact font size.</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {previewDevice === "desktop" && (
                <button
                  type="button"
                  onClick={() => setZoomMode((z) => (z === "fit" ? "actual" : "fit"))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-[#2563eb]/40 hover:text-[#2563eb] cursor-pointer"
                >
                  {zoomMode === "fit" ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
                  <span>{zoomMode === "fit" ? `Fit (${Math.round(previewScale * 100)}%)` : "100% 1:1"}</span>
                </button>
              )}

              <div className="inline-flex rounded-xl border border-border bg-surface-2 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPreviewDevice("desktop")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer ${
                    previewDevice === "desktop"
                      ? "bg-[#2563eb] text-white shadow-sm"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  <Laptop size={13} />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice("mobile")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer ${
                    previewDevice === "mobile"
                      ? "bg-[#2563eb] text-white shadow-sm"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  <MobileIcon size={13} />
                  <span>Mobile</span>
                </button>
              </div>
            </div>
          </div>

          {/* Viewport Container */}
          <div
            ref={viewportWrapRef}
            className="rounded-2xl border border-border bg-surface-2/60 p-2 sm:p-3 max-h-[580px] xl:h-[calc(100vh-315px)] xl:min-h-[380px] xl:max-h-[640px] overflow-y-auto overflow-x-auto"
          >
            <div
              className={`mx-auto overflow-hidden rounded-2xl border shadow-lg transition-all duration-200 ${
                previewDevice === "mobile" ? "w-[375px] max-w-full" : ""
              }`}
              style={{
                width:
                  previewDevice === "mobile"
                    ? "375px"
                    : zoomMode === "actual"
                      ? `${desktopCanvasWidth}px`
                      : `${Math.round(desktopCanvasWidth * previewScale)}px`,
                height: `${Math.ceil((canvasHeight + 36) * previewScale)}px`,
                backgroundColor: pv.bg,
                borderColor: pv.line,
                color: pv.ink,
              }}
            >
              <div
                style={{
                  width: previewDevice === "mobile" ? "375px" : `${desktopCanvasWidth}px`,
                  transform: `scale(${previewScale})`,
                  transformOrigin: "top left",
                }}
              >
                {/* Browser Top Bar */}
                <div
                  className="flex items-center justify-between gap-3 px-4 h-[36px] border-b text-[11px]"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${pv.surfaceBg} 68%, ${pv.bg})`,
                    borderColor: pv.line,
                  }}
                >
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/85" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/85" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/85" />
                  </div>
                  <div
                    className="flex-1 max-w-md truncate rounded-md px-3 py-1 text-center font-mono text-[11px]"
                    style={{ backgroundColor: pv.bg, color: pv.muted }}
                  >
                    {meta.url}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                    {isMob ? "375px Mobile" : "1140px Desktop"}
                  </span>
                </div>

                {/* Canvas Inner Storefront Replica */}
                <div
                  ref={canvasInnerRef}
                  style={{
                    backgroundColor: pv.bg,
                    color: pv.ink,
                    fontFamily: '"Urbanist", "Inter", system-ui, sans-serif',
                  }}
                >
                  {/* Storefront Header Bar (Auth pages do not render a navbar on live site) */}
                  {mode !== "auth" && (
                    <div
                      className={`flex items-center justify-between gap-3 border-b ${
                        isMob ? "h-[58px] px-3.5" : "h-[70px] px-8"
                      }`}
                      style={{ backgroundColor: pv.surfaceBg, borderColor: pv.line }}
                    >
                    <img
                      src={siteLogoSrc}
                      alt="Visa & Voyage"
                      className={`object-contain object-left ${isMob ? "h-8 max-w-[130px]" : "h-11 max-w-[190px]"}`}
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith("/images/visa-voyage-logo.webp")) {
                          e.currentTarget.src = "/images/visa-voyage-logo.webp";
                        }
                      }}
                    />

                    {!isMob && mode === "navbar" && (
                      <div
                        className="flex flex-1 max-w-sm items-center justify-between rounded-full border px-4 py-2"
                        style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.inset }}
                      >
                        <PreviewTarget tokenKey="navSearchInputSize" {...sp} className="truncate font-medium" style={{ color: pv.muted }}>
                          Search country
                        </PreviewTarget>
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-full"
                          style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                        >
                          <Search size={13} />
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 shrink-0">
                      {!isMob && (
                        <>
                          <PreviewTarget
                            tokenKey="navButtonSize"
                            {...sp}
                            as="span"
                            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 font-semibold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <BookOpen size={14} /> Blog
                          </PreviewTarget>
                          <PreviewTarget
                            tokenKey="navButtonSize"
                            {...sp}
                            as="span"
                            className="inline-flex h-10 items-center rounded-[12px] px-4 font-semibold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            Log in
                          </PreviewTarget>
                        </>
                      )}
                      <span
                        className="relative grid h-9 w-9 place-items-center rounded-full"
                        style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                      >
                        <Bell size={16} />
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                          3
                        </span>
                      </span>
                      <span
                        className="grid h-9 w-9 place-items-center rounded-full"
                        style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                      >
                        <User size={16} />
                      </span>
                    </div>
                  </div>
                  )}

                  {/* ==================== 1. NAVBAR PREVIEW ==================== */}
                  {mode === "navbar" && (
                    <div className={isMob ? "p-4 space-y-4" : "px-8 py-6 flex flex-col items-end gap-4"}>
                      {isMob && (
                        <div
                          className="flex w-full items-center justify-between rounded-full border px-4 py-2"
                          style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.inset }}
                        >
                          <PreviewTarget tokenKey="navSearchInputSize" {...sp} style={{ color: pv.muted }}>
                            Search country
                          </PreviewTarget>
                          <Search size={14} style={{ color: pv.accent }} />
                        </div>
                      )}

                      {/* Account Menu Dropdown Replica */}
                      <div
                        className={`overflow-hidden rounded-[22px] border ${isMob ? "w-full" : "w-[290px]"}`}
                        style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                      >
                          <div
                            className="flex items-center gap-3 border-b px-4 py-3.5"
                            style={{ backgroundColor: pv.surfaceBg, borderColor: pv.line }}
                          >
                            <div
                              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 font-extrabold"
                              style={{ backgroundColor: pv.bg, borderColor: pv.bg, color: pv.accent }}
                            >
                              Y
                            </div>
                            <div className="min-w-0 flex-1">
                              <PreviewTarget tokenKey="navDropdownItemSize" {...sp} as="p" className="truncate font-extrabold" style={{ color: pv.ink }}>
                                Yash Raj Singh
                              </PreviewTarget>
                              <PreviewTarget tokenKey="navDropdownItemSize" {...sp} as="p" className="truncate opacity-75" style={{ color: pv.muted }}>
                                yash@visavo.in
                              </PreviewTarget>
                            </div>
                          </div>
                          <div className="space-y-1 p-2.5">
                            {[
                              { icon: User, label: "Profile" },
                              { icon: LayoutDashboard, label: "Dashboard" },
                              { icon: BookOpen, label: "Blog" },
                              { icon: LogOut, label: "Sign Out", danger: true },
                            ].map(({ icon: ItemIcon, label, danger }) => (
                              <PreviewTarget
                                key={label}
                                tokenKey="navDropdownItemSize"
                                {...sp}
                                as="div"
                                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 font-bold"
                                style={{ color: danger ? "#b43928" : pv.ink }}
                              >
                                <span
                                  className="grid h-8 w-8 shrink-0 place-items-center rounded-xl"
                                  style={{ backgroundColor: pv.surfaceBg, color: danger ? "#b43928" : pv.accent }}
                                >
                                  <ItemIcon size={14} />
                                </span>
                                <span>{label}</span>
                              </PreviewTarget>
                            ))}
                          </div>
                        </div>
                    </div>
                  )}

                  {/* ==================== 2. LOGIN & SIGNUP PREVIEW ==================== */}
                  {mode === "auth" && (
                    <div className={`flex flex-col items-center justify-center ${isMob ? "px-4 py-6" : "px-8 py-7"}`}>
                      <div className="w-full max-w-[390px] space-y-4">
                        <div className="relative text-center">
                          <span className="absolute left-0 top-1 p-1.5" style={{ color: pv.muted }}>
                            <ArrowLeft size={18} />
                          </span>
                          <PreviewTarget
                            tokenKey="authHeadingSize"
                            {...sp}
                            as="h1"
                            className="font-semibold tracking-tight"
                            style={{ color: pv.ink }}
                          >
                            Welcome back
                          </PreviewTarget>
                        </div>

                        <div className="space-y-2.5">
                          <PreviewTarget
                            tokenKey="authButtonSize"
                            {...sp}
                            as="button"
                            className="flex w-full h-[46px] items-center justify-center gap-3 rounded-full font-semibold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-xs font-extrabold text-blue-600 shadow-sm">G</span>
                            Continue with Google
                          </PreviewTarget>

                          <PreviewTarget
                            tokenKey="authButtonSize"
                            {...sp}
                            as="button"
                            className="flex w-full h-[46px] items-center justify-center gap-3 rounded-full font-semibold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#1877F2] text-xs font-extrabold text-white">f</span>
                            Continue with Facebook
                          </PreviewTarget>

                          {/* Expanded OTP / Login Input Card */}
                          <div className="overflow-hidden rounded-3xl" style={{ backgroundColor: pv.bg, boxShadow: pv.btnShadow }}>
                            <PreviewTarget
                              tokenKey="authButtonSize"
                              {...sp}
                              as="div"
                              className="flex w-full items-center justify-center gap-2.5 px-4 py-3 font-semibold"
                              style={{ color: pv.ink }}
                            >
                              <Smartphone size={16} />
                              <span>Continue with OTP</span>
                            </PreviewTarget>

                            <div className="space-y-2.5 border-t px-4 py-3" style={{ borderColor: pv.line }}>
                              <PreviewTarget
                                tokenKey="authBodyTextSize"
                                {...sp}
                                as="div"
                                className="flex h-[44px] w-full items-center gap-2.5 rounded-2xl border px-4 font-medium"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                              >
                                <span className="font-semibold">+91</span>
                                <span style={{ color: pv.muted }}>Enter mobile number or email</span>
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="authBodyTextSize"
                                scaleMultiplier={13 / 15}
                                {...sp}
                                as="p"
                                className="px-2 font-semibold"
                                style={{ color: pv.accent }}
                              >
                                We&apos;ll send a 6-digit verification code to this number
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="authButtonSize"
                                {...sp}
                                as="button"
                                className="flex h-[44px] w-full items-center justify-center rounded-2xl font-semibold"
                                style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                              >
                                Send OTP
                              </PreviewTarget>
                            </div>
                          </div>

                          <PreviewTarget
                            tokenKey="authButtonSize"
                            {...sp}
                            as="button"
                            className="flex w-full h-[46px] items-center justify-center gap-3 rounded-3xl font-semibold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <KeyRound size={16} />
                            Continue with Email
                          </PreviewTarget>
                        </div>

                        <PreviewTarget
                          tokenKey="authBodyTextSize"
                          scaleMultiplier={13 / 15}
                          {...sp}
                          as="p"
                          className="text-center font-medium"
                          style={{ color: pv.muted }}
                        >
                          Don&apos;t have an account?{" "}
                          <span className="font-bold underline" style={{ color: pv.accent }}>
                            Sign up
                          </span>
                        </PreviewTarget>
                      </div>
                    </div>
                  )}

                  {/* ==================== 3. USER NOTIFICATIONS PREVIEW ==================== */}
                  {mode === "notifications" && (
                    <div className={isMob ? "p-4 flex justify-center" : "p-8 flex justify-end pr-12"}>
                      <div
                        className="w-full max-w-[360px] overflow-hidden rounded-[22px] border"
                        style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                      >
                        <div
                          className="flex items-center justify-between border-b px-5 py-4"
                          style={{ borderColor: pv.line }}
                        >
                          <div>
                            <PreviewTarget
                              tokenKey="notifHeaderSize"
                              {...sp}
                              as="h3"
                              className="font-extrabold"
                              style={{ color: pv.ink }}
                            >
                              Notifications
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="notifMetaSize"
                              {...sp}
                              as="p"
                              className="font-medium"
                              style={{ color: pv.muted }}
                            >
                              3 unread updates
                            </PreviewTarget>
                          </div>
                          <PreviewTarget
                            tokenKey="notifMetaSize"
                            {...sp}
                            as="button"
                            className="rounded-lg px-2.5 py-1 font-bold"
                            style={{ color: pv.accent }}
                          >
                            Mark all read
                          </PreviewTarget>
                        </div>

                        <div>
                          {[
                            {
                              unread: true,
                              title: "Application #1045610 Approved",
                              subtitle: "Austria Social Visit Pass",
                              body: "Your stamped visa PDF is ready to download from your dashboard.",
                              time: "5m ago",
                              icon: CheckCircle,
                            },
                            {
                              unread: true,
                              title: "New Comment on UK Work Visa Guide",
                              subtitle: "Visa & Voyage Editorial replied",
                              body: "Updated salary threshold tables are now live for 2026 applicants.",
                              time: "2h ago",
                              icon: BookOpen,
                            },
                            {
                              unread: false,
                              title: "Payment Receipt Confirmed",
                              subtitle: "₹24,998 paid via Razorpay",
                              body: "We have verified your payment and opened document upload.",
                              time: "1d ago",
                              icon: CreditCard,
                            },
                          ].map((n, idx) => {
                            const IconComp = n.icon;
                            return (
                              <div
                                key={idx}
                                className="flex items-start gap-3 border-b last:border-b-0 px-4 py-3.5"
                                style={{
                                  borderColor: pv.line,
                                  backgroundColor: n.unread ? `color-mix(in srgb, ${pv.accent} 6%, ${pv.bg})` : pv.bg,
                                  boxShadow: n.unread ? `inset 3px 0 0 ${pv.accent}` : "none",
                                }}
                              >
                                <span
                                  className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border"
                                  style={{ backgroundColor: pv.surfaceBg, borderColor: pv.line, color: n.unread ? pv.accent : pv.muted }}
                                >
                                  <IconComp size={15} />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <PreviewTarget
                                      tokenKey="notifItemTitleSize"
                                      {...sp}
                                      as="span"
                                      className={`truncate ${n.unread ? "font-extrabold" : "font-semibold"}`}
                                      style={{ color: n.unread ? pv.ink : pv.muted }}
                                    >
                                      {n.title}
                                    </PreviewTarget>
                                    {n.unread && (
                                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: pv.accent }} />
                                    )}
                                  </div>
                                  <PreviewTarget
                                    tokenKey="notifItemBodySize"
                                    {...sp}
                                    as="span"
                                    className="mt-0.5 block font-semibold"
                                    style={{ color: pv.ink }}
                                  >
                                    {n.subtitle}
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="notifItemBodySize"
                                    {...sp}
                                    as="span"
                                    className="mt-0.5 block line-clamp-2"
                                    style={{ color: pv.muted }}
                                  >
                                    {n.body}
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="notifMetaSize"
                                    {...sp}
                                    as="span"
                                    className="mt-1.5 block font-bold"
                                    style={{ color: n.unread ? pv.accent : pv.muted }}
                                  >
                                    {n.time}
                                  </PreviewTarget>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ==================== 4. USER PROFILE PAGE PREVIEW ==================== */}
                  {mode === "profile" && (
                    <div className={isMob ? "p-4 space-y-4" : "mx-auto max-w-6xl px-8 py-7 space-y-5"}>
                      <PreviewTarget
                        tokenKey="profileTabSize"
                        {...sp}
                        as="button"
                        className="inline-flex h-9 items-center gap-2 rounded-xl px-3.5 font-semibold"
                        style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                      >
                        <ArrowLeft size={14} /> Back
                      </PreviewTarget>

                      <div className={`grid gap-5 items-start ${isMob ? "grid-cols-1" : "grid-cols-[260px_minmax(0,1fr)]"}`}>
                        {/* Left Sidebar Identity Card */}
                        <aside
                          className="rounded-[24px] p-5 space-y-4 text-center"
                          style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                        >
                          <div className="flex flex-col items-center">
                            <div
                              className="mb-3 grid h-20 w-20 place-items-center rounded-full border-4 font-extrabold text-2xl"
                              style={{ backgroundColor: pv.surfaceBg, borderColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
                            >
                              Y
                            </div>
                            <PreviewTarget
                              tokenKey="profileNameSize"
                              {...sp}
                              as="h1"
                              className="flex items-center justify-center gap-1.5 font-extrabold tracking-tight"
                              style={{ color: pv.ink }}
                            >
                              <span>Yash Raj Singh</span>
                              <span
                                className="inline-grid h-5 w-5 place-items-center rounded-full text-white"
                                style={{ backgroundColor: pv.accent }}
                              >
                                <BadgeCheck size={12} />
                              </span>
                            </PreviewTarget>
                            <span
                              className="mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold"
                              style={{ backgroundColor: `color-mix(in srgb, ${pv.accent} 15%, transparent)`, color: pv.accent }}
                            >
                              Profile Active
                            </span>
                          </div>

                          <div className="space-y-1.5 border-t pt-3.5" style={{ borderColor: pv.line }}>
                            <PreviewTarget
                              tokenKey="profileTabSize"
                              {...sp}
                              as="button"
                              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 font-bold"
                              style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.inset }}
                            >
                              <User size={15} /> Profile &amp; Overview
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="profileTabSize"
                              {...sp}
                              as="button"
                              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 font-bold"
                              style={{ color: pv.muted }}
                            >
                              <Shield size={15} /> Security &amp; Privacy
                            </PreviewTarget>
                          </div>
                        </aside>

                        {/* Right Cards */}
                        <div className={`grid gap-5 ${isMob ? "grid-cols-1" : "grid-cols-[minmax(0,1.4fr)_280px]"}`}>
                          {/* Personal Information Card */}
                          <div className="rounded-[24px] overflow-hidden" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <div className="flex items-center gap-3 border-b px-6 py-4" style={{ borderColor: pv.line }}>
                              <span className="grid h-10 w-10 place-items-center rounded-2xl" style={{ color: pv.accent, boxShadow: pv.inset }}>
                                <User size={18} />
                              </span>
                              <PreviewTarget tokenKey="profileSectionTitleSize" {...sp} as="h2" className="font-extrabold tracking-tight" style={{ color: pv.ink }}>
                                Personal Information
                              </PreviewTarget>
                            </div>
                            <div className="p-6 space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                  <PreviewTarget tokenKey="profileLabelSize" {...sp} as="label" className="mb-1.5 block font-medium" style={{ color: pv.muted }}>
                                    Full Name
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="profileInputSize"
                                    {...sp}
                                    as="div"
                                    className="flex h-11 items-center rounded-xl border px-3.5 font-medium"
                                    style={{ borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                                  >
                                    Yash Raj Singh
                                  </PreviewTarget>
                                </div>
                                <div>
                                  <PreviewTarget tokenKey="profileLabelSize" {...sp} as="label" className="mb-1.5 block font-medium" style={{ color: pv.muted }}>
                                    Email Address
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="profileInputSize"
                                    {...sp}
                                    as="div"
                                    className="flex h-11 items-center rounded-xl border px-3.5 font-medium opacity-80"
                                    style={{ borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                                  >
                                    yash@visavo.in
                                  </PreviewTarget>
                                </div>
                              </div>
                              <div>
                                <PreviewTarget tokenKey="profileLabelSize" {...sp} as="label" className="mb-1.5 block font-medium" style={{ color: pv.muted }}>
                                  Mobile Number
                                </PreviewTarget>
                                <div className="flex gap-2.5">
                                  <PreviewTarget
                                    tokenKey="profileInputSize"
                                    {...sp}
                                    as="div"
                                    className="flex h-11 w-24 items-center justify-between rounded-xl border px-3 font-medium"
                                    style={{ borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                                  >
                                    <span>+91</span>
                                    <ChevronDown size={14} />
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="profileInputSize"
                                    {...sp}
                                    as="div"
                                    className="flex h-11 flex-1 items-center rounded-xl border px-3.5 font-medium"
                                    style={{ borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                                  >
                                    9876543210
                                  </PreviewTarget>
                                </div>
                                <PreviewTarget tokenKey="profileLabelSize" {...sp} as="p" className="mt-1.5" style={{ color: pv.muted }}>
                                  Use OTP verification to add or change your mobile number.
                                </PreviewTarget>
                              </div>
                              <div className="flex justify-end pt-2 border-t" style={{ borderColor: pv.line }}>
                                <PreviewTarget
                                  tokenKey="profileInputSize"
                                  {...sp}
                                  as="button"
                                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-bold"
                                  style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                                >
                                  <Save size={15} /> Save Changes
                                </PreviewTarget>
                              </div>
                            </div>
                          </div>

                          {/* Account Overview Card */}
                          <div className="rounded-[24px] overflow-hidden" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <div className="flex items-center gap-3 border-b px-5 py-4" style={{ borderColor: pv.line }}>
                              <span className="grid h-10 w-10 place-items-center rounded-2xl" style={{ color: pv.accent, boxShadow: pv.inset }}>
                                <BadgeCheck size={18} />
                              </span>
                              <PreviewTarget tokenKey="profileSectionTitleSize" {...sp} as="h2" className="font-extrabold tracking-tight" style={{ color: pv.ink }}>
                                Account Overview
                              </PreviewTarget>
                            </div>
                            <div className="divide-y px-5 py-2" style={{ borderColor: pv.line }}>
                              {[
                                { icon: CalendarDays, label: "Member Since", val: "1st Dec 2026" },
                                { icon: Mail, label: "Email Address", val: "Added" },
                                { icon: Phone, label: "Phone Number", val: "Added" },
                                { icon: Shield, label: "Account Status", val: "Active" },
                              ].map(({ icon: RIcon, label, val }) => (
                                <div key={label} className="flex items-center justify-between gap-2 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <span className="grid h-8 w-8 place-items-center rounded-full" style={{ color: pv.accent, boxShadow: pv.inset }}>
                                      <RIcon size={13} />
                                    </span>
                                    <PreviewTarget tokenKey="profileLabelSize" {...sp} style={{ color: pv.muted }}>
                                      {label}
                                    </PreviewTarget>
                                  </div>
                                  <PreviewTarget
                                    tokenKey="profileInputSize"
                                    {...sp}
                                    className="font-bold"
                                    style={{ color: pv.ink }}
                                  >
                                    {val}
                                  </PreviewTarget>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ==================== 5. APPLICATIONS DASHBOARD PREVIEW ==================== */}
                  {mode === "dashboard" && (
                    <div className={isMob ? "p-4 space-y-4" : "mx-auto max-w-6xl px-8 py-7 space-y-5"}>
                      <PreviewTarget
                        tokenKey="dashboardTabSize"
                        {...sp}
                        as="button"
                        className="inline-flex h-9 items-center gap-2 rounded-xl px-4 font-semibold"
                        style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                      >
                        <ArrowLeft size={14} /> Back to Homepage
                      </PreviewTarget>

                      {/* Hero */}
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <PreviewTarget
                            tokenKey="dashboardHeadingSize"
                            {...sp}
                            as="h1"
                            className="font-extrabold tracking-tight leading-tight"
                            style={{ color: pv.ink }}
                          >
                            Your visa applications
                          </PreviewTarget>
                          <PreviewTarget
                            tokenKey="dashboardCardBodySize"
                            {...sp}
                            as="p"
                            className="mt-1"
                            style={{ color: pv.muted }}
                          >
                            Here&apos;s an overview of your visa applications.
                          </PreviewTarget>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <PreviewTarget
                            tokenKey="dashboardTabSize"
                            {...sp}
                            as="button"
                            className="inline-flex h-10 items-center gap-2 rounded-xl px-4 font-semibold"
                            style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
                          >
                            <User size={15} /> My Profile
                          </PreviewTarget>
                          <PreviewTarget
                            tokenKey="dashboardTabSize"
                            {...sp}
                            as="button"
                            className="inline-flex h-10 items-center gap-2 rounded-xl px-4 font-semibold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            <PlusCircle size={15} /> New Application
                          </PreviewTarget>
                        </div>
                      </div>

                      {/* Segmented Filter Tabs */}
                      <div className="flex justify-center">
                        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl p-1.5" style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}>
                          {[
                            { label: "Pending", count: 1, active: true },
                            { label: "Under Review", count: 1 },
                            { label: "Approved", count: 1 },
                            { label: "Rejected", count: 0 },
                          ].map((t) => (
                            <PreviewTarget
                              key={t.label}
                              tokenKey="dashboardTabSize"
                              {...sp}
                              as="button"
                              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 font-semibold"
                              style={
                                t.active
                                  ? { backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }
                                  : { color: pv.muted }
                              }
                            >
                              <span>{t.label}</span>
                              <span className="opacity-70 text-xs">{t.count}</span>
                            </PreviewTarget>
                          ))}
                        </div>
                      </div>

                      {/* Urgent Alert Banner */}
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                        style={{ backgroundColor: pv.bg, boxShadow: pv.raised, borderLeft: "4px solid #c9791d" }}
                      >
                        <div className="flex items-center gap-3">
                          <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: "#c9791d", boxShadow: pv.inset }}>
                            <AlertTriangle size={18} />
                          </span>
                          <div>
                            <PreviewTarget
                              tokenKey="dashboardCardBodySize"
                              {...sp}
                              as="strong"
                              className="block font-semibold"
                              style={{ color: pv.ink }}
                            >
                              1 application needs your action
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} as="p" style={{ color: pv.muted }}>
                              Most urgent: United Kingdom, travel 15th Dec 2026.
                            </PreviewTarget>
                          </div>
                        </div>
                        <PreviewTarget
                          tokenKey="dashboardCardBodySize"
                          {...sp}
                          as="button"
                          className="rounded-xl px-4 py-2 font-semibold"
                          style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                        >
                          Pay ₹14,500
                        </PreviewTarget>
                      </div>

                      {/* Section Title */}
                      <div className="flex items-center justify-between pt-1">
                        <PreviewTarget tokenKey="dashboardCardTitleSize" {...sp} as="h2" className="font-bold" style={{ color: pv.ink }}>
                          My Applications
                        </PreviewTarget>
                      </div>

                      {/* Boarding Pass Card WITH 5-Step Progress Bar */}
                      <article
                        className="overflow-hidden rounded-3xl"
                        style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                      >
                        <div className={`grid ${isMob ? "grid-cols-1" : "grid-cols-[230px_1fr_230px]"}`}>
                          {/* Left */}
                          <div className="p-5 flex flex-col items-start gap-2.5">
                            <div
                              className="grid h-14 w-14 place-items-center rounded-full text-2xl font-bold"
                              style={{ backgroundColor: pv.surfaceBg, boxShadow: pv.btnShadow }}
                            >
                              GB
                            </div>
                            <PreviewTarget tokenKey="dashboardCardTitleSize" {...sp} as="h3" className="font-semibold" style={{ color: pv.ink }}>
                              United Kingdom
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="dashboardBadgeSize"
                              {...sp}
                              as="span"
                              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold"
                              style={{ backgroundColor: pv.bg, color: "#c9791d", boxShadow: pv.btnShadow }}
                            >
                              <span className="h-2 w-2 rounded-full bg-[#c9791d]" />
                              Pending payment
                            </PreviewTarget>
                          </div>

                          {/* Middle */}
                          <div
                            className={`p-5 grid grid-cols-2 gap-3 content-center ${
                              isMob ? "border-y-2 border-dashed" : "border-x-2 border-dashed"
                            }`}
                            style={{ borderColor: pv.line }}
                          >
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="font-mono" style={{ color: pv.muted }}>
                              App ID: #1045612
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} style={{ color: pv.ink }}>
                              Standard Tourist Visa
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="flex items-center gap-1.5" style={{ color: pv.ink }}>
                              <Calendar size={14} style={{ color: pv.muted }} /> Applied: 5th Dec 2026
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="flex items-center gap-1.5" style={{ color: pv.ink }}>
                              <Plane size={14} style={{ color: pv.muted }} /> Travel: 18th Dec 2026
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="flex items-center gap-1.5" style={{ color: pv.accent }}>
                              <Upload size={14} /> Passport uploaded
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="flex items-center gap-1.5" style={{ color: "#c9791d" }}>
                              <Link2 size={14} /> No drive link
                            </PreviewTarget>
                          </div>

                          {/* Right */}
                          <div className="p-5 flex flex-col items-end justify-center gap-2 text-right">
                            <PreviewTarget tokenKey="dashboardCardTitleSize" {...sp} as="div" className="font-bold" style={{ color: pv.ink }}>
                              ₹14,500
                            </PreviewTarget>
                            <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} style={{ color: pv.muted }}>
                              4 days to departure
                            </PreviewTarget>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <PreviewTarget
                                tokenKey="dashboardCardBodySize"
                                {...sp}
                                as="button"
                                className="rounded-xl px-4 py-2 font-semibold"
                                style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                              >
                                Pay ₹14,500
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="dashboardCardBodySize"
                                {...sp}
                                as="button"
                                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold"
                                style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
                              >
                                <Eye size={14} /> View
                              </PreviewTarget>
                            </div>
                          </div>
                        </div>

                        {/* Bottom 5-Step Progress Bar */}
                        <div className="border-t-2 border-dashed px-6 py-4" style={{ borderColor: pv.line }}>
                          <div className={`flex items-center w-full ${isMob ? "gap-1" : ""}`}>
                            {STEPS_PROGRESS.map((stepLabel, idx) => {
                              const isDone = idx === 0;
                              const isNow = idx === 1;
                              return (
                                <div key={stepLabel} className="contents">
                                  {idx > 0 && (
                                    <div
                                      className="flex-1 h-[5px] rounded-full mx-1.5 min-w-[10px]"
                                      style={{
                                        backgroundColor: idx <= 1 ? pv.accent : pv.surfaceBg,
                                        boxShadow: idx <= 1 ? "none" : pv.inset,
                                      }}
                                    />
                                  )}
                                  <div className={`flex items-center gap-1.5 whitespace-nowrap ${isMob ? "flex-col text-center" : ""}`}>
                                    <span
                                      className="block h-3.5 w-3.5 rounded-full shrink-0"
                                      style={
                                        isDone
                                          ? { backgroundColor: pv.accent }
                                          : isNow
                                            ? { backgroundColor: "#c9791d", boxShadow: "0 0 0 4px rgba(201,121,29,0.2)" }
                                            : { backgroundColor: pv.surfaceBg, boxShadow: pv.inset }
                                      }
                                    />
                                    <PreviewTarget
                                      tokenKey="dashboardProgressLabelSize"
                                      {...sp}
                                      className={isDone || isNow ? "font-semibold" : ""}
                                      style={{ color: isDone || isNow ? pv.ink : pv.muted }}
                                    >
                                      {stepLabel}
                                    </PreviewTarget>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </article>
                    </div>
                  )}

                  {/* ==================== 6. APPLICATION DETAILS PREVIEW ==================== */}
                  {mode === "application-details" && (
                    <div className={isMob ? "p-4 space-y-4" : "mx-auto max-w-6xl px-8 py-7 space-y-4"}>
                      <PreviewTarget
                        tokenKey="appDetailsButtonSize"
                        {...sp}
                        as="button"
                        className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-semibold"
                        style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.btnShadow }}
                      >
                        <ArrowLeft size={14} /> Back to applications
                      </PreviewTarget>

                      <div className={`grid gap-6 items-start ${isMob ? "grid-cols-1" : "grid-cols-[340px_minmax(0,1fr)]"}`}>
                        {/* Left Sticky Accent Summary Card (.ad-gpn) */}
                        <aside
                          className="rounded-[22px] p-5 space-y-4"
                          style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.raised }}
                        >
                          <div className="flex items-center gap-3.5">
                            <div
                              className="grid h-12 w-12 shrink-0 place-items-center rounded-full font-extrabold text-sm"
                              style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                            >
                              AT
                            </div>
                            <div className="min-w-0">
                              <PreviewTarget
                                tokenKey="appDetailsSidebarRowSize"
                                {...sp}
                                as="div"
                                className="uppercase tracking-wider font-semibold opacity-85"
                              >
                                Application Details
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="appDetailsSidebarTitleSize"
                                {...sp}
                                as="h2"
                                className="font-extrabold leading-tight"
                              >
                                Austria
                              </PreviewTarget>
                            </div>
                          </div>

                          <div>
                            <PreviewTarget
                              tokenKey="appDetailsButtonSize"
                              {...sp}
                              as="span"
                              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold"
                              style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
                            >
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pv.accent }} />
                              Under Review
                            </PreviewTarget>
                          </div>

                          <div className="divide-y" style={{ borderColor: "rgba(255,255,255,0.2)" }}>
                            {[
                              ["Destination", "Austria"],
                              ["Visa Type", "Social Visit Pass"],
                              ["Application ID", "#1045610"],
                              ["Applied On", "5th Dec 2026"],
                              ["Travel Date", "15th Dec 2026"],
                              ["Payment Status", "Completed"],
                              ["Travellers", "2"],
                            ].map(([k, v]) => (
                              <PreviewTarget
                                key={k}
                                tokenKey="appDetailsSidebarRowSize"
                                {...sp}
                                as="div"
                                className="flex items-center justify-between gap-2 py-2"
                              >
                                <span className="opacity-80">{k}</span>
                                <b className="font-semibold">{v}</b>
                              </PreviewTarget>
                            ))}
                          </div>

                          <div className="pt-1 space-y-2.5">
                            <PreviewTarget tokenKey="appDetailsSidebarRowSize" {...sp} as="div" className="opacity-80">
                              Amount paid
                            </PreviewTarget>
                            <PreviewTarget tokenKey="appDetailsSidebarAmountSize" {...sp} as="div" className="font-extrabold leading-none">
                              ₹24,998
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="appDetailsButtonSize"
                              {...sp}
                              as="button"
                              className="flex w-full h-11 items-center justify-center gap-2 rounded-xl font-semibold"
                              style={{ backgroundColor: pv.buttonText, color: pv.accent, boxShadow: pv.btnShadow }}
                            >
                              <Download size={15} /> Download receipt
                            </PreviewTarget>
                          </div>
                        </aside>

                        {/* Right Column */}
                        <div className="space-y-5">
                          {/* Section 1: Application Progress (5-Step Progress Bar!) */}
                          <section
                            className="rounded-[22px] border p-6 space-y-4"
                            style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                          >
                            <PreviewTarget
                              tokenKey="appDetailsSectionHeadingSize"
                              {...sp}
                              as="h2"
                              className="flex items-center gap-2.5 font-bold"
                              style={{ color: pv.ink }}
                            >
                              <CheckCircle size={20} style={{ color: pv.accent }} />
                              <span>Application progress</span>
                            </PreviewTarget>

                            <ol className={`w-full ${isMob ? "relative grid grid-cols-5 gap-1 items-start" : "flex items-center"}`}>
                              {STEPS_PROGRESS.map((stepLabel, idx) => {
                                const isDone = idx < 3;
                                const isNow = idx === 3;
                                const isBarDone = idx < 3;
                                return (
                                  <li
                                    key={stepLabel}
                                    className={`relative flex items-center gap-2 ${
                                      isMob
                                        ? "flex-col text-center gap-1.5"
                                        : idx < STEPS_PROGRESS.length - 1
                                          ? "flex-1 min-w-0"
                                          : "flex-none"
                                    }`}
                                  >
                                    {isMob && idx < STEPS_PROGRESS.length - 1 && (
                                      <span
                                        className="absolute top-[6px] left-[calc(50%+10px)] w-[calc(100%-16px)] h-[4px] rounded-full"
                                        style={{
                                          backgroundColor: isBarDone ? pv.accent : pv.surfaceBg,
                                          boxShadow: isBarDone ? "none" : pv.inset,
                                        }}
                                      />
                                    )}
                                    <span
                                      className="relative z-10 block h-4 w-4 rounded-full shrink-0"
                                      style={
                                        isDone
                                          ? { backgroundColor: pv.accent, boxShadow: pv.btnShadow }
                                          : isNow
                                            ? { backgroundColor: "#c9791d", boxShadow: "0 0 0 4px rgba(201,121,29,0.2)" }
                                            : { backgroundColor: pv.bg, boxShadow: pv.inset }
                                      }
                                    />
                                    <PreviewTarget
                                      tokenKey="appDetailsProgressLabelSize"
                                      {...sp}
                                      className={isDone || isNow ? "font-semibold" : "font-medium"}
                                      style={{ color: isDone || isNow ? pv.ink : pv.muted }}
                                    >
                                      {stepLabel}
                                    </PreviewTarget>
                                    {!isMob && idx < STEPS_PROGRESS.length - 1 && (
                                      <span
                                        className="flex-1 h-1.5 rounded-full min-w-[12px] mx-1"
                                        style={{
                                          backgroundColor: isBarDone ? pv.accent : pv.surfaceBg,
                                          boxShadow: isBarDone ? "none" : pv.inset,
                                        }}
                                      />
                                    )}
                                  </li>
                                );
                              })}
                            </ol>
                          </section>

                          {/* Section 2: Traveler Details */}
                          <section
                            className="rounded-[22px] border p-6 space-y-4"
                            style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <PreviewTarget
                                tokenKey="appDetailsSectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="flex items-center gap-2.5 font-bold"
                                style={{ color: pv.ink }}
                              >
                                <Users size={20} style={{ color: pv.accent }} />
                                <span>Traveler Details</span>
                              </PreviewTarget>

                              <PreviewTarget
                                tokenKey="appDetailsButtonSize"
                                {...sp}
                                as="span"
                                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.accent, boxShadow: pv.btnShadow }}
                              >
                                2 of 2 passports uploaded
                              </PreviewTarget>
                            </div>

                            <div className="divide-y" style={{ borderColor: pv.line }}>
                              {[
                                { no: 1, name: "Aarav Sharma", chip: "Docs submitted", ok: true, count: "4/4" },
                                { no: 2, name: "Priya Sharma", chip: "Pending Upload Doc", ok: false, count: "1/4" },
                              ].map((tr) => (
                                <div key={tr.no} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                                  <div className="flex items-center gap-3">
                                    <span
                                      className="grid h-8 w-8 place-items-center rounded-full border text-xs font-bold"
                                      style={{ borderColor: pv.line, color: pv.accent, boxShadow: pv.btnShadow }}
                                    >
                                      {tr.no}
                                    </span>
                                    <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="b" className="font-semibold" style={{ color: pv.ink }}>
                                      {tr.name}
                                    </PreviewTarget>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <PreviewTarget
                                      tokenKey="appDetailsButtonSize"
                                      {...sp}
                                      as="span"
                                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold"
                                      style={{
                                        borderColor: pv.line,
                                        color: tr.ok ? pv.accent : "#b8860b",
                                        boxShadow: pv.btnShadow,
                                      }}
                                    >
                                      {tr.chip}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="appDetailsButtonSize"
                                      {...sp}
                                      as="button"
                                      className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-semibold"
                                      style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.btnShadow }}
                                    >
                                      <Upload size={13} />
                                      <span>{tr.ok ? `Docs ready (${tr.count})` : `Upload docs (${tr.count})`}</span>
                                      <ChevronDown size={13} />
                                    </PreviewTarget>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </section>

                          {/* Section 3: Documents & Google Drive */}
                          <section
                            className="rounded-[22px] border p-6 space-y-4"
                            style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <span
                                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                                  style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.inset }}
                                >
                                  <Link2 size={18} />
                                </span>
                                <div>
                                  <PreviewTarget
                                    tokenKey="appDetailsSectionHeadingSize"
                                    {...sp}
                                    as="h2"
                                    className="font-bold leading-tight"
                                    style={{ color: pv.ink }}
                                  >
                                    Documents &amp; Google Drive
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="appDetailsBodyTextSize"
                                    {...sp}
                                    as="p"
                                    className="mt-0.5"
                                    style={{ color: pv.muted }}
                                  >
                                    One shared Drive folder for all 4 travelers.
                                  </PreviewTarget>
                                </div>
                              </div>
                              <PreviewTarget
                                tokenKey="appDetailsButtonSize"
                                {...sp}
                                as="span"
                                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.accent, boxShadow: pv.btnShadow }}
                              >
                                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: pv.accent }} />
                                Link saved
                              </PreviewTarget>
                            </div>

                            {/* Step 1 */}
                            <div className="flex items-start gap-3 pt-1">
                              <span
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold"
                                style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                              >
                                1
                              </span>
                              <div>
                                <PreviewTarget
                                  tokenKey="appDetailsTravelerNameSize"
                                  {...sp}
                                  as="div"
                                  className="font-semibold"
                                  style={{ color: pv.ink }}
                                >
                                  Add these documents to your Drive folder
                                </PreviewTarget>
                                <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="p" style={{ color: pv.muted }}>
                                  Upload the files below for each traveler.
                                </PreviewTarget>
                              </div>
                            </div>

                            {/* Required + Optional Doc Cards */}
                            <div className={`grid gap-4 ${isMob ? "grid-cols-1" : "grid-cols-2"}`}>
                              {/* Required Docs */}
                              <div
                                className="rounded-2xl border-2 p-4 space-y-3"
                                style={{
                                  backgroundColor: `color-mix(in srgb, ${pv.accent} 10%, ${pv.bg})`,
                                  borderColor: pv.accent,
                                  boxShadow: pv.btnShadow,
                                }}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                                    style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                                  >
                                    <ShieldCheck size={16} />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="h3" className="font-bold" style={{ color: pv.accent }}>
                                      Documents Required
                                    </PreviewTarget>
                                    <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="p" style={{ color: pv.accent }}>
                                      These are the country documents required for this application.
                                    </PreviewTarget>
                                  </div>
                                  <span
                                    className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold"
                                    style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                                  >
                                    1
                                  </span>
                                </div>
                                <div className="flex items-start gap-2.5 rounded-2xl border p-3" style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.btnShadow }}>
                                  <FileText size={16} className="mt-0.5 shrink-0" style={{ color: pv.accent }} />
                                  <div>
                                    <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="b" className="block font-semibold" style={{ color: pv.ink }}>
                                      Birth Certificate
                                    </PreviewTarget>
                                    <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="span" className="block mt-0.5" style={{ color: pv.muted }}>
                                      Birth certificate copy for age and identity confirmation.
                                    </PreviewTarget>
                                  </div>
                                </div>
                              </div>

                              {/* Optional Docs */}
                              <div
                                className="rounded-2xl border-2 border-dashed p-4 space-y-3"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.inset }}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                                    style={{ backgroundColor: pv.bg, color: pv.muted, boxShadow: pv.inset }}
                                  >
                                    <PlusCircle size={16} />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="h3" className="font-bold" style={{ color: pv.ink }}>
                                      Optional Documents
                                    </PreviewTarget>
                                    <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="p" style={{ color: pv.muted }}>
                                      You can also attach other documents in the same Drive link.
                                    </PreviewTarget>
                                  </div>
                                  <span
                                    className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold"
                                    style={{ backgroundColor: pv.bg, color: pv.muted, boxShadow: pv.inset }}
                                  >
                                    1
                                  </span>
                                </div>
                                <div className="flex items-start gap-2.5 rounded-2xl border p-3" style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.btnShadow }}>
                                  <Car size={16} className="mt-0.5 shrink-0" style={{ color: pv.muted }} />
                                  <div>
                                    <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="b" className="block font-semibold" style={{ color: pv.ink }}>
                                      Driving License
                                    </PreviewTarget>
                                    <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="span" className="block mt-0.5" style={{ color: pv.muted }}>
                                      Driving license copy when accepted as supporting ID proof.
                                    </PreviewTarget>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Tip Strip */}
                            <div className="flex items-start gap-2.5 rounded-xl p-3.5" style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}>
                              <Info size={16} className="mt-0.5 shrink-0" style={{ color: pv.accent }} />
                              <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="span" style={{ color: pv.muted }}>
                                Tip: name files with the traveler&apos;s name (for example Aarav_Aadhaar.pdf) and set sharing to &ldquo;Anyone with the link can view&rdquo;.
                              </PreviewTarget>
                            </div>

                            {/* Step 2 Paste Box */}
                            <div
                              className="rounded-2xl border p-4 space-y-3"
                              style={{
                                backgroundColor: `color-mix(in srgb, ${pv.accent} 10%, ${pv.bg})`,
                                borderColor: pv.accent,
                                boxShadow: pv.btnShadow,
                              }}
                            >
                              <div className="flex items-start gap-3">
                                <span
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold"
                                  style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                                >
                                  2
                                </span>
                                <div className="flex-1 min-w-0">
                                  <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="div" className="font-semibold" style={{ color: pv.ink }}>
                                    Paste your Google Drive link here
                                  </PreviewTarget>
                                  <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="p" style={{ color: pv.muted }}>
                                    Share the folder as &ldquo;Anyone with the link can view&rdquo;, then paste its link in the box below.
                                  </PreviewTarget>
                                </div>
                                <PreviewTarget
                                  tokenKey="appDetailsButtonSize"
                                  {...sp}
                                  as="span"
                                  className="rounded-full px-3 py-1 font-bold uppercase tracking-wider"
                                  style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                                >
                                  SAVED
                                </PreviewTarget>
                              </div>

                              <div className="flex items-center gap-2.5 rounded-xl border p-3" style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.inset }}>
                                <CheckCircle size={16} className="shrink-0" style={{ color: pv.accent }} />
                                <div className="min-w-0">
                                  <PreviewTarget tokenKey="appDetailsTravelerNameSize" {...sp} as="b" className="block font-semibold" style={{ color: pv.ink }}>
                                    Google Drive link saved
                                  </PreviewTarget>
                                  <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="span" className="font-mono break-all" style={{ color: pv.muted }}>
                                    https://drive.google.com/drive/folders/sample-folder
                                  </PreviewTarget>
                                </div>
                              </div>

                              <div className={`flex gap-2.5 ${isMob ? "flex-col" : "items-center"}`}>
                                <PreviewTarget
                                  tokenKey="appDetailsBodyTextSize"
                                  {...sp}
                                  as="div"
                                  className="flex-1 truncate rounded-xl border px-3.5 py-2.5"
                                  style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                                >
                                  https://drive.google.com/drive/folders/sample-folder
                                </PreviewTarget>
                                <div className="flex gap-2 shrink-0">
                                  <PreviewTarget
                                    tokenKey="appDetailsButtonSize"
                                    {...sp}
                                    as="button"
                                    className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-semibold"
                                    style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.btnShadow }}
                                  >
                                    <Clipboard size={13} /> Paste
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="appDetailsButtonSize"
                                    {...sp}
                                    as="button"
                                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold"
                                    style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                                  >
                                    Update link
                                  </PreviewTarget>
                                </div>
                              </div>
                            </div>
                          </section>

                          {/* Section 4: Further information */}
                          <section
                            className="rounded-[22px] border p-6 space-y-4"
                            style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                          >
                            <PreviewTarget
                              tokenKey="appDetailsSectionHeadingSize"
                              {...sp}
                              as="h2"
                              className="flex items-center gap-2.5 font-bold"
                              style={{ color: pv.ink }}
                            >
                              <MessageSquare size={20} style={{ color: pv.accent }} />
                              <span>Further information</span>
                            </PreviewTarget>

                            <div className="space-y-2.5">
                              <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="label" className="block opacity-80" style={{ color: pv.muted }}>
                                Message for our team (optional)
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="appDetailsBodyTextSize"
                                {...sp}
                                as="div"
                                className="min-h-[84px] rounded-xl border p-3.5"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.muted, boxShadow: pv.inset }}
                              >
                                Special requests, travel context, document explanations
                              </PreviewTarget>
                              <div className="flex items-center justify-between gap-2 pt-1">
                                <PreviewTarget tokenKey="appDetailsBodyTextSize" {...sp} as="span" className="opacity-70" style={{ color: pv.muted }}>
                                  0 / 8000
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="appDetailsButtonSize"
                                  {...sp}
                                  as="button"
                                  className="rounded-xl border px-3.5 py-2 font-semibold"
                                  style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.btnShadow }}
                                >
                                  Save message
                                </PreviewTarget>
                              </div>
                            </div>

                            {/* Saved Notes Card */}
                            <div
                              className="rounded-2xl border p-4 space-y-2.5"
                              style={{
                                backgroundColor: `color-mix(in srgb, ${pv.accent} 7%, ${pv.bg})`,
                                borderColor: `color-mix(in srgb, ${pv.accent} 28%, transparent)`,
                                boxShadow: pv.btnShadow,
                              }}
                            >
                              <div className="flex items-center justify-between gap-2 border-b border-dashed pb-2.5" style={{ borderColor: pv.line }}>
                                <PreviewTarget
                                  tokenKey="appDetailsBodyTextSize"
                                  {...sp}
                                  as="span"
                                  className="inline-flex items-center gap-1.5 font-bold"
                                  style={{ color: pv.accent }}
                                >
                                  <CheckCircle size={14} /> Saved message for our team
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="appDetailsButtonSize"
                                  {...sp}
                                  as="span"
                                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold"
                                  style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.accent, boxShadow: pv.btnShadow }}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: pv.accent }} />
                                  Saved
                                </PreviewTarget>
                              </div>
                              <PreviewTarget
                                tokenKey="appDetailsBodyTextSize"
                                {...sp}
                                as="p"
                                className="rounded-xl border px-3.5 py-2.5"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, color: pv.ink, boxShadow: pv.inset }}
                              >
                                Please prioritize expedited processing for travel on 15th Dec.
                              </PreviewTarget>
                            </div>
                          </section>
                        </div>
                      </div>
                    </div>
                  )}

                  {mode === "footer" && (
                    <div className={isMob ? "p-4" : "p-8"} style={{ backgroundColor: pv.surfaceBg }}>
                      <div
                        className={`grid gap-6 ${
                          isMob ? "grid-cols-1" : "grid-cols-[1.7fr_repeat(3,minmax(0,1fr))]"
                        }`}
                      >
                        <div className="space-y-3">
                          <img
                            src={
                              String(settingsForm?.footerLogo || "").trim() ||
                              siteLogoSrc
                            }
                            alt="Visa & Voyage Footer Logo"
                            style={{
                              height: `${Number(settingsForm?.footerLogoHeight ?? 52)}px`,
                            }}
                            className="w-auto object-contain object-left"
                            onError={(e) => {
                              if (!e.currentTarget.src.endsWith("/images/visa-voyage-logo.webp")) {
                                e.currentTarget.src = "/images/visa-voyage-logo.webp";
                              }
                            }}
                          />
                          <PreviewTarget
                            tokenKey="footerDescriptionSize"
                            {...sp}
                            as="p"
                            className="max-w-[34ch] leading-relaxed"
                            style={{ color: pv.muted }}
                          >
                            {String(settingsForm?.footerDescription || "").trim() ||
                              "Your trusted partner for seamless visa applications worldwide."}
                          </PreviewTarget>
                          <div className="flex items-center gap-2 pt-1">
                            {[Mail, Phone].map((IconComp, idx) => (
                              <span
                                key={idx}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border"
                                style={{
                                  backgroundColor: pv.bg,
                                  borderColor: pv.line,
                                  color: pv.accent,
                                  boxShadow: pv.btnShadow,
                                }}
                              >
                                <IconComp size={14} />
                              </span>
                            ))}
                          </div>
                        </div>

                        {[
                          { heading: "Company", links: ["About Us", "Blog", "Careers"] },
                          { heading: "Support", links: ["Contact Us", "Help Center", "FAQs"] },
                          { heading: "Legal", links: ["Privacy Policy", "Terms & Conditions", "Refund Policy"] },
                        ].map((col) => (
                          <div key={col.heading}>
                            <PreviewTarget
                              tokenKey="footerColumnHeadingSize"
                              {...sp}
                              as="h4"
                              className="font-bold mb-3"
                              style={{ color: pv.ink }}
                            >
                              {col.heading}
                            </PreviewTarget>
                            <ul className="space-y-2">
                              {col.links.map((label) => (
                                <li key={label}>
                                  <PreviewTarget
                                    tokenKey="footerLinkSize"
                                    {...sp}
                                    as="span"
                                    className="inline-block"
                                    style={{ color: pv.muted }}
                                  >
                                    {label}
                                  </PreviewTarget>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>

                      <div
                        className="mt-7 pt-5 border-t flex flex-wrap items-center justify-between gap-3"
                        style={{ borderColor: pv.line }}
                      >
                        <PreviewTarget
                          tokenKey="footerBottomSize"
                          {...sp}
                          as="span"
                          style={{ color: pv.muted }}
                        >
                          {String(settingsForm?.footerCopyrightText || "").trim() ||
                            "© 2026 Visa & Voyage. All Rights Reserved."}
                        </PreviewTarget>
                        <div className="flex flex-wrap items-center gap-3">
                          {["SSL Secured", "Data Protected"].map((badge) => (
                            <PreviewTarget
                              key={badge}
                              tokenKey="footerBottomSize"
                              {...sp}
                              as="span"
                              className="inline-flex items-center gap-1.5 font-medium"
                              style={{ color: pv.ink }}
                            >
                              <ShieldCheck size={14} style={{ color: pv.accent }} />
                              {badge}
                            </PreviewTarget>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
