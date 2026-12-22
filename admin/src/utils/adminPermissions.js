export const PERMISSION_GROUPS = [
  {
    key: "operations",
    label: "Activity Center & Operations",
    description: "Visa applications, analytics, visitor tracking & registered users",
    items: [
      { key: "analytics.view", label: "View Analytics & Revenue", description: "Access Analytics Overview & funnel metrics" },
      { key: "visitors.view", label: "View Visitor Analytics", description: "Inspect live visitor sessions & device journeys" },
      { key: "applications.view", label: "View Applications & Transactions", description: "Read visa applications, documents & payment history" },
      { key: "applications.manage", label: "Process Applications", description: "Approve/reject/cancel visas, edit dates, upload visa PDFs & send emails" },
      { key: "applications.refund", label: "Process Refunds", description: "Issue Razorpay or manual bank refunds on applications" },
      { key: "users.view", label: "View Registered Users", description: "Inspect registered user 360° profiles & deleted accounts" },
    ],
  },
  {
    key: "countries_pricing",
    label: "Countries, Visas & Fee Structure",
    description: "Destination countries, visa rules, pricing, coupons & payment setup",
    items: [
      { key: "countries.view", label: "View Countries & Visa Types", description: "Browse country catalog & visa type lists" },
      { key: "countries.manage", label: "Manage Countries & Images", description: "Add, edit, delete countries, visibility & Unsplash images" },
      { key: "fees.view", label: "View Fee Structure", description: "Inspect service fees, govt fees, GST & overrides" },
      { key: "fees.manage", label: "Manage Fees, GST & Coupons", description: "Update pricing, country fee overrides, coupons & Razorpay keys" },
      { key: "visa_info.edit", label: "Edit Visa Info & Form Fields", description: "Manage How It Works, FAQs, Documents Required, Calendar & Traveler Form" },
    ],
  },
  {
    key: "frontend_cms",
    label: "Frontend Design, Content & Blogs",
    description: "Website text, logo, theme, static pages, testimonials & blogs",
    items: [
      { key: "frontend.branding", label: "Edit Frontend Text, Logo & Theme", description: "Update Navbar/Hero copy, logos, typography, theme presets & footer" },
      { key: "frontend.pages", label: "Manage Static & Dynamic Pages", description: "Create, edit & publish footer/legal static pages" },
      { key: "testimonials.manage", label: "Manage Testimonials", description: "Add, edit & remove customer testimonials" },
      { key: "blogs.manage", label: "Manage Blogs & Comments", description: "Publish blog posts, categories, pin/delete comments & handle reports" },
    ],
  },
  {
    key: "support",
    label: "Customer Support",
    description: "Live customer chat inbox and widget copy",
    items: [
      { key: "chat.view", label: "View Support Inbox", description: "Read customer support tickets and unread counts" },
      { key: "chat.manage", label: "Reply & Configure Support Chat", description: "Reply to user chats & edit support widget settings" },
    ],
  },
  {
    key: "system",
    label: "Technical, SEO & System Controls",
    description: "SEO metadata, OTP auth providers, maintenance mode & backups",
    items: [
      { key: "seo.manage", label: "Manage SEO Settings", description: "Edit meta tags, favicons, OG tags & sitemap controls" },
      { key: "auth_controls.manage", label: "Manage Auth & OTP Gateways", description: "Configure SMS/WhatsApp/Email OTP providers & login controls" },
      { key: "system.maintenance", label: "Maintenance & Workspace Settings", description: "Toggle Maintenance Mode & Admin Workspace theme" },
      { key: "system.backup", label: "Database Backups", description: "Download, schedule & configure database backups" },
    ],
  },
  {
    key: "security",
    label: "Team & Admin Security",
    description: "Authorize new admin emails and control their roles & permissions",
    items: [
      { key: "admins.manage", label: "Manage Admin Team & Roles", description: "Add/remove authorized admin emails & assign granular permissions" },
    ],
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));

export const PERMISSION_LABEL_MAP = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label]))
);

