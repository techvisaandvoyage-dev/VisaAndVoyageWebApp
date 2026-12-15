import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  FileCheck,
  FileText,
  Info,
  Landmark,
  Laptop,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  MousePointerClick,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Smartphone as MobileIcon,
  Tag,
  Type,
  UploadCloud,
  Users,
  X,
  Zap,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import {
  COUNTRY_CARDS_TOKENS,
  DEFAULT_FRONTEND_TYPOGRAPHY,
  HERO_TOKENS,
  INFO_PAGE_TOKENS,
  PAYMENT_SUMMARY_TOKENS,
  START_APP_TOKENS,
  computeMobilePreviewPx,
  sanitizeFrontendTypographyState,
} from "../../constants/typographyConfig";
import { PreviewTarget, TokenControlCard, buildPreviewPalette } from "./TypographyControlsShared";

const MODE_META = {
  hero: {
    heading: "Hero — Font Size & Preview",
    subtitle: "Control Landing Page Hero searchbar placeholder/input size and the 4 feature strip cards.",
    controlsLabel: "Hero Controls",
    previewTitle: "Live Preview — / (Landing Hero)",
    url: "https://visavo.in/",
    resetLabel: "Reset Hero Defaults",
    saveToast: "Hero font sizes saved.",
    tokens: HERO_TOKENS,
  },
  cards: {
    heading: "Country Cards — Font Size & Preview",
    subtitle: "Control ONLY Landing Page country cards (name, visa stats, hover docs overlay & Load More button).",
    controlsLabel: "Country Card Controls",
    previewTitle: "Live Preview — /#destinations (Country Cards)",
    url: "https://visavo.in/#destinations",
    resetLabel: "Reset Card Defaults",
    saveToast: "Country Card font sizes saved.",
    tokens: COUNTRY_CARDS_TOKENS,
  },
  "info-page": {
    heading: "Visa Information Page — Font Size & Preview",
    subtitle: "Independent font size control for /country/:slug sticky tabs, hero banner, info grid, FAQs & fee calculator.",
    controlsLabel: "Info Page Controls",
    previewTitle: "Live Preview — /country/france (Visa Information)",
    url: "https://visavo.in/country/france",
    resetLabel: "Reset Info Page Defaults",
    saveToast: "Visa Information Page font sizes saved.",
    tokens: INFO_PAGE_TOKENS,
  },
  "start-app": {
    heading: "Start Application Page — Font Size & Preview",
    subtitle: "Independent font size control for /apply travel dates, traveler inputs, document uploads & sidebar summary.",
    controlsLabel: "Start App Controls",
    previewTitle: "Live Preview — /apply/france (Start Application)",
    url: "https://visavo.in/apply/france",
    resetLabel: "Reset Start App Defaults",
    saveToast: "Start Application Page font sizes saved.",
    tokens: START_APP_TOKENS,
  },
  "payment-summary": {
    heading: "Payment Summary Page — Font Size & Preview",
    subtitle: "Independent font size control for checkout Travel Details, Billing Breakdown, Coupon Box & Pay CTA.",
    controlsLabel: "Payment Summary Controls",
    previewTitle: "Live Preview — /payment-summary (Checkout)",
    url: "https://visavo.in/payment-summary",
    resetLabel: "Reset Summary Defaults",
    saveToast: "Payment Summary Page font sizes saved.",
    tokens: PAYMENT_SUMMARY_TOKENS,
  },
};

const SAMPLE_CARDS = [
  {
    name: "FRANCE",
    visaType: "Tourist Visa",
    validity: "30 Days",
    fee: "₹7,499",
    flag: "🇫🇷",
    bg: "linear-gradient(155deg,#1d3557 0%,#2b4c7e 45%,#0f1c30 100%)",
    docs: ["Passport", "Passport Photo"],
  },
  {
    name: "UNITED STATES",
    visaType: "B1/B2 Visa",
    validity: "10 Years",
    fee: "₹18,210",
    flag: "🇺🇸",
    bg: "linear-gradient(155deg,#5a3e36 0%,#8d5b4c 48%,#2b1d19 100%)",
    docs: ["Passport", "DS-160 Form"],
  },
  {
    name: "JAPAN",
    visaType: "Tourist Visa",
    validity: "90 Days",
    fee: "₹3,450",
    flag: "🇯🇵",
    bg: "linear-gradient(155deg,#354f52 0%,#52796f 48%,#1b2d30 100%)",
    docs: ["Passport", "Bank Statement"],
  },
  {
    name: "UNITED ARAB EMIRATES",
    visaType: "e-Visa",
    validity: "60 Days",
    fee: "₹6,850",
    flag: "🇦🇪",
    bg: "linear-gradient(155deg,#6b5b3e 0%,#9e8253 45%,#2e2517 100%)",
    docs: ["Passport", "Photo Copy"],
  },
];

const HERO_ICONS = {
  Zap,
  ShieldCheck,
  FileText,
  Lock,
};

const DEFAULT_HIGHLIGHTS = [
  { icon: "Zap", title: "Fast Processing", body: "Quick application flow and updates" },
  { icon: "ShieldCheck", title: "Trusted Guidance", body: "Accurate help for every step" },
  { icon: "FileText", title: "All-in-One Platform", body: "Search, apply, track, and upload" },
  { icon: "Lock", title: "Secure & Private", body: "Your documents stay protected" },
];

