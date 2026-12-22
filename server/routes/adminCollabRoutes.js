const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const router = express.Router();
const AdminAuditLog = require('../models/AdminAuditLog');
const Admin = require('../models/Admin');
const Application = require('../models/Application');
const User = require('../models/User');
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { getCachedAdminAccessState } = require('../utils/adminAccessCache');
const { resolveAdminAccess, hasPermission } = require('../utils/adminPermissions');
const {
  getRecentAuditFeed,
  registerSseClient,
  unregisterSseClient,
  upsertAdminPresence,
  clearAppPresence,
  getOnlineAdmins,
  getAppViewers,
  enrichEventsWithLiveActorRoles,
} = require('../utils/adminCollabHub');

const ADMIN_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;

/**
 * SSE stream accepts Bearer header OR ?token= query (EventSource standard limitation).
 */
router.get('/stream', async (req, res) => {
  try {
    const headerAuth = req.headers.authorization || '';
    const token = headerAuth.startsWith('Bearer ')
      ? headerAuth.split(' ')[1]
      : String(req.query.token || '').trim();

    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const issuedAt = Number(decoded.iat);
    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded.role !== 'admin' || !Number.isFinite(issuedAt) || nowSec - issuedAt >= ADMIN_SESSION_MAX_AGE_SECONDS) {
      return res.status(401).json({ success: false, code: 'TOKEN_EXPIRED', message: 'Session expired' });
    }

    const cleanEmail = String(decoded.email || '').trim().toLowerCase();
    let adminAccess = resolveAdminAccess(
      { email: cleanEmail, adminRole: decoded.adminRole, permissions: decoded.permissions, name: decoded.name },
      cleanEmail
    );

    if (cleanEmail && mongoose.connection.readyState === 1) {
      const cached = await getCachedAdminAccessState(cleanEmail);
      if (!cached.authorized || cached.adminDoc?.status === 'suspended') {
        return res.status(401).json({ success: false, code: 'ADMIN_REVOKED', message: 'Admin revoked' });
      }
      adminAccess = resolveAdminAccess(cached.adminDoc, cleanEmail);
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    await upsertAdminPresence({
      email: adminAccess.email,
      name: adminAccess.name,
      adminRole: adminAccess.adminRole,
      section: 'stream',
    });

    const clientId = registerSseClient({
      res,
      email: adminAccess.email,
      name: adminAccess.name,
      adminRole: adminAccess.adminRole,
      permissions: adminAccess.permissions,
    });

    res.write(
      `event: connected\ndata: ${JSON.stringify({
        ok: true,
        email: adminAccess.email,
        adminRole: adminAccess.adminRole,
      })}\n\n`
    );

    const keepAlive = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unregisterSseClient(clientId);
    });
  } catch (err) {
    if (!res.headersSent) {
      return res.status(401).json({ success: false, message: 'Invalid stream session' });
    }
    try { res.end(); } catch {}
  }
});

/**
 * Fast Redis-backed feed for Header Notification Bell + Online Admins
 */
router.get('/feed', protect, requireAdmin, async (req, res) => {
  try {
    const [events, onlineAdmins] = await Promise.all([
      getRecentAuditFeed({ access: req.adminAccess, limit: req.query.limit || 25 }),
      getOnlineAdmins(),
    ]);
    return res.json({ success: true, events, onlineAdmins });
  } catch (err) {
    console.error('collab feed error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load activity feed' });
  }
});

/**
 * Searchable Audit Log & Per-Application / Per-Section Activity Timeline
 */
const MODULE_PERMISSION_MAP = {
  applications: ['applications.view', 'applications.manage', 'applications.refund', 'analytics.view'],
  refunds: ['applications.view', 'applications.manage', 'applications.refund', 'analytics.view'],
  fees: ['fees.view', 'fees.manage', 'analytics.view'],
  countries: ['countries.view', 'countries.manage', 'visa_info.edit', 'analytics.view'],
  branding: ['frontend.branding', 'seo.manage', 'system.maintenance', 'analytics.view'],
  pages: ['frontend.pages', 'frontend.branding', 'analytics.view'],
  blogs: ['blogs.manage', 'analytics.view'],
  auth_settings: ['auth_controls.manage', 'admins.manage'],
  backup: ['system.backup', 'admins.manage'],
};

