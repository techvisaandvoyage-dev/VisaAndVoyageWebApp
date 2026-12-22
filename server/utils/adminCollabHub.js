const crypto = require('crypto');
const AdminAuditLog = require('../models/AdminAuditLog');
const { getRedisClient } = require('../config/redis');
const { invalidateCache } = require('../middleware/cache');
const { getCachedAdminAccessState } = require('./adminAccessCache');
const { hasAnyPermission, resolveAdminAccess } = require('./adminPermissions');

const PUBSUB_CHANNEL = 'visavo:admin:collab:events';
const ONLINE_PREFIX = 'admin:presence:online:';
const APP_VIEW_PREFIX = 'admin:presence:app:';
const RECENT_EVENTS_KEY = 'admin:collab:recent-events';

const ONLINE_TTL_SECONDS = 35;
const APP_VIEW_TTL_SECONDS = 25;

// Local fallbacks (always < 1ms, guarantees zero failure if Redis disconnects)
const sseClients = new Map(); // clientId -> { res, email, name, adminRole, permissions }
const localOnlinePresence = new Map(); // email -> { email, name, adminRole, section, lastSeen, expiresAt }
const localAppViewers = new Map(); // `${appId}:${email}` -> { appId, email, name, adminRole, expiresAt }
const recentEventIds = new Set();
let localRecentEvents = [];

let pubSubSubscriber = null;
let pubSubInitializing = false;

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const rememberEventId = (eventId) => {
  if (!eventId) return false;
  if (recentEventIds.has(eventId)) return true;
  recentEventIds.add(eventId);
  if (recentEventIds.size > 300) {
    const first = recentEventIds.values().next().value;
    if (first) recentEventIds.delete(first);
  }
  return false;
};

const canClientSeeEvent = (clientMeta, event) => {
  if (!event || event.module === 'team') return false;
  const reqPerms = Array.isArray(event?.requiredPermissions) ? event.requiredPermissions : [];
  if (reqPerms.length === 0) return true;
  const access = resolveAdminAccess(
    { email: clientMeta.email, adminRole: clientMeta.adminRole, permissions: clientMeta.permissions },
    clientMeta.email
  );
  return hasAnyPermission(access, reqPerms);
};

const emitSilentPermissionSync = (targetEmail) => {
  const cleanTarget = normalizeEmail(targetEmail);
  if (!cleanTarget) return;
  const payload = `event: permission_sync\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
  for (const [clientId, clientMeta] of sseClients.entries()) {
    if (normalizeEmail(clientMeta.email) !== cleanTarget) continue;
    try {
      clientMeta.res.write(payload);
    } catch {
      sseClients.delete(clientId);
    }
  }
};

const deliverActivitySignalToLocalClients = (signal) => {
  if (!signal) return;
  const sigId = String(signal.signalId || '');
  if (sigId && rememberEventId(sigId)) return;
  const payload = `event: activity_signal\ndata: ${JSON.stringify(signal)}\n\n`;
  for (const [clientId, clientMeta] of sseClients.entries()) {
    try {
      const reqPerms = Array.isArray(signal?.requiredPermissions) ? signal.requiredPermissions : [];
      if (reqPerms.length === 0) {
        clientMeta.res.write(payload);
        continue;
      }
      const access = resolveAdminAccess(
        { email: clientMeta.email, adminRole: clientMeta.adminRole, permissions: clientMeta.permissions },
        clientMeta.email
      );
      if (hasAnyPermission(access, reqPerms)) {
        clientMeta.res.write(payload);
      }
    } catch {
      sseClients.delete(clientId);
    }
  }
};

const deliverToLocalSseClients = (event) => {
  if (!event) return;
  if (event.__sseType === 'activity_signal') {
    deliverActivitySignalToLocalClients(event);
    return;
  }
  const eventId = event._id || event.eventId;
  if (rememberEventId(String(eventId || ''))) return;

  // Keep in-memory recent ring buffer synced
  localRecentEvents = [event, ...localRecentEvents.filter((e) => String(e._id || e.eventId) !== String(eventId))].slice(0, 50);

  const payload = `event: admin_event\ndata: ${JSON.stringify(event)}\n\n`;
  for (const [clientId, clientMeta] of sseClients.entries()) {
    try {
      if (canClientSeeEvent(clientMeta, event)) {
        clientMeta.res.write(payload);
      }
    } catch {
      sseClients.delete(clientId);
    }
  }
};

/**
 * Lazily attach Redis Pub/Sub subscriber for multi-instance / cross-process live updates.
 * Never blocks requests or crashes if Redis is unavailable.
 */
const ensurePubSubSubscriber = async () => {
  if (pubSubSubscriber || pubSubInitializing) return;
  const redis = getRedisClient();
  if (!redis || typeof redis.duplicate !== 'function') return;

  pubSubInitializing = true;
  try {
    const sub = redis.duplicate();
    sub.on('error', () => {});
    await sub.connect();
    await sub.subscribe(PUBSUB_CHANNEL, (message) => {
      try {
        const event = JSON.parse(message);
        deliverToLocalSseClients(event);
      } catch {
        // Ignore malformed message
      }
    });
    pubSubSubscriber = sub;
  } catch {
    pubSubSubscriber = null;
  } finally {
    pubSubInitializing = false;
  }
};

const registerSseClient = (clientMeta) => {
  const clientId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  sseClients.set(clientId, clientMeta);
  ensurePubSubSubscriber().catch(() => {});
  return clientId;
};

const unregisterSseClient = (clientId) => {
  sseClients.delete(clientId);
};

const broadcastPresenceHeartbeat = () => {
  const payload = `event: presence_ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
  for (const [clientId, clientMeta] of sseClients.entries()) {
    try {
      clientMeta.res.write(payload);
    } catch {
      sseClients.delete(clientId);
    }
  }
};

