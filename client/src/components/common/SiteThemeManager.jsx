import { useEffect } from "react";
import { api } from "../../store/authStore";

const STORAGE_KEY = "visavo_frontend_theme";
const TYPOGRAPHY_STORAGE_KEY = "visavo_frontend_typography";
const DEFAULT_TYPOGRAPHY = {
  preset: "default",
  mobileScale: 100,
  baseBodySize: 16,
  navButtonSize: 14,
  navSearchInputSize: 15,
  navDropdownItemSize: 14,
  heroSearchInputSize: 20,
  highlightTitleSize: 16,
  highlightBodySize: 14,
  countryCardTitleSize: 30,
  countryCardStatLabelSize: 11,
  countryCardStatValueSize: 14,
  countryCardHoverDocSize: 12,
  countryCardsMoreBtnSize: 15,
  primaryButtonSize: 15,
  countryTabSize: 15,
  countryHeroChipSize: 13,
  countryHeroTitleSize: 52,
  countryHeroMetaLabelSize: 12,
  countryHeroMetaValueSize: 18,
  countrySectionHeadingSize: 34,
  countrySectionBodySize: 15,
  countryCardItemTitleSize: 17,
  countryPriceCardTitleSize: 20,
  countryPriceTotalSize: 38,
  countryPriceLineSize: 15,
  appPageTitleSize: 34,
  appSectionHeadingSize: 18,
  appFormLabelSize: 12,
  appFormInputSize: 15,
  summaryTotalSize: 34,
  appButtonSize: 15,
  paySummaryHeadingSize: 24,
  paySummaryCardTitleSize: 16,
  paySummaryAmountSize: 30,
  paySummaryBodySize: 14,
  paySummaryInputSize: 12,
  paySummaryButtonSize: 15,
  testimonialHeadingSize: 32,
  testimonialBodySize: 15,
  blogHeroBadgeSize: 11,
  blogHeroTitleSize: 48,
  blogHeroSubtitleSize: 16,
  blogSearchInputSize: 14,
  blogCategoryTabSize: 15,
  blogGridHeadingSize: 24,
  blogCardTitleSize: 18,
  blogCardDescSize: 14,
  blogCardMetaSize: 12,
  insideBlogHeroTitleSize: 48,
  insideBlogHeroSummarySize: 18,
  insideBlogMetaSize: 14,
  insideBlogH2Size: 24,
  insideBlogH3Size: 20,
  blogProseBodySize: 17,
  insideBlogSidebarHeadingSize: 16,
  insideBlogSidebarBodySize: 14,
  insideBlogCommentsHeadingSize: 24,
  dashboardHeadingSize: 34,
  dashboardTabSize: 15,
  dashboardCardTitleSize: 20,
  dashboardCardBodySize: 14,
  dashboardBadgeSize: 12,
  dashboardProgressLabelSize: 12,
  authHeadingSize: 32,
  authButtonSize: 15,
  authBodyTextSize: 15,
  notifHeaderSize: 16,
  notifItemTitleSize: 14,
  notifItemBodySize: 12,
  notifMetaSize: 11,
  profileNameSize: 20,
  profileTabSize: 14,
  profileSectionTitleSize: 21,
  profileLabelSize: 14,
  profileInputSize: 14,
  appDetailsSidebarTitleSize: 24,
  appDetailsSidebarAmountSize: 34,
  appDetailsSidebarRowSize: 13,
  appDetailsSectionHeadingSize: 20,
  appDetailsProgressLabelSize: 13,
  appDetailsTravelerNameSize: 16,
  appDetailsBodyTextSize: 13,
  appDetailsButtonSize: 14,
  footerDescriptionSize: 15,
  footerColumnHeadingSize: 16,
  footerLinkSize: 15,
  footerBottomSize: 15,
};

