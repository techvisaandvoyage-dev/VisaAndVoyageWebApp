import { Check, Layers, Palette, Plus, RotateCcw, Save, Sparkles, Trash2 } from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";

const DEFAULT_INNER_SHADOW = {
  intensity: 100,
  feather: 7,
  distance: 3,
  spread: 0,
};

const DEFAULT_OUTER_SHADOW = {
  intensity: 100,
  feather: 12,
  distance: 4,
  spread: 0,
};

const clampShadowNum = (val, min, max, fallback) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

const normalizeShadow = (raw, defaults, limits) => ({
  intensity: clampShadowNum(raw?.intensity, 0, 200, defaults.intensity),
  feather: clampShadowNum(raw?.feather, 0, limits.maxFeather, defaults.feather),
  distance: clampShadowNum(raw?.distance, 0, limits.maxDistance, defaults.distance),
  spread: clampShadowNum(raw?.spread, -4, limits.maxSpread, defaults.spread),
});

const buildPreviewInnerShadow = (cfg, ink, loColor, hiColor) => {
  const { intensity, feather, distance, spread } = cfg;
  if (intensity <= 0) return "none";
  const darkCol =
    intensity <= 100
      ? intensity === 100
        ? loColor
        : `color-mix(in srgb, ${loColor} ${intensity}%, transparent)`
      : `color-mix(in srgb, ${ink} ${Math.round(((intensity - 100) / 100) * 65)}%, ${loColor})`;
  const lightCol =
    intensity >= 100
      ? hiColor
      : `color-mix(in srgb, ${hiColor} ${intensity}%, transparent)`;
  return `inset ${distance}px ${distance}px ${feather}px ${spread}px ${darkCol}, inset -${distance}px -${distance}px ${feather}px ${spread}px ${lightCol}`;
};

const buildPreviewOuterShadow = (cfg, ink, loColor) => {
  const { intensity, feather, distance, spread } = cfg;
  if (intensity <= 0) return "none";
  const scale = intensity / 100;
  const topY = -Math.max(0, Math.round(distance * 0.5));
  const topBlur = Math.max(0, Math.round(feather * 0.85));
  const topPct = Math.min(28, Number((8 * scale).toFixed(1)));
  const dropX = Math.max(0, Math.round(distance * 0.75));
  const dropCol =
    intensity <= 100
      ? `color-mix(in srgb, ${loColor} ${Math.round(55 * scale)}%, transparent)`
      : `color-mix(in srgb, ${ink} ${Math.round(((intensity - 100) / 100) * 38)}%, ${loColor})`;
  return `0 ${topY}px ${topBlur}px color-mix(in srgb, ${ink} ${topPct}%, transparent), ${dropX}px ${distance}px ${feather}px ${spread}px ${dropCol}`;
};

const buildPreviewBtnOuterShadow = (cfg, ink, loColor) => {
  const { intensity, feather, distance } = cfg;
  if (intensity <= 0) return "none";
  const scale = intensity / 100;
  const bx = Math.max(0, Math.round(distance * 0.5));
  const by = Math.max(0, Math.round(distance * 0.75));
  const bb = Math.max(0, Math.round(feather * 0.67));
  const inkPct = Math.min(48, Math.round(18 * scale));
  const loPct = Math.min(95, Math.round(45 * scale));
  return `${bx}px ${by}px ${bb}px color-mix(in srgb, ${ink} ${inkPct}%, transparent), 0 1px 3px color-mix(in srgb, ${loColor} ${loPct}%, transparent)`;
};

