import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock,
  Eye,
  Heart,
  Laptop,
  Link as LinkIcon,
  Maximize2,
  MessageCircle,
  Minimize2,
  MousePointerClick,
  RotateCcw,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Tag as TagIcon,
  Type,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import { api, SERVER_URL } from "../../store/authStore";
import {
  BLOG_PAGE_TOKENS,
  DEFAULT_FRONTEND_TYPOGRAPHY,
  INSIDE_BLOG_TOKENS,
  computeMobilePreviewPx,
  sanitizeFrontendTypographyState,
} from "../../constants/typographyConfig";
import {
  PreviewTarget,
  TokenControlCard,
  buildPreviewPalette,
} from "../admin/TypographyControlsShared";

const DEFAULT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1600&q=70";
const FALLBACK_THUMB =
  "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=800&q=70";

const SAMPLE_POSTS = [
  {
    _id: "sample-1",
    slug: "uk-work-visa-sponsorship-2026",
    title: "UK Work Visa Sponsorship: Updated Salary Thresholds Explained",
    shortDescription:
      "The UK Home Office has raised salary floors for sponsored work visas. Find out the new general and shortage occupation requirements before applying.",
    category: { name: "Work Visa" },
    publishedAt: "2026-06-03T10:00:00.000Z",
    likesCount: 14,
    commentsCount: 3,
    viewsCount: 418,
    thumbnail: FALLBACK_THUMB,
    tags: ["UK Visa", "Work Permit", "2026 Rules"],
  },
  {
    _id: "sample-2",
    slug: "schengen-tourist-visa-checklist",
    title: "Complete Checklist for Schengen Tourist Visa Applications",
    shortDescription:
      "Everything you need to prepare: passport validity, confirmed itinerary, bank statements, and embassy appointment tips for faster approval.",
    category: { name: "Flight" },
    publishedAt: "2026-07-31T10:00:00.000Z",
    likesCount: 9,
    commentsCount: 2,
    viewsCount: 284,
    thumbnail: DEFAULT_HERO_IMAGE,
    tags: ["Schengen", "Checklist"],
  },
  {
    _id: "sample-3",
    slug: "uae-express-evisa-guide",
    title: "UAE Express e-Visa Processing: Documents & Timeline Guide",
    shortDescription:
      "How fast digital verification works for Dubai tourist visas and common document mistakes that delay approval.",
    category: { name: "Visa Guide" },
    publishedAt: "2026-12-08T10:00:00.000Z",
    likesCount: 6,
    commentsCount: 1,
    viewsCount: 192,
    thumbnail: FALLBACK_THUMB,
    tags: ["Dubai", "e-Visa"],
  },
];

const resolveAssetUrl = (value) => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/")) return `${SERVER_URL}${url}`;
  return `${SERVER_URL}/${url}`;
};

const formatDayBadge = (iso) => {
  if (!iso) return { day: "03", month: "JUN" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: "03", month: "JUN" };
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
};