const TYPOGRAPHY_RULES = [
  {
    key: "baseBodySize",
    mobileRatio: 0.94,
    selector: "body",
  },
  {
    key: "navButtonSize",
    mobileRatio: 0.93,
    selector: ".nh .nv-blog-btn, .nh .nv-login-btn, .nh .nv-blog-btn span",
  },
  {
    key: "navSearchInputSize",
    mobileRatio: 0.95,
    selector: ".nh .sbx input, .nh .sbx.sbx-compact input",
  },
  {
    key: "navDropdownItemSize",
    mobileRatio: 1,
    selector: ".nh [role='menu'] a, .nh [role='menu'] button, .nh [role='menu'] p",
  },
  {
    key: "heroSearchInputSize",
    mobileRatio: 0.8,
    selector: "#hero .sbx input",
  },
  {
    key: "highlightTitleSize",
    mobileRatio: 0.88,
    selector: ".fw .feat b",
  },
  {
    key: "highlightBodySize",
    mobileRatio: 0.9,
    selector: ".fw .feat span",
  },
  {
    key: "countryCardTitleSize",
    mobileRatio: 0.8,
    selector: "#grid .cc .cn, .cc .cn",
  },
  {
    key: "countryCardStatLabelSize",
    mobileRatio: 0.91,
    selector: "#grid .cc .cs small, .cc .cs small",
  },
  {
    key: "countryCardStatValueSize",
    mobileRatio: 0.93,
    selector: "#grid .cc .cs b, .cc .cs b",
  },
  {
    key: "countryCardHoverDocSize",
    mobileRatio: 0.92,
    selector: "#grid .cc .dh, #grid .cc .dk, #grid .cc .cy, .cc .cx",
  },
  {
    key: "countryCardsMoreBtnSize",
    mobileRatio: 0.93,
    selector: ".more .b",
  },
  {
    key: "primaryButtonSize",
    mobileRatio: 0.93,
    selector: ".deep-press-country .dp-primary",
    mobileSelector: ".deep-press-country .dp-primary::after",
  },
  {
    key: "countryTabSize",
    mobileRatio: 0.87,
    selector: ".deep-press-country .dp-tabs button, .deep-press-country .dp-back-btn",
  },
  {
    key: "countryHeroChipSize",
    mobileRatio: 0.92,
    selector: ".deep-press-country .dp-chip",
  },
  {
    key: "countryHeroTitleSize",
    mobileRatio: 0.62,
    selector: ".deep-press-country .dp-hero h1",
  },
  {
    key: "countryHeroMetaLabelSize",
    mobileRatio: 0.92,
    selector: ".deep-press-country .dp-hero dt",
  },
  {
    key: "countryHeroMetaValueSize",
    mobileRatio: 0.84,
    selector: ".deep-press-country .dp-hero dd",
  },
  {
    key: "countrySectionHeadingSize",
    mobileRatio: 0.68,
    selector: ".deep-press-country .dp-section h2",
  },
  {
    key: "countrySectionBodySize",
    mobileRatio: 0.93,
    selector: ".deep-press-country .dp-section p, .deep-press-country .dp-info-grid small, .deep-press-country .dp-why > div:not(.dp-anchor):not(.dp-why-head), .deep-press-country .dp-faq-panel p, .deep-press-country .dp-subheading, .deep-press-country .dp-req-note p",
    linkedVariants: [
      {
        selector: ".deep-press-country .dp-count",
        scale: 0.87,
      },
    ],
  },
  {
    key: "countryCardItemTitleSize",
    mobileRatio: 0.94,
    selector: ".deep-press-country .dp-info-grid b, .deep-press-country .dp-how b, .deep-press-country .dp-doc-grid b, .deep-press-country .dp-included b, .deep-press-country .dp-faq summary, .deep-press-country .dp-faq-trigger, .deep-press-country .dp-req-grid b, .deep-press-country .dp-why-head, .deep-press-country .dp-req-note b",
  },
  {
    key: "countryPriceCardTitleSize",
    mobileRatio: 0.9,
    selector: ".deep-press-country .dp-price-card h2",
  },
  {
    key: "countryPriceTotalSize",
    mobileRatio: 0.55,
    selector: ".deep-press-country .dp-total strong",
  },
  {
    key: "countryPriceLineSize",
    mobileRatio: 0.9,
    selector: ".deep-press-country .dp-line, .deep-press-country .dp-line b, .deep-press-country .dp-stepper, .deep-press-country .dp-controls b, .deep-press-country .dp-total small",
    linkedVariants: [
      {
        selector: ".deep-press-country .dp-fee-tooltip-row, .deep-press-country .dp-fee-tooltip-row b",
        scale: 0.87,
      },
    ],
  },
  {
    key: "appPageTitleSize",
    mobileRatio: 0.78,
    selector: ".compact-application:not(.payment-summary-page) .ca-heading h1",
    linkedVariants: [
      {
        selector: ".compact-application:not(.payment-summary-page) .ca-heading p",
        scale: 0.44,
        mobileRatio: 0.9,
      },
    ],
  },
  {
    key: "appSectionHeadingSize",
    mobileRatio: 0.9,
    selector: ".compact-application:not(.payment-summary-page) .ca-card h2, .compact-application:not(.payment-summary-page) .ca-summary h2, .compact-application:not(.payment-summary-page) .ca-accordion-body h3, .compact-application:not(.payment-summary-page) .ca-traveler-header h3",
  },
  {
    key: "appFormLabelSize",
    mobileRatio: 0.95,
    selector: ".compact-application:not(.payment-summary-page) .ca-field label, .compact-application:not(.payment-summary-page) .ca-badge, .compact-application:not(.payment-summary-page) .ca-summary dt, .compact-application:not(.payment-summary-page) .ca-date-pill label, .compact-application:not(.payment-summary-page) .ca-amount small, .compact-application:not(.payment-summary-page) .ca-optional",
  },
  {
    key: "appFormInputSize",
    mobileRatio: 0.95,
    selector: ".compact-application:not(.payment-summary-page) .ca-input, .compact-application:not(.payment-summary-page) .ca-select-trigger, .compact-application:not(.payment-summary-page) .ca-inline-name, .compact-application:not(.payment-summary-page) .ca-fees, .compact-application:not(.payment-summary-page) .ca-summary dd, .compact-application:not(.payment-summary-page) .ca-date-pill span, .compact-application:not(.payment-summary-page) .ca-stepper b, .compact-application:not(.payment-summary-page) .ca-card > p",
    linkedVariants: [
      {
        selector: ".compact-application:not(.payment-summary-page) .ca-doc-grid b, .compact-application:not(.payment-summary-page) .ca-security, .compact-application:not(.payment-summary-page) .ca-chips span, .compact-application:not(.payment-summary-page) .ca-amount span, .compact-application:not(.payment-summary-page) .ca-upload-row span, .compact-application:not(.payment-summary-page) .ca-doc-grid small",
        scale: 0.87,
      },
    ],
  },
  {
    key: "summaryTotalSize",
    mobileRatio: 0.8,
    selector: ".compact-application:not(.payment-summary-page) .ca-amount strong",
  },
  {
    key: "appButtonSize",
    mobileRatio: 0.93,
    selector: ".compact-application:not(.payment-summary-page) .ca-continue, .compact-application:not(.payment-summary-page) .ca-add-traveler-btn, .compact-application:not(.payment-summary-page) .ca-doc-toggle-btn, .compact-application:not(.payment-summary-page) .ca-back",
  },
  {
    key: "paySummaryHeadingSize",
    mobileRatio: 0.83,
    selector: ".payment-summary-page .ps-title",
    linkedVariants: [
      {
        selector: ".payment-summary-page .ps-eyebrow",
        scale: 0.5,
      },
    ],
  },
  {
    key: "paySummaryCardTitleSize",
    mobileRatio: 0.94,
    selector: ".payment-summary-page .ps-card-title",
    linkedVariants: [
      {
        selector: ".payment-summary-page .ps-subheading",
        scale: 0.875,
      },
    ],
  },
  {
    key: "paySummaryAmountSize",
    mobileRatio: 0.84,
    selector: ".payment-summary-page .ps-amount-total, .payment-summary-page [data-summary-total]",
    linkedVariants: [
      {
        selector: ".payment-summary-page .ps-amount-strike",
        scale: 0.6,
      },
      {
        selector: ".payment-summary-page .ps-amount-label, .payment-summary-page .ps-amount-meta",
        scale: 0.4,
      },
    ],
  },
  {
    key: "paySummaryBodySize",
    mobileRatio: 0.93,
    selector: ".payment-summary-page .ps-row, .payment-summary-page .ps-traveler-pill, .payment-summary-page .ps-total-row",
    linkedVariants: [
      {
        selector: ".payment-summary-page .ps-notice-title, .payment-summary-page .ps-notice-desc, .payment-summary-page .ps-terms-text, .payment-summary-page .ps-security-note, .payment-summary-page .ps-traveler-index",
        scale: 0.86,
      },
    ],
  },
  {
    key: "paySummaryInputSize",
    mobileRatio: 0.95,
    selector: ".payment-summary-page .ps-coupon-label, .payment-summary-page .ps-coupon-input, .payment-summary-page .ps-coupon-code, .payment-summary-page .ps-back-btn",
    linkedVariants: [
      {
        selector: ".payment-summary-page .ps-coupon-sub",
        scale: 0.92,
      },
    ],
  },
  {
    key: "paySummaryButtonSize",
    mobileRatio: 0.94,
    selector: ".payment-summary-page .ps-pay-btn",
    linkedVariants: [
      {
        selector: ".payment-summary-page .ps-upload-btn",
        scale: 0.93,
      },
      {
        selector: ".payment-summary-page .ps-coupon-apply",
        scale: 0.8,
      },
    ],
  },
  {
    key: "testimonialHeadingSize",
    mobileRatio: 0.78,
    selector: ".testimonials-section h2",
  },
  {
    key: "testimonialBodySize",
    mobileRatio: 0.93,
    selector: ".testimonials-section p",
  },
  {
    key: "blogHeroBadgeSize",
    mobileRatio: 0.91,
    selector: ".blog-hero-badge",
  },
  {
    key: "blogHeroTitleSize",
    mobileRatio: 0.63,
    selector: ".blog-hero-title",
  },
  {
    key: "blogHeroSubtitleSize",
    mobileRatio: 0.81,
    selector: ".blog-hero-subtitle",
  },
  {
    key: "blogSearchInputSize",
    mobileRatio: 0.96,
    selector: ".blog-search-input",
  },
  {
    key: "blogCategoryTabSize",
    mobileRatio: 0.87,
    selector: ".blog-category-tab",
  },
  {
    key: "blogGridHeadingSize",
    mobileRatio: 0.83,
    selector: ".blog-grid-heading",
  },
  {
    key: "blogCardTitleSize",
    mobileRatio: 0.89,
    selector: ".blog-card-title",
  },
  {
    key: "blogCardDescSize",
    mobileRatio: 0.93,
    selector: ".blog-card-desc",
  },
  {
    key: "blogCardMetaSize",
    mobileRatio: 0.92,
    selector: ".blog-card-meta",
  },
  {
    key: "insideBlogHeroTitleSize",
    mobileRatio: 0.56,
    selector: ".inside-blog-hero-title, .prose-blog h1",
  },
  {
    key: "insideBlogHeroSummarySize",
    mobileRatio: 0.78,
    selector: ".inside-blog-hero-summary",
  },
  {
    key: "insideBlogMetaSize",
    mobileRatio: 0.86,
    selector: ".inside-blog-meta",
  },
  {
    key: "insideBlogH2Size",
    mobileRatio: 0.85,
    selector: ".prose-blog h2",
  },
  {
    key: "insideBlogH3Size",
    mobileRatio: 0.88,
    selector: ".prose-blog h3",
  },
  {
    key: "blogProseBodySize",
    mobileRatio: 0.92,
    selector:
      ".prose-blog p, .prose-blog li, .prose-blog blockquote, .prose-blog .blog-post-html, .static-page-article, .static-page-article p, .static-page-article li",
  },
  {
    key: "insideBlogSidebarHeadingSize",
    mobileRatio: 0.94,
    selector: ".inside-blog-sidebar-heading",
  },
  {
    key: "insideBlogSidebarBodySize",
    mobileRatio: 0.93,
    selector: ".inside-blog-sidebar-body",
  },
  {
    key: "insideBlogCommentsHeadingSize",
    mobileRatio: 0.8,
    selector: ".inside-blog-comments-heading",
  },
  {
    key: "authHeadingSize",
    mobileRatio: 0.85,
    selector: ".auth-page h1",
  },
  {
    key: "authButtonSize",
    mobileRatio: 0.93,
    selector: ".auth-page .auth-action-btn, .auth-page form button[type='submit']",
  },
  {
    key: "authBodyTextSize",
    mobileRatio: 0.94,
    selector: ".auth-page input",
    linkedVariants: [
      { selector: ".auth-page .auth-helper, .auth-page p, .auth-page p button, .auth-page p a", scale: 13 / 15, mobileRatio: 0.92 },
    ],
  },
  {
    key: "notifHeaderSize",
    mobileRatio: 0.94,
    selector: ".notif-dropdown .notif-panel-heading",
  },
  {
    key: "notifItemTitleSize",
    mobileRatio: 0.93,
    selector: ".notif-dropdown .notif-item-title",
  },
  {
    key: "notifItemBodySize",
    mobileRatio: 0.95,
    selector: ".notif-dropdown .notif-item-body",
  },
  {
    key: "notifMetaSize",
    mobileRatio: 0.95,
    selector: ".notif-dropdown .notif-panel-subtitle, .notif-dropdown .notif-action-btn, .notif-dropdown .notif-item-time",
  },
  {
    key: "profileNameSize",
    mobileRatio: 0.9,
    selector: ".profile-page h1",
  },
  {
    key: "profileTabSize",
    mobileRatio: 0.86,
    selector: ".profile-page .profile-nav-tab, .profile-page .profile-back-btn",
  },
  {
    key: "profileSectionTitleSize",
    mobileRatio: 0.84,
    selector: ".profile-page h2",
  },
  {
    key: "profileLabelSize",
    mobileRatio: 0.93,
    selector: ".profile-page label, .profile-page .profile-overview-label, .profile-page .profile-helper-text",
  },
  {
    key: "profileInputSize",
    mobileRatio: 0.93,
    selector: ".profile-page input, .profile-page select, .profile-page .profile-overview-value, .profile-page .profile-select-btn, .profile-page .profile-action-btn",
  },
  {
    key: "dashboardHeadingSize",
    mobileRatio: 0.78,
    selector: ".ud-bp-wrap .ud-hero h1",
  },
  {
    key: "dashboardTabSize",
    mobileRatio: 0.88,
    selector: ".ud-bp-wrap .ud-tabs button, .ud-bp-wrap .ud-back, .ud-bp-wrap .ud-hero-actions .ud-btn",
  },
  {
    key: "dashboardCardTitleSize",
    mobileRatio: 0.88,
    selector: ".ud-bp-wrap .ud-bp .ud-bl h3, .ud-bp-wrap .ud-price, .ud-bp-wrap .ud-sec-h h2",
  },
  {
    key: "dashboardCardBodySize",
    mobileRatio: 0.93,
    selector:
      ".ud-bp-wrap .ud-bp .ud-bm .ud-ii, .ud-bp-wrap .ud-hero-sub, .ud-bp-wrap .ud-countdown, .ud-bp-wrap .ud-alert-body strong, .ud-bp-wrap .ud-alert-body p, .ud-bp-wrap .ud-alert-btn, .ud-bp-wrap .ud-bp .ud-btn",
  },
  {
    key: "dashboardBadgeSize",
    mobileRatio: 0.92,
    selector: ".ud-bp-wrap .ud-chip, .ud-bp-wrap .ud-expired-pill",
  },
  {
    key: "dashboardProgressLabelSize",
    mobileRatio: 0.88,
    selector: ".ud-bp-wrap .ud-step, .ud-bp-wrap .ud-step span",
  },
  {
    key: "appDetailsSidebarTitleSize",
    mobileRatio: 0.85,
    selector: ".ad-page .ad-gpn-title",
  },
  {
    key: "appDetailsSidebarAmountSize",
    mobileRatio: 0.82,
    selector: ".ad-page .ad-big",
  },
  {
    key: "appDetailsSidebarRowSize",
    mobileRatio: 0.93,
    selector: ".ad-page .ad-rows > div, .ad-page .ad-rows b, .ad-page .ad-gpn-eyebrow",
  },
  {
    key: "appDetailsSectionHeadingSize",
    mobileRatio: 0.88,
    selector: ".ad-page .ad-sh",
  },
  {
    key: "appDetailsProgressLabelSize",
    mobileRatio: 0.82,
    selector: ".ad-page .ad-pg-lbl",
  },
  {
    key: "appDetailsTravelerNameSize",
    mobileRatio: 0.92,
    selector:
      ".ad-page .ad-tn, .ad-page .ad-dstep, .ad-page .ad-dpan-t h3, .ad-page .ad-doc b, .ad-page .ad-dpaste-t, .ad-page .ad-saved b",
  },
  {
    key: "appDetailsBodyTextSize",
    mobileRatio: 0.93,
    selector:
      ".ad-page .ad-dsub, .ad-page .ad-dpan-t p, .ad-page .ad-doc span, .ad-page .ad-tips, .ad-page .ad-drive-sub, .ad-page #trav p, .ad-page #info label, .ad-page .ad-inp, .ad-page .ad-notes-count, .ad-page .ad-notes-saved-h span, .ad-page .ad-notes-item",
  },
  {
    key: "appDetailsButtonSize",
    mobileRatio: 0.92,
    selector: ".ad-page .ad-btn, .ad-page .ad-back, .ad-page .ad-chip, .ad-page .ad-dpaste-b",
  },
  {
    key: "footerDescriptionSize",
    mobileRatio: 0.93,
    selector: ".ft .fg p",
  },
  {
    key: "footerColumnHeadingSize",
    mobileRatio: 0.94,
    selector: ".ft .fg h4",
  },
  {
    key: "footerLinkSize",
    mobileRatio: 0.94,
    selector: ".ft .fg li a, .ft .fg li",
  },
  {
    key: "footerBottomSize",
    mobileRatio: 0.87,
    selector: ".ft .fb, .ft .bd span",
  },
];

