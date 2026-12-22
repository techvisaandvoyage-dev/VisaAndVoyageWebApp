const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Admin = require('../models/Admin');
const Settings = require('../models/Settings');
const {
  PERMISSION_GROUPS,
  ROLE_PRESETS,
  sanitizePermissions,
  normalizeAdminRoleAndPermissions,
  resolveAdminAccess,
} = require('../utils/adminPermissions');
const {
  DEFAULT_ADMIN_EMAILS,
  getAllowedAdminEmails,
  isEmailAuthorized,
  checkUserLockout,
  sendOtp,
  resendOtp,
  verifyOtp,
} = require('../utils/adminOtpService');
const { invalidateAdminAccessCache, invalidateAllAdminAccessCaches } = require('../utils/adminAccessCache');
const { recordAdminAudit } = require('../utils/adminCollabHub');
const { invalidateCache } = require('../middleware/cache');

const getCustomRolePresets = async () => {
  if (!isDbConnected()) return [];
  try {
    const doc = await Settings.findOne({ singleton: 'global' })
      .select('customAdminRolePresets')
      .lean();
    return Array.isArray(doc?.customAdminRolePresets) ? doc.customAdminRolePresets : [];
  } catch {
    return [];
  }
};

const isDbConnected = () => {
  try {
    const mongoose = require('mongoose');
    return Boolean(mongoose && mongoose.connection && mongoose.connection.readyState === 1);
  } catch {
    return false;
  }
};

const ADMIN_SESSION_TTL_SECONDS = 24 * 60 * 60; // 24 hours

/**
 * Generate standard admin JWT token (strict 24-hour expiration)
 */
const generateToken = (id, email, access = {}) => {
  return jwt.sign(
    {
      id: String(id),
      email: String(email).toLowerCase(),
      role: 'admin',
      adminRole: access.adminRole || 'super_admin',
      permissions: Array.isArray(access.permissions) ? access.permissions : ['*'],
      name: access.name || '',
    },
    process.env.JWT_SECRET || 'local_development_secret_key',
    { expiresIn: ADMIN_SESSION_TTL_SECONDS }
  );
};

/**
 * Helper to build the merged list of authorized admins with RBAC metadata
 */
const buildAuthorizedAdminsList = async () => {
  const emails = await getAllowedAdminEmails();
  let adminDocs = [];
  if (isDbConnected()) {
    adminDocs = await Admin.find({ email: { $in: emails } })
      .select('email name adminRole permissions status addedBy lastLoginAt createdAt')
      .lean();
  }
  const docMap = new Map(adminDocs.map((d) => [String(d.email).toLowerCase(), d]));
  const admins = emails.map((em) => {
    const doc = docMap.get(em);
    const access = resolveAdminAccess(doc, em);
    return {
      email: em,
      name: access.name || '',
      adminRole: access.adminRole,
      permissions: access.permissions,
      status: access.status,
      isSuperAdmin: access.isSuperAdmin,
      addedBy: doc?.addedBy || '',
      lastLoginAt: doc?.lastLoginAt || null,
      createdAt: doc?.createdAt || null,
    };
  });
  return { emails, admins };
};

/**
 * @desc    Send OTP to authorized admin email
 * @route   POST /api/admin/auth/send-otp
 * @access  Public (Strictly restricted to Whitelisted Admin Emails)
 */
exports.sendAdminOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your administrator email address.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    // STRICT WHITELIST CHECK: Reject immediately if not in the authorized admin list
    const authorized = await isEmailAuthorized(cleanEmail);
    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: This email is not authorized for Admin access. Only whitelisted administrators are permitted.',
      });
    }

    // Check if admin is locked out
    await checkUserLockout(cleanEmail, 'admin:login');

    const result = await sendOtp({
      email: cleanEmail,
      purpose: 'admin:login',
    });

    return res.status(200).json({
      success: true,
      message: result.message || 'Verification code sent to your email address.',
      cooldownSeconds: result.cooldownSeconds || 30,
      expiresInSeconds: result.expiresInSeconds || 120,
    });
  } catch (error) {
    console.error('sendAdminOtp error:', error);
    const status = error.status || (error.message.includes('wait') ? 429 : 400);
    return res.status(status).json({
      success: false,
      message: error.message || 'Failed to send verification code. Please try again.',
      cooldownRemaining: error.cooldownRemaining,
    });
  }
};

