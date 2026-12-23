import { lazy } from "react";

const RELOAD_KEY = "vv_vite_reload_at";
const RELOAD_COOLDOWN_MS = 15000;

export const isStaleChunkError = (err) => {
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("dynamically imported module") ||
    msg.includes("failed to fetch dynamically imported module") ||
    msg.includes("importing a module script failed") ||
    msg.includes("chunkloaderror") ||
    msg.includes("loading css chunk") ||
    msg.includes("reading 'default'") ||
    msg.includes("missing a default export")
  );
};

export const triggerStaleAssetReload = () => {
  if (typeof window === "undefined") return false;
  try {
    const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - lastReload < RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    /* ignore storage errors */
  }
  window.location.reload();
  return true;
};

/**
 * Wraps React.lazy so stale deploy chunk errors (or Vite preload-swallowed
 * `undefined` modules) trigger a clean reload instead of crashing with
 * `Cannot read properties of undefined (reading 'default')`.
 */
export const lazyWithRetry = (importer) =>
  lazy(async () => {
    try {
      const mod = await importer();
      if (mod && mod.default) {
        return mod;
      }
      if (triggerStaleAssetReload()) {
        return new Promise(() => {});
      }
      throw new Error("Loaded module is missing a default export.");
    } catch (err) {
      if (isStaleChunkError(err) && triggerStaleAssetReload()) {
        return new Promise(() => {});
      }
      throw err;
    }
  });
