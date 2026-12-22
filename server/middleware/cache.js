const { getRedisClient } = require('../config/redis');

/**
 * Two-tier cache storing pre-serialized JSON strings:
 * - L1: In-process Map (< 1ms lookup, zero JSON.stringify/parse overhead)
 * - L2: Redis (shared & persistent across restarts, zero JSON.parse overhead)
 */
const L1_MAX_ENTRIES = 500;
const l1Store = new Map();

const setL1 = (key, jsonString, ttlSeconds) => {
  if (l1Store.size >= L1_MAX_ENTRIES) {
    const oldestKey = l1Store.keys().next().value;
    if (oldestKey !== undefined) l1Store.delete(oldestKey);
  }
  l1Store.set(key, {
    jsonString,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
};

const getL1 = (key) => {
  const entry = l1Store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    l1Store.delete(key);
    return null;
  }
  return entry.jsonString;
};

const deleteByPrefixL1 = (prefixes) => {
  for (const key of l1Store.keys()) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) {
      l1Store.delete(key);
    }
  }
};

const stripCacheBuster = (rawUrl) => {
  const url = rawUrl || '/';
  const qIndex = url.indexOf('?');
  if (qIndex === -1) return url;
  const base = url.slice(0, qIndex);
  const params = new URLSearchParams(url.slice(qIndex + 1));
  params.delete('_ts');
  params.delete('ts');
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
};

const buildCacheKey = (req, namespace, perUser = false) => {
  const cleanUrl = stripCacheBuster(req.originalUrl || req.url || '/');
  const host = (req.get('host') || 'default').toLowerCase();
  if (perUser && req.user?.id) {
    return `cache:${namespace}:u:${req.user.id}:h:${host}:${cleanUrl}`;
  }
  return `cache:${namespace}:h:${host}:${cleanUrl}`;
};

const sendCachedJson = (res, jsonString, cacheHeader) => {
  res.set('X-Cache', cacheHeader);
  res.set('Content-Type', 'application/json; charset=utf-8');
  return res.send(jsonString);
};

/**
 * Express middleware to cache JSON GET responses in L1 + Redis.
 * @param {object} options
 * @param {string} options.namespace - Logical key prefix (e.g. 'countries', 'config', 'blog')
 * @param {number} [options.ttl=3600] - Redis TTL in seconds
 * @param {number} [options.l1Ttl=60] - In-memory L1 TTL in seconds
 */
const cacheResponse = ({
  namespace,
  ttl = 3600,
  l1Ttl = 60,
  skipIfAuthenticated = false,
  perUser = false,
}) => {
  return async (req, res, next) => {
    if (req.method !== 'GET') return next();
    if (perUser && !req.user?.id) {
      return next();
    }
    if (skipIfAuthenticated && (req.headers.authorization || req.headers['x-auth-token'])) {
      return next();
    }

    const key = buildCacheKey(req, namespace, perUser);

    // 1. Check L1 (< 1ms, pre-serialized JSON)
    const l1Hit = getL1(key);
    if (l1Hit !== null) {
      return sendCachedJson(res, l1Hit, 'HIT-L1');
    }

    // 2. Check L2 Redis (pre-serialized JSON)
    const redis = getRedisClient();
    if (redis) {
      try {
        const cached = await redis.get(key);
        if (cached !== null) {
          setL1(key, cached, Math.min(l1Ttl, ttl));
          return sendCachedJson(res, cached, 'HIT-REDIS');
        }
      } catch {
        // Ignore Redis read error and fall through to DB
      }
    }

    // 3. Cache MISS — intercept res.json to serialize once and populate L1 + Redis
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && body !== undefined) {
        try {
          const jsonString = JSON.stringify(body);
          setL1(key, jsonString, Math.min(l1Ttl, ttl));
          const activeRedis = getRedisClient();
          if (activeRedis) {
            activeRedis.setEx(key, ttl, jsonString).catch(() => {});
          }
          res.set('X-Cache', 'MISS');
          res.set('Content-Type', 'application/json; charset=utf-8');
          return res.send(jsonString);
        } catch {
          // Fallback to original res.json if serialization fails
        }
      }
      return originalJson(body);
    };

    return next();
  };
};

const invalidateByPrefixes = async (prefixes = []) => {
  if (!Array.isArray(prefixes) || prefixes.length === 0) return;
  deleteByPrefixL1(prefixes);

  const redis = getRedisClient();
  if (!redis) return;

  try {
    const matchPattern = prefixes.length === 1 ? `${prefixes[0]}*` : 'cache:*';
    const matchedKeys = [];
    let cursor = '0';
    do {
      const reply = await redis.scan(cursor, {
        MATCH: matchPattern,
        COUNT: 1000,
      });
      cursor = String(reply.cursor);
      if (reply.keys && reply.keys.length > 0) {
        if (prefixes.length === 1) {
          matchedKeys.push(...reply.keys);
        } else {
          for (const k of reply.keys) {
            if (prefixes.some((p) => k.startsWith(p))) {
              matchedKeys.push(k);
            }
          }
        }
      }
    } while (cursor !== '0');

    if (matchedKeys.length > 0) {
      await redis.del(matchedKeys);
    }
  } catch {
    // Best-effort invalidation
  }
};

/**
 * Invalidate one or more cache namespaces from both L1 and Redis.
 * @param {...string} namespaces
 */
const invalidateCache = async (...namespaces) => {
  const prefixes = namespaces.filter(Boolean).map((ns) => `cache:${ns}:`);
  await invalidateByPrefixes(prefixes);
};

const invalidateUserCache = async (userId, ...namespaces) => {
  if (!userId) return;
  const prefixes = namespaces.filter(Boolean).map((ns) => `cache:${ns}:u:${userId}:`);
  await invalidateByPrefixes(prefixes);
};

/**
 * Middleware that invalidates specified cache namespaces after a successful mutation.
 * @param {...string} namespaces
 */
const invalidateOnSuccess = (...namespaces) => {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        invalidateCache(...namespaces);
      }
    });
    next();
  };
};

const invalidateUserOnSuccess = (...namespaces) => {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400 && req.user?.id) {
        invalidateUserCache(req.user.id, ...namespaces);
      }
    });
    next();
  };
};

module.exports = {
  cacheResponse,
  invalidateCache,
  invalidateUserCache,
  invalidateOnSuccess,
  invalidateUserOnSuccess,
};