/**
 * @desc    Resend OTP to authorized admin email
 * @route   POST /api/admin/auth/resend-otp
 * @access  Public (Strictly restricted to Whitelisted Admin Emails)
 */
exports.resendAdminOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your administrator email address.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const authorized = await isEmailAuthorized(cleanEmail);

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: This email is not authorized for Admin access.',
      });
    }

    // Check lockout
    await checkUserLockout(cleanEmail, 'admin:login');

    const result = await resendOtp({
      email: cleanEmail,
      purpose: 'admin:login',
    });

    return res.status(200).json({
      success: true,
      message: result.message || 'New verification code sent.',
      cooldownSeconds: result.cooldownSeconds || 30,
      expiresInSeconds: result.expiresInSeconds || 120,
    });
  } catch (error) {
    console.error('resendAdminOtp error:', error);
    const status = error.status || (error.message.includes('wait') ? 429 : 400);
    return res.status(status).json({
      success: false,
      message: error.message || 'Failed to resend verification code. Please try again.',
      cooldownRemaining: error.cooldownRemaining,
    });
  }
};

/**
 * @desc    Verify OTP and generate Admin authentication token
 * @route   POST /api/admin/auth/verify-otp
 * @access  Public (Strictly restricted to Whitelisted Admin Emails)
 */
exports.verifyAdminOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and verification code are both required.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim().replace(/\D/g, '');

    const authorized = await isEmailAuthorized(cleanEmail);
    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: This email is not authorized for Admin access.',
      });
    }

    // Verify OTP code
    await verifyOtp({
      email: cleanEmail,
      otp: cleanOtp,
      purpose: 'admin:login',
      consume: true,
    });

    // Ensure Admin document exists in MongoDB for this email so admin._id is a valid ObjectId
    let admin = null;
    if (isDbConnected()) {
      try {
        admin = await Admin.findOne({ email: cleanEmail });
        if (!admin) {
          const salt = await bcrypt.genSalt(10);
          const randomPass = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), salt);
          admin = await Admin.create({
            email: cleanEmail,
            password: randomPass,
            adminRole: 'super_admin',
            permissions: ['*'],
            status: 'active',
            lastLoginAt: new Date(),
          });
        } else {
          if (admin.status === 'suspended') {
            return res.status(403).json({
              success: false,
              message: 'This administrator account has been suspended. Contact a Super Admin.',
            });
          }
          admin.lastLoginAt = new Date();
          await admin.save();
        }
      } catch (dbErr) {
        console.warn('[AdminAuth] Admin record sync warning:', dbErr.message);
      }
    }

    const access = resolveAdminAccess(admin, cleanEmail);
    const adminId = admin?._id || new (require('mongoose').Types.ObjectId)();
    const token = generateToken(adminId, cleanEmail, access);
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000).toISOString();

    return res.status(200).json({
      success: true,
      message: 'Admin authentication successful.',
      token,
      expiresAt,
      expiresInSeconds: ADMIN_SESSION_TTL_SECONDS,
      admin: {
        id: String(adminId),
        email: cleanEmail,
        name: access.name,
        role: 'admin',
        adminRole: access.adminRole,
        permissions: access.permissions,
        status: access.status,
      },
    });
  } catch (error) {
    console.error('verifyAdminOtp error:', error);
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || 'Invalid or expired verification code. Please check and try again.',
      remainingAttempts: error.remainingAttempts,
      isLocked: error.isLocked,
    });
  }
};

/**
 * @desc    Get allowed admin emails for public client pre-check
 * @route   GET /api/admin/auth/allowed-emails
 * @access  Public
 */
