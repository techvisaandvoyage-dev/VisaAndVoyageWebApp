import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  BadgeCheck,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe,
  Laptop,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  MousePointerClick,
  Plane,
  Plus,
  PlusCircle,
  Quote,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Type,
  Upload,
  User,
  Users,
  X,
  Zap,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import {
  ALL_TYPOGRAPHY_TOKENS,
  DEFAULT_FRONTEND_TYPOGRAPHY,
  TYPOGRAPHY_PRESETS,
  TYPOGRAPHY_SECTIONS,
  buildTypographyPreset,
  computeMobilePreviewPx,
  countModifiedTypographyTokens,
  sanitizeFrontendTypographyState,
} from "../../constants/typographyConfig";

const SECTION_URL_MAP = {
  navbar: "https://visavo.in/",
  landing: "https://visavo.in/#destinations",
  countryDetails: "https://visavo.in/destination/france",
  applicationFlow: "https://visavo.in/apply/france",
  content: "https://visavo.in/blog",
  account: "https://visavo.in/dashboard",
  footer: "https://visavo.in/#footer",
};

const SAMPLE_COUNTRIES = [
  {
    name: "France",
    visaType: "Tourist Visa",
    validity: "90 days",
    processingDays: "5-7 days",
    totalFee: 8999,
    flagCode: "fr",
    imageUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=640&q=70",
  },
  {
    name: "United Arab Emirates",
    visaType: "Tourist e-Visa",
    validity: "60 days",
    processingDays: "3-5 days",
    totalFee: 6499,
    flagCode: "ae",
    imageUrl: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=640&q=70",
  },
  {
    name: "Japan",
    visaType: "Tourist Visa",
    validity: "90 days",
    processingDays: "7-10 days",
    totalFee: 4999,
    flagCode: "jp",
    imageUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=640&q=70",
  },
  {
    name: "United Kingdom",
    visaType: "Standard Visitor",
    validity: "180 days",
    processingDays: "15 days",
    totalFee: 14500,
    flagCode: "gb",
    imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=640&q=70",
  },
];

function computeSampleCountryTotal(country) {
  if (Number.isFinite(Number(country?.totalFee))) return Number(country.totalFee);
  const service = Number(country?.basePrice || 0);
  const gov = Number(country?.governmentFee ?? country?.embassyFee ?? 0);
  const gst = country?.gstEnabled !== false ? Math.round(service * ((Number(country?.gstRate) || 18) / 100)) : 0;
  const total = service + gov + gst;
  return total > 0 ? total : 8999;
}

/**
 * Interactive clickable wrapper inside the live storefront preview.
 * Highlights the corresponding element on hover/selection and computes Desktop vs Mobile px.
 */
function PreviewTarget({
  tokenKey,
  typo,
  previewDevice,
  inspectedKey,
  onHover,
  onSelect,
  as: Component = "span",
  className = "",
  style = {},
  children,
}) {
  const token = ALL_TYPOGRAPHY_TOKENS.find((t) => t.key === tokenKey);
  const px = token
    ? previewDevice === "mobile"
      ? computeMobilePreviewPx(typo, token)
      : Number(typo?.[tokenKey] ?? DEFAULT_FRONTEND_TYPOGRAPHY[tokenKey])
    : 15;
  const isHighlighted = inspectedKey === tokenKey;

  return (
    <Component
      role="button"
      tabIndex={0}
      title={token ? `${token.label} (${px}px) — click to edit` : undefined}
      onMouseEnter={(e) => {
        e.stopPropagation();
        onHover?.(tokenKey);
      }}
      onMouseLeave={(e) => {
        e.stopPropagation();
        onHover?.(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onSelect?.(tokenKey);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onSelect?.(tokenKey);
        }
      }}
      className={`relative cursor-pointer transition-all ${
        isHighlighted
          ? "outline-2 outline-dashed outline-[#2563eb] outline-offset-2 ring-2 ring-[#2563eb]/20"
          : "hover:outline-1 hover:outline-dashed hover:outline-[#2563eb]/70 hover:outline-offset-2"
      } ${className}`}
      style={{ ...style, fontSize: `${px}px` }}
    >
      {children}
      {isHighlighted && (
        <span
          className="pointer-events-none absolute -top-6 left-0 z-40 whitespace-nowrap rounded-md bg-[#2563eb] px-2 py-0.5 font-sans font-bold leading-none text-white shadow-md"
          style={{ fontSize: "11px" }}
        >
          {token?.label || tokenKey} · {px}px
        </span>
      )}
    </Component>
  );
}

/**
 * Single slider + stepper + numeric input control row for one typography token.
 */