/**
 * Record an admin action to MongoDB Audit Log + cache in Redis + broadcast live via Pub/Sub & SSE.
 * Never throws so mutations never fail because of logging.
 */
const recordAdminAudit = async ({
  req = null,
  actorEmail = '',
  actorName = '',
  actorRole = '',
  module = 'system',
  action = 'admin.updated',
  summary = 'Admin performed an action',
  targetType = '',
  targetId = '',
  severity = 'info',
  requiredPermissions = [],
  invalidateNamespaces = [],
  metadata = {},
  backendOnly = false,
} = {}) => {
  try {
    const isBackendOnly = Boolean(backendOnly || module === 'team');
    const cleanEmail = normalizeEmail(actorEmail || req?.adminAccess?.email || req?.user?.email || 'system@visavo.in');
    const cleanName = String(actorName || req?.adminAccess?.name || req?.user?.name || '').trim();
    const cleanRole = String(actorRole || req?.adminAccess?.adminRole || req?.user?.adminRole || 'super_admin');
    const ipAddress = req
      ? String(req.headers?.['x-forwarded-for'] || req.ip || '').split(',')[0].trim()
      : '';

    let savedDoc = null;
    try {
      savedDoc = await AdminAuditLog.create({
        actorEmail: cleanEmail,
        actorName: cleanName,
        actorRole: cleanRole,
        module,
        action,
        summary,
        targetType,
        targetId: String(targetId || ''),
        severity,
        requiredPermissions,
        invalidateNamespaces,
        metadata,
        ipAddress,
      });
    } catch (dbErr) {
      console.warn('[AdminAuditLog] DB write skipped:', dbErr.message);
    }

    const eventPayload = savedDoc
      ? savedDoc.toObject()
      : {
          _id: `mem-${Date.now()}-${Math.round(Math.random() * 1e5)}`,
          actorEmail: cleanEmail,
          actorName: cleanName,
          actorRole: cleanRole,
          module,
          action,
          summary,
          targetType,
          targetId: String(targetId || ''),
          severity,
          requiredPermissions,
          invalidateNamespaces,
          metadata,
          createdAt: new Date().toISOString(),
        };

    // Role & permission changes are strictly backend-only: never broadcast into UI activity feeds or toasts.
    if (isBackendOnly) {
      invalidateCache('adminAudit').catch(() => {});
      if (module === 'team' && targetId) {
        emitSilentPermissionSync(targetId);
      }
      return eventPayload;
    }

    // Immediate local SSE broadcast (<1ms) before non-blocking cache/Redis fanout
    deliverToLocalSseClients(eventPayload);
    invalidateCache('adminAudit').catch(() => {});

    const redis = getRedisClient();
    if (redis) {
      try {
        const serialized = JSON.stringify(eventPayload);
        await Promise.all([
          redis.lPush(RECENT_EVENTS_KEY, serialized).then(() => redis.lTrim(RECENT_EVENTS_KEY, 0, 49)),
          redis.expire(RECENT_EVENTS_KEY, 3600),
          redis.publish(PUBSUB_CHANNEL, serialized),
        ]);
      } catch {
        // Fallback already delivered locally
      }
    }

    return eventPayload;
  } catch (err) {
    console.warn('[AdminCollabHub] recordAdminAudit error:', err.message);
    return null;
  }
};

