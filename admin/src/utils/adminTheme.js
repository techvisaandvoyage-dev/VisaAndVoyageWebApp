export const ADMIN_THEME_STORAGE_KEY = "visavo_admin_theme_v1";
export const ADMIN_THEME_EVENT = "visavo-admin-theme-change";

export const DEFAULT_ADMIN_THEME = {
  brightness: 100, // 50..100 (%)
  tone: "white", // "white" | "soft_gray" | "cool_gray" | "ash_dim" | "charcoal" | "midnight" | "google_dark" | "custom"
  customColor: "#e8eef6",
  savedCustomTones: [], // [{ id, name, color }]
  activeCustomId: null,
  lastLightTone: "white",
};

export const TONE_MAP = {
  white: {
    page: "#ffffff",
    overlayRgb: "15, 23, 42",
  },
  soft_gray: {
    page: "#f1f5f9",
    overlayRgb: "15, 23, 42",
  },
  cool_gray: {
    page: "#dde3ec",
    overlayRgb: "15, 23, 42",
  },
  ash_dim: {
    page: "#b8c2d0",
    overlayRgb: "15, 23, 42",
  },
  charcoal: {
    page: "#273244",
    overlayRgb: "0, 0, 0",
  },
  midnight: {
    page: "#0f172a",
    overlayRgb: "0, 0, 0",
  },
  google_dark: {
    page: "#202124",
    canvas: "#131314",
    bg: "#28292c",
    line: "rgba(255, 255, 255, 0.08)",
    overlayRgb: "0, 0, 0",
  },
};

const normalizeHex = (val) => {
  const s = String(val || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const [, a, b, c] = s;
    return `#${a}${a}${b}${b}${c}${c}`.toLowerCase();
  }
  return "#e8eef6";
};

const hexToRgb = (hex) => {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
};

const rgbToHex = ({ r, g, b }) => {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
};

const mixHex = (hexA, hexB, weightB) => {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  });
};

export const getHexLuminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const normalizeSavedTones = (list) => {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => ({
      id: String(item.id || `custom-${idx}-${Date.now()}`),
      name: String(item.name || "Custom Tone").trim().slice(0, 32) || "Custom Tone",
      color: normalizeHex(item.color),
    }));
};

export const getStoredAdminTheme = () => {
  try {
    const raw = localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_THEME };
    const parsed = JSON.parse(raw);
    const brightness = Math.max(50, Math.min(100, Number(parsed?.brightness) || 100));
    const rawTone = parsed?.tone;
    const tone =
      rawTone === "custom" || TONE_MAP[rawTone] ? rawTone : DEFAULT_ADMIN_THEME.tone;
    const customColor = normalizeHex(parsed?.customColor || DEFAULT_ADMIN_THEME.customColor);
    const savedCustomTones = normalizeSavedTones(parsed?.savedCustomTones);
    const activeCustomId = parsed?.activeCustomId ? String(parsed.activeCustomId) : null;
    const lastLightTone =
      parsed?.lastLightTone && TONE_MAP[parsed.lastLightTone]
        ? parsed.lastLightTone
        : "white";
    return {
      brightness,
      tone,
      customColor,
      savedCustomTones,
      activeCustomId,
      lastLightTone,
    };
  } catch {
    return { ...DEFAULT_ADMIN_THEME };
  }
};

export const isThemeDark = (config = getStoredAdminTheme()) => {
  if (!config) return false;
  if (config.tone === "google_dark" || config.tone === "midnight" || config.tone === "charcoal") {
    return true;
  }
  const pageHex =
    config.tone === "custom"
      ? normalizeHex(config.customColor)
      : (TONE_MAP[config.tone] || TONE_MAP.white).page;
  return getHexLuminance(pageHex) < 0.45;
};

