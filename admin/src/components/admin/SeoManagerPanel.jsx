import { useRef, useState } from "react";
import {
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  Save,
  Search,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import Input from "../common/Input";
import Textarea from "../common/Textarea";
import { api, SERVER_URL } from "../../store/authStore";

const DEFAULT_SITE_URL = "https://visavo.in";

const toAbsoluteUrl = (value, cacheBust = 0) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const base = /^https?:\/\//i.test(raw)
    ? raw
    : raw.startsWith("/")
    ? `${SERVER_URL}${raw}`
    : `${SERVER_URL}/${raw}`;
  if (!cacheBust) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}v=${cacheBust}`;
};

const extractSeoFields = (settings = {}) => ({
  seoWebsiteTitle: settings.seoWebsiteTitle || "Visa & Voyage",
  seoMetaDescription: settings.seoMetaDescription || "",
  seoMetaKeywords: settings.seoMetaKeywords || "",
  seoCanonicalUrl: settings.seoCanonicalUrl || DEFAULT_SITE_URL,
  seoFaviconUrl: settings.seoFaviconUrl || "",
  seoFavicon32Url: settings.seoFavicon32Url || "",
  seoFavicon192Url: settings.seoFavicon192Url || "",
  seoAppleTouchIconUrl: settings.seoAppleTouchIconUrl || "",
});

/**
 * Industry-standard SEO, Browser Tab Title & Favicon Management Studio.
 * Includes live Browser Tab Preview, Google Search Snippet Preview,
 * and instant 1-step drag-and-drop Favicon upload with multi-size verification.
 */
const SeoManagerPanel = ({
  settings,
  setSettings,
  saveSettingsPartial,
  savingSettingsKey,
  showToast,
}) => {
  const [uploadingAssets, setUploadingAssets] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [assetCacheBust, setAssetCacheBust] = useState(0);
  const fileInputRef = useRef(null);

  const tabTitle = String(settings.seoWebsiteTitle || "").trim() || "Visa & Voyage";
  const metaDescription =
    String(settings.seoMetaDescription || "").trim() ||
    "Visa & Voyage helps travellers apply for visas with expert guidance and fast updates.";
  const canonicalUrl = String(settings.seoCanonicalUrl || DEFAULT_SITE_URL).trim() || DEFAULT_SITE_URL;
  const displayDomain = canonicalUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "");

  const favicon32 =
    localPreviewUrl || toAbsoluteUrl(settings.seoFavicon32Url || settings.seoFaviconUrl, assetCacheBust);
  const favicon192 =
    localPreviewUrl || toAbsoluteUrl(settings.seoFavicon192Url || settings.seoFaviconUrl, assetCacheBust);
  const appleIcon =
    localPreviewUrl || toAbsoluteUrl(settings.seoAppleTouchIconUrl || settings.seoFaviconUrl, assetCacheBust);

  const titleLen = String(settings.seoWebsiteTitle || "").length;
  const descLen = String(settings.seoMetaDescription || "").length;

  const handleFieldChange = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    await saveSettingsPartial(
      "seo",
      {
        seoWebsiteTitle: settings.seoWebsiteTitle,
        seoHomepageTitle: settings.seoWebsiteTitle,
        seoMetaDescription: settings.seoMetaDescription,
        seoHomepageDescription: settings.seoMetaDescription,
        seoMetaKeywords: settings.seoMetaKeywords,
        seoCanonicalUrl: settings.seoCanonicalUrl,
      },
      "SEO & Browser Tab settings saved successfully."
    );
  };

  const uploadFaviconFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/") && !/\.(ico|png|svg|jpg|jpeg|webp)$/i.test(file.name)) {
      showToast("Please upload a valid image file (PNG, SVG, JPG, WebP, or ICO).", "error");
      return;
    }

    const tempObjectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(tempObjectUrl);
    setUploadingAssets(true);

    try {
      const formData = new FormData();
      formData.append("favicon", file);
      const { data } = await api.post("/admin/settings/seo-assets", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (!data?.success || !data?.settings) {
        showToast(data?.message || "Failed to upload favicon.", "error");
        setLocalPreviewUrl("");
        return;
      }
      setSettings((prev) => ({ ...prev, ...extractSeoFields(data.settings) }));
      setAssetCacheBust(Date.now());
      setLocalPreviewUrl("");
      showToast("Favicon uploaded & applied to browser tabs!", "success");
    } catch (error) {
      showToast(error.response?.data?.message || "Failed to upload favicon.", "error");
      setLocalPreviewUrl("");
    } finally {
      URL.revokeObjectURL(tempObjectUrl);
      setUploadingAssets(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-5 w-full">
      {/* Top Action Header */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan/25 bg-cyan/12 text-cyan shrink-0">
              <Search size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary">SEO, Browser Tab &amp; Favicon</h2>
              <p className="text-xs text-text-muted mt-1">
                Customize the website title shown on browser tabs, search engine description, canonical domain, and site icon.
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Save size={15} />}
            loading={savingSettingsKey === "seo"}
            onClick={handleSave}
          >
            Save SEO Settings
          </Button>
        </div>
      </Card>

      {/* Main Workspace */}
      <div className="grid gap-5 xl:grid-cols-12 items-start">
        {/* LEFT COLUMN: Clean Editable Metadata + Direct 1-Step Favicon Uploader */}
        <div className="xl:col-span-7 space-y-5">
          {/* Card A: Browser Tab Title & Search Metadata */}
          <Card className="space-y-5">
            <div className="border-b border-border pb-3">
              <h3 className="text-sm font-bold text-text-primary">Tab Title &amp; Meta Tags</h3>
              <p className="text-xs text-text-muted mt-0.5">
                These values update your browser tab name and Google search listing.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Input
                  label="Browser Tab & Website Title"
                  placeholder="Visa & Voyage"
                  value={settings.seoWebsiteTitle || ""}
                  onChange={(e) => handleFieldChange("seoWebsiteTitle", e.target.value)}
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-text-muted">Shown on browser tabs &amp; Google</span>
                  <span className={titleLen > 60 ? "text-amber-400 font-semibold" : "text-text-muted"}>
                    {titleLen} / 60 chars
                  </span>
                </div>
              </div>

              <div>
                <Input
                  label="Canonical Website URL"
                  placeholder="https://visavo.in"
                  value={settings.seoCanonicalUrl || ""}
                  onChange={(e) => handleFieldChange("seoCanonicalUrl", e.target.value)}
                />
                <p className="mt-1.5 text-[11px] text-text-muted">
                  Main domain URL indexed by search engines.
                </p>
              </div>
            </div>

            <div>
              <Textarea
                label="Meta Description"
                rows={3}
                placeholder="Write a clear summary of your visa services..."
                value={settings.seoMetaDescription || ""}
                onChange={(e) => handleFieldChange("seoMetaDescription", e.target.value)}
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <span className="text-text-muted">Displayed below title in search results</span>
                <span className={descLen > 160 ? "text-amber-400 font-semibold" : "text-text-muted"}>
                  {descLen} / 160 chars
                </span>
              </div>
            </div>

            <div>
              <Input
                label="Meta Keywords (comma separated)"
                placeholder="visa application, tourist visa, travel visa, visavo"
                value={settings.seoMetaKeywords || ""}
                onChange={(e) => handleFieldChange("seoMetaKeywords", e.target.value)}
              />
            </div>
          </Card>

          {/* Card B: 1-Step Favicon Uploader */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <Sparkles size={15} className="text-cyan" />
                  <span>Browser Tab Icon (Favicon)</span>
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Upload your square logo once — automatically applied immediately (no extra save needed).
                </p>
              </div>
              {favicon32 && (
                <span className="rounded-full border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                  Active Icon Ready
                </span>
              )}
            </div>

            {/* Drag & Drop Instant Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer?.files?.[0];
                if (file) uploadFaviconFile(file);
              }}
              onClick={() => !uploadingAssets && fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-5 transition-all cursor-pointer flex flex-col sm:flex-row items-center gap-4 ${
                dragActive
                  ? "border-cyan bg-cyan/10"
                  : "border-border bg-surface-2/40 hover:border-cyan/50 hover:bg-surface-2/70"
              } ${uploadingAssets ? "opacity-70 pointer-events-none" : ""}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp,image/x-icon,.ico"
                className="hidden"
                onChange={(e) => uploadFaviconFile(e.target.files?.[0])}
              />

              <div className="w-16 h-16 rounded-2xl border border-border bg-surface flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                {uploadingAssets ? (
                  <Loader2 size={24} className="animate-spin text-cyan" />
                ) : favicon192 ? (
                  <img
                    src={favicon192}
                    alt="Current Favicon"
                    className="w-11 h-11 object-contain"
                  />
                ) : (
                  <ImagePlus size={24} className="text-text-muted" />
                )}
              </div>

              <div className="flex-1 text-center sm:text-left">
                <p className="text-sm font-semibold text-text-primary flex items-center justify-center sm:justify-start gap-1.5">
                  <UploadCloud size={15} className="text-cyan" />
                  <span>
                    {uploadingAssets
                      ? "Generating tab & mobile icons..."
                      : "Click or drag logo image here to upload"}
                  </span>
                </p>
                <p className="text-xs text-text-muted mt-1">
                  Recommended: Square PNG / SVG / WebP (at least 192×192px). Auto-generates 32px tab icon, 192px app icon, and 180px Apple icon.
                </p>
              </div>
            </div>

            {/* Generated Size Previews */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Browser Tab", size: "32×32", src: favicon32, boxClass: "w-6 h-6" },
                { label: "App Icon", size: "192×192", src: favicon192, boxClass: "w-9 h-9" },
                { label: "iOS / Apple", size: "180×180", src: appleIcon, boxClass: "w-9 h-9 rounded-lg" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-border bg-surface-2/35 p-3 flex items-center gap-2.5"
                >
                  <div className="w-11 h-11 rounded-xl border border-border bg-surface grid place-items-center shrink-0 overflow-hidden">
                    {item.src ? (
                      <img src={item.src} alt={item.label} className={`${item.boxClass} object-contain`} />
                    ) : (
                      <Globe size={16} className="text-text-muted" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-primary truncate">{item.label}</p>
                    <p className="text-[10px] font-mono text-text-muted">{item.size}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: Live Previews (Browser Tab + Google Search) */}
        <div className="xl:col-span-5 space-y-5 xl:sticky xl:top-4">
          {/* Preview 1: Live Browser Tab Bar */}
          <Card className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary">Live Browser Tab Preview</h3>
              <p className="text-xs text-text-muted mt-0.5">
                How your website tab looks in Chrome, Safari, or Edge.
              </p>
            </div>

            <div className="rounded-2xl border border-border overflow-hidden bg-surface-2/70 shadow-sm">
              {/* Top Tab Strip */}
              <div className="px-3 pt-2.5 flex items-end gap-2 bg-surface-3/60 border-b border-border/70">
                <div className="flex items-center gap-1.5 pb-2.5 pr-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </div>

                {/* Active Browser Tab */}
                <div className="flex items-center gap-2 rounded-t-xl border-x border-t border-border bg-surface px-3.5 py-2 max-w-[230px] shadow-xs -mb-px">
                  <div className="w-4 h-4 rounded-sm overflow-hidden flex items-center justify-center shrink-0">
                    {favicon32 ? (
                      <img src={favicon32} alt="" className="w-4 h-4 object-contain" />
                    ) : (
                      <Globe size={13} className="text-cyan" />
                    )}
                  </div>
                  <span className="text-xs font-semibold text-text-primary truncate">
                    {tabTitle}
                  </span>
                  <X size={11} className="text-text-muted shrink-0 ml-1" />
                </div>
              </div>

              {/* Address Bar */}
              <div className="px-3 py-2.5 bg-surface flex items-center gap-2">
                <div className="flex-1 rounded-lg border border-border bg-surface-2 px-3 py-1.5 flex items-center gap-2 text-xs text-text-secondary">
                  <Lock size={12} className="text-emerald-400 shrink-0" />
                  <span className="truncate font-mono text-[11px]">{canonicalUrl}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Preview 2: Google Search Snippet */}
          <Card className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <Globe size={15} className="text-cyan" />
                <span>Google Search Result Preview</span>
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                How your site appears on Google search results pages.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface-2/50 p-4 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full border border-border bg-surface flex items-center justify-center shrink-0 overflow-hidden">
                  {favicon32 ? (
                    <img src={favicon32} alt="" className="w-4 h-4 object-contain" />
                  ) : (
                    <Globe size={13} className="text-text-muted" />
                  )}
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-semibold text-text-primary truncate">{tabTitle}</p>
                  <p className="text-[11px] text-text-muted truncate">https://{displayDomain}</p>
                </div>
              </div>

              <p className="text-[17px] font-semibold text-sky-400 leading-snug truncate">
                {tabTitle}
              </p>
              <p className="text-xs leading-relaxed text-text-secondary line-clamp-3">
                {metaDescription}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SeoManagerPanel;