router.get(
  '/logs',
  protect,
  requireAdmin,
  async (req, res) => {
    try {
      const {
        module = '',
        sectionKey = '',
        actorEmail = '',
        targetId = '',
        search = '',
        page = 1,
        limit = 40,
      } = req.query;

      const isSuperOrAuditor =
        hasPermission(req.adminAccess, 'admins.manage') ||
        hasPermission(req.adminAccess, 'analytics.view');

      const allowedModules = isSuperOrAuditor
        ? Object.keys(MODULE_PERMISSION_MAP).concat(['system'])
        : Object.entries(MODULE_PERMISSION_MAP)
            .filter(([, perms]) => perms.some((p) => hasPermission(req.adminAccess, p)))
            .map(([mod]) => mod);

      const filter = {};
      if (module && module !== 'all') {
        const requestedModules = String(module)
          .split(',')
          .map((m) => m.trim())
          .filter((m) => m && m !== 'team');
        const permittedRequested = isSuperOrAuditor
          ? requestedModules
          : requestedModules.filter((m) => allowedModules.includes(m));
        if (permittedRequested.length === 0) {
          return res.json({ success: true, logs: [], total: 0, page: 1, totalPages: 1 });
        }
        filter.module = permittedRequested.length === 1 ? permittedRequested[0] : { $in: permittedRequested };
      } else if (!isSuperOrAuditor) {
        if (allowedModules.length === 0) {
          return res.json({ success: true, logs: [], total: 0, page: 1, totalPages: 1 });
        }
        filter.module = { $in: allowedModules };
      } else {
        filter.module = { $ne: 'team' };
      }

      if (sectionKey) filter['metadata.sectionKey'] = String(sectionKey).trim();
      if (actorEmail) filter.actorEmail = String(actorEmail).trim().toLowerCase();
      if (targetId) filter.targetId = String(targetId).trim();
      if (search) {
        const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ summary: rx }, { actorEmail: rx }, { actorName: rx }, { targetId: rx }, { action: rx }];
      }

      const safeLimit = Math.min(Math.max(Number(limit) || 40, 1), 100);
      const safePage = Math.max(Number(page) || 1, 1);

      const [rawLogs, total] = await Promise.all([
        AdminAuditLog.find(filter)
          .sort({ createdAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit)
          .lean(),
        AdminAuditLog.countDocuments(filter),
      ]);

      const logs = await enrichEventsWithLiveActorRoles(rawLogs);

      return res.json({
        success: true,
        logs,
        total,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      });
    } catch (err) {
      console.error('collab logs error:', err);
      return res.status(500).json({ success: false, message: 'Failed to load audit logs' });
    }
  }
);

/**
 * Fast summary of newly submitted applications, newly registered users, and peer-admin updates on applications.
 */
router.get('/unseen-summary', protect, requireAdmin, async (req, res) => {
  try {
    const canViewApps =
      hasPermission(req.adminAccess, 'applications.view') ||
      hasPermission(req.adminAccess, 'applications.manage');
    const canViewUsers = hasPermission(req.adminAccess, 'users.view');

    const fallbackSince = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const parseDateOr = (raw, fb) => {
      if (!raw) return fb;
      const d = new Date(String(raw));
      return Number.isNaN(d.getTime()) ? fb : d;
    };

    const reqAppsSince = parseDateOr(req.query.appsSince, fallbackSince);
    const reqUsersSince = parseDateOr(req.query.usersSince, fallbackSince);

    const adminRow = await Admin.findOne({ email: req.adminAccess.email })
      .select('seenActivity')
      .lean();
    const mySeenState = adminRow?.seenActivity || {};

    const serverAppsSince = mySeenState?.appsSince ? new Date(mySeenState.appsSince) : null;
    const serverUsersSince = mySeenState?.usersSince ? new Date(mySeenState.usersSince) : null;

    const appsSinceDate =
      serverAppsSince && !Number.isNaN(serverAppsSince.getTime()) && serverAppsSince > reqAppsSince
        ? serverAppsSince
        : reqAppsSince;
    const usersSinceDate =
      serverUsersSince && !Number.isNaN(serverUsersSince.getTime()) && serverUsersSince > reqUsersSince
        ? serverUsersSince
        : reqUsersSince;
    const updatesLookback = new Date(Date.now() - 72 * 60 * 60 * 1000);

    const [newApplicationsCount, newUsersCount, rawAppUpdates, rawSectionUpdates] = await Promise.all([
      canViewApps
        ? Application.countDocuments({ createdAt: { $gt: appsSinceDate } })
        : Promise.resolve(0),
      canViewUsers
        ? User.countDocuments({ isDeleted: { $ne: true }, createdAt: { $gt: usersSinceDate } })
        : Promise.resolve(0),
      canViewApps
        ? AdminAuditLog.find({
            module: { $in: ['applications', 'refunds'] },
            createdAt: { $gte: updatesLookback },
          })
            .sort({ createdAt: -1 })
            .limit(80)
            .lean()
        : Promise.resolve([]),
      AdminAuditLog.find({
        module: { $nin: ['team', 'applications', 'refunds'] },
        'metadata.sectionKey': { $exists: true, $ne: '' },
        createdAt: { $gte: updatesLookback },
      })
        .sort({ createdAt: -1 })
        .limit(80)
        .lean(),
    ]);

    // Filter recentAppUpdates so deleted/removed applications never produce phantom undismissable red dots
    const rawTargetIds = Array.from(
      new Set((rawAppUpdates || []).map((ev) => String(ev?.targetId || '').trim()).filter(Boolean))
    );
    let filteredRawAppUpdates = rawAppUpdates || [];
    if (canViewApps && rawTargetIds.length > 0) {
      const objectIds = rawTargetIds.filter((tid) => mongoose.Types.ObjectId.isValid(tid));
      const existingApps = await Application.find({
        $or: [
          { applicationId: { $in: rawTargetIds } },
          ...(objectIds.length > 0 ? [{ _id: { $in: objectIds } }] : []),
        ],
      })
        .select('_id applicationId')
        .lean();
      const liveSet = new Set();
      for (const a of existingApps) {
        if (a?._id) liveSet.add(String(a._id));
        if (a?.applicationId) liveSet.add(String(a.applicationId));
      }
      filteredRawAppUpdates = filteredRawAppUpdates.filter((ev) => {
        const tid = String(ev?.targetId || '').trim();
        return !tid || liveSet.has(tid);
      });
    }

    const [recentAppUpdates, allSectionUpdates] = await Promise.all([
      canViewApps ? enrichEventsWithLiveActorRoles(filteredRawAppUpdates) : Promise.resolve([]),
      enrichEventsWithLiveActorRoles(rawSectionUpdates),
    ]);

    const isSuperOrAuditor =
      hasPermission(req.adminAccess, '*') ||
      hasPermission(req.adminAccess, 'admins.manage') ||
      hasPermission(req.adminAccess, 'analytics.view');

    const recentSectionUpdates = (allSectionUpdates || []).filter((ev) => {
      if (isSuperOrAuditor) return true;
      const reqPerms = Array.isArray(ev?.requiredPermissions) ? ev.requiredPermissions : [];
      if (reqPerms.length === 0) return true;
      return reqPerms.some((p) => hasPermission(req.adminAccess, p));
    });

    return res.json({
      success: true,
      newApplicationsCount,
      newUsersCount,
      recentAppUpdates,
      recentSectionUpdates,
      mySeenState,
    });
  } catch (err) {
    console.error('unseen-summary error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load unseen summary' });
  }
});

