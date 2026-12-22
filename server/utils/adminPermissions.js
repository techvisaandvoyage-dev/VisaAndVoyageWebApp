/**
 * Central RBAC Permission Catalog, Research-Backed Role Presets & Custom Preset Helpers
 * Single Source of Truth for Backend Enforcement & Team Access Management.
 */

const PERMISSION_GROUPS = [
  {
    key: 'operations',
    label: 'Activity Center & Operations',
    description: 'Visa applications, analytics, visitor tracking & registered users',
    items: [
      { key: 'analytics.view', label: 'View Analytics & Revenue', description: 'Access Analytics Overview & funnel metrics' },
      { key: 'visitors.view', label: 'View Visitor Analytics', description: 'Inspect live visitor sessions & device journeys' },
      { key: 'applications.view', label: 'View Applications & Transactions', description: 'Read visa applications, documents & payment history' },
      { key: 'applications.manage', label: 'Process Applications', description: 'Approve/reject/cancel visas, edit dates, upload visa PDFs & send emails' },
      { key: 'applications.refund', label: 'Process Refunds', description: 'Issue Razorpay or manual bank refunds on applications' },
      { key: 'users.view', label: 'View Registered Users', description: 'Inspect registered user 360° profiles & deleted accounts' },
    ],
  },
  {
    key: 'countries_pricing',
    label: 'Countries, Visas & Fee Structure',
    description: 'Destination countries, visa rules, pricing, coupons & payment setup',
    items: [
      { key: 'countries.view', label: 'View Countries & Visa Types', description: 'Browse country catalog & visa type lists (Read-Only)' },
      { key: 'countries.manage', label: 'Manage Countries & Images', description: 'Add, edit, activate/hide countries & Unsplash images' },
      { key: 'fees.view', label: 'View Fee Structure', description: 'Inspect service fees, govt fees, GST & totals (Read-Only)' },
      { key: 'fees.manage', label: 'Manage Fees, GST & Coupons', description: 'Update pricing, country fee overrides, coupons & Razorpay keys' },
      { key: 'visa_info.edit', label: 'Edit Visa Info & Form Fields', description: 'Manage How It Works, FAQs, Documents Required, Calendar & Traveler Form' },
    ],
  },
  {
    key: 'frontend_cms',
    label: 'Frontend Design, Content & Blogs',
    description: 'Website text, logo, theme, static pages, testimonials & blogs',
    items: [
      { key: 'frontend.branding', label: 'Edit Frontend Text, Logo & Theme', description: 'Update Navbar/Hero copy, logos, typography, theme presets & footer' },
      { key: 'frontend.pages', label: 'Manage Static & Dynamic Pages', description: 'Create, edit & publish footer/legal static pages' },
      { key: 'testimonials.manage', label: 'Manage Testimonials', description: 'Add, edit & remove customer testimonials' },
      { key: 'blogs.manage', label: 'Manage Blogs & Comments', description: 'Publish blog posts, categories, pin/delete comments & handle reports' },
    ],
  },
  {
    key: 'support',
    label: 'Customer Support',
    description: 'Live customer chat inbox and widget copy',
    items: [
      { key: 'chat.view', label: 'View Support Inbox', description: 'Read customer support tickets and unread counts' },
      { key: 'chat.manage', label: 'Reply & Configure Support Chat', description: 'Reply to user chats & edit support widget settings' },
    ],
  },
  {
    key: 'system',
    label: 'Technical, SEO & System Controls',
    description: 'SEO metadata, OTP auth providers, maintenance mode & backups',
    items: [
      { key: 'seo.manage', label: 'Manage SEO Settings', description: 'Edit meta tags, favicons, OG tags & sitemap controls' },
      { key: 'auth_controls.manage', label: 'Manage Auth & OTP Gateways', description: 'Configure SMS/WhatsApp/Email OTP providers & login controls' },
      { key: 'system.maintenance', label: 'Maintenance & Workspace Settings', description: 'Toggle Maintenance Mode & Admin Workspace theme' },
      { key: 'system.backup', label: 'Database Backups', description: 'Download, schedule & configure database backups' },
    ],
  },
  {
    key: 'security',
    label: 'Team & Admin Security',
    description: 'Authorize new admin emails and control their roles & permissions',
    items: [
      { key: 'admins.manage', label: 'Manage Admin Team & Roles', description: 'Add/remove authorized admin emails & assign granular permissions' },
    ],
  },
];

const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.items.map((item) => item.key));

/**
 * Distinct, non-overlapping industry role presets tailored for a Visa & Travel Operations platform.
 */