export const applyAdminTheme = (config = getStoredAdminTheme()) => {
  if (typeof document === "undefined") return;
  const brightness = Math.max(50, Math.min(100, Number(config?.brightness) || 100));
  const rawTone = config?.tone;
  const toneKey = rawTone === "custom" || TONE_MAP[rawTone] ? rawTone : "white";
  const customColor = normalizeHex(config?.customColor || DEFAULT_ADMIN_THEME.customColor);

  const toneEntry = TONE_MAP[toneKey] || TONE_MAP.white;
  const pageHex = toneKey === "custom" ? customColor : toneEntry.page;
  const overlayRgb = toneKey === "custom" ? "15, 23, 42" : toneEntry.overlayRgb;

  const isDefaultWhite = toneKey === "white" || (toneKey === "custom" && pageHex === "#ffffff");
  const isGoogleDark = toneKey === "google_dark";
  const isDark = !isDefaultWhite && (isGoogleDark || getHexLuminance(pageHex) < 0.45);

  const root = document.documentElement;

  if (isDefaultWhite) {
    delete root.dataset.adminSurface;
    delete root.dataset.adminDark;
    root.style.colorScheme = "light";
    root.style.setProperty("--color-background", "#ffffff");
    root.style.setProperty("--color-surface", "#ffffff");
    root.style.setProperty("--color-surface-2", "#f8fafc");
    root.style.setProperty("--color-text-primary", "#0b1220");
    root.style.setProperty("--color-text-secondary", "#475569");
    root.style.setProperty("--color-border", "#e9edf3");
    root.style.setProperty("--vv-canvas", "#ffffff");
    root.style.setProperty("--vv-page", "#ffffff");
    root.style.setProperty("--vv-bg", "#f8fafc");
    root.style.setProperty("--vv-line", "#e9edf3");
    root.style.setProperty("--vv-ink", "#0b1220");
    root.style.setProperty("--vv-mut", "#64748b");
    root.style.setProperty("--vv-soft", "#eff4ff");
    root.style.setProperty("--vv-bd", "#cfe0ff");
    root.style.setProperty("--glass-bg", "rgba(255, 255, 255, 0.85)");
  } else if (isDark) {
    const canvasHex = isGoogleDark ? toneEntry.canvas : mixHex(pageHex, "#000000", 0.25);
    const bgHex = isGoogleDark ? toneEntry.bg : mixHex(pageHex, "#ffffff", 0.06);
    const lineColor = isGoogleDark ? toneEntry.line : "rgba(255, 255, 255, 0.14)";
    const { r, g, b } = hexToRgb(pageHex);
    root.dataset.adminSurface = "tinted";
    root.dataset.adminDark = "true";
    root.style.colorScheme = "dark";
    root.style.setProperty("--color-background", canvasHex);
    root.style.setProperty("--color-surface", pageHex);
    root.style.setProperty("--color-surface-2", bgHex);
    root.style.setProperty("--color-text-primary", "#e8eaed");
    root.style.setProperty("--color-text-secondary", "#bdc1c6");
    root.style.setProperty("--color-border", lineColor);
    root.style.setProperty("--vv-canvas", canvasHex);
    root.style.setProperty("--vv-page", pageHex);
    root.style.setProperty("--vv-bg", bgHex);
    root.style.setProperty("--vv-line", lineColor);
    root.style.setProperty("--vv-ink", "#e8eaed");
    root.style.setProperty("--vv-mut", "#9aa0a6");
    root.style.setProperty("--vv-soft", "rgba(138, 180, 248, 0.14)");
    root.style.setProperty("--vv-bd", "rgba(138, 180, 248, 0.30)");
    root.style.setProperty("--glass-bg", `rgba(${r}, ${g}, ${b}, 0.90)`);
  } else {
    const bgHex = mixHex(pageHex, "#0f172a", 0.055);
    const lineHex = mixHex(pageHex, "#0f172a", 0.14);
    const softHex = mixHex(pageHex, "#2563eb", 0.12);
    const bdHex = mixHex(pageHex, "#2563eb", 0.28);
    const { r, g, b } = hexToRgb(pageHex);
    root.dataset.adminSurface = "tinted";
    delete root.dataset.adminDark;
    root.style.colorScheme = "light";
    root.style.setProperty("--color-background", pageHex);
    root.style.setProperty("--color-surface", pageHex);
    root.style.setProperty("--color-surface-2", bgHex);
    root.style.setProperty("--color-text-primary", "#0b1220");
    root.style.setProperty("--color-text-secondary", "#475569");
    root.style.setProperty("--color-border", lineHex);
    root.style.setProperty("--vv-canvas", pageHex);
    root.style.setProperty("--vv-page", pageHex);
    root.style.setProperty("--vv-bg", bgHex);
    root.style.setProperty("--vv-line", lineHex);
    root.style.setProperty("--vv-ink", "#0b1220");
    root.style.setProperty("--vv-mut", "#475569");
    root.style.setProperty("--vv-soft", softHex);
    root.style.setProperty("--vv-bd", bdHex);
    root.style.setProperty("--glass-bg", `rgba(${r}, ${g}, ${b}, 0.88)`);
  }

  // Use a non-blocking overlay to dim brightness without breaking fixed/sticky positioning
  const overlayId = "visavo-admin-brightness-overlay";
  let overlay = document.getElementById(overlayId);
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = overlayId;
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.pointerEvents = "none";
    overlay.style.zIndex = "99999";
    overlay.style.transition = "background-color 150ms ease";
    document.body.appendChild(overlay);
  }

  const dimAlpha = Number(((100 - brightness) / 100).toFixed(2));
  overlay.style.backgroundColor = `rgba(${overlayRgb}, ${dimAlpha})`;
};

export const saveAndApplyAdminTheme = (nextConfig, { emitEvent = true } = {}) => {
  const rawTone = nextConfig?.tone;
  const tone = rawTone === "custom" || TONE_MAP[rawTone] ? rawTone : "white";
  const isLightTone =
    tone !== "google_dark" &&
    tone !== "midnight" &&
    tone !== "charcoal" &&
    (tone !== "custom" || getHexLuminance(nextConfig?.customColor || "#ffffff") >= 0.45);

  const normalized = {
    brightness: Math.max(50, Math.min(100, Number(nextConfig?.brightness) || 100)),
    tone,
    customColor: normalizeHex(nextConfig?.customColor || DEFAULT_ADMIN_THEME.customColor),
    savedCustomTones: normalizeSavedTones(nextConfig?.savedCustomTones),
    activeCustomId:
      tone === "custom" && nextConfig?.activeCustomId
        ? String(nextConfig.activeCustomId)
        : null,
    lastLightTone: isLightTone
      ? tone === "custom"
        ? nextConfig?.lastLightTone || "white"
        : tone
      : nextConfig?.lastLightTone && TONE_MAP[nextConfig.lastLightTone]
      ? nextConfig.lastLightTone
      : "white",
  };
  try {
    localStorage.setItem(ADMIN_THEME_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
  applyAdminTheme(normalized);
  if (emitEvent && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ADMIN_THEME_EVENT, { detail: normalized }));
  }
  return normalized;
};

export const toggleAdminDarkMode = () => {
  const current = getStoredAdminTheme();
  const currentlyDark = isThemeDark(current);
  const next = currentlyDark
    ? {
        ...current,
        tone: current.lastLightTone && !isThemeDark({ tone: current.lastLightTone })
          ? current.lastLightTone
          : "white",
        activeCustomId: null,
      }
    : {
        ...current,
        tone: "google_dark",
        activeCustomId: null,
      };
  return saveAndApplyAdminTheme(next);
};