export const ROLE_PRESETS = {
  super_admin: {
    key: "super_admin",
    label: "Super Admin",
    shortLabel: "Super Admin",
    category: "core",
    badgeClass: "bg-amber-500/15 text-amber-700 border-amber-500/30",
    description: "Unrestricted full access across every module, team security & backups.",
    permissions: ["*"],
  },
  operations_manager: {
    key: "operations_manager",
    label: "Visa Ops Lead",
    shortLabel: "Ops Lead",
    category: "operations",
    badgeClass: "bg-blue-500/10 text-blue-700 border-blue-500/25",
    description: "Applications, refunds, customer support & user tracking (no pricing/CMS edits).",
    permissions: [
      "analytics.view",
      "applications.view",
      "applications.manage",
      "applications.refund",
      "users.view",
      "countries.view",
      "chat.view",
      "chat.manage",
    ],
  },
  application_specialist: {
    key: "application_specialist",
    label: "Visa Reviewer",
    shortLabel: "Visa Reviewer",
    category: "operations",
    badgeClass: "bg-indigo-500/10 text-indigo-700 border-indigo-500/25",
    description: "Verify documents, approve/reject visas & send emails (no refunds or pricing).",
    permissions: [
      "applications.view",
      "applications.manage",
      "users.view",
      "countries.view",
    ],
  },
  support_executive: {
    key: "support_executive",
    label: "Customer Support",
    shortLabel: "Support Agent",
    category: "operations",
    badgeClass: "bg-cyan-500/10 text-cyan-700 border-cyan-500/25",
    description: "Live support inbox + read-only lookup of users & applications (zero edits).",
    permissions: [
      "chat.view",
      "chat.manage",
      "applications.view",
      "users.view",
      "countries.view",
    ],
  },
  finance_refund_officer: {
    key: "finance_refund_officer",
    label: "Finance & Refunds",
    shortLabel: "Finance Officer",
    category: "finance",
    badgeClass: "bg-rose-500/10 text-rose-700 border-rose-500/25",
    description: "Issue Razorpay/bank refunds, inspect revenue, manage fees, GST & coupons.",
    permissions: [
      "analytics.view",
      "applications.view",
      "applications.refund",
      "fees.view",
      "fees.manage",
      "countries.view",
    ],
  },
  pricing_country_manager: {
    key: "pricing_country_manager",
    label: "Country & Visa Rules",
    shortLabel: "Country Manager",
    category: "finance",
    badgeClass: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25",
    description: "Add/activate countries, banners, document rules & traveler form fields.",
    permissions: [
      "countries.view",
      "countries.manage",
      "visa_info.edit",
      "fees.view",
    ],
  },
  content_designer: {
    key: "content_designer",
    label: "Growth, CMS & SEO",
    shortLabel: "CMS & SEO",
    category: "growth",
    badgeClass: "bg-purple-500/10 text-purple-700 border-purple-500/25",
    description: "Edit website text, logo, theme, static pages, blogs, testimonials & SEO.",
    permissions: [
      "frontend.branding",
      "frontend.pages",
      "testimonials.manage",
      "blogs.manage",
      "seo.manage",
    ],
  },
  analyst: {
    key: "analyst",
    label: "Read-Only Auditor",
    shortLabel: "Auditor (View)",
    category: "operations",
    badgeClass: "bg-slate-500/10 text-slate-700 border-slate-500/25",
    description: "100% read-only access to Analytics, Visitors, Applications, Users, Countries & Fees.",
    permissions: [
      "analytics.view",
      "visitors.view",
      "applications.view",
      "users.view",
      "countries.view",
      "fees.view",
    ],
  },
  system_security_admin: {
    key: "system_security_admin",
    label: "Tech & Backups",
    shortLabel: "Tech Admin",
    category: "finance",
    badgeClass: "bg-orange-500/10 text-orange-700 border-orange-500/25",
    description: "Manage OTP gateways, maintenance mode, SEO settings & database backups.",
    permissions: [
      "auth_controls.manage",
      "system.maintenance",
      "system.backup",
      "seo.manage",
    ],
  },
  blog_editor: {
    key: "blog_editor",
    label: "Blog Manager",
    shortLabel: "Blog Manager",
    category: "growth",
    badgeClass: "bg-teal-500/10 text-teal-700 border-teal-500/25",
    description: "Create/publish blog posts, categories, moderate comments & reports.",
    permissions: ["blogs.manage"],
  },
  custom: {
    key: "custom",
    label: "Custom Permissions",
    shortLabel: "Custom",
    category: "custom",
    badgeClass: "bg-zinc-500/10 text-zinc-700 border-zinc-500/25",
    description: "Tailored set of permissions picked manually or saved as a reusable preset.",
    permissions: [],
  },
};

