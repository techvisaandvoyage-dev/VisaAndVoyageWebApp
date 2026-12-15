const { getRedisClient } = require('../config/redis');

/**
 * Two-tier cache:
 * - L1: In-process Map (< 1ms lookup, short TTL, bounded size)
 * - L2: Redis (shared & persistent across restarts, longer TTL)
 *
 * Keeps all cached API responses well under 200ms even on external Cloud Redis.
 */
const L1_MAX_ENTRIES = 500;
const l1Store = new Map();

const setL1 = (key, payload, ttlSeconds) => {
  if (l1Store.size >= L1_MAX_ENTRIES) {
    const oldestKey = l1Store.keys().next().value;
    if (oldestKey !== undefined) l1Store.delete(oldestKey);
  }
  l1Store.set(key, {
    payload,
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
  return entry.payload;
};

const deleteByPrefixL1 = (prefixes) => {
  for (const key of l1Store.keys()) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) {
      l1Store.delete(key);
    }
  }
};

const buildCacheKey = (req, namespace) => {
  const url = req.originalUrl || req.url || '/';
  return `cache:${namespace}:${url}`;
};

/**
 * Express middleware to cache JSON GET responses in L1 + Redis.
 * @param {object} options
 * @param {string} options.namespace - Logical key prefix (e.g. 'countries', 'config', 'blog')
 * @param {number} [options.ttl=3600] - Redis TTL in seconds
 * @param {number} [options.l1Ttl=60] - In-memory L1 TTL in seconds
 */
const cacheResponse = ({ namespace, ttl = 3600, l1Ttl = 60 }) => {
  return async (req, res, next) => {
    if (req.method !== 'GET') return next();
    // Skip caching for authenticated admin/user requests if Authorization header is present
    if (req.headers.authorization || req.headers['x-auth-token']) {
      return next();
    }

    const key = buildCacheKey(req, namespace);

    // 1. Check L1 (< 1ms)
    const l1Hit = getL1(key);
    if (l1Hit !== null) {
      res.set('X-Cache', 'HIT-L1');
      return res.json(l1Hit);
    }

    // 2. Check L2 Redis
    const redis = getRedisClient();
    if (redis) {
      try {
        const cached = await redis.get(key);
        if (cached !== null) {
          const parsed = JSON.parse(cached);
          setL1(key, parsed, Math.min(l1Ttl, ttl));
          res.set('X-Cache', 'HIT-REDIS');
          return res.json(parsed);
        }
      } catch {
        // Ignore Redis read error and fall through to DB
      }
    }

    // 3. Cache MISS — intercept res.json to populate L1 + Redis
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && body !== undefined) {
        setL1(key, body, Math.min(l1Ttl, ttl));
        const activeRedis = getRedisClient();
        if (activeRedis) {
          activeRedis
            .setEx(key, ttl, JSON.stringify(body))
            .catch(() => {});
        }
        res.set('X-Cache', 'MISS');
      }
      return originalJson(body);
    };

    return next();
  };
};

/**
 * Invalidate one or more cache namespaces from both L1 and Redis.
 * @param {...string} namespaces
 */
const invalidateCache = async (...namespaces) => {
  const prefixes = namespaces.map((ns) => `cache:${ns}:`);
  deleteByPrefixL1(prefixes);

  const redis = getRedisClient();
  if (!redis) return;

  try {
    for (const prefix of prefixes) {
      let cursor = '0';
      do {
        const reply = await redis.scan(cursor, {
          MATCH: `${prefix}*`,
          COUNT: 100,
        });
        cursor = String(reply.cursor);
        if (reply.keys && reply.keys.length > 0) {
          await redis.del(reply.keys);
        }
      } while (cursor !== '0');
    }
  } catch {
    // Best-effort invalidation
  }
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

module.exports = {
  cacheResponse,
  invalidateCache,
  invalidateOnSuccess,
};