const getRecentAuditFeed = async ({ access, limit = 30 } = {}) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  let items = null;

  // 1. Try Redis recent ring buffer (< 50ms)
  const redis = getRedisClient();
  if (redis) {
    try {
      const rawList = await redis.lRange(RECENT_EVENTS_KEY, 0, 49);
      if (Array.isArray(rawList) && rawList.length > 0) {
        items = rawList.map((s) => JSON.parse(s));
      }
    } catch {
      items = null;
    }
  }

  // 2. Fallback to MongoDB & seed Redis
  if (!items) {
    const docs = await AdminAuditLog.find({ module: { $ne: 'team' } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    items = docs;
    if (redis && docs.length > 0) {
      try {
        await redis.del(RECENT_EVENTS_KEY);
        const serialized = docs.map((d) => JSON.stringify(d));
        await redis.rPush(RECENT_EVENTS_KEY, serialized);
        await redis.expire(RECENT_EVENTS_KEY, 3600);
      } catch {
        // Best-effort populate
      }
    }
  }

  const filtered = (items || []).filter((ev) => {
    if (!ev || ev.module === 'team') return false;
    const reqPerms = Array.isArray(ev?.requiredPermissions) ? ev.requiredPermissions : [];
    if (reqPerms.length === 0) return true;
    return hasAnyPermission(access, reqPerms);
  });

  const sliced = filtered.slice(0, safeLimit);
  return enrichEventsWithLiveActorRoles(sliced);
};

/**
 * Always resolve each actor's current live RBAC role & name from AdminAccessCache
 * so audit badges stay 100% consistent with the Team & Role Manager.
 */
const enrichEventsWithLiveActorRoles = async (events = []) => {
  if (!Array.isArray(events) || events.length === 0) return [];
  const emails = Array.from(new Set(events.map((e) => normalizeEmail(e?.actorEmail)).filter(Boolean)));
  const roleMap = new Map();
  await Promise.all(
    emails.map(async (em) => {
      try {
        const state = await getCachedAdminAccessState(em);
        if (state?.authorized) {
          const resolved = resolveAdminAccess(state.adminDoc, em);
          roleMap.set(em, { adminRole: resolved.adminRole, name: resolved.name });
        }
      } catch {
        // Fallback to stored event role
      }
    })
  );

  return events.map((ev) => {
    const em = normalizeEmail(ev?.actorEmail);
    const live = roleMap.get(em);
    if (!live) return ev;
    return {
      ...ev,
      actorRole: live.adminRole || ev.actorRole,
      actorName: live.name || ev.actorName,
    };
  });
};

/**
 * Store online presence & optional active Application ID in Redis (TTL) + L1 Map.
 */
const upsertAdminPresence = async ({ email, name = '', adminRole = 'super_admin', section = '', appId = '' }) => {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) return;
  const now = Date.now();
  const onlinePayload = {
    email: cleanEmail,
    name: String(name || '').trim(),
    adminRole,
    section: String(section || '').trim(),
    appId: String(appId || '').trim(),
    lastSeen: now,
  };

  localOnlinePresence.set(cleanEmail, {
    ...onlinePayload,
    expiresAt: now + ONLINE_TTL_SECONDS * 1000,
  });

  // Remove any stale app view entries by this admin before setting new one
  for (const [k, v] of localAppViewers.entries()) {
    if (v.email === cleanEmail && (!appId || v.appId !== String(appId))) {
      localAppViewers.delete(k);
    }
  }

  if (appId) {
    const cleanAppId = String(appId).trim();
    localAppViewers.set(`${cleanAppId}:${cleanEmail}`, {
      appId: cleanAppId,
      email: cleanEmail,
      name: onlinePayload.name,
      adminRole,
      expiresAt: now + APP_VIEW_TTL_SECONDS * 1000,
    });
  }

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.setEx(`${ONLINE_PREFIX}${cleanEmail}`, ONLINE_TTL_SECONDS, JSON.stringify(onlinePayload));
      if (appId) {
        const cleanAppId = String(appId).trim();
        await redis.setEx(
          `${APP_VIEW_PREFIX}${cleanAppId}:${cleanEmail}`,
          APP_VIEW_TTL_SECONDS,
          JSON.stringify({ appId: cleanAppId, email: cleanEmail, name: onlinePayload.name, adminRole, lastSeen: now })
        );
      }
    } catch {
      // L1 fallback active
    }
  }
};