const CUSTOM_BADGE_MAP = {
  sky: "bg-sky-500/10 text-sky-700 border-sky-500/25",
  indigo: "bg-indigo-500/10 text-indigo-700 border-indigo-500/25",
  emerald: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25",
  purple: "bg-purple-500/10 text-purple-700 border-purple-500/25",
  amber: "bg-amber-500/15 text-amber-700 border-amber-500/30",
  rose: "bg-rose-500/10 text-rose-700 border-rose-500/25",
  teal: "bg-teal-500/10 text-teal-700 border-teal-500/25",
};

export const getCustomPresetsRegistry = () => {
  if (typeof window === "undefined") return [];
  return Array.isArray(window.__VISAVO_CUSTOM_PRESETS__)
    ? window.__VISAVO_CUSTOM_PRESETS__
    : [];
};

export const setCustomPresetsRegistry = (list = []) => {
  if (typeof window === "undefined") return;
  window.__VISAVO_CUSTOM_PRESETS__ = Array.isArray(list) ? list : [];
};

export const getRoleMeta = (roleKey, customPresets = null) => {
  if (ROLE_PRESETS[roleKey]) return ROLE_PRESETS[roleKey];
  const pool = Array.isArray(customPresets) ? customPresets : getCustomPresetsRegistry();
  const custom = pool.find((p) => p && p.key === roleKey);
  if (custom) {
    return {
      key: custom.key,
      label: custom.label,
      shortLabel: custom.shortLabel || custom.label,
      description: custom.description || "Saved custom role preset",
      permissions: custom.permissions || [],
      badgeClass: CUSTOM_BADGE_MAP[custom.badgeColor] || CUSTOM_BADGE_MAP.sky,
      isSavedCustom: true,
    };
  }
  if (String(roleKey || "").startsWith("preset_")) {
    const cleanLabel = String(roleKey)
      .replace(/^preset_/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();
    return {
      key: roleKey,
      label: cleanLabel || "Saved Preset",
      shortLabel: cleanLabel || "Saved Preset",
      badgeClass: CUSTOM_BADGE_MAP.sky,
      isSavedCustom: true,
    };
  }
  return ROLE_PRESETS.super_admin;
};

export const getEffectivePermissions = (user) => {
  if (!user) return [];
  if (user.adminRole === "super_admin") return ["*"];
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions;
  }
  if (user.adminRole && ROLE_PRESETS[user.adminRole]) {
    return ROLE_PRESETS[user.adminRole].permissions;
  }
  // Legacy sessions without explicit adminRole fall back to super_admin
  if (!user.adminRole && user.role === "admin") return ["*"];
  return [];
};

export const hasAdminPermission = (user, permission) => {
  if (!user || user.role !== "admin") return false;
  if (user.status === "suspended") return false;
  const perms = getEffectivePermissions(user);
  if (perms.includes("*")) return true;
  if (!permission) return true;
  return perms.includes(permission);
};

export const hasAnyAdminPermission = (user, permissions = []) => {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  return permissions.some((perm) => hasAdminPermission(user, perm));
};

/**
 * Maps every Dashboard section key to the permissions that unlock it.
 */
