const { createClient } = require('redis');
const logger = require('../utils/logger');

const getRedisUrl = () =>
  (process.env.REDIS_URL || '')
    .trim()
    .replace(/^redis-cli\s+-u\s+/i, '')
    .trim();

let client = null;
let isConnected = false;
let hasLoggedUnavailable = false;

/**
 * Initialize Redis client if REDIS_URL is configured.
 * Never throws or blocks server startup if Redis is unreachable.
 */
const initRedis = async () => {
  const redisUrl = getRedisUrl();
  if (!redisUrl) {
    if (!hasLoggedUnavailable) {
      hasLoggedUnavailable = true;
      logger.warn('REDIS_URL not set — running with in-memory L1 cache only');
    }
    return null;
  }

  if (client) return client;

  const isTls = redisUrl.startsWith('rediss://');

  client = createClient({
    url: redisUrl,
    socket: {
      connectTimeout: 3000,
      ...(isTls ? { tls: true, rejectUnauthorized: false } : {}),
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          return new Error('Redis max reconnect attempts reached');
        }
        return Math.min(retries * 200, 3000);
      },
    },
  });

  client.on('ready', () => {
    isConnected = true;
    hasLoggedUnavailable = false;
    logger.info('Redis connected and ready');
  });

  client.on('end', () => {
    isConnected = false;
  });

  client.on('error', (err) => {
    isConnected = false;
    if (!hasLoggedUnavailable) {
      hasLoggedUnavailable = true;
      logger.warn(`Redis error (falling back to L1/DB): ${err.message}`);
    }
  });

  try {
    await client.connect();
  } catch (err) {
    isConnected = false;
    logger.warn(`Redis initial connect failed (falling back to L1/DB): ${err.message}`);
  }

  return client;
};

const getRedisClient = () => (client && isConnected && client.isReady ? client : null);

const getRedisStatus = () => {
  if (!getRedisUrl()) return 'disabled';
  return isConnected && client && client.isReady ? 'connected' : 'disconnected';
};

const closeRedis = async () => {
  if (client && client.isOpen) {
    try {
      await client.quit();
    } catch {
      // Ignore quit errors on shutdown
    }
  }
};

module.exports = {
  initRedis,
  getRedisClient,
  getRedisStatus,
  closeRedis,
};
