const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { loadSettingsDocument } = require('./settingsDocument');

let cachedLogoKey = '';
let cachedLogoPng = null;
let cachedEmailLogoKey = '';
let cachedEmailLogoPng = null;

const DEFAULT_FRONTEND_THEME = {
  preset: 'deep-press',
  bg: '#EEDFC7',
  surfaceBg: '#D9CCB4',
  ink: '#2D2B22',
  muted: '#6E6A59',
  accent: '#607938',
  buttonText: '#FFFFFF',
};

const normalizeHex = (hex, fallback) => {
  const s = String(hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const r = s[1], g = s[2], b = s[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
};

const parseHexBytes = (hex, fallback = '#000000') => {
  const clean = normalizeHex(hex, fallback).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
};

const mixHex = (hexA, hexB, weightA = 0.5) => {
  const a = parseHexBytes(hexA, '#EEDFC7');
  const b = parseHexBytes(hexB, '#D9CCB4');
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(a.r * w + b.r * (1 - w));
  const g = Math.round(a.g * w + b.g * (1 - w));
  const bl = Math.round(a.b * w + b.b * (1 - w));
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

const getLuminance = (hex) => {
  const { r, g, b } = parseHexBytes(hex, '#FFFFFF');
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

/**
 * Resolves the active website frontendTheme from Admin Settings
 * and derives high-contrast email colors (adapts to light & dark presets).
 */
const resolveSiteTheme = async (settingsOverride = null) => {
  let settings = settingsOverride;
  if (!settings) {
    try {
      settings = await loadSettingsDocument();
    } catch {
      settings = null;
    }
  }
  const ft = settings?.frontendTheme || {};
  const bg = normalizeHex(ft.bg, DEFAULT_FRONTEND_THEME.bg);
  const surfaceBg = normalizeHex(ft.surfaceBg, DEFAULT_FRONTEND_THEME.surfaceBg);
  const ink = normalizeHex(ft.ink, DEFAULT_FRONTEND_THEME.ink);
  const muted = normalizeHex(ft.muted, DEFAULT_FRONTEND_THEME.muted);
  const accent = normalizeHex(ft.accent, DEFAULT_FRONTEND_THEME.accent);
  const buttonText = normalizeHex(ft.buttonText, DEFAULT_FRONTEND_THEME.buttonText);
  const isDark = getLuminance(bg) < 0.45;

  return {
    preset: String(ft.preset || DEFAULT_FRONTEND_THEME.preset),
    bg,
    surfaceBg,
    ink,
    muted,
    accent,
    buttonText,
    isDark,
    outerBg: isDark ? mixHex(bg, '#000000', 0.8) : mixHex(surfaceBg, bg, 0.55),
    cardBg: isDark ? surfaceBg : mixHex(bg, '#FFFFFF', 0.58),
    cardBorder: isDark ? mixHex(ink, surfaceBg, 0.18) : mixHex(ink, bg, 0.15),
    headerBg: accent,
    headerBorder: mixHex(ink, accent, 0.15),
    logoPillBg: isDark ? '#FFFFFF' : mixHex(bg, '#FFFFFF', 0.42),
    otpBoxBg: isDark ? bg : surfaceBg,
    otpBoxBorder: mixHex(ink, surfaceBg, 0.16),
    bodyInk: mixHex(ink, bg, 0.82),
    dividerColor: mixHex(ink, bg, 0.14),
    mixHex,
  };
};

const getFallbackLogoBuffer = async () => {
  const candidates = [
    path.resolve(__dirname, '../../client/src/assets/visa-voyage-logo.webp'),
    path.resolve(__dirname, '../../client/public/images/visa-voyage-logo.webp'),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) return null;
  try {
    return await sharp(found).png().toBuffer();
  } catch {
    return null;
  }
};

const decodeSourceToBuffer = async (rawSource) => {
  const src = String(rawSource || '').trim();
  if (!src) return null;

  try {
    if (/^data:image\//i.test(src)) {
      const base64Match = src.match(/^data:image\/[a-zA-Z0-9+.-]+(?:;charset=[^;,]+)?;base64,(.+)$/i);
      if (base64Match) {
        return Buffer.from(base64Match[1], 'base64');
      }
      const utf8Match = src.match(/^data:image\/svg\+xml(?:;charset=[^;,]+)?,(.+)$/i);
      if (utf8Match) {
        return Buffer.from(decodeURIComponent(utf8Match[1]));
      }
      return null;
    }

    if (/^https?:\/\//i.test(src)) {
      const res = await fetch(src, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    }

    const relPath = src.replace(/^\/+/, '');
    const localCandidates = [
      path.resolve(__dirname, '..', relPath),
      path.resolve(__dirname, '../../client/public', relPath),
      path.resolve(__dirname, '../../client/src/assets', path.basename(relPath)),
    ];
    const existingLocal = localCandidates.find((p) => fs.existsSync(p));
    if (existingLocal) {
      return fs.readFileSync(existingLocal);
    }
  } catch {
    return null;
  }

  return null;
};

const resolveRawLogoSource = async (settingsOverride = null) => {
  let settings = settingsOverride;
  if (!settings) {
    try {
      settings = await loadSettingsDocument();
    } catch {
      settings = null;
    }
  }

  const rawSource = String(
    settings?.navbarLogo || settings?.footerLogo || settings?.seoLogoUrl || ''
  ).trim();
  const sourceKey = rawSource
    ? crypto.createHash('sha1').update(rawSource).digest('hex')
    : 'fallback';

  return { rawSource, sourceKey };
};

/**
 * Resolves full-resolution active website logo as a PNG Buffer (for PDF receipts).
 */
const resolveSiteLogoPng = async (settingsOverride = null) => {
  const { rawSource, sourceKey } = await resolveRawLogoSource(settingsOverride);
  if (cachedLogoKey === sourceKey && Buffer.isBuffer(cachedLogoPng)) {
    return cachedLogoPng;
  }

  let pngBuf = null;
  if (rawSource) {
    const rawBuf = await decodeSourceToBuffer(rawSource);
    if (rawBuf) {
      try {
        pngBuf = await sharp(rawBuf).png().toBuffer();
      } catch {
        pngBuf = null;
      }
    }
  }
  if (!pngBuf) {
    pngBuf = await getFallbackLogoBuffer();
  }

  if (pngBuf) {
    cachedLogoKey = sourceKey;
    cachedLogoPng = pngBuf;
  }
  return pngBuf;
};

/**
 * Resolves lightweight optimized PNG logo (height <= 80px) for fast inline email rendering.
 */
const resolveEmailLogoPng = async (settingsOverride = null) => {
  const { rawSource, sourceKey } = await resolveRawLogoSource(settingsOverride);
  if (cachedEmailLogoKey === sourceKey && Buffer.isBuffer(cachedEmailLogoPng)) {
    return cachedEmailLogoPng;
  }

  let rawBuf = rawSource ? await decodeSourceToBuffer(rawSource) : null;
  if (!rawBuf) {
    rawBuf = await getFallbackLogoBuffer();
  }
  if (!rawBuf) return null;

  try {
    const optimized = await sharp(rawBuf)
      .resize({ width: 320, height: 84, fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toBuffer();
    cachedEmailLogoKey = sourceKey;
    cachedEmailLogoPng = optimized;
    return optimized;
  } catch {
    return resolveSiteLogoPng(settingsOverride);
  }
};

/**
 * Returns lightweight inline CID email attachment & src for the current active website logo.
 */
const getBrandLogoEmailAttachment = async (settingsOverride = null) => {
  const pngBuf = await resolveEmailLogoPng(settingsOverride);
  if (!pngBuf) {
    return { attachment: null, logoSrc: '' };
  }
  return {
    attachment: {
      filename: 'visavo-site-logo.png',
      content: pngBuf,
      cid: 'visavo-brand-logo',
      contentDisposition: 'inline',
    },
    logoSrc: 'cid:visavo-brand-logo',
  };
};

module.exports = {
  resolveSiteTheme,
  resolveSiteLogoPng,
  resolveEmailLogoPng,
  getBrandLogoEmailAttachment,
  mixHex,
};