const isDefaultTypography = (typo) => {
  if (!typo) return true;
  return TYPOGRAPHY_RULES.every(
    ({ key }) => Number(typo[key] ?? DEFAULT_TYPOGRAPHY[key]) === DEFAULT_TYPOGRAPHY[key]
  );
};

const applyTypographyToDom = (rawTypo) => {
  if (typeof document === "undefined") return;
  const typo = { ...DEFAULT_TYPOGRAPHY, ...(rawTypo || {}) };
  const styleId = "visavo-dynamic-typography";
  let styleEl = document.getElementById(styleId);

  if (isDefaultTypography(typo)) {
    if (styleEl) styleEl.remove();
    return;
  }

  const desktopChunks = [];
  const tabletChunks = [];
  const mobileChunks = [];

  for (const rule of TYPOGRAPHY_RULES) {
    const defVal = DEFAULT_TYPOGRAPHY[rule.key];
    const val = Number(typo[rule.key] ?? defVal);
    if (!Number.isFinite(val) || val === defVal) continue;

    const emitVariant = (sel, desktopPx, ratio, mobileSel = sel) => {
      desktopChunks.push(`${sel} { font-size: ${desktopPx}px !important; }`);
      const mobilePx = Math.max(9, Math.round(desktopPx * ratio));
      const tabletPx = Math.max(mobilePx, Math.round((desktopPx + mobilePx) / 2));
      if (tabletPx !== desktopPx) {
        tabletChunks.push(`${mobileSel} { font-size: ${tabletPx}px !important; }`);
      }
      mobileChunks.push(`${mobileSel} { font-size: ${mobilePx}px !important; overflow-wrap: break-word; }`);
    };

    emitVariant(rule.selector, val, rule.mobileRatio, rule.mobileSelector || rule.selector);
    if (Array.isArray(rule.linkedVariants)) {
      for (const variant of rule.linkedVariants) {
        const scaledDesktop = Math.max(9, Math.round(val * (variant.scale || 1)));
        emitVariant(variant.selector, scaledDesktop, variant.mobileRatio ?? rule.mobileRatio);
      }
    }
  }

  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  const tabletCss = tabletChunks.length
    ? `@media (max-width: 1024px) {\n  ${tabletChunks.join("\n  ")}\n}`
    : "";
  const mobileCss = mobileChunks.length
    ? `@media (max-width: 640px) {\n  ${mobileChunks.join("\n  ")}\n}`
    : "";
  styleEl.textContent = [desktopChunks.join("\n"), tabletCss, mobileCss].filter(Boolean).join("\n");
};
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