exports.getPublicAllowedAdminEmails = async (req, res) => {
  try {
    const emails = await getAllowedAdminEmails();
    return res.status(200).json({
      success: true,
      emails,
    });
  } catch (error) {
    return res.status(200).json({
      success: true,
      emails: DEFAULT_ADMIN_EMAILS,
    });
  }
};

/**
 * @desc    Get all authorized admin emails
 * @route   GET /api/admin/auth/emails
 * @access  Private (Admin only)
 */
exports.getAuthorizedAdminEmails = async (req, res) => {
  try {
    const [{ emails, admins }, customPresets] = await Promise.all([
      buildAuthorizedAdminsList(),
      getCustomRolePresets(),
    ]);
    return res.status(200).json({
      success: true,
      emails,
      admins,
      roles: Object.values(ROLE_PRESETS),
      customPresets,
      permissionGroups: PERMISSION_GROUPS,
    });
  } catch (error) {
    console.error('getAuthorizedAdminEmails error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch authorized admin emails.',
    });
  }
};

exports.getRolesCatalog = async (_req, res) => {
  const customPresets = await getCustomRolePresets();
  return res.status(200).json({
    success: true,
    roles: Object.values(ROLE_PRESETS),
    customPresets,
    permissionGroups: PERMISSION_GROUPS,
  });
};

/**
 * @desc    Send verification OTP to an email before authorizing it as Admin
 * @route   POST /api/admin/auth/emails/send-otp
 * @access  Private (Admin only)
 */
exports.sendAddAdminOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an email address.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    const currentList = await getAllowedAdminEmails();
    if (currentList.includes(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'This email is already in the authorized administrator list.',
      });
    }

    const result = await sendOtp({
      email: cleanEmail,
      purpose: 'admin:add-email',
    });

    return res.status(200).json({
      success: true,
      message: `Verification code sent to ${cleanEmail}. Please enter the code to confirm authorization.`,
      cooldownSeconds: result.cooldownSeconds || 30,
      expiresInSeconds: result.expiresInSeconds || 120,
    });
  } catch (error) {
    console.error('sendAddAdminOtp error:', error);
    const status = error.status || (error.message.includes('wait') ? 429 : 400);
    return res.status(status).json({
      success: false,
      message: error.message || 'Failed to send verification code to this email.',
      cooldownRemaining: error.cooldownRemaining,
    });
  }
};

/**
 * @desc    Resend verification OTP for adding admin email
 * @route   POST /api/admin/auth/emails/resend-otp
 * @access  Private (Admin only)
 */
exports.resendAddAdminOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an email address.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const result = await resendOtp({
      email: cleanEmail,
      purpose: 'admin:add-email',
    });

    return res.status(200).json({
      success: true,
      message: `Verification code resent to ${cleanEmail}.`,
      cooldownSeconds: result.cooldownSeconds || 30,
      expiresInSeconds: result.expiresInSeconds || 120,
    });
  } catch (error) {
    console.error('resendAddAdminOtp error:', error);
    const status = error.status || (error.message.includes('wait') ? 429 : 400);
    return res.status(status).json({
      success: false,
      message: error.message || 'Failed to resend verification code.',
      cooldownRemaining: error.cooldownRemaining,
    });
  }
};

/**
 * @desc    Verify OTP and Add a new authorized admin email
 * @route   POST /api/admin/auth/emails
 * @access  Private (Admin only)
 */