/**
 * Persist per-admin seen state for ONLY the signed-in admin (never affects other admins).
 */
router.post('/mark-seen', protect, requireAdmin, async (req, res) => {
  try {
    const myEmail = String(req.adminAccess?.email || '').trim().toLowerCase();
    if (!myEmail) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    const { type = '', keys = [], ts } = req.body || {};
    const parsedTs = Number.isFinite(Number(ts)) ? Number(ts) : Date.now();
    const safeIso = new Date(parsedTs).toISOString();
    const cleanField = (k) => String(k || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);

    const setPatch = {};
    if (type === 'apps') {
      setPatch['seenActivity.appsSince'] = safeIso;
    } else if (type === 'users') {
      setPatch['seenActivity.usersSince'] = safeIso;
    } else if (type === 'section' && Array.isArray(keys)) {
      for (const k of keys.slice(0, 10)) {
        const ck = cleanField(k);
        if (ck) setPatch[`seenActivity.sectionUpdates.${ck}`] = parsedTs;
      }
    } else if (type === 'app' && Array.isArray(keys)) {
      for (const k of keys.slice(0, 10)) {
        const ck = cleanField(k);
        if (ck) setPatch[`seenActivity.appUpdates.${ck}`] = parsedTs;
      }
    }

    if (Object.keys(setPatch).length > 0) {
      await Admin.updateOne({ email: myEmail }, { $set: setPatch }).catch(() => {});
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('mark-seen error:', err);
    return res.status(500).json({ success: false, message: 'Failed to mark seen' });
  }
});

/**
 * Presence heartbeat ("Online Admins" + "Who is viewing this Application")
 */
router.post('/presence', protect, requireAdmin, async (req, res) => {
  try {
    const { section = '', appId = '' } = req.body || {};
    await upsertAdminPresence({
      email: req.adminAccess.email,
      name: req.adminAccess.name,
      adminRole: req.adminAccess.adminRole,
      section,
      appId,
    });

    const [onlineAdmins, appViewers] = await Promise.all([
      getOnlineAdmins(),
      appId ? getAppViewers(appId, req.adminAccess.email) : Promise.resolve([]),
    ]);

    return res.json({ success: true, onlineAdmins, appViewers });
  } catch (err) {
    console.error('collab presence error:', err);
    return res.json({ success: true, onlineAdmins: [], appViewers: [] });
  }
});

router.delete('/presence/app/:appId', protect, requireAdmin, async (req, res) => {
  await clearAppPresence({ email: req.adminAccess?.email, appId: req.params.appId });
  return res.json({ success: true });
});

module.exports = router;