export default function BodyTypographyStudio({
  mode = "hero",
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
}) {
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [zoomMode, setZoomMode] = useState("fit");
  const [inspectedKey, setInspectedKey] = useState(null);
  const [cardPreviewHover, setCardPreviewHover] = useState(false);
  const controlRefs = useRef({});
  const controlsScrollRef = useRef(null);
  const viewportWrapRef = useRef(null);
  const canvasInnerRef = useRef(null);
  const [viewportWidth, setViewportWidth] = useState(760);
  const [canvasHeight, setCanvasHeight] = useState(640);

  const meta = MODE_META[mode] || MODE_META.hero;
  const activeTokens = meta.tokens;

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
  }, [mode, previewDevice, zoomMode, typo, cardPreviewHover]);

  const modifiedCount = useMemo(
    () =>
      activeTokens.filter(
        (t) => Number(typo[t.key] ?? DEFAULT_FRONTEND_TYPOGRAPHY[t.key]) !== DEFAULT_FRONTEND_TYPOGRAPHY[t.key]
      ).length,
    [activeTokens, typo]
  );

  const isSaving = savingSettingsKey === "frontend-typography";
  const siteLogoSrc = settingsForm.footerLogo || "/images/visa-voyage-logo.webp";

  const heroHighlightsList = useMemo(() => {
    const saved = Array.isArray(settingsForm.landingHeroHighlights) ? settingsForm.landingHeroHighlights : [];
    return DEFAULT_HIGHLIGHTS.map((fb, idx) => ({
      icon: saved[idx]?.icon || fb.icon,
      title: String(saved[idx]?.title || "").trim() || fb.title,
      body: String(saved[idx]?.body || "").trim() || fb.body,
    }));
  }, [settingsForm.landingHeroHighlights]);

  const heroPlaceholder = String(settingsForm.heroSearchPlaceholder || "").trim() || "Search country";
  const paySummaryCfg = settingsForm.paymentSummaryPageConfig || {};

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
          <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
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
              {mode === "cards" && !isMob && (
                <button
                  type="button"
                  onClick={() => setCardPreviewHover((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    cardPreviewHover
                      ? "border-[#2563eb] bg-[#eff4ff] text-[#2563eb]"
                      : "border-border bg-surface-2 text-text-secondary hover:border-[#2563eb]/40"
                  }`}
                >
                  <Eye size={12} />
                  <span>{cardPreviewHover ? "Hover Docs: ON" : "Inspect Hover Docs"}</span>
                </button>
              )}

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
                  {/* Storefront Header Bar */}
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

                    <div className="flex items-center gap-2.5 shrink-0">
                      {!isMob && (
                        <>
                          <span
                            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 font-semibold text-xs"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <BookOpen size={14} /> Blog
                          </span>
                          <span
                            className="inline-flex h-10 items-center rounded-[12px] px-4 font-semibold text-xs"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            Log in
                          </span>
                        </>
                      )}
                      {isMob && (
                        <span
                          className="inline-flex h-8 items-center rounded-[10px] px-3 font-semibold text-xs"
                          style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                        >
                          Menu
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ========================================================
                      1. HERO PREVIEW
                     ======================================================== */}
                  {mode === "hero" && (
                    <div className={isMob ? "px-4 py-7 space-y-6" : "px-10 py-10 space-y-9"}>
                      {/* Hero Search Box */}
                      <div className="mx-auto max-w-[680px]">
                        <div
                          className="flex items-center justify-between rounded-full border px-5 py-2.5"
                          style={{
                            backgroundColor: pv.bg,
                            borderColor: pv.line,
                            boxShadow: pv.inset,
                          }}
                        >
                          <PreviewTarget
                            tokenKey="heroSearchInputSize"
                            {...sp}
                            className="font-medium truncate flex-1"
                            style={{ color: pv.muted }}
                          >
                            {heroPlaceholder}
                          </PreviewTarget>
                          <span
                            className={`grid shrink-0 place-items-center rounded-full ${isMob ? "h-9 w-9" : "h-11 w-11"}`}
                            style={{
                              backgroundColor: pv.accent,
                              color: pv.buttonText,
                              boxShadow: pv.btnShadow,
                            }}
                          >
                            <Search size={isMob ? 17 : 20} />
                          </span>
                        </div>
                      </div>

                      {/* 4-Column Feature Strip */}
                      <div className="mx-auto max-w-[980px]">
                        <div
                          className={`grid rounded-[26px] border ${
                            isMob ? "grid-cols-1 gap-4 p-5" : "grid-cols-4 gap-5 px-7 py-6"
                          }`}
                          style={{
                            backgroundColor: pv.bg,
                            borderColor: pv.line,
                            boxShadow: pv.raised,
                          }}
                        >
                          {heroHighlightsList.map((item, idx) => {
                            const IconComp = HERO_ICONS[item.icon] || Zap;
                            return (
                              <div key={idx} className="flex items-start gap-3">
                                <IconComp size={22} style={{ color: pv.accent }} className="shrink-0 mt-0.5" />
                                <div className="min-w-0 flex flex-col gap-0.5">
                                  <PreviewTarget
                                    tokenKey="highlightTitleSize"
                                    {...sp}
                                    as="b"
                                    className="font-extrabold leading-snug"
                                    style={{ color: pv.ink }}
                                  >
                                    {item.title}
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="highlightBodySize"
                                    {...sp}
                                    className="leading-snug"
                                    style={{ color: `color-mix(in srgb, ${pv.muted} 70%, ${pv.ink})` }}
                                  >
                                    {item.body}
                                  </PreviewTarget>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ========================================================
                      2. COUNTRY CARDS PREVIEW ONLY
                     ======================================================== */}
                  {mode === "cards" && (
                    <div className={isMob ? "px-4 py-6 space-y-6" : "px-8 py-8 space-y-9"}>
                      <div
                        className={`grid mx-auto ${
                          isMob ? "grid-cols-1 gap-4 max-w-[320px]" : "grid-cols-4 gap-5 max-w-[1040px]"
                        }`}
                      >
                        {SAMPLE_CARDS.slice(0, isMob ? 2 : 4).map((card, idx) => {
                          const showHoverCard = !isMob && (cardPreviewHover || idx === 0 && inspectedKey === "countryCardHoverDocSize");
                          return (
                            <article
                              key={card.name}
                              className="relative rounded-[24px] overflow-hidden flex flex-col justify-between p-4 text-white transition-all"
                              style={{
                                height: isMob ? "320px" : "380px",
                                background: card.bg,
                                boxShadow: pv.raised,
                              }}
                            >
                              {/* Flag */}
                              <div className="flex items-center justify-between">
                                <span
                                  className="grid h-10 w-10 place-items-center rounded-full bg-white text-xl shadow-md"
                                  aria-hidden="true"
                                >
                                  {card.flag}
                                </span>
                                {showHoverCard && (
                                  <span className="rounded-full bg-white/18 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider">
                                    Hover State
                                  </span>
                                )}
                              </div>

                              {/* Bottom Title + Stats Strip (+ Hover Docs if inspected/toggled) */}
                              <div>
                                <PreviewTarget
                                  tokenKey="countryCardTitleSize"
                                  {...sp}
                                  as="h3"
                                  className="block font-extrabold uppercase text-center tracking-wide mb-3 text-white leading-[1.1]"
                                >
                                  {card.name}
                                </PreviewTarget>

                                <div
                                  className="grid grid-cols-3 gap-1.5 text-center rounded-[14px] p-2.5"
                                  style={{ backgroundColor: "rgba(0,0,0,0.34)" }}
                                >
                                  <div>
                                    <PreviewTarget
                                      tokenKey="countryCardStatLabelSize"
                                      {...sp}
                                      as="small"
                                      className="block font-bold uppercase tracking-wider opacity-85 text-white"
                                    >
                                      Visa type
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countryCardStatValueSize"
                                      {...sp}
                                      as="b"
                                      className="block font-semibold text-white truncate"
                                    >
                                      {card.visaType}
                                    </PreviewTarget>
                                  </div>
                                  <div>
                                    <PreviewTarget
                                      tokenKey="countryCardStatLabelSize"
                                      {...sp}
                                      as="small"
                                      className="block font-bold uppercase tracking-wider opacity-85 text-white"
                                    >
                                      Validity
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countryCardStatValueSize"
                                      {...sp}
                                      as="b"
                                      className="block font-semibold text-white truncate"
                                    >
                                      {card.validity}
                                    </PreviewTarget>
                                  </div>
                                  <div>
                                    <PreviewTarget
                                      tokenKey="countryCardStatLabelSize"
                                      {...sp}
                                      as="small"
                                      className="block font-bold uppercase tracking-wider opacity-85 text-white"
                                    >
                                      Total fee
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countryCardStatValueSize"
                                      {...sp}
                                      as="b"
                                      className="block font-semibold text-white truncate"
                                    >
                                      {card.fee}
                                    </PreviewTarget>
                                  </div>
                                </div>

                                {showHoverCard && (
                                  <div className="mt-2.5 pt-2.5 border-t border-white/20 space-y-1.5">
                                    <PreviewTarget
                                      tokenKey="countryCardHoverDocSize"
                                      {...sp}
                                      as="small"
                                      className="block uppercase font-bold tracking-wider text-white/75"
                                    >
                                      Documents required
                                    </PreviewTarget>
                                    {card.docs.map((docName) => (
                                      <PreviewTarget
                                        key={docName}
                                        tokenKey="countryCardHoverDocSize"
                                        {...sp}
                                        as="div"
                                        className="flex items-center gap-1.5 font-semibold text-white"
                                      >
                                        <Check size={12} className="text-emerald-300 shrink-0" />
                                        <span>{docName}</span>
                                      </PreviewTarget>
                                    ))}
                                    <div className="flex items-center justify-between pt-2 mt-1 border-t border-white/20">
                                      <PreviewTarget
                                        tokenKey="countryCardHoverDocSize"
                                        {...sp}
                                        className="uppercase font-bold text-white/75"
                                      >
                                        Instant app
                                      </PreviewTarget>
                                      <PreviewTarget
                                        tokenKey="countryCardHoverDocSize"
                                        {...sp}
                                        className="inline-flex items-center gap-1 uppercase font-bold text-emerald-200"
                                      >
                                        Apply now <ArrowRight size={12} />
                                      </PreviewTarget>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      {/* Load More Button */}
                      <div className="text-center pt-1">
                        <PreviewTarget
                          tokenKey="countryCardsMoreBtnSize"
                          {...sp}
                          as="span"
                          className="inline-flex items-center justify-center rounded-[14px] px-7 py-3.5 font-bold"
                          style={{
                            backgroundColor: pv.bg,
                            color: pv.ink,
                            boxShadow: pv.raised,
                          }}
                        >
                          Show More Destinations
                        </PreviewTarget>
                      </div>
                    </div>
                  )}

                  {/* ========================================================
                      3. VISA INFORMATION PAGE PREVIEW
                     ======================================================== */}
                  {mode === "info-page" && (
                    <div>
                      {/* Sticky Tabs Bar */}
                      <div
                        className="border-b px-5 py-2.5 flex items-center gap-2 overflow-x-auto"
                        style={{ backgroundColor: pv.surfaceBg, borderColor: pv.line }}
                      >
                        {["Info", "How it works", "Why book now?", "Documents Required", "What's included", "FAQs"].map(
                          (tabLabel, idx) => (
                            <PreviewTarget
                              key={tabLabel}
                              tokenKey="countryTabSize"
                              {...sp}
                              as="span"
                              className="shrink-0 rounded-[14px] px-4 py-2 font-semibold"
                              style={{
                                backgroundColor: idx === 0 ? pv.bg : "transparent",
                                color: idx === 0 ? pv.accent : pv.muted,
                                boxShadow: idx === 0 ? pv.inset : "none",
                              }}
                            >
                              {tabLabel}
                            </PreviewTarget>
                          )
                        )}
                      </div>

                      <div className={isMob ? "px-4 py-5 space-y-5" : "px-8 py-7"}>
                        {/* Back Button */}
                        <div className="mb-4">
                          <PreviewTarget
                            tokenKey="countryTabSize"
                            {...sp}
                            as="span"
                            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <ArrowLeft size={14} /> Back
                          </PreviewTarget>
                        </div>

                        <div className={isMob ? "space-y-5" : "grid grid-cols-12 gap-8 items-start"}>
                          {/* Left Main Info Content */}
                          <div className={isMob ? "space-y-5" : "col-span-8 space-y-5"}>
                            {/* Colored Country Hero */}
                            <header
                              className="rounded-[24px] p-7 text-white flex flex-col justify-between gap-5"
                              style={{ backgroundColor: pv.accent, boxShadow: pv.raised }}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-3xl shadow-md">
                                  🇫🇷
                                </span>
                                <PreviewTarget
                                  tokenKey="countryHeroChipSize"
                                  {...sp}
                                  as="span"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-bold"
                                  style={{ color: pv.accent }}
                                >
                                  <BadgeCheck size={14} /> 100% online process
                                </PreviewTarget>
                              </div>

                              <PreviewTarget
                                tokenKey="countryHeroTitleSize"
                                {...sp}
                                as="h1"
                                className="font-extrabold tracking-tight text-white leading-[1.06]"
                              >
                                France Visa
                              </PreviewTarget>

                              <dl className="grid grid-cols-3 gap-3">
                                {[
                                  { dt: "Type", dd: "Tourist Visa" },
                                  { dt: "Validity", dd: "30 Days" },
                                  { dt: "Processing", dd: "5-7 Working Days" },
                                ].map((f) => (
                                  <div key={f.dt}>
                                    <PreviewTarget
                                      tokenKey="countryHeroMetaLabelSize"
                                      {...sp}
                                      as="dt"
                                      className="uppercase tracking-wider text-white/75"
                                    >
                                      {f.dt}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countryHeroMetaValueSize"
                                      {...sp}
                                      as="dd"
                                      className="font-semibold text-white mt-0.5 block"
                                    >
                                      {f.dd}
                                    </PreviewTarget>
                                  </div>
                                ))}
                              </dl>
                            </header>

                            {/* 1. Visa Information */}
                            <section
                              className="rounded-[24px] p-6"
                              style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                            >
                              <PreviewTarget
                                tokenKey="countrySectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="block font-extrabold mb-4"
                                style={{ color: pv.ink }}
                              >
                                Visa information
                              </PreviewTarget>
                              <div className={`grid gap-3 ${isMob ? "grid-cols-1" : "grid-cols-3"}`}>
                                {[
                                  { k: "Length of Stay", v: "30 Days", d: "Up to 30 days per trip" },
                                  { k: "Validity", v: "90 Days", d: "Valid from issue date" },
                                  { k: "Entry", v: "Double Entry", d: "Multiple border crossings" },
                                ].map((card) => (
                                  <article
                                    key={card.k}
                                    className="rounded-[18px] p-4"
                                    style={{ boxShadow: pv.inset }}
                                  >
                                    <CalendarDays size={18} style={{ color: pv.accent }} />
                                    <PreviewTarget
                                      tokenKey="countrySectionBodySize"
                                      {...sp}
                                      as="small"
                                      className="block font-bold mt-2.5"
                                      style={{ color: pv.muted }}
                                    >
                                      {card.k}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countryCardItemTitleSize"
                                      {...sp}
                                      as="b"
                                      className="block font-extrabold mt-0.5"
                                      style={{ color: pv.ink }}
                                    >
                                      {card.v}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countrySectionBodySize"
                                      {...sp}
                                      as="p"
                                      className="mt-1"
                                      style={{ color: pv.muted }}
                                    >
                                      {card.d}
                                    </PreviewTarget>
                                  </article>
                                ))}
                              </div>
                            </section>

                            {/* 2. How it works */}
                            <section
                              className="rounded-[24px] p-6"
                              style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                            >
                              <PreviewTarget
                                tokenKey="countrySectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="block font-extrabold mb-4"
                                style={{ color: pv.ink }}
                              >
                                How it works
                              </PreviewTarget>
                              <div className="space-y-3.5">
                                {[
                                  { n: "1", t: "Upload basic documents", p: "Share passport & photo securely online in under 3 minutes." },
                                  { n: "2", t: "Specialist verification", p: "Our visa experts verify every document to eliminate rejection risk." },
                                ].map((step) => (
                                  <div key={step.n} className="flex items-start gap-3.5">
                                    <span
                                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full font-extrabold text-sm"
                                      style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                                    >
                                      {step.n}
                                    </span>
                                    <div>
                                      <PreviewTarget
                                        tokenKey="countryCardItemTitleSize"
                                        {...sp}
                                        as="b"
                                        className="block font-bold"
                                        style={{ color: pv.ink }}
                                      >
                                        {step.t}
                                      </PreviewTarget>
                                      <PreviewTarget
                                        tokenKey="countrySectionBodySize"
                                        {...sp}
                                        as="p"
                                        style={{ color: pv.muted }}
                                      >
                                        {step.p}
                                      </PreviewTarget>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </section>

                            {/* 3. Documents Required + FAQ */}
                            <section
                              className="rounded-[24px] p-6 space-y-4"
                              style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                            >
                              <div className="flex items-center justify-between">
                                <PreviewTarget
                                  tokenKey="countrySectionHeadingSize"
                                  {...sp}
                                  as="h2"
                                  className="font-extrabold"
                                  style={{ color: pv.ink }}
                                >
                                  Documents Required
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="countrySectionBodySize"
                                  scaleMultiplier={0.87}
                                  {...sp}
                                  className="font-bold"
                                  style={{ color: pv.accent }}
                                >
                                  2 documents required
                                </PreviewTarget>
                              </div>
                              <div className={`grid gap-3 ${isMob ? "grid-cols-1" : "grid-cols-2"}`}>
                                {[
                                  { t: "Original Passport", d: "Valid for at least 6 months beyond travel dates." },
                                  { t: "Recent Color Photograph", d: "White background matte photo matching Schengen specs." },
                                ].map((doc) => (
                                  <div
                                    key={doc.t}
                                    className="flex items-start gap-3 rounded-[18px] p-4"
                                    style={{ boxShadow: pv.inset }}
                                  >
                                    <FileCheck size={18} style={{ color: pv.accent }} className="shrink-0 mt-0.5" />
                                    <div>
                                      <PreviewTarget
                                        tokenKey="countryCardItemTitleSize"
                                        {...sp}
                                        as="b"
                                        className="block font-bold"
                                        style={{ color: pv.ink }}
                                      >
                                        {doc.t}
                                      </PreviewTarget>
                                      <PreviewTarget
                                        tokenKey="countrySectionBodySize"
                                        {...sp}
                                        as="p"
                                        className="mt-0.5"
                                        style={{ color: pv.muted }}
                                      >
                                        {doc.d}
                                      </PreviewTarget>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </section>

                            {/* 4. FAQs */}
                            <section
                              className="rounded-[24px] p-6"
                              style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                            >
                              <PreviewTarget
                                tokenKey="countrySectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="block font-extrabold mb-3"
                                style={{ color: pv.ink }}
                              >
                                FAQs
                              </PreviewTarget>
                              <div className="border-b py-3" style={{ borderColor: pv.line }}>
                                <div className="flex items-center justify-between gap-2">
                                  <PreviewTarget
                                    tokenKey="countryCardItemTitleSize"
                                    {...sp}
                                    as="span"
                                    className="font-bold"
                                    style={{ color: pv.ink }}
                                  >
                                    How early should I apply before my flight?
                                  </PreviewTarget>
                                  <ChevronDown size={16} style={{ color: pv.muted }} />
                                </div>
                                <PreviewTarget
                                  tokenKey="countrySectionBodySize"
                                  {...sp}
                                  as="p"
                                  className="mt-1.5"
                                  style={{ color: pv.muted }}
                                >
                                  We recommend applying at least 2–3 weeks before your scheduled departure date.
                                </PreviewTarget>
                              </div>
                            </section>
                          </div>

                          {/* Right Sticky Fee Calculator */}
                          <aside className={isMob ? "" : "col-span-4"}>
                            <div
                              className="rounded-[24px] p-6 space-y-4"
                              style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                            >
                              <PreviewTarget
                                tokenKey="countryPriceCardTitleSize"
                                {...sp}
                                as="h2"
                                className="block font-extrabold"
                                style={{ color: pv.ink }}
                              >
                                Apply for France
                              </PreviewTarget>

                              <div
                                className="flex items-center justify-between rounded-[14px] px-3.5 py-2"
                                style={{ boxShadow: pv.inset }}
                              >
                                <PreviewTarget
                                  tokenKey="countryPriceLineSize"
                                  {...sp}
                                  className="inline-flex items-center gap-1.5 font-semibold"
                                  style={{ color: pv.ink }}
                                >
                                  <Users size={15} /> Travellers
                                </PreviewTarget>
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className="grid h-7 w-7 place-items-center rounded-full"
                                    style={{ backgroundColor: pv.bg, boxShadow: pv.btnShadow }}
                                  >
                                    <Minus size={13} />
                                  </span>
                                  <PreviewTarget
                                    tokenKey="countryPriceLineSize"
                                    {...sp}
                                    as="b"
                                    className="font-bold"
                                  >
                                    2
                                  </PreviewTarget>
                                  <span
                                    className="grid h-7 w-7 place-items-center rounded-full"
                                    style={{ backgroundColor: pv.bg, boxShadow: pv.btnShadow }}
                                  >
                                    <Plus size={13} />
                                  </span>
                                </div>
                              </div>

                              <div
                                className="rounded-[14px] p-4 text-center"
                                style={{ boxShadow: pv.inset }}
                              >
                                <PreviewTarget
                                  tokenKey="countryPriceLineSize"
                                  {...sp}
                                  as="small"
                                  className="block uppercase tracking-wider"
                                  style={{ color: pv.muted }}
                                >
                                  To be paid now
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="countryPriceTotalSize"
                                  {...sp}
                                  as="strong"
                                  className="block font-extrabold mt-1"
                                  style={{ color: pv.ink }}
                                >
                                  ₹17,998
                                </PreviewTarget>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <PreviewTarget tokenKey="countryPriceLineSize" {...sp} style={{ color: pv.muted }}>
                                    Government fee
                                  </PreviewTarget>
                                  <PreviewTarget tokenKey="countryPriceLineSize" {...sp} as="b" style={{ color: pv.ink }}>
                                    ₹14,400
                                  </PreviewTarget>
                                </div>
                                <div className="flex items-center justify-between">
                                  <PreviewTarget tokenKey="countryPriceLineSize" {...sp} style={{ color: pv.muted }}>
                                    Our fee
                                  </PreviewTarget>
                                  <PreviewTarget tokenKey="countryPriceLineSize" {...sp} as="b" style={{ color: pv.ink }}>
                                    ₹3,598
                                  </PreviewTarget>
                                </div>
                              </div>

                              <PreviewTarget
                                tokenKey="primaryButtonSize"
                                {...sp}
                                as="div"
                                className="w-full rounded-[14px] py-3.5 text-center font-extrabold"
                                style={{
                                  backgroundColor: pv.accent,
                                  color: pv.buttonText,
                                  boxShadow: pv.btnShadow,
                                }}
                              >
                                Start your application
                              </PreviewTarget>
                            </div>
                          </aside>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ========================================================
                      4. START APPLICATION PAGE PREVIEW
                     ======================================================== */}
                  {mode === "start-app" && (
                    <div className={isMob ? "px-4 py-5 space-y-5" : "px-8 py-7"}>
                      <div className={isMob ? "space-y-5" : "grid grid-cols-12 gap-7 items-start"}>
                        {/* Left Column */}
                        <div className={isMob ? "space-y-4" : "col-span-8 space-y-5"}>
                          <PreviewTarget
                            tokenKey="appButtonSize"
                            {...sp}
                            as="span"
                            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <ArrowLeft size={14} /> Back
                          </PreviewTarget>

                          <header className="space-y-1.5">
                            <PreviewTarget
                              tokenKey="appFormLabelSize"
                              {...sp}
                              as="span"
                              className="inline-block rounded-full px-3 py-1 font-bold uppercase tracking-wider"
                              style={{ backgroundColor: pv.surfaceBg, color: pv.accent }}
                            >
                              Step 1 of 2 · Fast e-Visa Flow
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="appPageTitleSize"
                              {...sp}
                              as="h1"
                              className="block font-extrabold tracking-tight leading-tight"
                              style={{ color: pv.ink }}
                            >
                              Start your application
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="appPageTitleSize"
                              scaleMultiplier={0.44}
                              {...sp}
                              as="p"
                              style={{ color: pv.muted }}
                            >
                              Fill travel details below to continue with your France visa process.
                            </PreviewTarget>
                          </header>

                          {/* Top Row: Visa Type + Select Travel Date */}
                          <div className={`grid gap-4 ${isMob ? "grid-cols-1" : "grid-cols-2"}`}>
                            <div className="rounded-[20px] p-5 space-y-3" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                              <PreviewTarget
                                tokenKey="appSectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="flex items-center gap-2 font-bold"
                                style={{ color: pv.ink }}
                              >
                                <FileText size={16} style={{ color: pv.accent }} /> Which visa do you need?
                              </PreviewTarget>
                              <div>
                                <PreviewTarget
                                  tokenKey="appFormLabelSize"
                                  {...sp}
                                  as="label"
                                  className="block font-bold uppercase tracking-wider mb-1.5"
                                  style={{ color: pv.muted }}
                                >
                                  Type of Visa
                                </PreviewTarget>
                                <div
                                  className="flex items-center justify-between rounded-xl px-3.5 py-2.5"
                                  style={{ boxShadow: pv.inset }}
                                >
                                  <PreviewTarget
                                    tokenKey="appFormInputSize"
                                    {...sp}
                                    className="font-semibold"
                                    style={{ color: pv.ink }}
                                  >
                                    Tourist e-Visa (Single Entry)
                                  </PreviewTarget>
                                  <ChevronDown size={15} style={{ color: pv.muted }} />
                                </div>
                              </div>
                            </div>

                            <div className="rounded-[20px] p-5 space-y-3" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                              <PreviewTarget
                                tokenKey="appSectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="flex items-center gap-2 font-bold"
                                style={{ color: pv.ink }}
                              >
                                <CalendarDays size={16} style={{ color: pv.accent }} /> Select Travel Date
                              </PreviewTarget>
                              <div className="grid grid-cols-2 gap-2.5">
                                {[
                                  { lbl: "DEPARTURE", val: "15 Dec 2026" },
                                  { lbl: "RETURN", val: "28 Dec 2026" },
                                ].map((pill) => (
                                  <div key={pill.lbl} className="rounded-xl px-3 py-2" style={{ boxShadow: pv.inset }}>
                                    <PreviewTarget
                                      tokenKey="appFormLabelSize"
                                      {...sp}
                                      as="label"
                                      className="block font-bold uppercase tracking-wider"
                                      style={{ color: pv.muted }}
                                    >
                                      {pill.lbl}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="appFormInputSize"
                                      {...sp}
                                      className="font-semibold block mt-0.5"
                                      style={{ color: pv.ink }}
                                    >
                                      {pill.val}
                                    </PreviewTarget>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Who is travelling? */}
                          <div className="rounded-[20px] p-5 space-y-4" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <PreviewTarget
                              tokenKey="appSectionHeadingSize"
                              {...sp}
                              as="h2"
                              className="flex items-center gap-2 font-bold"
                              style={{ color: pv.ink }}
                            >
                              <Users size={16} style={{ color: pv.accent }} /> Who is travelling?
                            </PreviewTarget>

                            <div className="rounded-2xl p-4 space-y-3" style={{ boxShadow: pv.inset }}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <PreviewTarget
                                  tokenKey="appFormInputSize"
                                  {...sp}
                                  className="font-bold"
                                  style={{ color: pv.ink }}
                                >
                                  Aarav Sharma
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="appButtonSize"
                                  {...sp}
                                  as="span"
                                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold"
                                  style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
                                >
                                  <UploadCloud size={14} /> Upload docs (1/2)
                                </PreviewTarget>
                              </div>
                              <div>
                                <PreviewTarget
                                  tokenKey="appFormLabelSize"
                                  {...sp}
                                  as="label"
                                  className="block font-semibold mb-1"
                                  style={{ color: pv.muted }}
                                >
                                  Full name (same as in passport)
                                </PreviewTarget>
                                <div className="rounded-xl px-3.5 py-2" style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}>
                                  <PreviewTarget tokenKey="appFormInputSize" {...sp} style={{ color: pv.ink }}>
                                    Aarav Sharma
                                  </PreviewTarget>
                                </div>
                              </div>
                            </div>

                            <div className="flex justify-end">
                              <PreviewTarget
                                tokenKey="appButtonSize"
                                {...sp}
                                as="span"
                                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold"
                                style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                              >
                                <Plus size={14} /> Add traveler
                              </PreviewTarget>
                            </div>
                          </div>

                          {/* Document Drive Link */}
                          <div className="rounded-[20px] p-5 space-y-2.5" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <div className="flex items-center justify-between">
                              <PreviewTarget
                                tokenKey="appSectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="flex items-center gap-2 font-bold"
                                style={{ color: pv.ink }}
                              >
                                <Link2 size={16} style={{ color: pv.accent }} /> Document Drive Link (for all travelers)
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="appFormLabelSize"
                                {...sp}
                                as="span"
                                className="rounded-full px-2.5 py-0.5 font-bold"
                                style={{ backgroundColor: pv.surfaceBg, color: pv.muted }}
                              >
                                Optional
                              </PreviewTarget>
                            </div>
                            <PreviewTarget tokenKey="appFormInputSize" {...sp} as="p" style={{ color: pv.muted }}>
                              Upload all required and optional documents to Google Drive and share the folder link here.
                            </PreviewTarget>
                          </div>

                          <PreviewTarget
                            tokenKey="appButtonSize"
                            {...sp}
                            as="div"
                            className="w-full rounded-[16px] py-3.5 text-center font-extrabold"
                            style={{
                              backgroundColor: pv.accent,
                              color: pv.buttonText,
                              boxShadow: pv.btnShadow,
                            }}
                          >
                            Proceed to Summary
                          </PreviewTarget>
                        </div>

                        {/* Right Column: Order Summary Sidebar */}
                        <aside className={isMob ? "" : "col-span-4"}>
                          <div className="rounded-[22px] p-5 space-y-4" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <PreviewTarget
                              tokenKey="appSectionHeadingSize"
                              {...sp}
                              as="h2"
                              className="block font-extrabold"
                              style={{ color: pv.ink }}
                            >
                              Apply for France
                            </PreviewTarget>

                            <div className="rounded-2xl p-4 text-center" style={{ boxShadow: pv.inset }}>
                              <PreviewTarget
                                tokenKey="appFormLabelSize"
                                {...sp}
                                as="small"
                                className="block uppercase font-bold tracking-wider"
                                style={{ color: pv.muted }}
                              >
                                AMOUNT TO BE PAID NOW
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="summaryTotalSize"
                                {...sp}
                                as="strong"
                                className="block font-extrabold mt-1"
                                style={{ color: pv.ink }}
                              >
                                ₹17,998
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="appFormInputSize"
                                scaleMultiplier={0.87}
                                {...sp}
                                as="span"
                                className="block mt-0.5"
                                style={{ color: pv.muted }}
                              >
                                2 travellers
                              </PreviewTarget>
                            </div>

                            <div className="space-y-2.5 text-left">
                              {[
                                { dt: "VISA TYPE", dd: "Tourist Visa" },
                                { dt: "TRAVEL DATES", dd: "15 Dec – 28 Dec 2026" },
                              ].map((row) => (
                                <div key={row.dt}>
                                  <PreviewTarget
                                    tokenKey="appFormLabelSize"
                                    {...sp}
                                    as="dt"
                                    className="block font-bold uppercase tracking-wider"
                                    style={{ color: pv.muted }}
                                  >
                                    {row.dt}
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="appFormInputSize"
                                    {...sp}
                                    as="dd"
                                    className="block font-bold"
                                    style={{ color: pv.ink }}
                                  >
                                    {row.dd}
                                  </PreviewTarget>
                                </div>
                              ))}
                            </div>

                            <div className="border-t pt-3 space-y-1.5" style={{ borderColor: pv.line }}>
                              <div className="flex justify-between">
                                <PreviewTarget tokenKey="appFormInputSize" {...sp} style={{ color: pv.muted }}>
                                  Government Fee
                                </PreviewTarget>
                                <PreviewTarget tokenKey="appFormInputSize" {...sp} as="b" style={{ color: pv.ink }}>
                                  ₹14,400
                                </PreviewTarget>
                              </div>
                              <div className="flex justify-between">
                                <PreviewTarget tokenKey="appFormInputSize" {...sp} style={{ color: pv.muted }}>
                                  Total to pay
                                </PreviewTarget>
                                <PreviewTarget tokenKey="appFormInputSize" {...sp} as="b" style={{ color: pv.accent }}>
                                  ₹17,998
                                </PreviewTarget>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <ShieldCheck size={16} style={{ color: pv.accent }} />
                              <PreviewTarget
                                tokenKey="appFormInputSize"
                                scaleMultiplier={0.87}
                                {...sp}
                                style={{ color: pv.muted }}
                              >
                                Your payment is safe and fully encrypted.
                              </PreviewTarget>
                            </div>
                          </div>
                        </aside>
                      </div>
                    </div>
                  )}

                  {/* ========================================================
                      5. PAYMENT SUMMARY PAGE PREVIEW
                     ======================================================== */}
                  {mode === "payment-summary" && (
                    <div className={isMob ? "px-4 py-5 space-y-4" : "px-8 py-7 space-y-5"}>
                      {/* Header Row */}
                      <div className="flex items-center gap-3.5">
                        <PreviewTarget
                          tokenKey="paySummaryInputSize"
                          {...sp}
                          as="span"
                          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold uppercase tracking-wider"
                          style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                        >
                          <ArrowLeft size={14} /> Back
                        </PreviewTarget>
                        <div>
                          <PreviewTarget
                            tokenKey="paySummaryHeadingSize"
                            scaleMultiplier={0.5}
                            {...sp}
                            as="div"
                            className="flex items-center gap-1.5 font-bold uppercase tracking-wider"
                            style={{ color: pv.accent }}
                          >
                            <span>🇫🇷</span>
                            <span>France</span>
                            <span style={{ color: pv.muted }}>· Tourist Visa</span>
                          </PreviewTarget>
                          <PreviewTarget
                            tokenKey="paySummaryHeadingSize"
                            {...sp}
                            as="h1"
                            className="block font-extrabold tracking-tight leading-tight mt-0.5"
                            style={{ color: pv.ink }}
                          >
                            Payment Summary
                          </PreviewTarget>
                        </div>
                      </div>

                      {/* Two-Column Split Layout */}
                      <div className={isMob ? "space-y-4" : "grid grid-cols-12 gap-5 items-stretch"}>
                        {/* Left Column: Travel Details + Document Status */}
                        <div className={isMob ? "space-y-4" : "col-span-7 flex flex-col gap-4"}>
                          <section className="rounded-[22px] p-5 space-y-3.5" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <PreviewTarget
                              tokenKey="paySummaryCardTitleSize"
                              {...sp}
                              as="h3"
                              className="block font-extrabold"
                              style={{ color: pv.ink }}
                            >
                              Travel Details
                            </PreviewTarget>

                            <div className="rounded-2xl p-4 space-y-2" style={{ boxShadow: pv.inset }}>
                              {[
                                { k: "Visa type", v: "Tourist Visa" },
                                { k: "Travel dates", v: "15th Dec 2026 – 28th Dec 2026" },
                                { k: "Travelers", v: "2" },
                              ].map((row) => (
                                <div key={row.k} className="flex items-center justify-between gap-3">
                                  <PreviewTarget tokenKey="paySummaryBodySize" {...sp} style={{ color: pv.muted }}>
                                    {row.k}
                                  </PreviewTarget>
                                  <PreviewTarget tokenKey="paySummaryBodySize" {...sp} className="font-bold" style={{ color: pv.ink }}>
                                    {row.v}
                                  </PreviewTarget>
                                </div>
                              ))}
                            </div>

                            <div className="pt-2 border-t border-dashed space-y-2.5" style={{ borderColor: pv.line }}>
                              <PreviewTarget
                                tokenKey="paySummaryCardTitleSize"
                                scaleMultiplier={0.875}
                                {...sp}
                                as="h4"
                                className="block font-bold"
                                style={{ color: pv.ink }}
                              >
                                Traveler Details
                              </PreviewTarget>
                              <div className="grid grid-cols-2 gap-2">
                                {["Aarav Sharma", "Priya Sharma"].map((name, idx) => (
                                  <div
                                    key={name}
                                    className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2"
                                    style={{ boxShadow: pv.inset }}
                                  >
                                    <PreviewTarget
                                      tokenKey="paySummaryBodySize"
                                      scaleMultiplier={0.86}
                                      {...sp}
                                      style={{ color: pv.muted }}
                                    >
                                      Traveler {idx + 1}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="paySummaryBodySize"
                                      {...sp}
                                      className="font-bold truncate"
                                      style={{ color: pv.ink }}
                                    >
                                      {name}
                                    </PreviewTarget>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </section>

                          <section
                            className="flex-1 rounded-[22px] p-5 space-y-3.5 flex flex-col justify-center"
                            style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                          >
                            <PreviewTarget
                              tokenKey="paySummaryButtonSize"
                              scaleMultiplier={0.93}
                              {...sp}
                              as="div"
                              className="w-full rounded-xl py-2.5 text-center font-bold"
                              style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
                            >
                              Upload Doc Now
                            </PreviewTarget>

                            <div
                              className="rounded-2xl border p-3.5 flex items-start gap-2.5"
                              style={{
                                borderColor: `color-mix(in srgb, ${pv.accent} 25%, transparent)`,
                                backgroundColor: `color-mix(in srgb, ${pv.accent} 8%, transparent)`,
                              }}
                            >
                              <Info size={16} style={{ color: pv.accent }} className="shrink-0 mt-0.5" />
                              <div className="space-y-1">
                                <PreviewTarget
                                  tokenKey="paySummaryBodySize"
                                  scaleMultiplier={0.86}
                                  {...sp}
                                  as="p"
                                  className="font-bold"
                                  style={{ color: pv.ink }}
                                >
                                  No worries — you can upload your documents anytime later.
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="paySummaryBodySize"
                                  scaleMultiplier={0.86}
                                  {...sp}
                                  as="p"
                                  style={{ color: pv.muted }}
                                >
                                  After payment, your application remains in My Dashboard where you can upload documents whenever convenient.
                                </PreviewTarget>
                              </div>
                            </div>
                          </section>
                        </div>

                        {/* Right Column: Billing & Checkout */}
                        <aside
                          className={isMob ? "rounded-[22px] p-5 space-y-4" : "col-span-5 rounded-[22px] p-5 space-y-4"}
                          style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                        >
                          {/* Highlighted Payable Box */}
                          <div
                            className="rounded-2xl px-5 py-4 text-center"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            <PreviewTarget
                              tokenKey="paySummaryAmountSize"
                              scaleMultiplier={0.4}
                              {...sp}
                              as="p"
                              className="font-bold uppercase tracking-widest text-white/85"
                            >
                              Amount to be paid now
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="paySummaryAmountSize"
                              {...sp}
                              as="p"
                              className="block font-extrabold tracking-tight mt-1 text-white"
                            >
                              ₹17,998
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="paySummaryAmountSize"
                              scaleMultiplier={0.4}
                              {...sp}
                              as="p"
                              className="mt-0.5 font-medium text-white/85"
                            >
                              2 travelers · Saved ₹1,000
                            </PreviewTarget>
                          </div>

                          {/* Billing Breakdown */}
                          <div className="space-y-2 pt-1">
                            <PreviewTarget
                              tokenKey="paySummaryCardTitleSize"
                              scaleMultiplier={0.875}
                              {...sp}
                              as="h3"
                              className="block font-extrabold"
                              style={{ color: pv.ink }}
                            >
                              Billing Breakdown
                            </PreviewTarget>

                            {[
                              { k: "Government Fee ×2", v: "₹14,400" },
                              { k: "Our Service Fee ×2", v: "₹3,598" },
                            ].map((row) => (
                              <div key={row.k} className="flex justify-between">
                                <PreviewTarget tokenKey="paySummaryBodySize" {...sp} style={{ color: pv.muted }}>
                                  {row.k}
                                </PreviewTarget>
                                <PreviewTarget tokenKey="paySummaryBodySize" {...sp} className="font-bold" style={{ color: pv.ink }}>
                                  {row.v}
                                </PreviewTarget>
                              </div>
                            ))}

                            <div className="border-t border-dashed pt-2 flex justify-between" style={{ borderColor: pv.line }}>
                              <PreviewTarget tokenKey="paySummaryBodySize" {...sp} className="font-extrabold" style={{ color: pv.ink }}>
                                Total Amount
                              </PreviewTarget>
                              <PreviewTarget tokenKey="paySummaryBodySize" {...sp} className="font-extrabold" style={{ color: pv.accent }}>
                                ₹17,998
                              </PreviewTarget>
                            </div>
                          </div>

                          {/* Coupon Box */}
                          <div className="rounded-xl p-3 space-y-2" style={{ boxShadow: pv.inset }}>
                            <PreviewTarget
                              tokenKey="paySummaryInputSize"
                              {...sp}
                              className="inline-flex items-center gap-1.5 font-bold"
                              style={{ color: pv.ink }}
                            >
                              <Tag size={13} style={{ color: pv.accent }} />
                              {paySummaryCfg?.couponSectionLabel || "Have a coupon code?"}
                            </PreviewTarget>
                            <div className="flex items-center gap-2">
                              <div
                                className="h-9 flex-1 rounded-lg px-3 flex items-center"
                                style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}
                              >
                                <PreviewTarget
                                  tokenKey="paySummaryInputSize"
                                  {...sp}
                                  className="font-medium truncate"
                                  style={{ color: pv.muted }}
                                >
                                  {paySummaryCfg?.couponPlaceholder || "Enter coupon code"}
                                </PreviewTarget>
                              </div>
                              <PreviewTarget
                                tokenKey="paySummaryButtonSize"
                                scaleMultiplier={0.8}
                                {...sp}
                                as="span"
                                className="h-9 rounded-lg px-3.5 inline-flex items-center font-bold"
                                style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                              >
                                {paySummaryCfg?.couponApplyButtonText || "Apply"}
                              </PreviewTarget>
                            </div>
                          </div>

                          {/* T&C + Proceed CTA */}
                          <div className="rounded-xl p-3 flex items-start gap-2.5" style={{ boxShadow: pv.inset }}>
                            <span
                              className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded"
                              style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                            >
                              <Check size={10} />
                            </span>
                            <PreviewTarget
                              tokenKey="paySummaryBodySize"
                              scaleMultiplier={0.86}
                              {...sp}
                              className="leading-relaxed"
                              style={{ color: pv.muted }}
                            >
                              I agree to the terms and conditions and understand that the amount above is total payment.
                            </PreviewTarget>
                          </div>

                          <PreviewTarget
                            tokenKey="paySummaryButtonSize"
                            {...sp}
                            as="div"
                            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl font-bold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            <CreditCard size={16} /> Proceed to Payment
                          </PreviewTarget>

                          <div className="flex items-center justify-center gap-1.5">
                            <ShieldCheck size={13} style={{ color: pv.accent }} />
                            <PreviewTarget
                              tokenKey="paySummaryBodySize"
                              scaleMultiplier={0.86}
                              {...sp}
                              style={{ color: pv.muted }}
                            >
                              Secured by Razorpay · Never stored
                            </PreviewTarget>
                          </div>
                        </aside>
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
