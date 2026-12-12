import { api } from "../store/authStore";

const STORAGE_PREFIX = "vv_cfg_";
const LEGACY_KEYS = {
  "destination-content": "vb-destination-content",
  "upload-settings": "vb-upload-settings",
};

const memoryCache = new Map();
const inFlight = new Map();
const lastFetchedAt = new Map();
const CONFIG_DEDUPE_WINDOW_MS = 15000;
let lastPreloadAt = 0;

const isPlainObject = (v) => Boolean(v && typeof v === "object" && !Array.isArray(v));

const safeReadStorage = (storageKey) => {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return undefined;
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

const safeWriteStorage = (storageKey, value) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    /* ignore quota / privacy errors */
  }
};

export const hasConfigCache = (key) => {
  if (memoryCache.has(key)) return true;
  if (safeReadStorage(`${STORAGE_PREFIX}${key}`) !== undefined) return true;
  const legacy = LEGACY_KEYS[key];
  return Boolean(legacy && safeReadStorage(legacy) !== undefined);
};

export const readConfigCache = (key, fallback = null) => {
  let cached = memoryCache.has(key) ? memoryCache.get(key) : undefined;
  if (cached === undefined) {
    cached = safeReadStorage(`${STORAGE_PREFIX}${key}`);
    if (cached === undefined && LEGACY_KEYS[key]) {
      cached = safeReadStorage(LEGACY_KEYS[key]);
    }
    if (cached !== undefined) {
      memoryCache.set(key, cached);
    }
  }
  if (cached === undefined || cached === null) return fallback;
  if (isPlainObject(fallback) && isPlainObject(cached)) {
    return { ...fallback, ...cached };
  }
  return cached;
};

export const writeConfigCache = (key, value) => {
  if (value === undefined) return;
  memoryCache.set(key, value);
  safeWriteStorage(`${STORAGE_PREFIX}${key}`, value);
  if (LEGACY_KEYS[key]) {
    safeWriteStorage(LEGACY_KEYS[key], value);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("vv-config-updated", { detail: { key, value } })
    );
  }
};

export const subscribeConfigCache = (key, callback) => {
  if (typeof window === "undefined") return () => {};
  const handler = (ev) => {
    if (ev?.detail?.key === key) {
      callback(ev.detail.value);
    }
  };
  window.addEventListener("vv-config-updated", handler);
  return () => window.removeEventListener("vv-config-updated", handler);
};

export const fetchAndCacheConfig = async (key, endpoint, extractFn, force = false) => {
  if (!force && inFlight.has(key)) {
    return inFlight.get(key);
  }
  const fetchedAt = lastFetchedAt.get(key) || 0;
  if (!force && fetchedAt && Date.now() - fetchedAt < CONFIG_DEDUPE_WINDOW_MS && memoryCache.has(key)) {
    return memoryCache.get(key);
  }
  const req = api
    .get(endpoint)
    .then(({ data }) => {
      const extracted = extractFn(data);
      lastFetchedAt.set(key, Date.now());
      if (extracted !== undefined && extracted !== null) {
        writeConfigCache(key, extracted);
      }
      return extracted;
    })
    .catch(() => readConfigCache(key, null))
    .finally(() => {
      if (inFlight.get(key) === req) {
        inFlight.delete(key);
      }
    });
  inFlight.set(key, req);
  return req;
};

export const preloadClientConfigs = ({ force = false, criticalOnly = false } = {}) => {
  const now = Date.now();
  if (!force && !criticalOnly && now - lastPreloadAt < 1800) return;
  if (!criticalOnly) lastPreloadAt = now;

  fetchAndCacheConfig(
    "destination-content",
    "/config/destination-content",
    (d) => (d?.success && d?.config ? d.config : null),
    force
  );
  fetchAndCacheConfig(
    "seo",
    "/config/seo",
    (d) => (d?.success && d?.config ? d.config : null),
    force
  );
  fetchAndCacheConfig(
    "footer-config",
    "/config/footer",
    (d) => (d?.success && d?.config ? d.config : null),
    force
  );

  if (criticalOnly) return;

  fetchAndCacheConfig(
    "profile-copy",
    "/config/profile-copy",
    (d) => (d?.success && d?.copy ? d.copy : null),
    force
  );
  fetchAndCacheConfig(
    "dashboard-copy",
    "/config/dashboard-copy",
    (d) => (d?.success && d?.copy ? d.copy : null),
    force
  );
  fetchAndCacheConfig(
    "upload-settings",
    "/config/upload-settings",
    (d) => (d?.success && d?.config ? d.config : null),
    force
  );
  fetchAndCacheConfig(
    "auth-controls",
    "/auth/otp-config",
    (d) => (d?.authControls ? d.authControls : null),
    force
  );
  fetchAndCacheConfig(
    "customer-chat",
    "/config/customer-chat",
    (d) => (d?.success && d?.config ? d.config : null),
    force
  );
};