exports.addAuthorizedAdminEmail = async (req, res) => {
  try {
    const { email, otp, name, adminRole, permissions } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an email address.',
      });
    }

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: 'Verification code is required to authorize this email as Administrator.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    // Verify OTP code
    await verifyOtp({
      email: cleanEmail,
      otp: String(otp).trim(),
      purpose: 'admin:add-email',
      consume: true,
    });

    let settings = await Settings.findOne({ singleton: 'global' });
    if (!settings) {
      settings = await Settings.create({ singleton: 'global' });
    }

    let currentList = await getAllowedAdminEmails();

    if (currentList.includes(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'This email is already in the authorized administrator list.',
      });
    }

    currentList.push(cleanEmail);
    settings.authorizedAdminEmails = Array.from(new Set(currentList));
    await settings.save();

    const customPresets = await getCustomRolePresets();
    const normalized = normalizeAdminRoleAndPermissions(adminRole, permissions, customPresets);
    const cleanName = String(name || '').trim();
    const actorEmail = String(req.user?.email || '').trim().toLowerCase();

    if (isDbConnected()) {
      let adminDoc = await Admin.findOne({ email: cleanEmail });
      if (!adminDoc) {
        const salt = await bcrypt.genSalt(10);
        const randomPass = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), salt);
        await Admin.create({
          email: cleanEmail,
          name: cleanName,
          adminRole: normalized.adminRole,
          permissions: normalized.permissions,
          status: 'active',
          addedBy: actorEmail,
          password: randomPass,
        });
      } else {
        adminDoc.name = cleanName || adminDoc.name;
        adminDoc.adminRole = normalized.adminRole;
        adminDoc.permissions = normalized.permissions;
        adminDoc.status = 'active';
        if (actorEmail) adminDoc.addedBy = actorEmail;
        await adminDoc.save();
      }
    }

    await invalidateAdminAccessCache(cleanEmail);
    const { emails, admins } = await buildAuthorizedAdminsList();

    const resolvedLabel =
      ROLE_PRESETS[normalized.adminRole]?.label ||
      customPresets.find((cp) => cp.key === normalized.adminRole)?.label ||
      'Administrator';

    recordAdminAudit({
      req,
      module: 'team',
      action: 'admin.added',
      summary: `Added admin ${cleanEmail} as ${resolvedLabel}`,
      targetType: 'Admin',
      targetId: cleanEmail,
      severity: 'critical',
      requiredPermissions: ['admins.manage'],
      invalidateNamespaces: ['adminTeam'],
      metadata: { role: normalized.adminRole },
    });

    return res.status(200).json({
      success: true,
      message: `${cleanEmail} verified and added as ${resolvedLabel}.`,
      emails,
      admins,
      customPresets,
    });
  } catch (error) {
    console.error('addAuthorizedAdminEmail error:', error);
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || 'Invalid or expired verification code. Failed to authorize admin email.',
    });
  }
};

/**
 * @desc    Update role, permissions, name, or active/suspended status for an authorized admin
 * @route   PATCH /api/admin/auth/emails
 * @access  Private (admins.manage permission required)
 */