const clearAppPresence = async ({ email, appId }) => {
  const cleanEmail = normalizeEmail(email);
  const cleanAppId = String(appId || '').trim();
  if (!cleanEmail || !cleanAppId) return;
  localAppViewers.delete(`${cleanAppId}:${cleanEmail}`);
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(`${APP_VIEW_PREFIX}${cleanAppId}:${cleanEmail}`);
    } catch {}
  }
};

const getOnlineAdmins = async () => {
  const redis = getRedisClient();
  if (redis) {
    try {
      const keys = [];
      let cursor = '0';
      do {
        const reply = await redis.scan(cursor, { MATCH: `${ONLINE_PREFIX}*`, COUNT: 100 });
        cursor = String(reply.cursor);
        if (reply.keys?.length) keys.push(...reply.keys);
      } while (cursor !== '0');
      if (keys.length > 0) {
        const vals = await redis.mGet(keys);
        return vals
          .filter(Boolean)
          .map((v) => {
            try { return JSON.parse(v); } catch { return null; }
          })
          .filter(Boolean);
      }
    } catch {
      // Fallback to L1
    }
  }

  const now = Date.now();
  const list = [];
  for (const [k, v] of localOnlinePresence.entries()) {
    if (now > v.expiresAt) {
      localOnlinePresence.delete(k);
    } else {
      list.push(v);
    }
  }
  return list;
};

const getAppViewers = async (appId, excludeEmail = '') => {
  const cleanAppId = String(appId || '').trim();
  const cleanExclude = normalizeEmail(excludeEmail);
  if (!cleanAppId) return [];

  const redis = getRedisClient();
  if (redis) {
    try {
      const keys = [];
      let cursor = '0';
      do {
        const reply = await redis.scan(cursor, { MATCH: `${APP_VIEW_PREFIX}${cleanAppId}:*`, COUNT: 50 });
        cursor = String(reply.cursor);
        if (reply.keys?.length) keys.push(...reply.keys);
      } while (cursor !== '0');
      if (keys.length > 0) {
        const vals = await redis.mGet(keys);
        return vals
          .filter(Boolean)
          .map((v) => {
            try { return JSON.parse(v); } catch { return null; }
          })
          .filter((v) => v && v.email !== cleanExclude);
      }
      return [];
    } catch {
      // Fallback to L1
    }
  }

  const now = Date.now();
  const list = [];
  for (const [k, v] of localAppViewers.entries()) {
    if (now > v.expiresAt) {
      localAppViewers.delete(k);
    } else if (v.appId === cleanAppId && v.email !== cleanExclude) {
      list.push(v);
    }
  }
  return list;
};

const emitCollabActivitySignal = async ({
  kind = 'new_application',
  targetId = '',
  requiredPermissions = [],
  summary = '',
  invalidateNamespaces = [],
} = {}) => {
  try {
    if (Array.isArray(invalidateNamespaces) && invalidateNamespaces.length > 0) {
      await invalidateCache(...invalidateNamespaces).catch(() => {});
    }
    const signal = {
      __sseType: 'activity_signal',
      signalId: `sig-${kind}-${targetId}-${Date.now()}-${Math.round(Math.random() * 1e4)}`,
      kind,
      targetId: String(targetId || ''),
      summary,
      requiredPermissions,
      createdAt: new Date().toISOString(),
    };
    const redis = getRedisClient();
    if (redis) {
      await redis.publish(PUBSUB_CHANNEL, JSON.stringify(signal)).catch(() => {});
    }
    deliverActivitySignalToLocalClients(signal);
  } catch {
    // non-blocking
  }
};

const closeCollabPubSub = async () => {
  if (pubSubSubscriber) {
    try {
      await pubSubSubscriber.quit();
    } catch {
      try {
        pubSubSubscriber.disconnect();
      } catch {}
    }
    pubSubSubscriber = null;
  }
};

module.exports = {
  recordAdminAudit,
  getRecentAuditFeed,
  registerSseClient,
  unregisterSseClient,
  broadcastPresenceHeartbeat,
  upsertAdminPresence,
  clearAppPresence,
  getOnlineAdmins,
  getAppViewers,
  enrichEventsWithLiveActorRoles,
  emitCollabActivitySignal,
  closeCollabPubSub,
};