const formatShortDate = (iso) => {
  if (!iso) return "3rd Jun 2026";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "3rd Jun 2026";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

/**
 * Contextual Typography & Live 1:1 Preview Studio embedded directly inside Header > Blogs.
 * mode = "blogs" (BlogListingPage) | "inside-blog" (BlogDetailsPage)
 */
export default function BlogTypographyStudio({
  mode = "blogs", // "blogs" | "inside-blog"
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
}) {
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [zoomMode, setZoomMode] = useState("fit"); // "fit" | "actual"
  const [inspectedKey, setInspectedKey] = useState(null);
  const [realPosts, setRealPosts] = useState([]);
  const [realCategories, setRealCategories] = useState([]);
  const [selectedPostIdx, setSelectedPostIdx] = useState(0);
  const controlRefs = useRef({});
  const controlsScrollRef = useRef(null);
  const viewportWrapRef = useRef(null);
  const canvasInnerRef = useRef(null);
  const [viewportWidth, setViewportWidth] = useState(760);
  const [canvasHeight, setCanvasHeight] = useState(720);

  const isInsideBlog = mode === "inside-blog";
  const activeTokens = isInsideBlog ? INSIDE_BLOG_TOKENS : BLOG_PAGE_TOKENS;

  // Always start controls list, preview scroll, and page top cleanly when switching between Blogs & Inside Blogs
  useEffect(() => {
    setInspectedKey(null);
    if (controlsScrollRef.current) controlsScrollRef.current.scrollTop = 0;
    if (viewportWrapRef.current) {
      viewportWrapRef.current.scrollTop = 0;
      viewportWrapRef.current.scrollLeft = 0;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [mode]);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      api.get("/admin/blogs", { params: { page: 1, limit: 6, status: "published" } }),
      api.get("/admin/blog-categories"),
    ]).then(([postsRes, catsRes]) => {
      if (!alive) return;
      if (postsRes.status === "fulfilled" && postsRes.value?.data?.success && Array.isArray(postsRes.value.data.data)) {
        const loaded = postsRes.value.data.data;
        setRealPosts(loaded);
        const richIdx = loaded.findIndex((p) => String(p?.title || "").trim().length > 8);
        if (richIdx >= 0) setSelectedPostIdx(richIdx);
      }
      if (catsRes.status === "fulfilled" && catsRes.value?.data?.success && Array.isArray(catsRes.value.data.data)) {
        setRealCategories(catsRes.value.data.data);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const typo = useMemo(
    () => sanitizeFrontendTypographyState(settingsForm.frontendTypography),
    [settingsForm.frontendTypography]
  );

  const pv = useMemo(
    () => buildPreviewPalette(settingsForm.frontendTheme),
    [settingsForm.frontendTheme]
  );

  const postsForPreview = useMemo(() => {
    if (realPosts.length >= 3) return realPosts.slice(0, 3);
    if (realPosts.length > 0) return [...realPosts, ...SAMPLE_POSTS].slice(0, 3);
    return SAMPLE_POSTS;
  }, [realPosts]);

  const activeArticle = postsForPreview[selectedPostIdx] || postsForPreview[0] || SAMPLE_POSTS[0];

  const categoriesForPreview = useMemo(() => {
    const names = realCategories.map((c) => c?.name).filter(Boolean);
    return ["Home", ...(names.length ? names.slice(0, 5) : ["Work Visa", "Flight", "Travel Tips"])];
  }, [realCategories]);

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
        setCanvasHeight(canvasInnerRef.current.scrollHeight || 720);
      }
    };
    updateDims();

    const observer = new ResizeObserver(updateDims);
    if (wrapEl) observer.observe(wrapEl);
    if (innerEl) observer.observe(innerEl);
    return () => observer.disconnect();
  }, [mode, previewDevice, zoomMode, typo, postsForPreview, selectedPostIdx]);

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
    saveSettingsPartial(
      "frontend-typography",
      { frontendTypography: typo },
      `${isInsideBlog ? "Inside Blog" : "Blogs page"} font sizes saved.`
    );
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
      {/* Contextual Studio Toolbar */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-cyan/12 border border-cyan/25 text-cyan grid place-items-center shrink-0">
              <Type size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-text-primary">
                  {isInsideBlog ? "Inside Blogs — Article Font Size & Preview" : "Blogs Page — Listing Font Size & Preview"}
                </h2>
                {modifiedCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-[#eff4ff] border border-[#cfe0ff] px-2.5 py-0.5 text-[11px] font-bold text-[#2563eb]">
                    {modifiedCount} customized
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                {isInsideBlog
                  ? "Control headline, summary, article H2/H3, prose paragraphs, sidebar & comments font sizes with a full live article preview."
                  : "Control Blog hero, searchbar, category bar, section headings, card titles & excerpt font sizes with a live /blog preview."}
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
              onClick={handleResetSection}
            >
              Reset {isInsideBlog ? "Inside Blog" : "Blogs"} Defaults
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
        {/* Left: Compact Focused Controls (4 cols) */}
        <Card className="xl:col-span-4 flex flex-col space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border shrink-0">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
              {isInsideBlog ? "Inside Blog Controls" : "Blogs Page Controls"} ({activeTokens.length})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-600">
              Auto-Responsive
            </span>
          </div>

          {/* Sliders */}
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

        {/* Right: Spacious 8-Col 1:1 Storefront Preview */}
        <Card className="xl:col-span-8 flex flex-col space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-text-primary">
                  {isInsideBlog ? "Live Preview — /blog/:slug (Inside Blog)" : "Live Preview — /blog (Blogs Page)"}
                </h3>
                <span className="rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                  Live Posts Synced
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
                <MousePointerClick size={12} className="text-[#2563eb]" />
                <span>Click any text in the preview below to highlight &amp; edit its exact font size.</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isInsideBlog && postsForPreview.length > 1 && (
                <select
                  value={selectedPostIdx}
                  onChange={(e) => setSelectedPostIdx(Number(e.target.value))}
                  aria-label="Choose blog post to preview"
                  className="max-w-[200px] truncate rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-text-primary focus:border-[#2563eb] focus:outline-none cursor-pointer"
                >
                  {postsForPreview.map((p, i) => (
                    <option key={p._id || i} value={i}>
                      {p.title}
                    </option>
                  ))}
                </select>
              )}

              {previewDevice === "desktop" && (
                <button
                  type="button"
                  onClick={() => setZoomMode((z) => (z === "fit" ? "actual" : "fit"))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-[#2563eb]/40 hover:text-[#2563eb] cursor-pointer"
                  title={zoomMode === "fit" ? "Inspect at 100% pixels" : "Fit full desktop page"}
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
                    {isInsideBlog
                      ? `https://visavo.in/blog/${activeArticle.slug || "article"}`
                      : "https://visavo.in/blog"}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                    {isMob ? "375px Mobile" : "1140px Desktop"}
                  </span>
                </div>

                {/* Inner Storefront Replica */}
                <div
                  ref={canvasInnerRef}
                  style={{
                    backgroundColor: pv.bg,
                    color: pv.ink,
                    fontFamily: '"Urbanist", "Inter", system-ui, sans-serif',
                  }}
                >
                  {/* Storefront Navbar */}
                  <div
                    className={`flex items-center justify-between border-b ${
                      isMob ? "h-[56px] px-3.5" : "h-[68px] px-10"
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
                    <div className="flex items-center gap-2.5">
                      {!isMob && (
                        <span
                          className="inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-xs font-semibold"
                          style={{ backgroundColor: pv.bg, color: pv.ink, boxShadow: pv.btnShadow }}
                        >
                          <BookOpen size={14} /> Blog
                        </span>
                      )}
                      <span
                        className="inline-flex h-10 items-center rounded-[12px] px-4 text-xs font-semibold"
                        style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.btnShadow }}
                      >
                        Log in
                      </span>
                    </div>
                  </div>

                  {/* ==================== BLOGS LISTING PAGE (/blog) ==================== */}
                  {!isInsideBlog && (
                    <div className="pb-12">
                      {/* Hero */}
                      <section className="relative overflow-hidden">
                        <img
                          src={DEFAULT_HERO_IMAGE}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-[#2D2B22]/85 via-[#2D2B22]/75 to-[#4e632d]/80" />

                        <div className={`relative mx-auto max-w-5xl text-center text-white ${isMob ? "px-4 pt-5 pb-12" : "px-8 pt-8 pb-20"}`}>
                          <div className="mb-6 flex justify-start">
                            <span
                              className="inline-flex h-9 items-center gap-2 rounded-[11px] px-3.5 text-xs font-semibold"
                              style={{ backgroundColor: pv.bg, color: pv.ink }}
                            >
                              <ArrowLeft size={14} /> Back to Home
                            </span>
                          </div>

                          <div className="space-y-3">
                            <div>
                              <PreviewTarget
                                tokenKey="blogHeroBadgeSize"
                                {...sp}
                                as="p"
                                className="inline-flex items-center rounded-full border border-[#EEDFC7]/25 bg-[#EEDFC7]/10 px-4 py-1 font-bold uppercase tracking-[0.22em] text-[#EEDFC7]"
                              >
                                Visa &amp; Voyage Journal
                              </PreviewTarget>
                            </div>

                            <PreviewTarget
                              tokenKey="blogHeroTitleSize"
                              {...sp}
                              as="h1"
                              className="font-extrabold leading-tight tracking-tight text-[#EEDFC7]"
                            >
                              Blog <span className="italic font-light text-[#dfd2bc]">&amp; Articles</span>
                            </PreviewTarget>

                            <PreviewTarget
                              tokenKey="blogHeroSubtitleSize"
                              {...sp}
                              as="p"
                              className="mx-auto max-w-2xl leading-relaxed text-[#EEDFC7]/85"
                            >
                              Visa updates, country guides, and travel tips from our team — handpicked to help you plan smarter and travel further.
                            </PreviewTarget>
                          </div>

                          {/* Search */}
                          <div className="mx-auto mt-7 flex max-w-xl items-center gap-2 rounded-2xl border border-[#2D2B22]/15 bg-[#EEDFC7]/95 p-1.5 shadow-xl">
                            <span className="pl-3 text-[#607938]">
                              <Search size={16} />
                            </span>
                            <PreviewTarget
                              tokenKey="blogSearchInputSize"
                              {...sp}
                              className="flex-1 text-left font-medium text-[#6E6A59] px-2 py-2 truncate"
                            >
                              Search articles, countries, visas…
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="blogSearchInputSize"
                              {...sp}
                              as="button"
                              className="shrink-0 rounded-xl bg-[#607938] px-5 py-2.5 font-bold text-white shadow"
                            >
                              Search
                            </PreviewTarget>
                          </div>
                        </div>

                        <div
                          className="absolute -bottom-px left-0 right-0 h-7 [clip-path:polygon(0_70%,25%_30%,50%_70%,75%_30%,100%_70%,100%_100%,0_100%)]"
                          style={{ backgroundColor: pv.bg }}
                        />
                      </section>

                      {/* Sticky Category Bar */}
                      <div
                        className="border-b px-6 py-2.5"
                        style={{
                          backgroundColor: pv.surfaceBg,
                          borderColor: pv.line,
                          boxShadow: `0 8px 18px -6px color-mix(in srgb, ${pv.ink} 14%, transparent)`,
                        }}
                      >
                        <div className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto">
                          {categoriesForPreview.map((cat, idx) => (
                            <PreviewTarget
                              key={cat}
                              tokenKey="blogCategoryTabSize"
                              {...sp}
                              as="button"
                              className="h-[40px] shrink-0 whitespace-nowrap rounded-[13px] px-4 transition-all"
                              style={
                                idx === 0
                                  ? { backgroundColor: pv.bg, color: pv.accent, fontWeight: 600, boxShadow: pv.inset }
                                  : { color: pv.muted, fontWeight: 500 }
                              }
                            >
                              {cat}
                            </PreviewTarget>
                          ))}
                        </div>
                      </div>

                      {/* Blog Grid */}
                      <div className={isMob ? "px-4 pt-6 space-y-5" : "mx-auto max-w-6xl px-6 pt-9 space-y-6"}>
                        <div>
                          <PreviewTarget
                            tokenKey="blogGridHeadingSize"
                            {...sp}
                            as="h2"
                            className="font-extrabold tracking-tight"
                            style={{ color: pv.ink }}
                          >
                            Latest News &amp; Articles
                          </PreviewTarget>
                          <p className="mt-1 text-xs font-medium" style={{ color: pv.muted }}>
                            {realPosts.length || postsForPreview.length} stories
                          </p>
                        </div>

                        <div className={`grid gap-6 ${isMob ? "grid-cols-1" : "grid-cols-3"}`}>
                          {postsForPreview.map((post, idx) => {
                            const badge = formatDayBadge(post.publishedAt || post.createdAt);
                            const thumb = resolveAssetUrl(post.thumbnail) || FALLBACK_THUMB;
                            return (
                              <article
                                key={post._id || idx}
                                className="flex flex-col overflow-hidden rounded-[22px] border"
                                style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                              >
                                <div className="relative aspect-[4/3] overflow-hidden" style={{ backgroundColor: pv.surfaceBg }}>
                                  <img
                                    src={thumb}
                                    alt={post.title}
                                    className="h-full w-full object-cover"
                                    onError={(e) => {
                                      e.currentTarget.src = FALLBACK_THUMB;
                                    }}
                                  />
                                  <div className="absolute top-3 left-3 flex h-12 w-10 flex-col items-center justify-center rounded-xl bg-[#2D2B22]/85 text-[#EEDFC7] leading-none shadow">
                                    <span className="text-base font-extrabold">{badge.day}</span>
                                    <span className="mt-0.5 text-[9px] font-bold tracking-wider">{badge.month}</span>
                                  </div>
                                  {post.category?.name && (
                                    <PreviewTarget
                                      tokenKey="blogCardMetaSize"
                                      {...sp}
                                      className="absolute top-3 right-3 max-w-[55%] truncate rounded-full border border-white/20 px-2.5 py-1 font-bold uppercase tracking-wider text-white"
                                      style={{ backgroundColor: pv.accent }}
                                    >
                                      {post.category.name}
                                    </PreviewTarget>
                                  )}
                                </div>

                                <div className="flex flex-1 flex-col p-5 space-y-2.5">
                                  <PreviewTarget
                                    tokenKey="blogCardTitleSize"
                                    {...sp}
                                    as="h3"
                                    className="font-extrabold line-clamp-2 leading-snug"
                                    style={{ color: pv.ink }}
                                  >
                                    {post.title}
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="blogCardDescSize"
                                    {...sp}
                                    as="p"
                                    className="line-clamp-3 leading-relaxed"
                                    style={{ color: pv.muted }}
                                  >
                                    {post.shortDescription ||
                                      "Comprehensive travel guidelines, eligibility rules, and documentation updates."}
                                  </PreviewTarget>
                                  <PreviewTarget
                                    tokenKey="blogCardMetaSize"
                                    {...sp}
                                    as="div"
                                    className="mt-auto flex items-center gap-3 pt-2 font-semibold"
                                    style={{ color: pv.muted }}
                                  >
                                    <span className="inline-flex items-center gap-1">
                                      <Heart size={12} style={{ color: pv.accent }} /> {post.likesCount || 0}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <MessageCircle size={12} style={{ color: pv.accent }} /> {post.commentsCount || 0}
                                    </span>
                                    <span className="ml-auto inline-flex items-center gap-1">
                                      <Calendar size={12} style={{ color: pv.accent }} />
                                      {formatShortDate(post.publishedAt || post.createdAt)}
                                    </span>
                                  </PreviewTarget>
                                  <div className="border-t pt-3" style={{ borderColor: pv.line }}>
                                    <span
                                      className="inline-flex items-center gap-1.5 text-sm font-bold"
                                      style={{ color: pv.accent }}
                                    >
                                      Learn more <ArrowRight size={14} />
                                    </span>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ==================== INSIDE BLOG DETAILS PAGE (/blog/:slug) ==================== */}
                  {isInsideBlog && (
                    <div className="pb-12">
                      {/* Article Hero Banner */}
                      <section className="relative overflow-hidden text-white">
                        <img
                          src={resolveAssetUrl(activeArticle.bannerImage || activeArticle.thumbnail) || DEFAULT_HERO_IMAGE}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = DEFAULT_HERO_IMAGE;
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-[#2D2B22]/80 via-[#2D2B22]/75 to-[#2D2B22]/90" />

                        <div className={`relative mx-auto max-w-5xl ${isMob ? "px-4 pt-5 pb-14" : "px-8 pt-8 pb-20"}`}>
                          <div className="mb-4">
                            <span
                              className="inline-flex h-9 items-center gap-1.5 rounded-[11px] px-3.5 text-xs font-semibold"
                              style={{ backgroundColor: pv.bg, color: pv.ink }}
                            >
                              <ArrowLeft size={14} /> Back
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/75 mb-4">
                            <span>Home</span>
                            <ChevronRight size={13} />
                            <span>Blog</span>
                            <ChevronRight size={13} />
                            <span>{activeArticle.category?.name || "Guide"}</span>
                          </div>

                          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]">
                            <Sparkles size={11} className="text-amber-300" />
                            {activeArticle.category?.name || "Work Visa"}
                          </span>

                          <PreviewTarget
                            tokenKey="insideBlogHeroTitleSize"
                            {...sp}
                            as="h1"
                            className="mt-4 max-w-4xl font-bold leading-tight tracking-tight text-white"
                          >
                            {activeArticle.title}
                          </PreviewTarget>

                          <PreviewTarget
                            tokenKey="insideBlogHeroSummarySize"
                            {...sp}
                            as="p"
                            className="mt-4 max-w-3xl leading-relaxed text-white/85"
                          >
                            {activeArticle.shortDescription ||
                              "Everything travelers and applicants need to know before starting their visa submission."}
                          </PreviewTarget>

                          <PreviewTarget
                            tokenKey="insideBlogMetaSize"
                            {...sp}
                            as="div"
                            className="mt-6 flex flex-wrap items-center gap-5 text-white/90"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/30 bg-white/20 font-bold">
                                V
                              </span>
                              <div>
                                <p className="font-semibold text-white">Visa &amp; Voyage Team</p>
                                <p className="text-[11px] text-white/70">Editorial team</p>
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar size={14} /> {formatShortDate(activeArticle.publishedAt)}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock size={14} /> 4 min read
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Eye size={14} /> {activeArticle.viewsCount || 128}
                            </span>
                          </PreviewTarget>
                        </div>

                        <div
                          className="absolute -bottom-px left-0 right-0 h-8 [clip-path:polygon(0_70%,25%_30%,50%_70%,75%_30%,100%_70%,100%_100%,0_100%)]"
                          style={{ backgroundColor: pv.bg }}
                        />
                      </section>

                      {/* Floating Action Bar */}
                      <div className={`relative z-10 mx-auto max-w-4xl ${isMob ? "px-4 -mt-5" : "px-6 -mt-8"}`}>
                        <div
                          className="flex items-center justify-between rounded-2xl border px-5 py-3"
                          style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                        >
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: pv.muted }}>
                            <ArrowLeft size={14} /> All articles
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                              style={{ borderColor: pv.line, color: pv.muted }}
                            >
                              <Heart size={13} /> {activeArticle.likesCount || 14}
                            </span>
                            <span
                              className="grid h-8 w-8 place-items-center rounded-full border"
                              style={{ borderColor: pv.line, color: pv.muted }}
                            >
                              <LinkIcon size={13} />
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Article Main + Sidebar */}
                      <div
                        className={`mx-auto max-w-6xl pt-8 ${
                          isMob ? "px-4 space-y-6" : "grid grid-cols-[minmax(0,1fr)_310px] gap-9 px-6 items-start"
                        }`}
                      >
                        <article
                          className="overflow-hidden rounded-3xl border"
                          style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                        >
                          <div className="relative aspect-[16/9]">
                            <img
                              src={resolveAssetUrl(activeArticle.thumbnail) || FALLBACK_THUMB}
                              alt={activeArticle.title}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_THUMB;
                              }}
                            />
                            <div
                              className="absolute top-4 left-4 flex h-14 w-12 flex-col items-center justify-center rounded-2xl text-white shadow-lg leading-none"
                              style={{ backgroundColor: pv.accent }}
                            >
                              <span className="text-lg font-bold">{formatDayBadge(activeArticle.publishedAt).day}</span>
                              <span className="text-[10px] font-semibold tracking-widest">
                                {formatDayBadge(activeArticle.publishedAt).month}
                              </span>
                            </div>
                          </div>

                          <div className={isMob ? "p-5 space-y-4" : "p-9 space-y-5"}>
                            <PreviewTarget
                              tokenKey="blogProseBodySize"
                              {...sp}
                              as="p"
                              className="leading-relaxed"
                              style={{ color: pv.muted }}
                            >
                              <span
                                className="float-left mr-3 text-5xl font-bold leading-none"
                                style={{ color: pv.accent }}
                              >
                                U
                              </span>
                              nderstanding updated embassy requirements helps applicants submit error-free documentation on the very first attempt without risking processing delays.
                            </PreviewTarget>

                            <PreviewTarget
                              tokenKey="insideBlogH2Size"
                              {...sp}
                              as="h2"
                              className="pt-2 font-semibold tracking-tight"
                              style={{ color: pv.ink }}
                            >
                              Key Eligibility &amp; Documentation Rules
                            </PreviewTarget>

                            <PreviewTarget
                              tokenKey="blogProseBodySize"
                              {...sp}
                              as="p"
                              className="leading-relaxed"
                              style={{ color: pv.muted }}
                            >
                              Before scheduling your biometric appointment, confirm that your passport has at least six months of remaining validity and two blank pages.
                            </PreviewTarget>

                            <PreviewTarget
                              tokenKey="insideBlogH3Size"
                              {...sp}
                              as="h3"
                              className="pt-1 font-semibold"
                              style={{ color: pv.ink }}
                            >
                              Checklist Before Submission
                            </PreviewTarget>

                            <PreviewTarget
                              tokenKey="blogProseBodySize"
                              {...sp}
                              as="div"
                              className="pl-4 space-y-1.5 border-l-2"
                              style={{ borderColor: pv.accent, color: pv.muted }}
                            >
                              <div>• Original passport and digital biometric photograph</div>
                              <div>• Confirmed round-trip flight reservation and stay proof</div>
                            </PreviewTarget>

                            <div className="flex flex-wrap items-center gap-2 border-t pt-5" style={{ borderColor: pv.line }}>
                              <span className="inline-flex items-center gap-1 text-xs uppercase tracking-wider" style={{ color: pv.muted }}>
                                <TagIcon size={12} /> Tags
                              </span>
                              {(activeArticle.tags?.length ? activeArticle.tags : ["Visa Guide", "2026"]).map((t) => (
                                <span
                                  key={t}
                                  className="rounded-full border px-3 py-1 text-xs font-semibold"
                                  style={{ borderColor: pv.line, color: pv.accent }}
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          </div>
                        </article>

                        {/* Right Sidebar */}
                        <aside className="space-y-5">
                          <div
                            className="relative overflow-hidden rounded-[24px] border p-6"
                            style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                          >
                            <div className="absolute inset-x-0 top-0 h-16" style={{ backgroundColor: pv.accent }} />
                            <div className="relative space-y-2 pt-3">
                              <div
                                className="flex h-14 w-14 items-center justify-center rounded-full border-4 text-xl font-extrabold"
                                style={{ backgroundColor: pv.surfaceBg, borderColor: pv.bg, color: pv.accent }}
                              >
                                V
                              </div>
                              <PreviewTarget
                                tokenKey="insideBlogSidebarHeadingSize"
                                {...sp}
                                as="p"
                                className="font-extrabold"
                                style={{ color: pv.ink }}
                              >
                                Visa &amp; Voyage Editorial
                              </PreviewTarget>
                              <PreviewTarget
                                tokenKey="insideBlogSidebarBodySize"
                                {...sp}
                                as="p"
                                className="leading-relaxed"
                                style={{ color: pv.muted }}
                              >
                                Visa specialists writing about travel, immigration and the small print so you don't have to.
                              </PreviewTarget>
                            </div>
                          </div>

                          <div
                            className="rounded-[24px] border p-6 space-y-4"
                            style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="grid h-8 w-8 place-items-center rounded-xl"
                                style={{ backgroundColor: pv.surfaceBg, color: pv.accent, boxShadow: pv.inset }}
                              >
                                <BookOpen size={15} />
                              </span>
                              <PreviewTarget
                                tokenKey="insideBlogSidebarHeadingSize"
                                {...sp}
                                as="h3"
                                className="font-extrabold uppercase tracking-wider"
                                style={{ color: pv.ink }}
                              >
                                Related articles
                              </PreviewTarget>
                            </div>
                            <div className="space-y-3">
                              {postsForPreview.slice(0, 2).map((rel, rIdx) => (
                                <div key={rel._id || rIdx} className="flex gap-3">
                                  <img
                                    src={resolveAssetUrl(rel.thumbnail) || FALLBACK_THUMB}
                                    alt=""
                                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                                    onError={(e) => {
                                      e.currentTarget.src = FALLBACK_THUMB;
                                    }}
                                  />
                                  <PreviewTarget
                                    tokenKey="insideBlogSidebarBodySize"
                                    {...sp}
                                    as="p"
                                    className="line-clamp-2 font-bold leading-snug"
                                    style={{ color: pv.ink }}
                                  >
                                    {rel.title}
                                  </PreviewTarget>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div
                            className="rounded-[24px] p-6 space-y-3"
                            style={{ backgroundColor: pv.accent, color: pv.buttonText, boxShadow: pv.raised }}
                          >
                            <Sparkles size={24} />
                            <PreviewTarget
                              tokenKey="insideBlogSidebarHeadingSize"
                              {...sp}
                              as="h3"
                              className="font-extrabold"
                            >
                              Need a visa expert?
                            </PreviewTarget>
                            <PreviewTarget
                              tokenKey="insideBlogSidebarBodySize"
                              {...sp}
                              as="p"
                              className="opacity-90 leading-relaxed"
                            >
                              Our specialists pre-check your documents before submission.
                            </PreviewTarget>
                          </div>
                        </aside>
                      </div>

                      {/* Comments Card */}
                      <section className={`mx-auto max-w-4xl pt-8 ${isMob ? "px-4" : "px-6"}`}>
                        <div
                          className="rounded-[24px] border p-6 space-y-3"
                          style={{ backgroundColor: pv.bg, borderColor: pv.line, boxShadow: pv.raised }}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="grid h-10 w-10 place-items-center rounded-2xl"
                              style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                            >
                              <MessageCircle size={17} />
                            </span>
                            <div>
                              <PreviewTarget
                                tokenKey="insideBlogCommentsHeadingSize"
                                {...sp}
                                as="h2"
                                className="font-extrabold"
                                style={{ color: pv.ink }}
                              >
                                Join the discussion
                              </PreviewTarget>
                              <p className="text-xs" style={{ color: pv.muted }}>
                                {activeArticle.commentsCount || 2} comments · Use @username to mention someone.
                              </p>
                            </div>
                          </div>
                        </div>
                      </section>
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