const ROLE_PRESETS = {
  super_admin: {
    key: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    category: 'core',
    badgeColor: 'amber',
    description: 'Full unrestricted access across every dashboard module, team roles, auth & backups.',
    permissions: ['*'],
  },
  operations_manager: {
    key: 'operations_manager',
    label: 'Visa Ops Lead',
    shortLabel: 'Ops Lead',
    category: 'operations',
    badgeColor: 'blue',
    description: 'End-to-end visa ops: applications, refunds, customer chat & user tracking (no pricing/CMS).',
    permissions: [
      'analytics.view',
      'applications.view',
      'applications.manage',
      'applications.refund',
      'users.view',
      'countries.view',
      'chat.view',
      'chat.manage',
    ],
  },
  application_specialist: {
    key: 'application_specialist',
    label: 'Visa Reviewer',
    shortLabel: 'Visa Reviewer',
    category: 'operations',
    badgeColor: 'indigo',
    description: 'Verify documents, approve/reject visas & send decision emails (no refunds or analytics).',
    permissions: [
      'applications.view',
      'applications.manage',
      'users.view',
      'countries.view',
    ],
  },
  support_executive: {
    key: 'support_executive',
    label: 'Customer Support',
    shortLabel: 'Support Agent',
    category: 'operations',
    badgeColor: 'cyan',
    description: 'Live chat inbox + read-only lookup of user profiles and visa statuses (zero edits).',
    permissions: [
      'chat.view',
      'chat.manage',
      'applications.view',
      'users.view',
      'countries.view',
    ],
  },
  finance_refund_officer: {
    key: 'finance_refund_officer',
    label: 'Finance & Refunds',
    shortLabel: 'Finance Officer',
    category: 'finance',
    badgeColor: 'rose',
    description: 'Process Razorpay/bank refunds, inspect transactions, manage fees, GST & coupons.',
    permissions: [
      'analytics.view',
      'applications.view',
      'applications.refund',
      'fees.view',
      'fees.manage',
      'countries.view',
    ],
  },
  pricing_country_manager: {
    key: 'pricing_country_manager',
    label: 'Country & Visa Rules',
    shortLabel: 'Country Manager',
    category: 'finance',
    badgeColor: 'emerald',
    description: 'Add/activate countries, update Unsplash banners, document rules & traveler form fields.',
    permissions: [
      'countries.view',
      'countries.manage',
      'visa_info.edit',
      'fees.view',
    ],
  },
  content_designer: {
    key: 'content_designer',
    label: 'Growth, CMS & SEO',
    shortLabel: 'CMS & SEO',
    category: 'growth',
    badgeColor: 'purple',
    description: 'Manage site text, logo, theme, static pages, blogs, testimonials & SEO tags.',
    permissions: [
      'frontend.branding',
      'frontend.pages',
      'testimonials.manage',
      'blogs.manage',
      'seo.manage',
    ],
  },
  analyst: {
    key: 'analyst',
    label: 'Read-Only Auditor',
    shortLabel: 'Auditor (View)',
    category: 'operations',
    badgeColor: 'slate',
    description: '100% read-only audit across Analytics, Visitors, Applications, Users, Countries & Fees.',
    permissions: [
      'analytics.view',
      'visitors.view',
      'applications.view',
      'users.view',
      'countries.view',
      'fees.view',
    ],
  },
  system_security_admin: {
    key: 'system_security_admin',
    label: 'Tech & Backups',
    shortLabel: 'Tech Admin',
    category: 'finance',
    badgeColor: 'orange',
    description: 'Configure SMS/WhatsApp/Email OTP providers, maintenance mode, SEO & database backups.',
    permissions: [
      'auth_controls.manage',
      'system.maintenance',
      'system.backup',
      'seo.manage',
    ],
  },
  // Kept for backward compatibility if any existing DB doc has 'blog_editor'
  blog_editor: {
    key: 'blog_editor',
    label: 'Blog Manager',
    shortLabel: 'Blog Manager',
    category: 'growth',
    badgeColor: 'teal',
    description: 'Create/publish blog posts, categories, moderate comments & reports.',
    permissions: ['blogs.manage'],
  },
  custom: {
    key: 'custom',
    label: 'Custom Permissions',
    shortLabel: 'Custom',
    category: 'custom',
    badgeColor: 'gray',
    description: 'Tailored set of permissions picked manually or saved as a reusable preset.',
    permissions: [],
  },
};

const VALID_ROLE_KEYS = Object.keys(ROLE_PRESETS);

const isCustomPresetKey = (roleKey) => String(roleKey || '').startsWith('preset_');

const sanitizePermissions = (inputPermissions) => {
  if (!Array.isArray(inputPermissions)) return [];
  if (inputPermissions.includes('*')) return ['*'];
  const validSet = new Set(ALL_PERMISSION_KEYS);
  return Array.from(
    new Set(
      inputPermissions
        .map((p) => String(p || '').trim())
        .filter((p) => validSet.has(p))
    )
  );
};

