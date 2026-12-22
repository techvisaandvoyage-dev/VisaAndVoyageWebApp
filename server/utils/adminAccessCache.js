const { getRedisClient } = require('../config/redis');
const Admin = require('../models/Admin');
const { isEmailAuthorized } = require('./adminOtpService');
const { invalidateCache } = require('../middleware/cache');

const L1_TTL_MS = 15 * 1000;
const REDIS_TTL_SECONDS = 120;
const KEY_PREFIX = 'admin:access:';

const l1AccessMap = new Map();

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const getAccessKey = (email) => `${KEY_PREFIX}${normalizeEmail(email)}`;

/**
 * Fast L1 -> L2 Redis -> MongoDB lookup for admin authorization & RBAC state.
 * Fail-safe: any Redis failure seamlessly falls back to MongoDB.
 */
const getCachedAdminAccessState = async (email) => {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    return { authorized: false, adminDoc: null, cacheLayer: 'none' };
  }

  const key = getAccessKey(cleanEmail);
  const now = Date.now();

  // 1. L1 Map (< 1ms)
  const l1 = l1AccessMap.get(key);
  if (l1 && now < l1.expiresAt) {
    return { ...l1.value, cacheLayer: 'HIT-L1' };
  }

  // 2. L2 Redis (~50ms)
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        l1AccessMap.set(key, { value: parsed, expiresAt: now + L1_TTL_MS });
        return { ...parsed, cacheLayer: 'HIT-REDIS' };
      }
    } catch {
      // Ignore Redis read error and fall back to MongoDB
    }
  }

  // 3. MongoDB Source of Truth
  const authorized = await isEmailAuthorized(cleanEmail);
  let adminDoc = null;
  if (authorized) {
    adminDoc = await Admin.findOne({ email: cleanEmail })
      .select('email name adminRole permissions status')
      .lean();
  }

  const payload = {
    authorized: Boolean(authorized),
    adminDoc: adminDoc
      ? {
          email: adminDoc.email,
          name: adminDoc.name || '',
          adminRole: adminDoc.adminRole,
          permissions: Array.isArray(adminDoc.permissions) ? adminDoc.permissions : undefined,
          status: adminDoc.status || 'active',
        }
      : null,
  };

  l1AccessMap.set(key, { value: payload, expiresAt: now + L1_TTL_MS });
  if (redis) {
    try {
      await redis.setEx(key, REDIS_TTL_SECONDS, JSON.stringify(payload));
    } catch {
      // Best-effort write
    }
  }

  return { ...payload, cacheLayer: 'MISS' };
};

const invalidateAdminAccessCache = async (email) => {
  const cleanEmail = normalizeEmail(email);
  if (cleanEmail) {
    const key = getAccessKey(cleanEmail);
    l1AccessMap.delete(key);
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.del(key);
      } catch {
        // Best-effort invalidation
      }
    }
  }
  await invalidateCache('adminTeam').catch(() => {});
};

const invalidateAllAdminAccessCaches = async () => {
  l1AccessMap.clear();
  const redis = getRedisClient();
  if (redis) {
    try {
      let cursor = '0';
      do {
        const reply = await redis.scan(cursor, {
          MATCH: `${KEY_PREFIX}*`,
          COUNT: 100,
        });
        cursor = String(reply.cursor);
        if (reply.keys && reply.keys.length > 0) {
          await redis.del(reply.keys);
        }
      } while (cursor !== '0');
    } catch {
      // Best-effort invalidation
    }
  }
  await invalidateCache('adminTeam').catch(() => {});
};

module.exports = {
  getCachedAdminAccessState,
  invalidateAdminAccessCache,
  invalidateAllAdminAccessCaches,
};