export const ADMIN_SECTION_PERMISSIONS = {
  // Activity Center
  analytics: ["analytics.view"],
  applications: ["applications.view", "applications.manage", "applications.refund"],
  "registered-users": ["users.view"],
  "visitor-analytics": ["visitors.view"],
  "audit-logs": ["admins.manage", "analytics.view"],
  transactions: ["applications.view", "applications.manage", "applications.refund", "analytics.view"],

  // Header
  "navbar-font-size": ["frontend.branding"],
  "site-logo": ["frontend.branding"],
  "blog-manager": ["blogs.manage"],
  "register-page": ["auth_controls.manage", "frontend.branding"],
  "user-notification-setting": ["frontend.branding", "auth_controls.manage"],
  "profile-manager": ["frontend.branding"],
  "dashboard-manager": ["frontend.branding"],

  // Body -> Hero
  searchbar: ["frontend.branding"],
  filter: ["frontend.branding"],
  "landing-highlights": ["frontend.branding"],
  "hero-font-size": ["frontend.branding"],

  // Body -> Cards -> Visa Details & Fee Update
  "visa-details-table": ["countries.view", "countries.manage", "visa_info.edit"],
  "fee-update-manager": ["fees.view", "fees.manage"],
  "country-images": ["countries.manage"],
  "payments-razorpay": ["fees.manage"],
  "cards-font-size": ["frontend.branding"],

  // Body -> Cards -> Visa Information Page
  "info-section": ["visa_info.edit", "countries.manage"],
  "how-it-works": ["visa_info.edit", "countries.manage"],
  "why-book-now": ["visa_info.edit", "countries.manage"],
  documents: ["visa_info.edit", "countries.manage"],
  "whats-included": ["visa_info.edit", "countries.manage"],
  faqs: ["visa_info.edit", "countries.manage"],
  "info-page-font-size": ["frontend.branding"],

  // Body -> Cards -> Start Application Page
  "calendar-manager": ["visa_info.edit", "countries.manage"],
  "traveler-form-manager": ["visa_info.edit", "countries.manage"],
  "upload-methods": ["visa_info.edit", "countries.manage"],
  "application-documents": ["visa_info.edit", "countries.manage"],
  "start-app-font-size": ["frontend.branding"],

  // Body -> Cards -> Payment Summary Page
  "payment-summary-coupons": ["fees.manage"],
  "payment-summary-font-size": ["frontend.branding"],

  // Body -> Testimonials
  testimonials: ["testimonials.manage"],

  // Footer
  "footer-description": ["frontend.branding"],
  "footer-social-icons": ["frontend.branding"],
  "static-pages": ["frontend.pages", "frontend.branding"],
  "dynamic-page": ["frontend.pages", "frontend.branding"],
  "footer-legal": ["frontend.branding", "frontend.pages"],
  "footer-font-size": ["frontend.branding"],

  // Chat
  "customer-support": ["chat.manage", "frontend.branding"],
  "chat-support": ["chat.view", "chat.manage"],

  // Settings
  "admin-access": ["admins.manage"],
  "password-update": ["admins.manage"],
  "maintenance-mode": ["system.maintenance"],
  "theme-settings": ["frontend.branding"],
  "admin-theme-settings": ["system.maintenance", "frontend.branding"],
  "seo-manager": ["seo.manage"],
  "database-backup": ["system.backup"],

  // Standalone tabs
  countries: ["countries.view", "countries.manage"],
  pages: ["frontend.pages", "frontend.branding"],
  blogs: ["blogs.manage"],
  seo: ["seo.manage"],
  "support-chat": ["chat.view", "chat.manage"],
};

export const canAccessSection = (user, sectionKey) => {
  const required = ADMIN_SECTION_PERMISSIONS[sectionKey];
  if (!required || required.length === 0) return hasAdminPermission(user, null);
  return hasAnyAdminPermission(user, required);
};

const filterSectionNodes = (nodes = [], user) => {
  const out = [];
  for (const node of nodes) {
    if (Array.isArray(node.children) && node.children.length > 0) {
      const filteredChildren = filterSectionNodes(node.children, user);
      if (filteredChildren.length > 0) {
        out.push({ ...node, children: filteredChildren });
      }
    } else if (canAccessSection(user, node.key)) {
      out.push(node);
    }
  }
  return out;
};

export const filterControlGroupsByUser = (groups = [], user) => {
  const out = [];
  for (const group of groups) {
    const filteredSections = filterSectionNodes(group.sections || [], user);
    if (filteredSections.length > 0) {
      out.push({ ...group, sections: filteredSections });
    }
  }
  return out;
};