const DEFAULT_THEME = {
  preset: "deep-press",
  bg: "#EEDFC7",
  surfaceBg: "#D9CCB4",
  ink: "#2D2B22",
  muted: "#6E6A59",
  accent: "#607938",
  buttonText: "#FFFFFF",
  innerShadow: { ...DEFAULT_INNER_SHADOW },
  outerShadow: { ...DEFAULT_OUTER_SHADOW },
};

const clampShadowNum = (val, min, max, fallback) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

const normalizeShadowConfig = (raw, defaults, limits) => ({
  intensity: clampShadowNum(raw?.intensity, 0, 200, defaults.intensity),
  feather: clampShadowNum(raw?.feather, 0, limits.maxFeather, defaults.feather),
  distance: clampShadowNum(raw?.distance, 0, limits.maxDistance, defaults.distance),
  spread: clampShadowNum(raw?.spread, -4, limits.maxSpread, defaults.spread),
});

const isDefaultPalette = (theme) =>
  !theme ||
  (theme.bg?.toUpperCase() === DEFAULT_THEME.bg &&
    theme.surfaceBg?.toUpperCase() === DEFAULT_THEME.surfaceBg &&
    theme.ink?.toUpperCase() === DEFAULT_THEME.ink &&
    theme.muted?.toUpperCase() === DEFAULT_THEME.muted &&
    theme.accent?.toUpperCase() === DEFAULT_THEME.accent &&
    theme.buttonText?.toUpperCase() === DEFAULT_THEME.buttonText);