const BUILT_IN_THEME_PRESETS = [
  {
    preset: "ocean-breeze",
    name: "Ocean Blue",
    bg: "#EEF6FA",
    surfaceBg: "#D1DBE0",
    ink: "#122D3C",
    muted: "#738792",
    accent: "#258FC4",
    buttonText: "#FFFFFF",
    isBuiltIn: true,
  },
  {
    preset: "soft-clay-blue",
    name: "Soft Clay Blue",
    bg: "#F0F0F0",
    surfaceBg: "#D3D5D8",
    ink: "#1B2B48",
    muted: "#4D5F7A",
    accent: "#50729F",
    buttonText: "#FFFFFF",
    isBuiltIn: true,
  },
  {
    preset: "deep-press",
    name: "Olive Sand (Default)",
    bg: "#EEDFC7",
    surfaceBg: "#D9CCB4",
    ink: "#2D2B22",
    muted: "#6E6A59",
    accent: "#607938",
    buttonText: "#FFFFFF",
    isBuiltIn: true,
  },
  {
    preset: "terracotta-peach",
    name: "Terracotta Peach",
    bg: "#FFEBD2",
    surfaceBg: "#E9D0BA",
    ink: "#48220D",
    muted: "#8C6F5B",
    accent: "#D56648",
    buttonText: "#FFFFFF",
    isBuiltIn: true,
  },
];

const COLOR_FIELDS = [
  { key: "bg", label: "Page & Card Background" },
  { key: "surfaceBg", label: "Header / Footer Surface" },
  { key: "accent", label: "Primary Accent & Buttons" },
  { key: "ink", label: "Primary Text Color" },
  { key: "muted", label: "Secondary / Muted Text" },
  { key: "buttonText", label: "Button Text Color" },
];

/**
 * Full-width Website Theme & Color Studio with 1-click presets, custom palettes,
 * saved custom preset library, and live storefront preview.
 */
