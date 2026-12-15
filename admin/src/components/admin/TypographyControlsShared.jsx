import { useEffect, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  ALL_TYPOGRAPHY_TOKENS,
  DEFAULT_FRONTEND_TYPOGRAPHY,
  computeMobilePreviewPx,
} from "../../constants/typographyConfig";

/**
 * Derive live storefront preview palette & neumorphic shadows from settingsForm.frontendTheme.
 */
export function buildPreviewPalette(frontendTheme = {}) {
  const bg = frontendTheme?.bg || "#EEDFC7";
  const surfaceBg = frontendTheme?.surfaceBg || "#D9CCB4";
  const ink = frontendTheme?.ink || "#2D2B22";
  const muted = frontendTheme?.muted || "#6E6A59";
  const accent = frontendTheme?.accent || "#607938";
  const buttonText = frontendTheme?.buttonText || "#FFFFFF";
  const hi = `color-mix(in srgb, ${surfaceBg} 92%, ${ink})`;
  const lo = `color-mix(in srgb, ${surfaceBg} 78%, ${ink})`;
  const line = `color-mix(in srgb, ${ink} 14%, transparent)`;
  const raised = `5px 5px 14px ${lo}, -4px -4px 12px ${hi}`;
  const btnShadow = `2px 3px 8px color-mix(in srgb, ${ink} 18%, transparent), 0 1px 3px color-mix(in srgb, ${lo} 45%, transparent)`;
  const inset = `inset 3px 3px 7px ${lo}, inset -3px -3px 7px ${hi}`;
  return { bg, surfaceBg, ink, muted, accent, buttonText, hi, lo, line, raised, btnShadow, inset };
}

/**
 * Interactive clickable wrapper inside live storefront previews.
 * Highlights the element on hover/selection and displays live px readout.
 */
export function PreviewTarget({
  tokenKey,
  typo,
  previewDevice,
  inspectedKey,
  onHover,
  onSelect,
  scaleMultiplier = 1,
  as: Component = "span",
  className = "",
  style = {},
  children,
}) {
  const token = ALL_TYPOGRAPHY_TOKENS.find((t) => t.key === tokenKey);
  const basePx = token
    ? previewDevice === "mobile"
      ? computeMobilePreviewPx(typo, token)
      : Number(typo?.[tokenKey] ?? DEFAULT_FRONTEND_TYPOGRAPHY[tokenKey])
    : 15;
  const px = token ? Math.max(9, Math.round(basePx * scaleMultiplier)) : 15;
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
 * Slider + -/+ stepper + numeric px input control card for one typography token.
 */
export function TokenControlCard({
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
  const [draftValue, setDraftValue] = useState(String(value));

  useEffect(() => {
    setDraftValue(String(value));
  }, [value]);

  const commitDraftValue = () => {
    const parsed = Number(draftValue);
    if (!Number.isFinite(parsed) || draftValue.trim() === "") {
      setDraftValue(String(value));
      return;
    }
    const clamped = Math.min(token.max, Math.max(token.min, Math.round(parsed)));
    setDraftValue(String(clamped));
    if (clamped !== value) {
      onChange(token.key, clamped);
    }
  };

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
              value={draftValue}
              aria-label={`${token.label} pixel value`}
              onChange={(e) => {
                const raw = e.target.value;
                setDraftValue(raw);
                if (raw.trim() === "") return;
                const parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed >= token.min && parsed <= token.max) {
                  onChange(token.key, Math.round(parsed));
                }
              }}
              onBlur={commitDraftValue}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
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
          Range: {token.min}–{token.max}px · Default:{" "}
          <strong className="text-text-secondary">{defaultVal}px</strong>
        </span>
        <span className={previewDevice === "mobile" ? "font-semibold text-[#2563eb]" : ""}>
          Auto Mobile: {mobilePx}px
        </span>
      </div>
    </div>
  );
}