const normalizeAdminRoleAndPermissions = (rawRole, rawPermissions, customPresets = []) => {
  const cleanRole = String(rawRole || '').trim();
  const customMatch = Array.isArray(customPresets)
    ? customPresets.find((cp) => cp && cp.key === cleanRole)
    : null;

  if (cleanRole === 'super_admin') {
    return { adminRole: 'super_admin', permissions: ['*'] };
  }

  if (customMatch) {
    const presetPerms = sanitizePermissions(customMatch.permissions);
    const cleaned = sanitizePermissions(rawPermissions);
    if (cleaned.length > 0) {
      const a = [...cleaned].sort().join(',');
      const b = [...presetPerms].sort().join(',');
      if (a !== b) {
        return { adminRole: 'custom', permissions: cleaned };
      }
    }
    return {
      adminRole: customMatch.key,
      permissions: presetPerms.length > 0 ? presetPerms : ['analytics.view'],
    };
  }

  // Allow custom saved preset key even if Settings weren't passed in caller
  if (isCustomPresetKey(cleanRole)) {
    const cleaned = sanitizePermissions(rawPermissions);
    if (cleaned.length > 0) {
      return { adminRole: cleanRole, permissions: cleaned };
    }
  }

  const roleKey = VALID_ROLE_KEYS.includes(cleanRole) ? cleanRole : 'super_admin';

  if (roleKey === 'custom') {
    const cleaned = sanitizePermissions(rawPermissions);
    return {
      adminRole: 'custom',
      permissions: cleaned.length > 0 ? cleaned : ['analytics.view'],
    };
  }

  const presetPerms = ROLE_PRESETS[roleKey].permissions;
  const cleaned = sanitizePermissions(rawPermissions);
  if (cleaned.length > 0) {
    const a = [...cleaned].sort().join(',');
    const b = [...presetPerms].sort().join(',');
    if (a !== b) {
      return { adminRole: 'custom', permissions: cleaned };
    }
  }
  return { adminRole: roleKey, permissions: [...presetPerms] };
};

/**
 * Resolves effective role/permissions for an Admin doc.
 * Supports built-in presets, saved custom presets ('preset_*'), and legacy admins.
 */
const resolveAdminAccess = (adminDoc, email = '') => {
  if (!adminDoc) {
    return {
      email: String(email || '').trim().toLowerCase(),
      name: '',
      adminRole: 'super_admin',
      permissions: ['*'],
      status: 'active',
      isSuperAdmin: true,
    };
  }

  const rawRole = String(adminDoc.adminRole || '').trim();
  const hasExplicitRole = Boolean(rawRole && (VALID_ROLE_KEYS.includes(rawRole) || isCustomPresetKey(rawRole)));
  const effectiveRole = hasExplicitRole ? rawRole : 'super_admin';
  const effectivePerms =
    effectiveRole === 'super_admin' || (Array.isArray(adminDoc.permissions) && adminDoc.permissions.includes('*'))
      ? ['*']
      : Array.isArray(adminDoc.permissions) && adminDoc.permissions.length > 0
      ? sanitizePermissions(adminDoc.permissions)
      : ROLE_PRESETS[effectiveRole]?.permissions || ['*'];

  return {
    email: String(adminDoc.email || email || '').trim().toLowerCase(),
    name: String(adminDoc.name || '').trim(),
    adminRole: effectiveRole,
    permissions: effectivePerms,
    status: adminDoc.status === 'suspended' ? 'suspended' : 'active',
    isSuperAdmin: effectiveRole === 'super_admin' || effectivePerms.includes('*'),
  };
};

const hasPermission = (access, requiredPerm) => {
  if (!access || access.status === 'suspended') return false;
  const perms = Array.isArray(access.permissions) ? access.permissions : [];
  if (access.adminRole === 'super_admin' || perms.includes('*')) return true;
  if (!requiredPerm) return true;
  return perms.includes(requiredPerm);
};

const hasAnyPermission = (access, requiredPerms = []) => {
  if (!Array.isArray(requiredPerms) || requiredPerms.length === 0) return true;
  return requiredPerms.some((p) => hasPermission(access, p));
};

module.exports = {
  PERMISSION_GROUPS,
  ALL_PERMISSION_KEYS,
  ROLE_PRESETS,
  VALID_ROLE_KEYS,
  isCustomPresetKey,
  sanitizePermissions,
  normalizeAdminRoleAndPermissions,
  resolveAdminAccess,
  hasPermission,
  hasAnyPermission,
};