export default function WebsiteThemeSettings({
  settingsForm,
  setSettingsForm,
  newThemePresetName,
  setNewThemePresetName,
  savingSettingsKey,
  saveSettingsPartial,
}) {
  const isSaving = savingSettingsKey === "frontend-theme";
  const allPresets = [
    ...BUILT_IN_THEME_PRESETS,
    ...(Array.isArray(settingsForm.frontendThemePresets)
      ? settingsForm.frontendThemePresets.map((p) => ({ ...p, isBuiltIn: false }))
      : []),
  ];

  const pvInnerShadow = normalizeShadow(settingsForm.frontendTheme?.innerShadow, DEFAULT_INNER_SHADOW, {
    maxFeather: 24,
    maxDistance: 12,
    maxSpread: 8,
  });
  const pvOuterShadow = normalizeShadow(settingsForm.frontendTheme?.outerShadow, DEFAULT_OUTER_SHADOW, {
    maxFeather: 32,
    maxDistance: 16,
    maxSpread: 10,
  });

  const pv = {
    bg: settingsForm.frontendTheme?.bg || "#EEDFC7",
    surfaceBg: settingsForm.frontendTheme?.surfaceBg || "#D9CCB4",
    ink: settingsForm.frontendTheme?.ink || "#2D2B22",
    muted: settingsForm.frontendTheme?.muted || "#6E6A59",
    accent: settingsForm.frontendTheme?.accent || "#607938",
    buttonText: settingsForm.frontendTheme?.buttonText || "#FFFFFF",
    innerShadow: pvInnerShadow,
    outerShadow: pvOuterShadow,
  };

  const isDefaultPvPalette =
    pv.bg.toUpperCase() === "#EEDFC7" &&
    pv.surfaceBg.toUpperCase() === "#D9CCB4" &&
    pv.ink.toUpperCase() === "#2D2B22";
  const pvHi = isDefaultPvPalette ? "#d6c9b3" : `color-mix(in srgb, ${pv.surfaceBg} 92%, ${pv.ink})`;
  const pvLo = isDefaultPvPalette ? "#948a7b" : `color-mix(in srgb, ${pv.surfaceBg} 78%, ${pv.ink})`;
  const previewInnerCss = buildPreviewInnerShadow(pvInnerShadow, pv.ink, pvLo, pvHi);
  const previewOuterCss = buildPreviewOuterShadow(pvOuterShadow, pv.ink, pvLo);
  const previewBtnOuterCss = buildPreviewBtnOuterShadow(pvOuterShadow, pv.ink, pvLo);

  const updateShadowField = (kind, key, value) => {
    const limits =
      kind === "innerShadow"
        ? { maxFeather: 24, maxDistance: 12, maxSpread: 8, defaults: DEFAULT_INNER_SHADOW }
        : { maxFeather: 32, maxDistance: 16, maxSpread: 10, defaults: DEFAULT_OUTER_SHADOW };
    setSettingsForm((prev) => {
      const currentTheme = prev.frontendTheme || {};
      const currentKind = normalizeShadow(currentTheme[kind], limits.defaults, limits);
      return {
        ...prev,
        frontendTheme: {
          ...currentTheme,
          preset: currentTheme.preset || "custom",
          [kind]: {
            ...currentKind,
            [key]: Number(value),
          },
        },
      };
    });
  };

  const applyThemeSave = () => {
    saveSettingsPartial(
      "frontend-theme",
      { frontendTheme: settingsForm.frontendTheme },
      "Frontend theme updated across website."
    );
  };

  return (
    <div className="space-y-5 w-full">
      {/* Header Bar */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-cyan/12 border border-cyan/25 text-cyan grid place-items-center shrink-0">
              <Palette size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-text-primary">Website Theme &amp; Colors</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 border border-border px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  Preset: {settingsForm.frontendTheme?.preset || "custom"}
                </span>
              </div>
              <p className="text-xs text-text-muted mt-1">
                Switch the public storefront theme in 1 click or craft custom brand colors with live preview.
              </p>
            </div>
          </div>

          <Button
            id="save-frontend-theme"
            variant="primary"
            size="sm"
            leftIcon={<Save size={15} />}
            loading={isSaving}
            onClick={applyThemeSave}
          >
            Save Custom Theme
          </Button>
        </div>
      </Card>

      {/* 1-Click Presets */}
      <Card>
        <div className="mb-4">
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
            <Sparkles size={15} className="text-cyan" />
            <span>1-Click Theme Presets</span>
          </h3>
          <p className="text-xs text-text-muted mt-0.5">
            Click any card below to immediately apply and save it across the public website.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {allPresets.map((item) => {
            const isActive = settingsForm.frontendTheme?.preset === item.preset;
            return (
              <div
                key={item.preset}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isSaving) return;
                  const nextTheme = {
                    preset: item.preset,
                    bg: item.bg,
                    surfaceBg: item.surfaceBg,
                    ink: item.ink,
                    muted: item.muted,
                    accent: item.accent,
                    buttonText: item.buttonText,
                    innerShadow: item.isBuiltIn
                      ? pvInnerShadow
                      : normalizeShadow(item.innerShadow, DEFAULT_INNER_SHADOW, { maxFeather: 24, maxDistance: 12, maxSpread: 8 }),
                    outerShadow: item.isBuiltIn
                      ? pvOuterShadow
                      : normalizeShadow(item.outerShadow, DEFAULT_OUTER_SHADOW, { maxFeather: 32, maxDistance: 16, maxSpread: 10 }),
                  };
                  setSettingsForm((prev) => ({ ...prev, frontendTheme: nextTheme }));
                  saveSettingsPartial(
                    "frontend-theme",
                    { frontendTheme: nextTheme },
                    `${item.name} theme applied!`
                  );
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.currentTarget.click();
                  }
                }}
                className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all ${
                  isActive
                    ? "border-cyan bg-cyan/10 ring-2 ring-cyan/25"
                    : "border-border bg-surface-2/30 hover:border-cyan/40 hover:bg-surface-2/60"
                } ${isSaving ? "pointer-events-none opacity-60" : ""}`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-bold text-text-primary truncate">{item.name}</span>
                    {!item.isBuiltIn && (
                      <span className="shrink-0 rounded-full bg-surface px-1.5 py-0.5 text-[9px] font-semibold text-text-muted border border-border">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isActive && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-cyan px-2 py-0.5 text-[10px] font-bold text-white">
                        <Check size={10} /> Active
                      </span>
                    )}
                    {!item.isBuiltIn && (
                      <button
                        type="button"
                        title="Delete custom preset"
                        onClick={(e) => {
                          e.stopPropagation();
                          const nextPresets = (settingsForm.frontendThemePresets || []).filter(
                            (p) => p.preset !== item.preset
                          );
                          const nextTheme =
                            settingsForm.frontendTheme?.preset === item.preset
                              ? { ...(settingsForm.frontendTheme || {}), preset: "custom" }
                              : settingsForm.frontendTheme;
                          setSettingsForm((prev) => ({
                            ...prev,
                            frontendTheme: nextTheme,
                            frontendThemePresets: nextPresets,
                          }));
                          saveSettingsPartial(
                            "frontend-theme",
                            { frontendTheme: nextTheme, frontendThemePresets: nextPresets },
                            `Preset "${item.name}" deleted.`
                          );
                        }}
                        className="rounded-md p-1 text-text-muted hover:bg-red-500/10 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Color Palette Strip */}
                <div className="flex items-center gap-1.5">
                  {[item.bg, item.surfaceBg, item.accent, item.ink, item.muted].map((hex, i) => (
                    <span
                      key={i}
                      className="h-6 flex-1 rounded-lg border border-black/15 shadow-xs"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Custom Color Pickers + Save As Preset + Live Storefront Mockup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <Card className="xl:col-span-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-text-primary">Custom Color Tokens</h3>
            <p className="text-xs text-text-muted mt-0.5">
              Fine-tune individual background, surface, accent, and typography colors.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {COLOR_FIELDS.map((field) => {
              const val = settingsForm.frontendTheme?.[field.key] || "#000000";
              return (
                <div key={field.key} className="rounded-xl border border-border bg-surface-2/40 p-3 space-y-2">
                  <label className="block text-xs font-semibold text-text-primary">{field.label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(val) ? val : "#000000"}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          frontendTheme: {
                            ...(prev.frontendTheme || {}),
                            preset: "custom",
                            [field.key]: e.target.value,
                          },
                        }))
                      }
                      className="h-9 w-11 cursor-pointer rounded-lg border border-border bg-transparent p-0.5 shrink-0"
                    />
                    <input
                      type="text"
                      value={val}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          frontendTheme: {
                            ...(prev.frontendTheme || {}),
                            preset: "custom",
                            [field.key]: e.target.value,
                          },
                        }))
                      }
                      className="flex-1 min-w-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-text-primary focus:border-cyan focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex-1">
              <p className="text-xs font-bold text-text-primary">Save Current Colors as Preset</p>
              <p className="text-[11px] text-text-muted">Store this palette for 1-click switching later.</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newThemePresetName}
                onChange={(e) => setNewThemePresetName(e.target.value)}
                placeholder="e.g. Royal Gold"
                maxLength={48}
                className="w-44 rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs text-text-primary focus:border-cyan focus:outline-none"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Plus size={13} />}
                disabled={!newThemePresetName.trim() || isSaving}
                onClick={() => {
                  const cleanName = newThemePresetName.trim();
                  if (!cleanName) return;
                  const presetId = `custom-${Date.now()}`;
                  const newPreset = {
                    preset: presetId,
                    name: cleanName,
                    ...pv,
                  };
                  const nextPresets = [...(settingsForm.frontendThemePresets || []), newPreset];
                  const nextTheme = { ...newPreset };
                  delete nextTheme.name;
                  setSettingsForm((prev) => ({
                    ...prev,
                    frontendTheme: nextTheme,
                    frontendThemePresets: nextPresets,
                  }));
                  setNewThemePresetName("");
                  saveSettingsPartial(
                    "frontend-theme",
                    { frontendTheme: nextTheme, frontendThemePresets: nextPresets },
                    `Custom preset "${cleanName}" saved & applied!`
                  );
                }}
              >
                Save Preset
              </Button>
            </div>
          </div>
        </Card>

        {/* Live Website Preview */}
        <Card className="xl:col-span-6 space-y-3 xl:sticky xl:top-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-text-primary">Live Storefront Preview</h3>
              <p className="text-xs text-text-muted">
                Real-time preview of cards, inset wells, buttons (Navbar &amp; Footer shadows stay fixed).
              </p>
            </div>
            <span className="rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-400">
              Live
            </span>
          </div>

          <div
            className="overflow-hidden rounded-2xl border transition-colors"
            style={{
              backgroundColor: pv.bg,
              borderColor: `color-mix(in srgb, ${pv.ink} 14%, transparent)`,
              color: pv.ink,
            }}
          >
            {/* Mini Navbar (Fixed default shadow) */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b"
              style={{
                backgroundColor: pv.surfaceBg,
                borderColor: `color-mix(in srgb, ${pv.ink} 12%, transparent)`,
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-extrabold"
                  style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                >
                  V
                </span>
                <span className="text-xs font-extrabold" style={{ color: pv.ink }}>
                  Visa &amp; Voyage
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="rounded-lg px-2.5 py-1 text-[10px] font-semibold"
                  style={{
                    backgroundColor: pv.bg,
                    color: pv.ink,
                    boxShadow: `2px 3px 8px color-mix(in srgb, ${pv.ink} 18%, transparent), 0 1px 3px color-mix(in srgb, ${pvLo} 45%, transparent)`,
                  }}
                >
                  Blog
                </span>
                <span
                  className="rounded-lg px-2.5 py-1 text-[10px] font-bold"
                  style={{
                    backgroundColor: pv.accent,
                    color: pv.buttonText,
                    boxShadow: `2px 3px 8px color-mix(in srgb, ${pv.ink} 18%, transparent), 0 1px 3px color-mix(in srgb, ${pvLo} 45%, transparent)`,
                  }}
                >
                  Log in
                </span>
              </div>
            </div>

            {/* Mini Body (Dynamic Inner & Outer Drop Shadows) */}
            <div className="p-4 space-y-3">
              {/* Inset / Inner Shadow Preview Well */}
              <div
                className="rounded-xl px-3.5 py-2.5 text-[11px] font-medium flex items-center justify-between gap-2"
                style={{
                  backgroundColor: pv.bg,
                  color: pv.muted,
                  boxShadow: previewInnerCss,
                }}
              >
                <span>Search country or enter traveler info...</span>
                <span
                  className="rounded-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                  style={{ backgroundColor: pv.accent, color: pv.buttonText }}
                >
                  Inner
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className="rounded-xl p-3.5 flex flex-col justify-between gap-3"
                  style={{
                    backgroundColor: pv.accent,
                    color: pv.buttonText,
                    boxShadow: previewOuterCss,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-[9px] font-bold"
                      style={{ backgroundColor: pv.bg, color: pv.accent }}
                    >
                      100% Online
                    </span>
                    <span className="text-[10px] font-semibold opacity-80">5-10 Days</span>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold leading-tight">Schengen Visa</p>
                    <p className="mt-0.5 text-[10px] opacity-85">Tourist &amp; Business e-Visa</p>
                  </div>
                </div>

                <div
                  className="rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                  style={{
                    backgroundColor: pv.bg,
                    boxShadow: previewOuterCss,
                  }}
                >
                  <div>
                    <p className="text-xs font-extrabold" style={{ color: pv.ink }}>
                      Traveler Application
                    </p>
                    <p className="mt-0.5 text-[10px]" style={{ color: pv.muted }}>
                      Fast document review &amp; status tracking.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="w-full rounded-lg py-1.5 text-[11px] font-bold cursor-default"
                    style={{
                      backgroundColor: pv.accent,
                      color: pv.buttonText,
                      boxShadow: previewBtnOuterCss,
                    }}
                  >
                    Start your application
                  </button>
                </div>
              </div>
            </div>

            {/* Mini Footer (Fixed default shadow) */}
            <div
              className="flex items-center justify-between px-4 py-2 border-t text-[10px]"
              style={{
                backgroundColor: pv.surfaceBg,
                borderColor: `color-mix(in srgb, ${pv.ink} 12%, transparent)`,
              }}
            >
              <span className="font-bold" style={{ color: pv.ink }}>
                Footer Surface
              </span>
              <span style={{ color: pv.muted }}>Privacy • Terms • Support</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Global Page Drop Shadow Settings (Excludes Navbar & Footer) */}
      <Card className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan/12 border border-cyan/25 text-cyan grid place-items-center shrink-0">
              <Layers size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-text-primary">Drop Shadow Depth &amp; Feather</h3>
                <span className="rounded-full bg-surface-2 border border-border px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                  Applies Website-Wide (Except Navbar &amp; Footer)
                </span>
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                Adjust inner depth wells (inputs, info boxes, active tabs) and outer elevation (cards, buttons). Click &quot;Save Custom Theme&quot; to publish.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw size={13} />}
            onClick={() =>
              setSettingsForm((prev) => ({
                ...prev,
                frontendTheme: {
                  ...(prev.frontendTheme || {}),
                  innerShadow: { ...DEFAULT_INNER_SHADOW },
                  outerShadow: { ...DEFAULT_OUTER_SHADOW },
                },
              }))
            }
          >
            Reset Both Shadows
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Inner Drop Shadow Controls */}
          <div className="rounded-2xl border border-border bg-surface-2/35 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-text-primary">Inner Drop Shadow (Depth / Inset)</h4>
                <p className="text-[11px] text-text-muted">Controls recessed fields, cards, tabs, and stepper wells.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    frontendTheme: {
                      ...(prev.frontendTheme || {}),
                      innerShadow: { ...DEFAULT_INNER_SHADOW },
                    },
                  }))
                }
                className="text-[11px] font-semibold text-cyan hover:underline cursor-pointer shrink-0"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                { key: "intensity", label: "Intensity", unit: "%", min: 0, max: 200, step: 5 },
                { key: "feather", label: "Feather (Blur)", unit: "px", min: 0, max: 24, step: 1 },
                { key: "distance", label: "Depth (Offset)", unit: "px", min: 0, max: 12, step: 1 },
                { key: "spread", label: "Spread", unit: "px", min: -4, max: 8, step: 1 },
              ].map((ctrl) => (
                <label key={ctrl.key} className="block rounded-xl border border-border bg-surface p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">{ctrl.label}</span>
                    <span className="font-mono text-[11px] font-bold text-cyan">
                      {pvInnerShadow[ctrl.key]}
                      {ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={pvInnerShadow[ctrl.key]}
                    onChange={(e) => updateShadowField("innerShadow", ctrl.key, e.target.value)}
                    className="w-full accent-[var(--color-cyan,#258FC4)] cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Outer Drop Shadow Controls */}
          <div className="rounded-2xl border border-border bg-surface-2/35 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-text-primary">Outer Drop Shadow (Elevation)</h4>
                <p className="text-[11px] text-text-muted">Controls raised sections, cards, and action buttons.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    frontendTheme: {
                      ...(prev.frontendTheme || {}),
                      outerShadow: { ...DEFAULT_OUTER_SHADOW },
                    },
                  }))
                }
                className="text-[11px] font-semibold text-cyan hover:underline cursor-pointer shrink-0"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                { key: "intensity", label: "Intensity", unit: "%", min: 0, max: 200, step: 5 },
                { key: "feather", label: "Feather (Blur)", unit: "px", min: 0, max: 32, step: 1 },
                { key: "distance", label: "Elevation (Offset)", unit: "px", min: 0, max: 16, step: 1 },
                { key: "spread", label: "Spread", unit: "px", min: -4, max: 10, step: 1 },
              ].map((ctrl) => (
                <label key={ctrl.key} className="block rounded-xl border border-border bg-surface p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">{ctrl.label}</span>
                    <span className="font-mono text-[11px] font-bold text-cyan">
                      {pvOuterShadow[ctrl.key]}
                      {ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={pvOuterShadow[ctrl.key]}
                    onChange={(e) => updateShadowField("outerShadow", ctrl.key, e.target.value)}
                    className="w-full accent-[var(--color-cyan,#258FC4)] cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