const isDefaultShadow = (cfg, defaults) =>
  cfg.intensity === defaults.intensity &&
  cfg.feather === defaults.feather &&
  cfg.distance === defaults.distance &&
  cfg.spread === defaults.spread;

const buildInnerShadowCss = (cfg, ink, loColor, hiColor) => {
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

const buildColoredInnerShadowCss = (cfg) => {
  const { intensity, feather, distance, spread } = cfg;
  if (intensity <= 0) return "none";
  const scale = intensity / 100;
  const darkAlpha = Math.min(0.88, Number((0.52 * scale).toFixed(3)));
  const softAlpha = Math.min(0.55, Number((0.28 * scale).toFixed(3)));
  const sd = Math.max(0, Math.round(distance * 0.67));
  const sf = Math.max(0, Math.round(feather * 0.85));
  return `inset ${distance}px ${distance}px ${feather}px ${spread}px rgba(0, 0, 0, ${darkAlpha}), inset -${sd}px -${sd}px ${sf}px ${spread}px rgba(0, 0, 0, ${softAlpha})`;
};

const buildOuterShadowCss = (cfg, ink, loColor) => {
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

const buildBtnOuterShadowCss = (cfg, ink, loColor) => {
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

const isDefaultTheme = (theme, innerShadow, outerShadow) =>
  isDefaultPalette(theme) &&
  isDefaultShadow(innerShadow, DEFAULT_INNER_SHADOW) &&
  isDefaultShadow(outerShadow, DEFAULT_OUTER_SHADOW);

const CSS_VAR_KEYS = [
  "--bg",
  "--pbg",
  "--cd",
  "--color-background",
  "--color-surface",
  "--surface-bg",
  "--surface-2",
  "--surface-3",
  "--nb",
  "--fb",
  "--color-surface-2",
  "--color-surface-3",
  "--ink",
  "--nt",
  "--fth",
  "--color-text-primary",
  "--mu",
  "--ftt",
  "--color-text-secondary",
  "--ac",
  "--acr",
  "--bb",
  "--na",
  "--color-cyan",
  "--color-cyan-dim",
  "--bf",
  "--hi",
  "--lo",
  "--nl",
  "--dp-bg",
  "--dp-header-bg",
  "--dp-ink",
  "--dp-muted",
  "--dp-accent",
  "--dp-light",
  "--dp-dark",
  "--master-inner-drop-shadow",
  "--is",
  "--master-colored-inner-drop-shadow",
  "--master-outer-drop-shadow",
  "--cs",
  "--master-btn-outer-drop-shadow",
  "--ud-inset",
  "--ud-raise",
  "--ud-raise-s",
  "--ad-inset",
  "--ad-raise",
  "--ad-raise-s",
  "--ca-inset",
  "--ca-shadow",
];

const applyThemeToDom = (rawTheme) => {
  if (typeof document === "undefined") return;
  const theme = { ...DEFAULT_THEME, ...(rawTheme || {}) };
  const innerShadow = normalizeShadowConfig(theme.innerShadow, DEFAULT_INNER_SHADOW, {
    maxFeather: 24,
    maxDistance: 12,
    maxSpread: 8,
  });
  const outerShadow = normalizeShadowConfig(theme.outerShadow, DEFAULT_OUTER_SHADOW, {
    maxFeather: 32,
    maxDistance: 16,
    maxSpread: 10,
  });
  const root = document.documentElement;
  const styleId = "visavo-dynamic-theme";
  let styleEl = document.getElementById(styleId);

  if (isDefaultTheme(theme, innerShadow, outerShadow)) {
    CSS_VAR_KEYS.forEach((key) => root.style.removeProperty(key));
    if (styleEl) styleEl.remove();
    return;
  }

  const defaultPal = isDefaultPalette(theme);
  const hiColor = defaultPal
    ? "#d6c9b3"
    : `color-mix(in srgb, ${theme.surfaceBg} 92%, ${theme.ink})`;
  const loColor = defaultPal
    ? "#948a7b"
    : `color-mix(in srgb, ${theme.surfaceBg} 78%, ${theme.ink})`;
  const lineColor = `color-mix(in srgb, ${theme.ink} 16%, transparent)`;

  const activeInnerShadow = buildInnerShadowCss(innerShadow, theme.ink, loColor, hiColor);
  const activeColoredInnerShadow = buildColoredInnerShadowCss(innerShadow);
  const activeOuterShadow = buildOuterShadowCss(outerShadow, theme.ink, loColor);
  const activeBtnOuterShadow = buildBtnOuterShadowCss(outerShadow, theme.ink, loColor);

  const baseInnerShadow = `inset 3px 3px 7px ${loColor}, inset -3px -3px 7px ${hiColor}`;
  const baseOuterShadow = `0 -2px 10px color-mix(in srgb, ${theme.ink} 8%, transparent), 3px 4px 12px color-mix(in srgb, ${loColor} 55%, transparent)`;
  const baseBtnOuterShadow = `2px 3px 8px color-mix(in srgb, ${theme.ink} 18%, transparent), 0 1px 3px color-mix(in srgb, ${loColor} 45%, transparent)`;

  root.style.setProperty("--bg", theme.bg);
  root.style.setProperty("--pbg", theme.bg);
  root.style.setProperty("--cd", theme.bg);
  root.style.setProperty("--color-background", theme.bg);
  root.style.setProperty("--color-surface", theme.bg);

  root.style.setProperty("--surface-bg", theme.surfaceBg);
  root.style.setProperty("--surface-2", theme.surfaceBg);
  root.style.setProperty("--surface-3", theme.surfaceBg);
  root.style.setProperty("--nb", theme.surfaceBg);
  root.style.setProperty("--fb", theme.surfaceBg);
  root.style.setProperty("--color-surface-2", theme.surfaceBg);
  root.style.setProperty("--color-surface-3", theme.surfaceBg);

  root.style.setProperty("--ink", theme.ink);
  root.style.setProperty("--nt", theme.ink);
  root.style.setProperty("--fth", theme.ink);
  root.style.setProperty("--color-text-primary", theme.ink);

  root.style.setProperty("--mu", theme.muted);
  root.style.setProperty("--ftt", theme.muted);
  root.style.setProperty("--color-text-secondary", theme.muted);

  root.style.setProperty("--ac", theme.accent);
  root.style.setProperty("--acr", theme.accent);
  root.style.setProperty("--bb", theme.accent);
  root.style.setProperty("--na", theme.accent);
  root.style.setProperty("--color-cyan", theme.accent);
  root.style.setProperty("--color-cyan-dim", `color-mix(in srgb, ${theme.accent} 82%, #000000)`);

  root.style.setProperty("--bf", theme.buttonText);

  root.style.setProperty("--hi", hiColor);
  root.style.setProperty("--lo", loColor);
  root.style.setProperty("--nl", lineColor);

  root.style.setProperty("--dp-bg", theme.bg);
  root.style.setProperty("--dp-surface", theme.surfaceBg);
  root.style.setProperty("--dp-header-bg", theme.surfaceBg);
  root.style.setProperty("--dp-ink", theme.ink);
  root.style.setProperty("--dp-muted", theme.muted);
  root.style.setProperty("--dp-accent", theme.accent);
  root.style.setProperty("--dp-light", hiColor);
  root.style.setProperty("--dp-dark", loColor);

  root.style.setProperty("--master-inner-drop-shadow", activeInnerShadow);
  root.style.setProperty("--is", activeInnerShadow);
  root.style.setProperty("--master-colored-inner-drop-shadow", activeColoredInnerShadow);
  root.style.setProperty("--master-outer-drop-shadow", activeOuterShadow);
  root.style.setProperty("--cs", activeOuterShadow);
  root.style.setProperty("--master-btn-outer-drop-shadow", activeBtnOuterShadow);
  root.style.setProperty("--ud-inset", activeInnerShadow);
  root.style.setProperty("--ud-raise", activeOuterShadow);
  root.style.setProperty("--ud-raise-s", activeBtnOuterShadow);
  root.style.setProperty("--ad-inset", activeInnerShadow);
  root.style.setProperty("--ad-raise", activeOuterShadow);
  root.style.setProperty("--ad-raise-s", activeBtnOuterShadow);
  root.style.setProperty("--ca-inset", activeInnerShadow);
  root.style.setProperty("--ca-shadow", activeOuterShadow);

  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `
    body { background-color: ${theme.bg} !important; color: ${theme.ink} !important; }
    .deep-press-country, .compact-application, .ud-bp-wrap, .ad-page {
      --dp-bg: ${theme.bg} !important;
      --dp-surface: ${theme.surfaceBg} !important;
      --dp-header-bg: ${theme.surfaceBg} !important;
      --dp-ink: ${theme.ink} !important;
      --dp-muted: ${theme.muted} !important;
      --dp-accent: ${theme.accent} !important;
      --dp-light: ${hiColor} !important;
      --dp-dark: ${loColor} !important;
      --bg: ${theme.bg} !important;
      --ink: ${theme.ink} !important;
      --mu: ${theme.muted} !important;
      --ac: ${theme.accent} !important;
      --nb: ${theme.surfaceBg} !important;
      --nt: ${theme.ink} !important;
      --na: ${theme.accent} !important;
      --fb: ${theme.surfaceBg} !important;
      --fth: ${theme.ink} !important;
      --ftt: ${theme.muted} !important;
      --nl: ${lineColor} !important;
      --master-inner-drop-shadow: ${activeInnerShadow};
      --is: ${activeInnerShadow};
      --master-colored-inner-drop-shadow: ${activeColoredInnerShadow};
      --master-outer-drop-shadow: ${activeOuterShadow};
      --cs: ${activeOuterShadow};
      --master-btn-outer-drop-shadow: ${activeBtnOuterShadow};
      --ud-inset: ${activeInnerShadow};
      --ud-raise: ${activeOuterShadow};
      --ud-raise-s: ${activeBtnOuterShadow};
      --ad-inset: ${activeInnerShadow};
      --ad-raise: ${activeOuterShadow};
      --ad-raise-s: ${activeBtnOuterShadow};
      --ca-inset: ${activeInnerShadow};
      --ca-shadow: ${activeOuterShadow};
      background: ${theme.bg} !important;
      color: ${theme.ink} !important;
    }
    /* Exclude Navbar & Footer from dynamic Inner/Outer drop shadow customization */
    html body .nh, html body header.nh, html body .ft, html body footer.ft {
      --master-inner-drop-shadow: ${baseInnerShadow} !important;
      --is: ${baseInnerShadow} !important;
      --master-outer-drop-shadow: ${baseOuterShadow} !important;
      --cs: ${baseOuterShadow} !important;
      --master-btn-outer-drop-shadow: ${baseBtnOuterShadow} !important;
    }
    .dp-info, .dp-included, .dp-documents, .dp-why, .dp-how, .dp-faq { background: ${theme.bg} !important; }
    .dp-fee-tooltip { background: ${theme.bg} !important; border-color: ${lineColor} !important; }
    .dp-info-grid article, .dp-doc-grid article, .dp-included article,
    [class^="shadow-[inset_"], [class*=" shadow-[inset_"], [class*="open:shadow-[inset_"] {
      box-shadow: var(--is) !important;
    }
    html body .nv-dd-icon {
      box-shadow: var(--master-sm-inner-drop-shadow) !important;
    }
    html body .group:hover .nv-dd-icon,
    html body .nv-dd-icon.is-colored {
      box-shadow: var(--master-sm-colored-inner-drop-shadow) !important;
    }
    html body .b, html body .dp-primary {
      box-shadow: var(--master-btn-outer-drop-shadow) !important;
    }
    html body .b:hover, html body .dp-primary:hover {
      box-shadow: var(--master-btn-outer-drop-shadow) !important;
    }
    html body .b:active, html body .dp-primary:active {
      transform: translateY(1px) !important;
      box-shadow: var(--master-colored-btn-inner-drop-shadow) !important;
    }
    html body .b.s:active, html body .b.o:active {
      box-shadow: var(--master-inner-drop-shadow) !important;
    }
    .support-chat-widget > button {
      box-shadow: var(--master-btn-outer-drop-shadow) !important;
    }
    .support-chat-widget > button:active {
      box-shadow: var(--master-colored-btn-inner-drop-shadow) !important;
    }
    .dp-why > div:not(.dp-anchor), .dp-faq details { border-color: ${lineColor} !important; }
    .dp-hero, .dp-how li > span { color: ${theme.buttonText} !important; }
    .dp-hero .dp-chip { color: ${theme.accent} !important; }
    .ca-tab.is-active, .ca-nav-btn.is-active { background: ${theme.surfaceBg} !important; }
    .ca-cal-picking-status { background: color-mix(in srgb, ${theme.surfaceBg} 55%, transparent) !important; }
    .ca-cal-nav-btn { box-shadow: var(--master-btn-outer-drop-shadow) !important; }
    .ca-cal-nav-btn:active:not(:disabled) { box-shadow: var(--master-inner-drop-shadow) !important; }
    .from-\\[\\#607938\\].to-\\[\\#4e632d\\] {
      background-image: linear-gradient(to bottom right, ${theme.accent}, color-mix(in srgb, ${theme.accent} 82%, #000000)) !important;
      color: ${theme.buttonText} !important;
    }
    [class*="rgba(148,138,123"],
    [class*="shadow-"][class*="#948a7b"],
    [class*="shadow-"][class*="#d6c9b3"] {
      box-shadow: var(--master-outer-drop-shadow) !important;
    }
    [class*="shadow-"][class*="#8c8273"]:hover {
      box-shadow: 8px 10px 24px ${loColor}, -6px -6px 18px ${hiColor} !important;
    }
    .bg-\\[\\#EEDFC7\\], .bg-\\[\\#EEDFC7\\]\\/95, .bg-\\[\\#FAF3E8\\], .bg-\\[\\#F5ECD8\\], .hover\\:bg-\\[\\#EEDFC7\\]:hover, .hover\\:bg-\\[\\#f5ead8\\]:hover { background-color: ${theme.bg} !important; }
    .bg-\\[\\#EEDFC7\\]\\/10 { background-color: color-mix(in srgb, ${theme.bg} 12%, transparent) !important; }
    .border-\\[\\#EEDFC7\\] { border-color: ${theme.bg} !important; }
    .border-\\[\\#EEDFC7\\]\\/25, .border-\\[\\#EEDFC7\\]\\/30 { border-color: color-mix(in srgb, ${theme.bg} 30%, transparent) !important; }
    .text-\\[\\#dfd2bc\\], .text-\\[\\#EEDFC7\\], .text-\\[\\#EEDFC7\\]\\/85, .text-\\[\\#EEDFC7\\]\\/90 { color: ${theme.bg} !important; }
    .bg-\\[\\#dfd2bc\\], .bg-\\[\\#dfd2bc\\]\\/35, .bg-\\[\\#dfd2bc\\]\\/50, .bg-\\[\\#dfd2bc\\]\\/55, .bg-\\[\\#dfd2bc\\]\\/60, .bg-\\[\\#dfd2bc\\]\\/65, .bg-\\[\\#dfd2bc\\]\\/70, .bg-\\[\\#dfd2bc\\]\\/75, .bg-\\[\\#dfd2bc\\]\\/80, .bg-\\[\\#dfd2bc\\]\\/85, .bg-\\[\\#dfd0b6\\], .bg-\\[\\#d5c5ab\\], .bg-\\[\\#e6d5ba\\], .bg-\\[\\#e8d7bc\\], .bg-\\[\\#e8d7bc\\]\\/60, .bg-\\[\\#e8d7bc\\]\\/70, .bg-\\[\\#e8d7bc\\]\\/75, .bg-\\[\\#D9CCB4\\], .hover\\:bg-\\[\\#d5c5ab\\]:hover, .hover\\:bg-\\[\\#dfd2bc\\]:hover, .hover\\:bg-\\[\\#dfd2bc\\]\\/55:hover, .hover\\:bg-\\[\\#dfd2bc\\]\\/65:hover, .hover\\:bg-\\[\\#dfd2bc\\]\\/70:hover, .hover\\:bg-\\[\\#dfd2bc\\]\\/75:hover, .hover\\:bg-\\[\\#e5d9c5\\]:hover { background-color: ${theme.surfaceBg} !important; }
    .bg-\\[\\#607938\\], .bg-\\[\\#607938\\]\\/95, .bg-\\[\\#556832\\], .hover\\:bg-\\[\\#607938\\]:hover, .hover\\:bg-\\[\\#536930\\]:hover { background-color: ${theme.accent} !important; color: ${theme.buttonText} !important; }
    .bg-\\[\\#607938\\]\\/10, .bg-\\[\\#607938\\]\\/12, .bg-\\[\\#607938\\]\\/15, .hover\\:bg-\\[\\#607938\\]\\/10:hover, .hover\\:bg-\\[\\#607938\\]\\/12:hover, .hover\\:bg-\\[\\#607938\\]\\/15:hover {
      background-color: color-mix(in srgb, ${theme.accent} 13%, transparent) !important;
    }
    .hover\\:bg-\\[\\#607938\\]\\/25:hover {
      background-color: color-mix(in srgb, ${theme.accent} 25%, transparent) !important;
    }
    .bg-\\[\\#607938\\]\\/35, .bg-\\[\\#607938\\]\\/40, .bg-\\[\\#607938\\]\\/45, .bg-\\[\\#607938\\]\\/50 {
      background-color: color-mix(in srgb, ${theme.accent} 42%, transparent) !important;
    }
    .bg-\\[\\#607938\\]\\/60, .bg-\\[\\#607938\\]\\/65, .bg-\\[\\#607938\\]\\/70 {
      background-color: color-mix(in srgb, ${theme.accent} 65%, transparent) !important;
    }
    [class*="scrollbar-thumb"][class*="#607938"]::-webkit-scrollbar-thumb {
      background-color: color-mix(in srgb, ${theme.accent} 45%, transparent) !important;
    }
    [class*="scrollbar-thumb"][class*="#607938"]:hover::-webkit-scrollbar-thumb {
      background-color: color-mix(in srgb, ${theme.accent} 70%, transparent) !important;
    }
    .text-\\[\\#2D2B22\\] { color: ${theme.ink} !important; }
    .text-\\[\\#6E6A59\\], .placeholder\\:text-\\[\\#6E6A59\\]::placeholder { color: ${theme.muted} !important; }
    .text-\\[\\#607938\\], .text-\\[\\#4e632d\\], .text-\\[\\#556832\\], .hover\\:text-\\[\\#607938\\]:hover { color: ${theme.accent} !important; }
    .border-\\[\\#607938\\], .focus\\:border-\\[\\#607938\\]:focus { border-color: ${theme.accent} !important; }
    .border-\\[\\#607938\\]\\/20, .border-\\[\\#607938\\]\\/25, .border-\\[\\#607938\\]\\/30, .border-\\[\\#607938\\]\\/35, .border-\\[\\#607938\\]\\/40, .border-\\[\\#607938\\]\\/50, .border-\\[\\#607938\\]\\/60, .hover\\:border-\\[\\#607938\\]\\/50:hover { border-color: color-mix(in srgb, ${theme.accent} 45%, transparent) !important; }
    .ring-\\[\\#607938\\]\\/25, .focus\\:ring-\\[\\#607938\\]\\/25:focus { --tw-ring-color: color-mix(in srgb, ${theme.accent} 25%, transparent) !important; }
    .ring-\\[\\#607938\\]\\/40 { --tw-ring-color: color-mix(in srgb, ${theme.accent} 40%, transparent) !important; }
    .border-\\[\\#2D2B22\\]\\/15, .border-\\[\\#2D2B22\\]\\/10 { border-color: ${lineColor} !important; }
  `;
};

const applyCachedTheme = () => {
  if (typeof window === "undefined") return;
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      applyThemeToDom(JSON.parse(cached));
    }
    const cachedTypo = localStorage.getItem(TYPOGRAPHY_STORAGE_KEY);
    if (cachedTypo) {
      applyTypographyToDom(JSON.parse(cachedTypo));
    }
  } catch {}
};

// Apply cached theme & typography synchronously before React's first render to prevent FOUC
applyCachedTheme();

const SiteThemeManager = () => {
  useEffect(() => {
    applyCachedTheme();

    let alive = true;
    api
      .get("/config/theme")
      .then(({ data }) => {
        if (!alive || !data?.success) return;
        if (data.theme) {
          applyThemeToDom(data.theme);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.theme));
          } catch {}
        }
        if (data.typography) {
          applyTypographyToDom(data.typography);
          try {
            localStorage.setItem(TYPOGRAPHY_STORAGE_KEY, JSON.stringify(data.typography));
          } catch {}
        }
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, []);

  return null;
};

export default SiteThemeManager;