function TokenControlCard({
  token,
  value,
  mobilePx,
  previewDevice,
  isInspected,
  onInspect,
  onChange,
  onResetToken,
  registerRef,
}) {
  const defaultVal = DEFAULT_FRONTEND_TYPOGRAPHY[token.key];
  const isModified = value !== defaultVal;

  return (
    <div
      ref={(el) => registerRef?.(token.key, el)}
      onMouseEnter={() => onInspect(token.key)}
      onMouseLeave={() => onInspect(null)}
      onFocus={() => onInspect(token.key)}
      className={`rounded-2xl border p-3.5 transition-all ${
        isInspected
          ? "border-[#2563eb] bg-[#eff4ff]/55 shadow-sm"
          : isModified
            ? "border-[#2563eb]/35 bg-surface-2/70"
            : "border-border bg-surface-2/35 hover:border-border/80"
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-bold text-text-primary leading-snug">
              {token.label}
            </span>
            {isModified && (
              <span className="inline-flex items-center rounded-full bg-[#eff4ff] border border-[#cfe0ff] px-1.5 py-0.5 text-[10px] font-bold text-[#2563eb]">
                Modified
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-text-muted leading-relaxed">
            {token.description}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isModified && (
            <button
              type="button"
              onClick={() => onResetToken(token.key)}
              title={`Reset to ${defaultVal}px`}
              aria-label={`Reset ${token.label} to ${defaultVal}px`}
              className="grid h-7 w-7 place-items-center rounded-lg border border-border bg-surface text-text-muted hover:border-[#2563eb]/40 hover:text-[#2563eb] transition-colors cursor-pointer"
            >
              <RotateCcw size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2.5">
        <input
          type="range"
          min={token.min}
          max={token.max}
          step={1}
          value={value}
          aria-label={`${token.label} font size in pixels`}
          onChange={(e) => onChange(token.key, Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer accent-[#2563eb]"
        />

        <div className="flex items-center rounded-xl border border-border bg-surface overflow-hidden shrink-0">
          <button
            type="button"
            onClick={() => onChange(token.key, Math.max(token.min, value - 1))}
            disabled={value <= token.min}
            aria-label={`Decrease ${token.label}`}
            className="grid h-7 w-7 place-items-center text-text-secondary hover:bg-surface-2 disabled:opacity-40 cursor-pointer"
          >
            <Minus size={12} />
          </button>
          <div className="flex items-center border-x border-border px-1.5 bg-background">
            <input
              type="number"
              min={token.min}
              max={token.max}
              value={value}
              aria-label={`${token.label} pixel value`}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed)) {
                  onChange(token.key, Math.min(token.max, Math.max(token.min, Math.round(parsed))));
                }
              }}
              className="w-9 bg-transparent py-1 text-center font-mono text-xs font-bold text-text-primary focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-[10px] font-semibold text-text-muted pr-0.5">px</span>
          </div>
          <button
            type="button"
            onClick={() => onChange(token.key, Math.min(token.max, value + 1))}
            disabled={value >= token.max}
            aria-label={`Increase ${token.label}`}
            className="grid h-7 w-7 place-items-center text-text-secondary hover:bg-surface-2 disabled:opacity-40 cursor-pointer"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-[10.5px] text-text-muted">
        <span>
          Range: {token.min}–{token.max}px · Default: <strong className="text-text-secondary">{defaultVal}px</strong>
        </span>
        <span className={previewDevice === "mobile" ? "font-semibold text-[#2563eb]" : ""}>
          Mobile: ~{mobilePx}px
        </span>
      </div>
    </div>
  );
}

/**
 * Industry-grade Typography & Font Size Control Studio located inside Admin > Header.
 * Renders a 1:1 faithful scaled replica of the real storefront using live theme colors, brand logo, and countries.
 */
export default function TypographySettings({
  settingsForm,
  setSettingsForm,
  countries = [],
  sectionId,
  onSectionChange,
  savingSettingsKey,
  saveSettingsPartial,
}) {
  const [internalSectionId, setInternalSectionId] = useState("landing");
  const activeSectionId = sectionId || internalSectionId;
  const setActiveSectionId = (nextId) => {
    setInternalSectionId(nextId);
    onSectionChange?.(nextId);
  };
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [zoomMode, setZoomMode] = useState("fit"); // "fit" | "actual"
  const [searchFilter, setSearchFilter] = useState("");
  const [inspectedKey, setInspectedKey] = useState(null);
  const controlRefs = useRef({});
  const viewportWrapRef = useRef(null);
  const canvasInnerRef = useRef(null);
  const [viewportWidth, setViewportWidth] = useState(680);
  const [canvasHeight, setCanvasHeight] = useState(640);

  const typo = useMemo(
    () => sanitizeFrontendTypographyState(settingsForm.frontendTypography),
    [settingsForm.frontendTypography]
  );

  const pv = useMemo(() => {
    const bg = settingsForm.frontendTheme?.bg || "#EEDFC7";
    const surfaceBg = settingsForm.frontendTheme?.surfaceBg || "#D9CCB4";
    const ink = settingsForm.frontendTheme?.ink || "#2D2B22";
    const muted = settingsForm.frontendTheme?.muted || "#6E6A59";
    const accent = settingsForm.frontendTheme?.accent || "#607938";
    const buttonText = settingsForm.frontendTheme?.buttonText || "#FFFFFF";
    const hi = `color-mix(in srgb, ${surfaceBg} 92%, ${ink})`;
    const lo = `color-mix(in srgb, ${surfaceBg} 78%, ${ink})`;
    const line = `color-mix(in srgb, ${ink} 14%, transparent)`;
    const raised = `5px 5px 14px ${lo}, -4px -4px 12px ${hi}`;
    const btnShadow = `2px 3px 8px color-mix(in srgb, ${ink} 18%, transparent), 0 1px 3px color-mix(in srgb, ${lo} 45%, transparent)`;
    const inset = `inset 3px 3px 7px ${lo}, inset -3px -3px 7px ${hi}`;
    return { bg, surfaceBg, ink, muted, accent, buttonText, hi, lo, line, raised, btnShadow, inset };
  }, [settingsForm.frontendTheme]);

  const desktopCanvasWidth = 1140;
  const previewScale =
    previewDevice === "desktop" && zoomMode === "fit"
      ? Math.min(1, Math.max(0.35, (viewportWidth - 8) / desktopCanvasWidth))
      : 1;

  useEffect(() => {
    const wrapEl = viewportWrapRef.current;
    const innerEl = canvasInnerRef.current;
    if (!wrapEl && !innerEl) return;

    const updateDims = () => {
      if (viewportWrapRef.current) {
        setViewportWidth(viewportWrapRef.current.clientWidth || 680);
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
  }, [activeSectionId, previewDevice, zoomMode, typo]);

  const siteLogoSrc = settingsForm.footerLogo || "/images/visa-voyage-logo.webp";

  const previewCountries = useMemo(() => {
    const active = Array.isArray(countries)
      ? countries.filter((c) => c && c.isActive !== false && c.name)
      : [];
    if (active.length >= 4) return active.slice(0, 4);
    if (active.length > 0) {
      return [...active, ...SAMPLE_COUNTRIES].slice(0, 4);
    }
    return SAMPLE_COUNTRIES;
  }, [countries]);

  const primaryCountry = previewCountries[0] || SAMPLE_COUNTRIES[0];
  const primaryTotal = computeSampleCountryTotal(primaryCountry);

  const heroHighlights = useMemo(() => {
    const fallback = [
      { title: "Fast Processing", body: "Quick application flow and updates", Icon: Zap },
      { title: "Trusted Guidance", body: "Accurate help for every step", Icon: ShieldCheck },
      { title: "All-in-One Platform", body: "Search, apply, track, and upload", Icon: FileText },
      { title: "Secure & Private", body: "Your documents stay protected", Icon: Lock },
    ];
    const cfg = Array.isArray(settingsForm.landingHeroHighlights) ? settingsForm.landingHeroHighlights : [];
    return fallback.map((fb, idx) => ({
      ...fb,
      title: String(cfg[idx]?.title || "").trim() || fb.title,
      body: String(cfg[idx]?.body || "").trim() || fb.body,
    }));
  }, [settingsForm.landingHeroHighlights]);

  const isSaving = savingSettingsKey === "frontend-typography";
  const modifiedCount = useMemo(() => countModifiedTypographyTokens(typo), [typo]);

  const modifiedPerSection = useMemo(() => {
    const counts = {};
    for (const sec of TYPOGRAPHY_SECTIONS) {
      counts[sec.id] = sec.tokens.filter(
        (t) => Number(typo[t.key]) !== DEFAULT_FRONTEND_TYPOGRAPHY[t.key]
      ).length;
    }
    return counts;
  }, [typo]);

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
    updateTypography((cur) => ({
      ...cur,
      preset: "custom",
      [key]: nextVal,
    }));
  };

  const handleResetToken = (key) => {
    updateTypography((cur) => ({
      ...cur,
      preset: "custom",
      [key]: DEFAULT_FRONTEND_TYPOGRAPHY[key],
    }));
  };

  const handleApplyPreset = (presetId) => {
    const nextTypo = buildTypographyPreset(presetId);
    updateTypography(nextTypo);
    saveSettingsPartial(
      "frontend-typography",
      { frontendTypography: nextTypo },
      `Typography scale "${TYPOGRAPHY_PRESETS.find((p) => p.id === presetId)?.name || presetId}" saved.`
    );
  };

  const handleResetAll = () => {
    updateTypography({ ...DEFAULT_FRONTEND_TYPOGRAPHY, preset: "default" });
  };

  const handleSave = () => {
    saveSettingsPartial(
      "frontend-typography",
      { frontendTypography: typo },
      "Website font sizes saved and applied across all pages."
    );
  };

  const handleSelectFromPreview = (tokenKey) => {
    const found = ALL_TYPOGRAPHY_TOKENS.find((t) => t.key === tokenKey);
    if (!found) return;
    setSearchFilter("");
    setActiveSectionId(found.sectionId);
    setInspectedKey(tokenKey);
    window.setTimeout(() => {
      controlRefs.current[tokenKey]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const activeSection =
    TYPOGRAPHY_SECTIONS.find((s) => s.id === activeSectionId) || TYPOGRAPHY_SECTIONS[0];

  const displayedTokens = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return activeSection.tokens;
    return ALL_TYPOGRAPHY_TOKENS.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.sectionLabel.toLowerCase().includes(q) ||
        t.sample.toLowerCase().includes(q)
    );
  }, [activeSection, searchFilter]);

  const sp = {
    typo,
    previewDevice,
    inspectedKey,
    onHover: setInspectedKey,
    onSelect: handleSelectFromPreview,
  };

  const activePresetMeta = TYPOGRAPHY_PRESETS.find((p) => p.id === typo.preset);
  const isMob = previewDevice === "mobile";

  const renderNavbar = ({ showInlineSearch = false, showDropdown = false } = {}) => (
    <header
      className="relative z-20 border-b"
      style={{
        backgroundColor: pv.surfaceBg,
        borderColor: pv.line,
        boxShadow: `0 12px 24px -14px color-mix(in srgb, ${pv.ink} 35%, transparent)`,
      }}
    >
      <div
        className={`mx-auto flex items-center justify-between ${
          isMob ? "h-[60px] px-3 gap-2" : "h-[72px] max-w-[1440px] px-10 gap-6"
        }`}
      >
        <img
          src={siteLogoSrc}
          alt="Visa & Voyage"
          className={`object-contain object-left ${
            isMob ? "h-9 max-w-[145px]" : "h-12 max-w-[210px]"
          }`}
          onError={(e) => {
            if (e.currentTarget.src.endsWith("/images/visa-voyage-logo.webp")) return;
            e.currentTarget.src = "/images/visa-voyage-logo.webp";
          }}
        />

        {showInlineSearch && !isMob && (
          <div
            className="flex flex-1 max-w-[360px] items-center gap-2 rounded-[14px] pl-5 pr-1.5 py-1.5"
            style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}
          >
            <PreviewTarget
              tokenKey="navSearchInputSize"
              {...sp}
              className="flex-1 truncate font-medium"
              style={{ color: pv.muted }}
            >
              {settingsForm.navbarSearchPlaceholder || "Search country"}
            </PreviewTarget>
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px]"
              style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
            >
              <Search size={15} />
            </span>
          </div>
        )}

        <div className={`flex items-center ${isMob ? "gap-1.5" : "gap-3"}`}>
          {!isMob && (
            <PreviewTarget
              tokenKey="navButtonSize"
              {...sp}
              className="inline-flex items-center gap-2 rounded-[14px] px-[18px] h-[48px] font-semibold"
              style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
            >
              <BookOpen size={16} />
              <span>Blog</span>
            </PreviewTarget>
          )}

          <div
            className={`relative grid place-items-center rounded-[14px] ${isMob ? "h-[38px] w-[38px]" : "h-[48px] w-[48px]"}`}
            style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
          >
            <Bell size={isMob ? 17 : 19} />
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-500" />
          </div>

          {showDropdown ? (
            <div className="relative">
              <div
                className={`grid place-items-center rounded-[14px] ${isMob ? "h-[38px] w-[38px]" : "h-[48px] w-[48px]"}`}
                style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
              >
                <User size={isMob ? 17 : 19} />
              </div>
              <div
                className="absolute right-0 top-[calc(100%+10px)] z-30 w-64 overflow-hidden rounded-[22px] border"
                style={{
                  backgroundColor: pv.bg,
                  borderColor: pv.line,
                  boxShadow: `0 20px 44px color-mix(in srgb, ${pv.ink} 28%, transparent)`,
                }}
              >
                <div
                  className="flex items-center gap-3 border-b px-4 py-3"
                  style={{ backgroundColor: pv.surfaceBg, borderColor: pv.line }}
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold"
                    style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.inset }}
                  >
                    Y
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <PreviewTarget
                        tokenKey="navDropdownItemSize"
                        {...sp}
                        as="p"
                        className="truncate font-extrabold"
                        style={{ color: pv.ink }}
                      >
                        Yash Raj Singh
                      </PreviewTarget>
                      <BadgeCheck size={14} style={{ color: pv.accent }} />
                    </div>
                    <p className="truncate text-[11px]" style={{ color: pv.muted }}>
                      yashrajsingh@gmail.com
                    </p>
                  </div>
                </div>
                <div className="space-y-1 p-2.5">
                  {[
                    { icon: User, label: "Profile", active: false },
                    { icon: Type, label: "Dashboard", active: true },
                    { icon: LogOut, label: "Log out", active: false },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2"
                      style={
                        item.active
                          ? { backgroundColor: pv.surfaceBg, color: pv.accent, boxShadow: pv.inset }
                          : { color: pv.ink }
                      }
                    >
                      <span
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                        style={{
                          backgroundColor: item.active ? pv.accent : pv.surfaceBg,
                          color: item.active ? pv.buttonText : pv.accent,
                        }}
                      >
                        <item.icon size={13} />
                      </span>
                      <PreviewTarget
                        tokenKey="navDropdownItemSize"
                        {...sp}
                        className="flex-1 font-bold"
                      >
                        {item.label}
                      </PreviewTarget>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <PreviewTarget
              tokenKey="navButtonSize"
              {...sp}
              className={`inline-flex items-center justify-center rounded-[14px] font-semibold ${
                isMob ? "h-[38px] px-3" : "h-[48px] px-5"
              }`}
              style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
            >
              Log in
            </PreviewTarget>
          )}
        </div>
      </div>
    </header>
  );

  const renderFooter = () => (
    <footer
      className={isMob ? "px-4 pt-8 pb-6" : "px-12 pt-12 pb-8"}
      style={{
        backgroundColor: pv.surfaceBg,
        color: pv.muted,
        boxShadow: `0 -10px 20px -14px color-mix(in srgb, ${pv.nt || pv.ink} 25%, transparent)`,
      }}
    >
      <div className={isMob ? "space-y-6" : "mx-auto max-w-[1280px] grid grid-cols-[1.8fr_repeat(4,1fr)] gap-10"}>
        <div className="space-y-3">
          <img
            src={siteLogoSrc}
            alt="Visa & Voyage"
            className="h-12 w-auto max-w-[200px] object-contain object-left"
          />
          <PreviewTarget
            tokenKey="footerDescriptionSize"
            {...sp}
            as="p"
            className="max-w-[36ch] leading-relaxed"
            style={{ color: pv.muted }}
          >
            {settingsForm.footerDescription ||
              "Your trusted partner for seamless visa applications worldwide. Fast, secure, and professionally managed."}
          </PreviewTarget>
          <div className="flex items-center gap-2 pt-1">
            {[Globe, ExternalLink, Shield].map((Ico, i) => (
              <span
                key={i}
                className="grid h-9 w-9 place-items-center rounded-[12px]"
                style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.btnShadow }}
              >
                <Ico size={15} />
              </span>
            ))}
          </div>
        </div>

        {[
          { title: "Company", links: ["About Us", "Careers", "Visa Blog"] },
          { title: "Services", links: ["Tourist Visa", "Business Visa"] },
          { title: "Support", links: ["Help Center", "Contact Us"] },
          { title: "Legal", links: ["Privacy Policy", "Terms & Conditions"] },
        ].map((col) => (
          <div key={col.title} className={isMob ? "border-b pb-3" : ""} style={{ borderColor: pv.line }}>
            <PreviewTarget
              tokenKey="footerColumnHeadingSize"
              {...sp}
              as="h4"
              className="mb-3 font-extrabold"
              style={{ color: pv.ink }}
            >
              {col.title}
            </PreviewTarget>
            <ul className="space-y-2.5">
              {col.links.map((lnk) => (
                <li key={lnk}>
                  <PreviewTarget
                    tokenKey="footerLinkSize"
                    {...sp}
                    style={{ color: pv.muted }}
                  >
                    {lnk}
                  </PreviewTarget>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div
        className={`mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-6 ${
          isMob ? "flex-col items-start" : ""
        }`}
        style={{ borderColor: pv.line }}
      >
        <PreviewTarget tokenKey="footerBottomSize" {...sp} style={{ color: pv.muted }}>
          {settingsForm.footerCopyrightText || "© 2026 Visa & Voyage. All Rights Reserved."}
        </PreviewTarget>
        <div className="flex flex-wrap items-center gap-5">
          {[
            { icon: Shield, label: "SSL Secured" },
            { icon: Lock, label: "Data Protected" },
            { icon: Globe, label: `${countries.length || 38} Countries` },
          ].map((b) => (
            <PreviewTarget
              key={b.label}
              tokenKey="footerBottomSize"
              {...sp}
              className="inline-flex items-center gap-1.5"
              style={{ color: pv.muted }}
            >
              <b.icon size={15} style={{ color: pv.accent }} />
              <span>{b.label}</span>
            </PreviewTarget>
          ))}
        </div>
      </div>
    </footer>
  );

  return (
    <div className="space-y-5 w-full">
      {/* Studio Top Bar */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-cyan/12 border border-cyan/25 text-cyan grid place-items-center shrink-0">
              <Type size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-text-primary">
                  Typography &amp; Font Size Studio
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 border border-border px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  Scale: {activePresetMeta?.name || "Custom"}
                </span>
                {modifiedCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eff4ff] border border-[#cfe0ff] px-2.5 py-0.5 text-[11px] font-bold text-[#2563eb]">
                    {modifiedCount} customized
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted mt-1 max-w-2xl leading-relaxed">
                Fine-tune font sizes for every visible section across Desktop &amp; Mobile, and click any element inside the live 1:1 preview to jump straight to its slider.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw size={14} />}
              disabled={modifiedCount === 0 || isSaving}
              onClick={handleResetAll}
            >
              Reset All Defaults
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

      {/* Presets + Global Mobile Scale Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <Card className="xl:col-span-8">
          <div className="mb-3.5">
            <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Sparkles size={15} className="text-cyan" />
              <span>1-Click Typography Scale Presets</span>
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Proportional system-wide scales tuned across headings, cards, inputs, and buttons.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TYPOGRAPHY_PRESETS.map((preset) => {
              const isActive = typo.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  className={`group rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    isActive
                      ? "border-[#2563eb] bg-[#eff4ff]/70 ring-1 ring-[#2563eb]/20"
                      : "border-border bg-surface-2/45 hover:border-[#2563eb]/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-7 px-2 items-center rounded-lg bg-surface border border-border text-[11px] font-extrabold text-text-primary">
                      Aa · {preset.scaleLabel}
                    </span>
                    {isActive && (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2563eb] text-white">
                        <Check size={11} />
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 text-xs font-bold text-text-primary">{preset.name}</p>
                  <p className="mt-0.5 text-[11px] text-text-muted leading-snug">{preset.tagline}</p>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="xl:col-span-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <Smartphone size={15} className="text-cyan" />
                <span>Global Mobile Scale</span>
              </h2>
              <span className="rounded-lg border border-border bg-surface-2 px-2 py-0.5 font-mono text-xs font-bold text-text-primary">
                {typo.mobileScale}%
              </span>
            </div>
            <p className="text-xs text-text-muted mt-1 leading-relaxed">
              Uniform multiplier applied to all responsive screens under 640px without altering desktop layout.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <input
              type="range"
              min={75}
              max={125}
              step={1}
              value={typo.mobileScale}
              aria-label="Global Mobile Font Scale Percentage"
              onChange={(e) =>
                updateTypography((cur) => ({
                  ...cur,
                  preset: "custom",
                  mobileScale: Number(e.target.value),
                }))
              }
              className="h-2 w-full cursor-pointer accent-[#2563eb]"
            />
            <div className="flex items-center justify-between text-[11px] text-text-muted">
              <span>Compact (75%)</span>
              <button
                type="button"
                onClick={() =>
                  updateTypography((cur) => ({
                    ...cur,
                    preset: "custom",
                    mobileScale: 100,
                  }))
                }
                className="font-semibold text-[#2563eb] hover:underline cursor-pointer"
              >
                Reset 100%
              </button>
              <span>Large (125%)</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Split Studio: Controls (Left) + 1:1 Storefront Live Preview (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Controls Panel */}
        <Card className="xl:col-span-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Website Sections
              </span>
              <span className="text-[11px] text-text-muted">
                {ALL_TYPOGRAPHY_TOKENS.length} visible controls
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Website typography sections">
              {TYPOGRAPHY_SECTIONS.map((sec) => {
                const isActive = activeSectionId === sec.id && !searchFilter.trim();
                const modCount = modifiedPerSection[sec.id] || 0;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSearchFilter("");
                      setActiveSectionId(sec.id);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "border-[#2563eb] bg-[#eff4ff] text-[#2563eb]"
                        : "border-border bg-surface-2/40 text-text-secondary hover:border-border hover:text-text-primary"
                    }`}
                  >
                    <span>{sec.shortLabel}</span>
                    {modCount > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563eb] px-1 text-[10px] font-bold text-white">
                        {modCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search any visible element (e.g. price, FAQ, button)..."
              className="w-full rounded-xl border border-border bg-surface-2/50 py-2 pl-8 pr-8 text-xs text-text-primary placeholder:text-text-muted focus:border-[#2563eb] focus:bg-surface focus:outline-none"
            />
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter("")}
                aria-label="Clear filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {!searchFilter.trim() ? (
            <div className="rounded-xl border border-border bg-surface-2/40 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-text-primary">{activeSection.label}</h3>
                <span className="rounded-md bg-surface px-2 py-0.5 text-[10px] font-semibold text-text-muted border border-border">
                  {activeSection.badge}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-text-muted">{activeSection.description}</p>
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-text-muted px-1">
              <span>
                Showing <strong className="text-text-primary">{displayedTokens.length}</strong> matching elements
              </span>
            </div>
          )}

          <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
            {displayedTokens.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-text-muted">
                No elements matched "{searchFilter}".
              </div>
            ) : (
              displayedTokens.map((token) => (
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
              ))
            )}
          </div>
        </Card>

        {/* Right 1:1 Storefront Live Preview */}
        <Card className="xl:col-span-7 xl:sticky xl:top-20 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-text-primary">
                  Live Storefront Preview — {activeSection.label}
                </h3>
                <span className="rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                  1:1 Real Layout
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
                <MousePointerClick size={12} className="text-[#2563eb]" />
                <span>Click any element in the live page to jump directly to its font control.</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {previewDevice === "desktop" && (
                <button
                  type="button"
                  onClick={() => setZoomMode((z) => (z === "fit" ? "actual" : "fit"))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-[#2563eb]/40 hover:text-[#2563eb] cursor-pointer"
                  title={zoomMode === "fit" ? "Inspect at 100% real pixels" : "Fit full desktop page"}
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
                  <Smartphone size={13} />
                  <span>Mobile ({typo.mobileScale}%)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Outer Responsive Viewport Shell */}
          <div
            ref={viewportWrapRef}
            className="rounded-2xl border border-border bg-surface-2/60 p-2 sm:p-3 overflow-x-auto"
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
                {/* Simulated Real Browser Chrome */}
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
                    {SECTION_URL_MAP[activeSectionId] || "https://visavo.in/"}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                    {isMob ? "375px Mobile" : "1140px Desktop"}
                  </span>
                </div>

                {/* Inner Live Canvas */}
                <div
                  ref={canvasInnerRef}
                  style={{
                    backgroundColor: pv.bg,
                    color: pv.ink,
                    fontFamily: '"Urbanist", "Inter", system-ui, sans-serif',
                  }}
                >
                  {/* Real Navbar for every page except pure Footer preview */}
                  {activeSectionId !== "footer" &&
                    renderNavbar({
                      showInlineSearch:
                        activeSectionId === "countryDetails" ||
                        activeSectionId === "applicationFlow" ||
                        activeSectionId === "content" ||
                        activeSectionId === "account",
                      showDropdown: activeSectionId === "navbar",
                    })}

                  {/* 1. HEADER & NAVBAR CONTEXT */}
                  {activeSectionId === "navbar" && (
                    <div className={isMob ? "px-3.5 py-6 space-y-5" : "px-12 py-10 space-y-8"}>
                      <div
                        className="mx-auto max-w-[680px] flex items-center gap-3 rounded-[14px] pl-6 pr-1.5 py-1.5"
                        style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}
                      >
                        <span className="flex-1 text-lg font-medium" style={{ color: pv.muted }}>
                          {settingsForm.heroSearchPlaceholder || "Search country"}
                        </span>
                        <span
                          className="grid h-12 w-12 place-items-center rounded-[14px]"
                          style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                        >
                          <Search size={20} />
                        </span>
                      </div>
                      <div
                        className="mx-auto max-w-[920px] rounded-[24px] p-6"
                        style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                      >
                        <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: pv.muted }}>
                          Global Body Copy Preview
                        </p>
                        <PreviewTarget
                          tokenKey="baseBodySize"
                          {...sp}
                          as="p"
                          className="leading-relaxed"
                          style={{ color: pv.ink }}
                        >
                          Apply for your e-visa online with guided verification, transparent embassy fees, and real-time passport tracking across 38+ destinations.
                        </PreviewTarget>
                      </div>
                    </div>
                  )}

                  {/* 2. REAL LANDING PAGE */}
                  {activeSectionId === "landing" && (
                    <div className={isMob ? "pb-8" : "pb-12"}>
                      {/* Real Hero Search */}
                      <div className={isMob ? "px-3.5 pt-4 pb-4" : "mx-auto w-[min(680px,calc(100%-48px))] pt-9 pb-8"}>
                        <div
                          className={`flex items-center gap-2.5 rounded-[14px] ${
                            isMob ? "pl-4 pr-1 py-1" : "pl-7 pr-1.5 py-1.5"
                          }`}
                          style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}
                        >
                          <PreviewTarget
                            tokenKey="heroSearchInputSize"
                            {...sp}
                            className="flex-1 truncate font-medium"
                            style={{ color: pv.muted }}
                          >
                            {settingsForm.heroSearchPlaceholder || "Search country"}
                          </PreviewTarget>
                          <span
                            className={`grid shrink-0 place-items-center rounded-[14px] ${
                              isMob ? "h-[42px] w-[42px]" : "h-[48px] w-[48px]"
                            }`}
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            <Search size={isMob ? 19 : 22} />
                          </span>
                        </div>
                      </div>

                      {/* Real 4-column Feature Strip */}
                      <div className={isMob ? "px-3.5 mb-6" : "mx-auto mb-12 w-[min(980px,calc(100%-48px))]"}>
                        <div
                          className={`grid rounded-[26px] ${
                            isMob ? "grid-cols-2 gap-3 p-4" : "grid-cols-4 gap-5 px-7 py-6"
                          }`}
                          style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                        >
                          {heroHighlights.map(({ icon, Icon = icon || Zap, title, body }, i) => (
                            <div key={i} className="flex items-start gap-3">
                              <Icon size={isMob ? 19 : 24} strokeWidth={1.8} style={{ color: pv.accent }} className="shrink-0 mt-0.5" />
                              <div className="min-w-0 space-y-0.5">
                                <PreviewTarget
                                  tokenKey="highlightTitleSize"
                                  {...sp}
                                  as="b"
                                  className="block font-extrabold leading-tight"
                                  style={{ color: pv.ink }}
                                >
                                  {title}
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="highlightBodySize"
                                  {...sp}
                                  as="span"
                                  className="block leading-snug"
                                  style={{ color: pv.muted }}
                                >
                                  {body}
                                </PreviewTarget>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Real Destination Country Cards Grid */}
                      <div className={isMob ? "px-3.5 space-y-4" : "px-8"}>
                        <div className={`grid ${isMob ? "grid-cols-1 gap-4" : "grid-cols-4 gap-6 max-w-[1060px] mx-auto"}`}>
                          {(isMob ? previewCountries.slice(0, 2) : previewCountries).map((country, idx) => {
                            const showHoverPreview = !isMob && idx === 1;
                            const totalFee = computeSampleCountryTotal(country);
                            return (
                              <article
                                key={country._id || country.name || idx}
                                className={`relative flex flex-col justify-between overflow-hidden rounded-[26px] text-white ${
                                  isMob ? "h-[310px] p-4" : "h-[380px] p-4"
                                }`}
                                style={{
                                  background: "linear-gradient(135deg, #3d4a26, #242b17)",
                                  boxShadow: pv.raised,
                                }}
                              >
                                {country.imageUrl && (
                                  <img
                                    src={country.imageUrl}
                                    alt=""
                                    className="absolute inset-0 h-full w-full object-cover"
                                  />
                                )}
                                <div
                                  className="absolute inset-0"
                                  style={{
                                    background: showHoverPreview
                                      ? "linear-gradient(to top, rgba(6,6,24,0.92), rgba(6,6,24,0.38) 65%)"
                                      : "linear-gradient(to top, rgba(6,6,24,0.88), rgba(6,6,24,0) 62%)",
                                  }}
                                />

                                {/* Flag circle top left */}
                                <span className="relative z-10 inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white text-xs font-extrabold text-slate-800 shadow-lg">
                                  {country.flagCode ? (
                                    <img
                                      src={`https://flagcdn.com/w80/${String(country.flagCode).toLowerCase()}.png`}
                                      alt=""
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    country.name?.slice(0, 2).toUpperCase()
                                  )}
                                </span>

                                <div className="relative z-10">
                                  <PreviewTarget
                                    tokenKey="countryCardTitleSize"
                                    {...sp}
                                    as="h3"
                                    className="mb-3 text-center font-extrabold uppercase tracking-tight leading-[1.1] text-white"
                                  >
                                    {country.name}
                                  </PreviewTarget>

                                  {showHoverPreview ? (
                                    <div className="space-y-1.5">
                                      <PreviewTarget
                                        tokenKey="countryCardHoverDocSize"
                                        {...sp}
                                        as="div"
                                        className="font-bold uppercase tracking-[0.12em] text-white/70"
                                      >
                                        Documents Required
                                      </PreviewTarget>
                                      <PreviewTarget
                                        tokenKey="countryCardHoverDocSize"
                                        {...sp}
                                        as="div"
                                        className="flex items-center gap-1.5 font-semibold text-white"
                                      >
                                        <Check size={13} className="text-emerald-400" />
                                        Passport · Photo · Ticket
                                      </PreviewTarget>
                                      <div className="flex items-center justify-between border-t border-white/20 pt-2.5 mt-2">
                                        <PreviewTarget
                                          tokenKey="countryCardHoverDocSize"
                                          {...sp}
                                          className="uppercase tracking-wider text-white/65 font-bold"
                                        >
                                          {country.processingDays || "5-7 days"}
                                        </PreviewTarget>
                                        <PreviewTarget
                                          tokenKey="countryCardHoverDocSize"
                                          {...sp}
                                          className="font-bold text-emerald-300 uppercase"
                                        >
                                          View Visa →
                                        </PreviewTarget>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-3 justify-between gap-1.5 rounded-[14px] bg-black/35 p-2.5 text-center backdrop-blur-[2px]">
                                      <div>
                                        <PreviewTarget
                                          tokenKey="countryCardStatLabelSize"
                                          {...sp}
                                          as="small"
                                          className="block font-bold uppercase tracking-wider text-white/80"
                                        >
                                          Visa type
                                        </PreviewTarget>
                                        <PreviewTarget
                                          tokenKey="countryCardStatValueSize"
                                          {...sp}
                                          as="b"
                                          className="font-semibold text-white truncate block"
                                        >
                                          {country.visaType || "Tourist"}
                                        </PreviewTarget>
                                      </div>
                                      <div>
                                        <PreviewTarget
                                          tokenKey="countryCardStatLabelSize"
                                          {...sp}
                                          as="small"
                                          className="block font-bold uppercase tracking-wider text-white/80"
                                        >
                                          Validity
                                        </PreviewTarget>
                                        <PreviewTarget
                                          tokenKey="countryCardStatValueSize"
                                          {...sp}
                                          as="b"
                                          className="font-semibold text-white"
                                        >
                                          {country.validity || "90 days"}
                                        </PreviewTarget>
                                      </div>
                                      <div>
                                        <PreviewTarget
                                          tokenKey="countryCardStatLabelSize"
                                          {...sp}
                                          as="small"
                                          className="block font-bold uppercase tracking-wider text-white/80"
                                        >
                                          Total fee
                                        </PreviewTarget>
                                        <PreviewTarget
                                          tokenKey="countryCardStatValueSize"
                                          {...sp}
                                          as="b"
                                          className="font-semibold text-white"
                                        >
                                          ₹{totalFee.toLocaleString("en-IN")}
                                        </PreviewTarget>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>

                        <div className="pt-9 text-center">
                          <PreviewTarget
                            tokenKey="primaryButtonSize"
                            {...sp}
                            as="button"
                            className="inline-flex min-h-[48px] items-center justify-center rounded-[14px] px-7 font-semibold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            Load more destinations
                          </PreviewTarget>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. REAL COUNTRY DETAILS / VISA INFO PAGE */}
                  {activeSectionId === "countryDetails" && (
                    <div>
                      {/* Real Sticky Tabs */}
                      <div
                        className="border-b px-6 py-2.5"
                        style={{
                          backgroundColor: pv.surfaceBg,
                          borderColor: pv.line,
                          boxShadow: `0 8px 18px -6px color-mix(in srgb, ${pv.ink} 14%, transparent)`,
                        }}
                      >
                        <div className="mx-auto flex max-w-[1100px] items-center gap-2 overflow-x-auto">
                          {["Info", "How it works", "Why book now?", "Documents Required", "What's included", "FAQs"].map(
                            (tab, idx) => (
                              <PreviewTarget
                                key={tab}
                                tokenKey="countryTabSize"
                                {...sp}
                                as="button"
                                className="h-[42px] shrink-0 rounded-[14px] px-[18px] font-medium whitespace-nowrap"
                                style={
                                  idx === 0
                                    ? {
                                        backgroundColor: pv.bg,
                                        color: pv.accent,
                                        fontWeight: 600,
                                        boxShadow: pv.inset,
                                      }
                                    : { color: pv.muted }
                                }
                              >
                                {tab}
                              </PreviewTarget>
                            )
                          )}
                        </div>
                      </div>

                      <div className={isMob ? "p-3.5 space-y-4" : "mx-auto max-w-[1100px] px-6 py-7 space-y-5"}>
                        <span
                          className="inline-flex h-[38px] items-center gap-2 rounded-[12px] px-4 text-sm font-semibold"
                          style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                        >
                          <ArrowLeft size={15} />
                          Back
                        </span>

                        <div className={isMob ? "space-y-4" : "grid grid-cols-[minmax(0,1fr)_340px] gap-10 items-start"}>
                          <div className="space-y-5">
                            {/* Colored .dp-hero */}
                            <div
                              className="rounded-[26px] p-7 space-y-5"
                              style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.raised }}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-sm font-extrabold text-slate-800 shadow">
                                  {primaryCountry.name.slice(0, 2).toUpperCase()}
                                </span>
                                <PreviewTarget
                                  tokenKey="countryHeroChipSize"
                                  {...sp}
                                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold"
                                  style={{ backgroundColor: "#FFFFFF", color: pv.accent }}
                                >
                                  <BadgeCheck size={14} />
                                  100% Online Process
                                </PreviewTarget>
                              </div>

                              <PreviewTarget
                                tokenKey="countryHeroTitleSize"
                                {...sp}
                                as="h1"
                                className="font-extrabold leading-[1.04] tracking-[-0.03em]"
                              >
                                {primaryCountry.name} Visa
                              </PreviewTarget>

                              <dl className="grid grid-cols-3 gap-4 pt-1">
                                {[
                                  { l: "PROCESSING TIME", v: primaryCountry.processingDays || "5-7 days" },
                                  { l: "STAY PERIOD", v: "30 Days" },
                                  { l: "VALIDITY", v: primaryCountry.validity || "90 days" },
                                ].map((f) => (
                                  <div key={f.l}>
                                    <PreviewTarget
                                      tokenKey="countryHeroMetaLabelSize"
                                      {...sp}
                                      as="dt"
                                      className="uppercase tracking-[0.09em] opacity-80"
                                    >
                                      {f.l}
                                    </PreviewTarget>
                                    <PreviewTarget
                                      tokenKey="countryHeroMetaValueSize"
                                      {...sp}
                                      as="dd"
                                      className="mt-1 font-semibold"
                                    >
                                      {f.v}
                                    </PreviewTarget>
                                  </div>
                                ))}
                              </dl>
                            </div>

                            {/* .dp-section */}
                            <section className="rounded-[26px] p-7 space-y-4" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                              <PreviewTarget
                                tokenKey="countrySectionHeadingSize"
                                {...sp}
                                as="h2"
                                className="font-extrabold tracking-[-0.03em]"
                                style={{ color: pv.ink }}
                              >
                                Documents Required
                              </PreviewTarget>
                              <div className={isMob ? "space-y-3" : "grid grid-cols-2 gap-3.5"}>
                                {[
                                  { t: "Original Passport", d: "Minimum 6 months validity from departure date." },
                                  { t: "Passport Photograph", d: "Recent white-background digital photo." },
                                ].map((doc) => (
                                  <article
                                    key={doc.t}
                                    className="flex items-start gap-3 rounded-[18px] p-4"
                                    style={{ boxShadow: pv.inset }}
                                  >
                                    <FileText size={18} style={{ color: pv.accent }} className="mt-0.5 shrink-0" />
                                    <div className="space-y-1">
                                      <PreviewTarget
                                        tokenKey="countryCardItemTitleSize"
                                        {...sp}
                                        as="b"
                                        className="block font-semibold"
                                        style={{ color: pv.ink }}
                                      >
                                        {doc.t}
                                      </PreviewTarget>
                                      <PreviewTarget
                                        tokenKey="countrySectionBodySize"
                                        {...sp}
                                        as="p"
                                        style={{ color: pv.muted }}
                                      >
                                        {doc.d}
                                      </PreviewTarget>
                                    </div>
                                  </article>
                                ))}
                              </div>
                            </section>
                          </div>

                          {/* Sticky .dp-price-card */}
                          <aside
                            className="rounded-[26px] p-6 space-y-4"
                            style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                          >
                            <PreviewTarget
                              tokenKey="countryPriceCardTitleSize"
                              {...sp}
                              as="h2"
                              className="font-extrabold"
                              style={{ color: pv.ink }}
                            >
                              Apply for {primaryCountry.name}
                            </PreviewTarget>
                            <div
                              className="flex items-center justify-between rounded-[15px] px-3 py-2 font-bold"
                              style={{ boxShadow: pv.inset }}
                            >
                              <PreviewTarget tokenKey="countryPriceLineSize" {...sp} className="inline-flex items-center gap-2">
                                <Users size={16} /> Travellers
                              </PreviewTarget>
                              <div className="flex items-center gap-2.5">
                                <span className="grid h-8 w-8 place-items-center rounded-full" style={{ backgroundColor: pv.bg, boxShadow: pv.btnShadow }}>
                                  <Minus size={14} />
                                </span>
                                <b>1</b>
                                <span className="grid h-8 w-8 place-items-center rounded-full" style={{ backgroundColor: pv.bg, boxShadow: pv.btnShadow }}>
                                  <Plus size={14} />
                                </span>
                              </div>
                            </div>

                            <div className="rounded-[15px] p-4 text-center" style={{ boxShadow: pv.inset }}>
                              <PreviewTarget
                                tokenKey="countryPriceLineSize"
                                {...sp}
                                as="small"
                                className="block uppercase tracking-[0.09em]"
                                style={{ color: pv.muted }}
                              >
                                To be paid now
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="countryPriceTotalSize"
                                {...sp}
                                as="strong"
                                className="mt-1 block font-bold tracking-[-0.03em]"
                                style={{ color: pv.ink }}
                              >
                                ₹{primaryTotal.toLocaleString("en-IN")}
                              </PreviewTarget>
                            </div>

                            <div className="space-y-1">
                              <PreviewTarget
                                tokenKey="countryPriceLineSize"
                                {...sp}
                                as="div"
                                className="flex justify-between py-1"
                                style={{ color: pv.muted }}
                              >
                                <span>Government fee</span>
                                <span style={{ color: pv.ink }}>₹{Math.round(primaryTotal * 0.72).toLocaleString("en-IN")}</span>
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="countryPriceLineSize"
                                {...sp}
                                as="div"
                                className="flex justify-between py-1"
                                style={{ color: pv.muted }}
                              >
                                <span>Our fee</span>
                                <span style={{ color: pv.ink }}>₹{Math.round(primaryTotal * 0.28).toLocaleString("en-IN")}</span>
                              </PreviewTarget>
                            </div>

                            <PreviewTarget
                              tokenKey="primaryButtonSize"
                              {...sp}
                              as="button"
                              className="w-full min-h-[49px] rounded-[14px] font-semibold"
                              style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                            >
                              Start your application
                            </PreviewTarget>
                          </aside>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4. REAL START APPLICATION & PAYMENT SUMMARY */}
                  {activeSectionId === "applicationFlow" && (
                    <div className={isMob ? "p-3.5 space-y-4" : "mx-auto max-w-[1100px] px-6 py-7 space-y-5"}>
                      <div className="space-y-2">
                        <span
                          className="inline-flex h-[38px] items-center gap-2 rounded-[12px] px-4 text-sm font-semibold"
                          style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                        >
                          <ArrowLeft size={15} /> Back
                        </span>
                        <PreviewTarget
                          tokenKey="appFormLabelSize"
                          {...sp}
                          as="div"
                          className="font-bold uppercase tracking-[0.08em]"
                          style={{ color: pv.accent }}
                        >
                          {primaryCountry.name} · {primaryCountry.visaType || "Tourist Visa"}
                        </PreviewTarget>
                        <PreviewTarget
                          tokenKey="appPageTitleSize"
                          {...sp}
                          as="h1"
                          className="font-extrabold tracking-[-0.03em]"
                          style={{ color: pv.ink }}
                        >
                          Start your application
                        </PreviewTarget>
                      </div>

                      <div className={isMob ? "space-y-4" : "grid grid-cols-[minmax(0,1fr)_360px] gap-6 items-start"}>
                        <div className="space-y-4">
                          <section className="rounded-[26px] p-6 space-y-4" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <PreviewTarget
                              tokenKey="appSectionHeadingSize"
                              {...sp}
                              as="h2"
                              className="flex items-center gap-2 font-bold"
                              style={{ color: pv.ink }}
                            >
                              <CalendarDays size={18} style={{ color: pv.accent }} />
                              Visa Type &amp; Travel Dates
                            </PreviewTarget>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="space-y-1.5">
                                <PreviewTarget
                                  tokenKey="appFormLabelSize"
                                  {...sp}
                                  as="label"
                                  className="block font-bold uppercase tracking-wider"
                                  style={{ color: pv.muted }}
                                >
                                  Visa Category
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="appFormInputSize"
                                  {...sp}
                                  as="div"
                                  className="flex items-center justify-between rounded-[14px] px-3.5 py-3 font-medium"
                                  style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.inset }}
                                >
                                  <span>Tourist e-Visa (30 Days)</span>
                                  <ChevronDown size={16} />
                                </PreviewTarget>
                              </div>
                              <div className="space-y-1.5">
                                <PreviewTarget
                                  tokenKey="appFormLabelSize"
                                  {...sp}
                                  as="label"
                                  className="block font-bold uppercase tracking-wider"
                                  style={{ color: pv.muted }}
                                >
                                  Intended Travel Date
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="appFormInputSize"
                                  {...sp}
                                  as="div"
                                  className="flex items-center gap-2 rounded-[14px] px-3.5 py-3 font-medium"
                                  style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.inset }}
                                >
                                  <Calendar size={15} style={{ color: pv.accent }} />
                                  <span>15 Dec 2026 — 22 Dec 2026</span>
                                </PreviewTarget>
                              </div>
                            </div>
                          </section>

                          <section className="rounded-[26px] p-6 space-y-3" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                            <PreviewTarget
                              tokenKey="appSectionHeadingSize"
                              {...sp}
                              as="h2"
                              className="flex items-center gap-2 font-bold"
                              style={{ color: pv.ink }}
                            >
                              <Users size={18} style={{ color: pv.accent }} />
                              Traveler 1 · Documents
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="appFormInputSize"
                              {...sp}
                              as="div"
                              className="flex items-center justify-between rounded-[14px] px-4 py-3 font-medium"
                              style={{ boxShadow: pv.inset, color: pv.ink }}
                            >
                              <span>Passport Front &amp; Photo</span>
                              <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ backgroundColor: pv.surfaceBg, color: pv.accent }}>
                                Ready to upload
                              </span>
                            </PreviewTarget>
                          </section>
                        </div>

                        {/* Payment Summary Right Card */}
                        <aside className="rounded-[26px] p-6 space-y-4" style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}>
                          <PreviewTarget
                            tokenKey="appSectionHeadingSize"
                            {...sp}
                            as="h2"
                            className="font-extrabold"
                            style={{ color: pv.ink }}
                          >
                            Payment Summary
                          </PreviewTarget>
                          <div className="rounded-[20px] p-5 text-center" style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.raised }}>
                            <PreviewTarget
                              tokenKey="appFormLabelSize"
                              {...sp}
                              as="small"
                              className="block uppercase tracking-[0.16em] font-bold opacity-85"
                            >
                              Amount to be paid now
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="summaryTotalSize"
                              {...sp}
                              as="strong"
                              className="mt-1 block font-extrabold tracking-tight leading-tight"
                            >
                              ₹{(primaryTotal * 2).toLocaleString("en-IN")}
                            </PreviewTarget>
                            <span className="mt-0.5 block text-xs opacity-90">2 travelers</span>
                          </div>
                          <div className="space-y-2">
                            <PreviewTarget
                              tokenKey="appFormInputSize"
                              {...sp}
                              as="div"
                              className="flex justify-between"
                              style={{ color: pv.muted }}
                            >
                              <span>Government Fee × 2</span>
                              <b style={{ color: pv.ink }}>₹{Math.round(primaryTotal * 1.44).toLocaleString("en-IN")}</b>
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="appFormInputSize"
                              {...sp}
                              as="div"
                              className="flex justify-between"
                              style={{ color: pv.muted }}
                            >
                              <span>Service Fee + GST</span>
                              <b style={{ color: pv.ink }}>₹{Math.round(primaryTotal * 0.56).toLocaleString("en-IN")}</b>
                            </PreviewTarget>
                          </div>
                          <PreviewTarget
                            tokenKey="primaryButtonSize"
                            {...sp}
                            as="button"
                            className="w-full min-h-[50px] rounded-[14px] font-extrabold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            Continue to Pay ₹{(primaryTotal * 2).toLocaleString("en-IN")}
                          </PreviewTarget>
                        </aside>
                      </div>
                    </div>
                  )}

                  {/* 5. REAL BLOG, TESTIMONIALS & STATIC PAGES */}
                  {activeSectionId === "content" && (
                    <div className="space-y-7 pb-8">
                      {/* Real Blog Hero */}
                      <section className="relative overflow-hidden px-6 py-10 text-center text-white">
                        <div
                          className="absolute inset-0"
                          style={{
                            background: `linear-gradient(135deg, ${pv.ink}, ${pv.accent})`,
                          }}
                        />
                        <div className="relative z-10 mx-auto max-w-2xl space-y-3">
                          <span className="inline-block rounded-full border border-white/25 bg-white/10 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.22em]">
                            Visa &amp; Voyage Journal
                          </span>
                          <PreviewTarget
                            tokenKey="blogHeroTitleSize"
                            {...sp}
                            as="h1"
                            className="font-extrabold leading-tight"
                            style={{ color: pv.bg }}
                          >
                            Blog &amp; Articles
                          </PreviewTarget>
                          <p className="text-sm opacity-85" style={{ color: pv.bg }}>
                            Visa updates, country guides, and travel tips handpicked by our specialists.
                          </p>
                        </div>
                      </section>

                      <div className={isMob ? "px-3.5 space-y-6" : "mx-auto max-w-[1060px] px-6 space-y-8"}>
                        <div className={`grid gap-5 ${isMob ? "grid-cols-1" : "grid-cols-2"}`}>
                          {[
                            { title: "Schengen Tourist Visa Checklist 2026", cat: "Visa Guide" },
                            { title: "Top 10 Easy e-Visa Destinations", cat: "Travel Tips" },
                          ].map((post) => (
                            <article
                              key={post.title}
                              className="overflow-hidden rounded-[22px] border"
                              style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                            >
                              <div
                                className="relative h-36"
                                style={{ background: `linear-gradient(135deg, ${pv.surfaceBg}, ${pv.accent})` }}
                              >
                                <span
                                  className="absolute top-3 left-3 rounded-xl px-2.5 py-1.5 text-center text-xs font-extrabold leading-none"
                                  style={{ backgroundColor: pv.ink, color: pv.bg }}
                                >
                                  14 DEC
                                </span>
                                <span
                                  className="absolute top-3 right-3 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider"
                                  style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                                >
                                  {post.cat}
                                </span>
                              </div>
                              <div className="p-5 space-y-2">
                                <PreviewTarget
                                  tokenKey="blogCardTitleSize"
                                  {...sp}
                                  as="h3"
                                  className="font-extrabold leading-snug"
                                  style={{ color: pv.ink }}
                                >
                                  {post.title}
                                </PreviewTarget>
                                <PreviewTarget
                                  tokenKey="blogProseBodySize"
                                  {...sp}
                                  as="p"
                                  className="leading-relaxed"
                                  style={{ color: pv.muted }}
                                >
                                  Step-by-step passport validity rules, flight itinerary formatting, and embassy tips.
                                </PreviewTarget>
                              </div>
                            </article>
                          ))}
                        </div>

                        {/* Testimonials Block */}
                        <div className="space-y-4">
                          <div className="text-center space-y-1">
                            <PreviewTarget
                              tokenKey="testimonialHeadingSize"
                              {...sp}
                              as="h2"
                              className="font-bold text-[#0F172A]"
                            >
                              Why Travelers Choose Us
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="testimonialBodySize"
                              {...sp}
                              as="p"
                              className="text-slate-500"
                            >
                              Real experiences from our valued customers around the world
                            </PreviewTarget>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="rounded-[20px] bg-white p-5 shadow-sm border border-slate-100 space-y-3">
                              <Quote size={20} className="text-[#0252D5]" />
                              <PreviewTarget
                                tokenKey="testimonialBodySize"
                                {...sp}
                                as="p"
                                className="text-slate-600 leading-relaxed"
                              >
                                “Very fast Schengen turnaround! All documents checked cleanly before embassy submission.”
                              </PreviewTarget>
                            </div>
                            <div className="rounded-[20px] bg-[#0252D5] p-5 text-white shadow-sm space-y-3">
                              <Quote size={20} className="text-white/80" />
                              <PreviewTarget
                                tokenKey="testimonialBodySize"
                                {...sp}
                                as="p"
                                className="text-white leading-relaxed"
                              >
                                “Best support team — got my UAE family visa approved in 48 hours.”
                              </PreviewTarget>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 6. REAL USER DASHBOARD & BOARDING PASSES */}
                  {activeSectionId === "account" && (
                    <div className={isMob ? "px-3.5 py-5 space-y-4" : "mx-auto max-w-[1060px] px-8 py-7 space-y-6"}>
                      <PreviewTarget
                        tokenKey="dashboardTabSize"
                        {...sp}
                        as="button"
                        className="inline-flex items-center gap-2 rounded-[12px] px-4 py-2 font-medium"
                        style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                      >
                        <ArrowLeft size={15} />
                        Back to homepage
                      </PreviewTarget>

                      <div className="flex flex-wrap items-end justify-between gap-4">
                        <div className="space-y-1">
                          <PreviewTarget
                            tokenKey="dashboardHeadingSize"
                            {...sp}
                            as="h1"
                            className="font-semibold tracking-[-0.02em] leading-[1.15]"
                            style={{ color: pv.ink }}
                          >
                            Your visa applications
                          </PreviewTarget>
                          <PreviewTarget
                            tokenKey="dashboardCardBodySize"
                            {...sp}
                            as="p"
                            style={{ color: pv.muted }}
                          >
                            Track every application and finish what's pending.
                          </PreviewTarget>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-[12px] px-4 py-2 text-xs font-semibold"
                            style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                          >
                            <User size={14} /> My profile
                          </span>
                          <span
                            className="inline-flex items-center gap-1.5 rounded-[12px] px-4 py-2 text-xs font-semibold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            <PlusCircle size={14} /> New application
                          </span>
                        </div>
                      </div>

                      {/* Segmented Tabs (.ud-tabs) */}
                      <div className="flex justify-center">
                        <div className="inline-flex flex-wrap gap-2 rounded-[20px] p-2" style={{ backgroundColor: pv.bg, boxShadow: pv.inset }}>
                          {[
                            { l: "All", c: 3, active: true },
                            { l: "Pending", c: 1, active: false },
                            { l: "Paid", c: 2, active: false },
                            { l: "Approved", c: 1, active: false },
                          ].map((t) => (
                            <PreviewTarget
                              key={t.l}
                              tokenKey="dashboardTabSize"
                              {...sp}
                              as="button"
                              className="inline-flex items-center gap-2.5 rounded-[15px] px-5 py-2.5 font-medium"
                              style={
                                t.active
                                  ? { backgroundColor: pv.bg, color: pv.accent, fontWeight: 600, boxShadow: pv.btnShadow }
                                  : { color: pv.muted }
                              }
                            >
                              <span>{t.l}</span>
                              <span className="text-xs font-semibold opacity-80">{t.c}</span>
                            </PreviewTarget>
                          ))}
                        </div>
                      </div>

                      {/* Alert Banner (.ud-alert) */}
                      <div
                        className="flex flex-wrap items-center gap-4 rounded-[22px] border p-4"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${pv.accent} 12%, ${pv.bg})`,
                          borderColor: `color-mix(in srgb, ${pv.accent} 22%, transparent)`,
                          boxShadow: pv.raised,
                        }}
                      >
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px]" style={{ backgroundColor: pv.bg, color: pv.accent, boxShadow: pv.inset }}>
                          <AlertTriangle size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} as="strong" className="block font-semibold" style={{ color: pv.ink }}>
                            1 application needs your action
                          </PreviewTarget>
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} as="p" style={{ color: pv.muted }}>
                            Most urgent: {primaryCountry.name}, travel 15 Dec 2026.
                          </PreviewTarget>
                        </div>
                        <span className="rounded-[14px] px-4 py-2 text-xs font-semibold" style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}>
                          Pay ₹{primaryTotal.toLocaleString("en-IN")}
                        </span>
                      </div>

                      {/* Real 3-column Boarding Pass Card (.ud-bp) */}
                      <article
                        className={`rounded-[24px] overflow-hidden ${
                          isMob ? "p-4 space-y-4" : "grid grid-cols-[220px_minmax(0,1fr)_220px]"
                        }`}
                        style={{ backgroundColor: pv.bg, boxShadow: pv.raised }}
                      >
                        <div className={isMob ? "flex items-center gap-3" : "flex flex-col items-center justify-center p-5 text-center gap-2"}>
                          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white font-extrabold text-slate-800 shadow">
                            {primaryCountry.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div>
                            <PreviewTarget
                              tokenKey="dashboardCardTitleSize"
                              {...sp}
                              as="h3"
                              className="font-semibold"
                              style={{ color: pv.ink }}
                            >
                              {primaryCountry.name}
                            </PreviewTarget>
                            <span className="mt-1 inline-block rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              Approved
                            </span>
                          </div>
                        </div>

                        <div
                          className={`grid grid-cols-2 gap-3.5 content-center ${
                            isMob ? "border-y border-dashed py-3" : "border-x border-dashed px-6 py-5"
                          }`}
                          style={{ borderColor: pv.line }}
                        >
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="font-mono truncate" style={{ color: pv.muted }}>
                            App ID: 1045612
                          </PreviewTarget>
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="truncate" style={{ color: pv.ink }}>
                            {primaryCountry.visaType || "Tourist Visa"}
                          </PreviewTarget>
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="inline-flex items-center gap-1.5" style={{ color: pv.ink }}>
                            <Calendar size={14} style={{ color: pv.muted }} /> Applied: 11 Dec
                          </PreviewTarget>
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="inline-flex items-center gap-1.5" style={{ color: pv.ink }}>
                            <Plane size={14} style={{ color: pv.muted }} /> Travel: 15 Dec
                          </PreviewTarget>
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="inline-flex items-center gap-1.5 text-emerald-700">
                            <Upload size={14} /> Docs uploaded
                          </PreviewTarget>
                          <PreviewTarget tokenKey="dashboardCardBodySize" {...sp} className="inline-flex items-center gap-1.5 text-amber-700">
                            <ExternalLink size={14} /> Drive optional
                          </PreviewTarget>
                        </div>

                        <div className={isMob ? "flex items-center justify-between pt-1" : "flex flex-col items-end justify-center p-5 text-right gap-1.5"}>
                          <PreviewTarget
                            tokenKey="dashboardCardTitleSize"
                            {...sp}
                            as="div"
                            className="font-semibold"
                            style={{ color: pv.ink }}
                          >
                            ₹{(primaryTotal * 2).toLocaleString("en-IN")}
                          </PreviewTarget>
                          <PreviewTarget
                            tokenKey="dashboardCardBodySize"
                            {...sp}
                            as="div"
                            style={{ color: pv.muted }}
                          >
                            Travel in 2 days
                          </PreviewTarget>
                          <span
                            className="mt-1 inline-flex items-center rounded-[12px] px-4 py-2 text-xs font-semibold"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                          >
                            View Application
                          </span>
                        </div>
                      </article>
                    </div>
                  )}

                  {/* 7. REAL FOOTER */}
                  {activeSectionId === "footer" && renderFooter()}
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