exports.updateAuthorizedAdminAccess = async (req, res) => {
  try {
    const rawEmail = req.body?.email || req.params?.email;
    const cleanEmail = String(rawEmail || '').trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({
        success: false,
        message: 'Administrator email is required.',
      });
    }

    const { emails, admins } = await buildAuthorizedAdminsList();
    if (!emails.includes(cleanEmail)) {
      return res.status(404).json({
        success: false,
        message: 'Email not found in authorized administrators.',
      });
    }

    const targetCurrent = admins.find((a) => a.email === cleanEmail);
    const nextStatus =
      req.body?.status === 'suspended'
        ? 'suspended'
        : req.body?.status === 'active'
        ? 'active'
        : targetCurrent?.status || 'active';

    const customPresets = await getCustomRolePresets();
    const hasRoleOrPermsUpdate =
      req.body?.adminRole !== undefined || req.body?.permissions !== undefined;
    const normalized = hasRoleOrPermsUpdate
      ? normalizeAdminRoleAndPermissions(
          req.body?.adminRole ?? targetCurrent?.adminRole,
          req.body?.permissions,
          customPresets
        )
      : {
          adminRole: targetCurrent?.adminRole || 'super_admin',
          permissions: targetCurrent?.permissions || ['*'],
        };

    // Guardrail: never allow downgrading or suspending the last remaining active Super Admin
    const activeSuperAdmins = admins.filter(
      (a) => a.status === 'active' && a.isSuperAdmin
    );
    const targetWasActiveSuperAdmin =
      targetCurrent?.status === 'active' && targetCurrent?.isSuperAdmin;
    const targetWillRemainActiveSuperAdmin =
      nextStatus === 'active' && normalized.adminRole === 'super_admin';

    if (
      targetWasActiveSuperAdmin &&
      !targetWillRemainActiveSuperAdmin &&
      activeSuperAdmins.length <= 1
    ) {
      return res.status(400).json({
        success: false,
        message: 'Cannot downgrade or suspend the last active Super Admin.',
      });
    }

    if (isDbConnected()) {
      let adminDoc = await Admin.findOne({ email: cleanEmail });
      if (!adminDoc) {
        const salt = await bcrypt.genSalt(10);
        const randomPass = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), salt);
        adminDoc = new Admin({ email: cleanEmail, password: randomPass });
      }
      if (req.body?.name !== undefined) {
        adminDoc.name = String(req.body.name || '').trim();
      }
      adminDoc.adminRole = normalized.adminRole;
      adminDoc.permissions = normalized.permissions;
      adminDoc.status = nextStatus;
      await adminDoc.save();
    }

    await invalidateAdminAccessCache(cleanEmail);
    const refreshed = await buildAuthorizedAdminsList();

    const resolvePresetName = (rk) =>
      ROLE_PRESETS[rk]?.label ||
      customPresets.find((cp) => cp.key === rk)?.label ||
      rk;
    const prevRoleLabel = resolvePresetName(targetCurrent?.adminRole) || 'Super Admin';
    const nextRoleLabel = resolvePresetName(normalized.adminRole);
    const prevStatusLabel = targetCurrent?.status === 'suspended' ? 'Suspended' : 'Active';
    const nextStatusLabel = nextStatus === 'suspended' ? 'Suspended' : 'Active';
    const roleChanges = [];
    if (req.body?.status !== undefined && prevStatusLabel !== nextStatusLabel) {
      roleChanges.push({ field: 'Account Status', from: prevStatusLabel, to: nextStatusLabel });
    }
    if (hasRoleOrPermsUpdate) {
      roleChanges.push({ field: 'Admin Role', from: prevRoleLabel, to: nextRoleLabel });
    }

    recordAdminAudit({
      req,
      module: 'team',
      action: req.body?.status !== undefined ? `admin.status_${nextStatus}` : 'admin.role_updated',
      summary:
        req.body?.status !== undefined
          ? `${nextStatus === 'suspended' ? 'Suspended' : 'Reactivated'} admin ${cleanEmail}`
          : `Updated access for ${cleanEmail} (${nextRoleLabel})`,
      targetType: 'Admin',
      targetId: cleanEmail,
      severity: 'critical',
      requiredPermissions: ['admins.manage'],
      invalidateNamespaces: ['adminTeam'],
      metadata: {
        role: normalized.adminRole,
        status: nextStatus,
        sectionKey: 'admin-access',
        sectionLabel: 'Settings → Team Access & Admin Roles',
        changes: roleChanges,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Updated access for ${cleanEmail}.`,
      emails: refreshed.emails,
      admins: refreshed.admins,
    });
  } catch (error) {
    console.error('updateAuthorizedAdminAccess error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update administrator access.',
    });
  }
};

/**
 * @desc    Remove an authorized admin email
 * @route   DELETE /api/admin/auth/emails
 * @access  Private (Admin only)
 */
exports.removeAuthorizedAdminEmail = async (req, res) => {
  try {
    const emailToRemove = req.body?.email || req.query?.email;
    if (!emailToRemove) {
      return res.status(400).json({
        success: false,
        message: 'Please specify the email to remove.',
      });
    }

    const cleanEmail = String(emailToRemove).trim().toLowerCase();

    let settings = await Settings.findOne({ singleton: 'global' });
    if (!settings) {
      settings = await Settings.create({ singleton: 'global' });
    }

    let currentList = await getAllowedAdminEmails();

    if (!currentList.includes(cleanEmail)) {
      return res.status(404).json({
        success: false,
        message: 'Email not found in the authorized list.',
      });
    }

    if (currentList.length <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete the last remaining administrator email. At least one admin must exist.',
      });
    }

    // Ensure at least one active Super Admin remains after deletion
    const { admins: beforeAdmins } = await buildAuthorizedAdminsList();
    const activeSuperAdmins = beforeAdmins.filter(
      (a) => a.status === 'active' && a.isSuperAdmin
    );
    const targetAdmin = beforeAdmins.find((a) => a.email === cleanEmail);
    if (
      targetAdmin?.status === 'active' &&
      targetAdmin?.isSuperAdmin &&
      activeSuperAdmins.length <= 1
    ) {
      return res.status(400).json({
        success: false,
        message: 'Cannot remove the last active Super Admin. Assign another Super Admin first.',
      });
    }

    currentList = currentList.filter((e) => e !== cleanEmail);
    settings.authorizedAdminEmails = currentList;
    await settings.save();

    if (isDbConnected()) {
      await Admin.deleteOne({ email: cleanEmail }).catch(() => {});
    }

    await invalidateAdminAccessCache(cleanEmail);
    const refreshed = await buildAuthorizedAdminsList();

    recordAdminAudit({
      req,
      module: 'team',
      action: 'admin.removed',
      summary: `Revoked admin access for ${cleanEmail}`,
      targetType: 'Admin',
      targetId: cleanEmail,
      severity: 'critical',
      requiredPermissions: ['admins.manage'],
      invalidateNamespaces: ['adminTeam'],
    });

    return res.status(200).json({
      success: true,
      message: `${cleanEmail} has been removed from authorized administrators.`,
      emails: refreshed.emails,
      admins: refreshed.admins,
    });
  } catch (error) {
    console.error('removeAuthorizedAdminEmail error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to remove authorized admin email.',
    });
  }
};

/**
 * @desc    Save a reusable named custom role preset
 * @route   POST /api/admin/auth/presets
 * @access  Private (admins.manage permission required)
 */
exports.saveCustomAdminPreset = async (req, res) => {
  try {
    const rawLabel = String(req.body?.label || '').trim();
    const rawDesc = String(req.body?.description || '').trim();
    const badgeColor = String(req.body?.badgeColor || 'sky').trim();
    const cleanedPerms = sanitizePermissions(req.body?.permissions);

    if (!rawLabel || rawLabel.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Preset name must be at least 2 characters.',
      });
    }
    if (cleanedPerms.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one permission before saving a custom preset.',
      });
    }

    let settings = await Settings.findOne({ singleton: 'global' });
    if (!settings) {
      settings = await Settings.create({ singleton: 'global' });
    }

    const existing = Array.isArray(settings.customAdminRolePresets)
      ? settings.customAdminRolePresets
      : [];

    if (
      existing.some(
        (p) => String(p.label || '').trim().toLowerCase() === rawLabel.toLowerCase()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: `A preset named "${rawLabel}" already exists.`,
      });
    }

    const slug = rawLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'role';
    let presetKey = `preset_${slug}`;
    if (existing.some((p) => p.key === presetKey)) {
      presetKey = `preset_${slug}_${Date.now().toString(36).slice(-4)}`;
    }

    const newPreset = {
      key: presetKey,
      label: rawLabel.slice(0, 40),
      shortLabel: rawLabel.slice(0, 24),
      description: rawDesc.slice(0, 140) || `Reusable custom role (${cleanedPerms.length} permissions).`,
      badgeColor: ['sky', 'indigo', 'emerald', 'purple', 'amber', 'rose', 'teal'].includes(badgeColor)
        ? badgeColor
        : 'sky',
      permissions: cleanedPerms,
      createdBy: String(req.user?.email || '').trim().toLowerCase(),
      createdAt: new Date(),
    };

    settings.customAdminRolePresets = [...existing, newPreset];
    await settings.save();
    await invalidateCache('adminTeam').catch(() => {});

    recordAdminAudit({
      req,
      module: 'team',
      action: 'admin.preset_created',
      summary: `Created custom role preset "${newPreset.label}"`,
      targetType: 'RolePreset',
      targetId: presetKey,
      severity: 'info',
      requiredPermissions: ['admins.manage'],
      metadata: { label: newPreset.label, permissionsCount: cleanedPerms.length },
      backendOnly: true,
    });

    return res.status(200).json({
      success: true,
      message: `Preset "${newPreset.label}" saved permanently.`,
      preset: newPreset,
      customPresets: settings.customAdminRolePresets,
    });
  } catch (error) {
    console.error('saveCustomAdminPreset error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to save custom role preset.',
    });
  }
};

/**
 * @desc    Delete a saved custom role preset
 * @route   DELETE /api/admin/auth/presets/:key
 * @access  Private (admins.manage permission required)
 */
exports.deleteCustomAdminPreset = async (req, res) => {
  try {
    const targetKey = String(req.params?.key || '').trim();
    if (!targetKey) {
      return res.status(400).json({ success: false, message: 'Preset key is required.' });
    }

    const settings = await Settings.findOne({ singleton: 'global' });
    if (!settings) {
      return res.status(404).json({ success: false, message: 'Settings not found.' });
    }

    const existing = Array.isArray(settings.customAdminRolePresets)
      ? settings.customAdminRolePresets
      : [];
    const removed = existing.find((p) => p.key === targetKey);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Custom preset not found.' });
    }

    settings.customAdminRolePresets = existing.filter((p) => p.key !== targetKey);
    await settings.save();

    // Re-label any admins still pointing to deleted preset as 'custom' (keeping their exact permissions!)
    if (isDbConnected()) {
      await Admin.updateMany(
        { adminRole: targetKey },
        { $set: { adminRole: 'custom' } }
      ).catch(() => {});
      await invalidateAllAdminAccessCaches().catch(() => {});
    }

    await invalidateCache('adminTeam').catch(() => {});

    recordAdminAudit({
      req,
      module: 'team',
      action: 'admin.preset_deleted',
      summary: `Deleted custom role preset "${removed.label}"`,
      targetType: 'RolePreset',
      targetId: targetKey,
      severity: 'info',
      requiredPermissions: ['admins.manage'],
      backendOnly: true,
    });

    const refreshed = await buildAuthorizedAdminsList();

    return res.status(200).json({
      success: true,
      message: `Preset "${removed.label}" deleted.`,
      customPresets: settings.customAdminRolePresets,
      emails: refreshed.emails,
      admins: refreshed.admins,
    });
  } catch (error) {
    console.error('deleteCustomAdminPreset error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete custom preset.',
    });
  }
};

/**
 * @desc    Get current admin session details (including live RBAC permissions)
 * @route   GET /api/admin/auth/me
 * @access  Private (Admin only)
 */
exports.getAdminSession = async (req, res) => {
  const issuedAt = Number(req.user?.iat);
  const exp = Number(req.user?.exp);
  const maxAllowedExp = Number.isFinite(issuedAt) ? issuedAt + ADMIN_SESSION_TTL_SECONDS : null;
  const effectiveExp =
    Number.isFinite(exp) && maxAllowedExp !== null
      ? Math.min(exp, maxAllowedExp)
      : (Number.isFinite(exp) ? exp : maxAllowedExp);

  const liveAccess = req.adminAccess || resolveAdminAccess(null, req.user?.email);
  const customPresets = await getCustomRolePresets();

  return res.status(200).json({
    success: true,
    expiresAt: effectiveExp ? new Date(effectiveExp * 1000).toISOString() : null,
    expiresInSeconds: ADMIN_SESSION_TTL_SECONDS,
    customPresets,
    admin: {
      ...(req.user || {}),
      role: 'admin',
      email: liveAccess.email || req.user?.email,
      name: liveAccess.name || req.user?.name || '',
      adminRole: liveAccess.adminRole,
      permissions: liveAccess.permissions,
      status: liveAccess.status,
    },
  });
};
