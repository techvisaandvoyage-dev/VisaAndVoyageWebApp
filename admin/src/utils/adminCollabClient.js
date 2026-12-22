import { api, ADMIN_TOKEN_KEY } from "../store/authStore";

export const ADMIN_COLLAB_EVENT = "visavo:admin-collab-event";
export const ADMIN_ACTIVITY_SIGNAL_EVENT = "visavo:admin-activity-signal";
export const ADMIN_UNSEEN_SYNC_EVENT = "visavo:admin-unseen-sync";

const normalizeEmailKey = (email) =>
  String(email || "default").trim().toLowerCase() || "default";

const readJsonMap = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeJsonMap = (storageKey, mapObj) => {
  try {
    // Keep map bounded cleanly to latest 300 entries
    const entries = Object.entries(mapObj || {})
      .sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))
      .slice(0, 300);
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota errors
  }
};

const _sessionPrevCutoffByEmail = {};

const getBucketForEmail = (email) => {
  const norm = normalizeEmailKey(email);
  if (!_sessionPrevCutoffByEmail[norm]) {
    _sessionPrevCutoffByEmail[norm] = { apps: null, users: null };
  }
  return _sessionPrevCutoffByEmail[norm];
};

const syncServerSeen = (type, keys = [], ts = Date.now()) => {
  try {
    api.post("/admin/collab/mark-seen", { type, keys, ts }).catch(() => {});
  } catch {
    // non-blocking
  }
};

let _liveUnseenState = {
  newApplicationsCount: 0,
  newUsersCount: 0,
  recentAppUpdates: [],
  recentSectionUpdates: [],
  appsSessionCutoff: null,
  usersSessionCutoff: null,
  version: 0,
};

export const getLiveUnseenState = () => _liveUnseenState;

export const setLiveUnseenState = (patch = {}) => {
  _liveUnseenState = {
    ..._liveUnseenState,
    ...patch,
    version: (_liveUnseenState.version || 0) + 1,
  };
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(ADMIN_UNSEEN_SYNC_EVENT, { detail: _liveUnseenState })
    );
  }
};

export const getSeenSince = (kind, email) => {
  const norm = normalizeEmailKey(email);
  const key = `visavo_seen_${kind}_ts_${norm}`;
  const bucket = getBucketForEmail(norm);
  try {
    let stored = localStorage.getItem(key);
    if (!stored) {
      stored = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      localStorage.setItem(key, stored);
    }
    if (!bucket[kind]) {
      bucket[kind] = stored;
    }
    return stored;
  } catch {
    const fb = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    if (!bucket[kind]) bucket[kind] = fb;
    return fb;
  }
};

export const getSessionCutoff = (kind, email) => {
  const norm = normalizeEmailKey(email);
  const bucket = getBucketForEmail(norm);
  if (!bucket[kind]) {
    getSeenSince(kind, norm);
  }
  return bucket[kind];
};

export const markSectionSeen = (kind, email) => {
  const norm = normalizeEmailKey(email);
  getSeenSince(kind, norm);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  try {
    localStorage.setItem(`visavo_seen_${kind}_ts_${norm}`, nowIso);
  } catch {}
  syncServerSeen(kind === "users" ? "users" : "apps", [], now);
  return nowIso;
};

export const mergeServerSeenState = (email, serverSeen) => {
  if (!email || !serverSeen || typeof serverSeen !== "object") return;
  const norm = normalizeEmailKey(email);
  try {
    if (serverSeen.appsSince) {
      const sMs = new Date(serverSeen.appsSince).getTime();
      const lIso = localStorage.getItem(`visavo_seen_apps_ts_${norm}`);
      const lMs = lIso ? new Date(lIso).getTime() : 0;
      if (Number.isFinite(sMs) && sMs > lMs) {
        localStorage.setItem(`visavo_seen_apps_ts_${norm}`, new Date(sMs).toISOString());
      }
    }
    if (serverSeen.usersSince) {
      const sMs = new Date(serverSeen.usersSince).getTime();
      const lIso = localStorage.getItem(`visavo_seen_users_ts_${norm}`);
      const lMs = lIso ? new Date(lIso).getTime() : 0;
      if (Number.isFinite(sMs) && sMs > lMs) {
        localStorage.setItem(`visavo_seen_users_ts_${norm}`, new Date(sMs).toISOString());
      }
    }
    if (serverSeen.appUpdates && typeof serverSeen.appUpdates === "object") {
      const cur = getSeenAppUpdatesMap(norm);
      let changed = false;
      for (const [k, v] of Object.entries(serverSeen.appUpdates)) {
        const ts = Number(v || 0);
        if (ts > Number(cur[k] || 0)) {
          cur[k] = ts;
          changed = true;
        }
      }
      if (changed) writeJsonMap(`visavo_seen_app_updates_${norm}`, cur);
    }
    if (serverSeen.sectionUpdates && typeof serverSeen.sectionUpdates === "object") {
      const cur = getSeenSectionUpdatesMap(norm);
      let changed = false;
      for (const [k, v] of Object.entries(serverSeen.sectionUpdates)) {
        const ts = Number(v || 0);
        if (ts > Number(cur[k] || 0)) {
          cur[k] = ts;
          changed = true;
        }
      }
      if (changed) writeJsonMap(`visavo_seen_section_updates_${norm}`, cur);
    }
  } catch {
    // non-blocking
  }
};

export const getSeenAppUpdatesMap = (email) =>
  readJsonMap(`visavo_seen_app_updates_${normalizeEmailKey(email)}`);

export const getSeenNewAppsMap = (email) =>
  readJsonMap(`visavo_seen_new_app_ids_${normalizeEmailKey(email)}`);

export const markAppUpdateRead = (email, appOrId) => {
  const norm = normalizeEmailKey(email);
  const updatesKey = `visavo_seen_app_updates_${norm}`;
  const newAppsKey = `visavo_seen_new_app_ids_${norm}`;
  const now = Date.now();
  const ids =
    typeof appOrId === "object" && appOrId
      ? [appOrId._id, appOrId.id, appOrId.applicationId].filter(Boolean).map(String)
      : appOrId
      ? [String(appOrId)]
      : [];

  if (ids.length === 0) return;

  const updatesMap = readJsonMap(updatesKey);
  const newAppsMap = readJsonMap(newAppsKey);
  for (const id of ids) {
    updatesMap[id] = now;
    newAppsMap[id] = now;
  }
  writeJsonMap(updatesKey, updatesMap);
  writeJsonMap(newAppsKey, newAppsMap);
  syncServerSeen("app", ids, now);
  setLiveUnseenState({});
};

export const findUnreadPeerAppUpdate = (email, app, recentUpdates = []) => {
  if (!app || !Array.isArray(recentUpdates) || recentUpdates.length === 0) return null;
  const me = String(email || "").trim().toLowerCase();
  const candidateIds = new Set(
    [app._id, app.id, app.applicationId].filter(Boolean).map((v) => String(v).trim())
  );
  if (candidateIds.size === 0) return null;

  const seenMap = getSeenAppUpdatesMap(email);
  let lastSeenMs = 0;
  for (const id of candidateIds) {
    lastSeenMs = Math.max(lastSeenMs, Number(seenMap[id] || 0));
  }

  for (const ev of recentUpdates) {
    const tId = String(ev?.targetId || "").trim();
    if (!tId || !candidateIds.has(tId)) continue;
    const actor = String(ev?.actorEmail || "").trim().toLowerCase();
    if (me && actor && actor === me) continue;
    const evTs = new Date(ev?.createdAt || 0).getTime();
    if (Number.isFinite(evTs) && evTs > lastSeenMs) {
      return ev;
    }
  }
  return null;
};

export const isAppNewlyCreated = (email, app, cutoffIso) => {
  if (!app?.createdAt || !cutoffIso) return false;
  const createdTs = new Date(app.createdAt).getTime();
  const cutoffTs = new Date(cutoffIso).getTime();
  if (!Number.isFinite(createdTs) || !Number.isFinite(cutoffTs)) return false;
  if (createdTs <= cutoffTs) return false;

  const seenNewMap = getSeenNewAppsMap(email);
  const candidateIds = [app._id, app.id, app.applicationId].filter(Boolean).map(String);
  for (const id of candidateIds) {
    if (seenNewMap[id]) return false;
  }
  return true;
};

export const isUserNewlyRegistered = (user, cutoffIso) => {
  if (!user?.createdAt || !cutoffIso) return false;
  const createdTs = new Date(user.createdAt).getTime();
  const cutoffTs = new Date(cutoffIso).getTime();
  return Number.isFinite(createdTs) && Number.isFinite(cutoffTs) && createdTs > cutoffTs;
};

export const getSeenSectionUpdatesMap = (email) =>
  readJsonMap(`visavo_seen_section_updates_${normalizeEmailKey(email)}`);

export const markSectionUpdatesRead = (email, sectionKey) => {
  const cleanKey = String(sectionKey || "").trim();
  if (!cleanKey) return;
  const now = Date.now();
  const storageKey = `visavo_seen_section_updates_${normalizeEmailKey(email)}`;
  const map = readJsonMap(storageKey);
  map[cleanKey] = now;
  writeJsonMap(storageKey, map);
  syncServerSeen("section", [cleanKey], now);
  setLiveUnseenState({});
};

export const findUnreadPeerSectionUpdate = (email, sectionKey, recentSectionUpdates = []) => {
  const cleanKey = String(sectionKey || "").trim();
  if (!cleanKey || !Array.isArray(recentSectionUpdates) || recentSectionUpdates.length === 0) return null;
  const me = String(email || "").trim().toLowerCase();
  const seenMap = getSeenSectionUpdatesMap(email);
  const lastSeenMs = Number(seenMap[cleanKey] || 0);

  for (const ev of recentSectionUpdates) {
    const evKey = String(ev?.metadata?.sectionKey || "").trim();
    if (!evKey || evKey !== cleanKey) continue;
    const actor = String(ev?.actorEmail || "").trim().toLowerCase();
    if (me && actor && actor === me) continue;
    const evTs = new Date(ev?.createdAt || 0).getTime();
    if (Number.isFinite(evTs) && evTs > lastSeenMs) {
      return ev;
    }
  }
  return null;
};

export const inferSectionKeyFromEvent = (ev) => {
  if (!ev) return "";
  const rawKey = String(ev?.metadata?.sectionKey || "").trim();
  const hay = `${rawKey} ${ev?.summary || ""} ${ev?.metadata?.sectionLabel || ""}`.toLowerCase();

  if (rawKey && rawKey !== "adminSettings" && rawKey !== "system") {
    return rawKey;
  }
  if (/whybooknow|why book now/.test(hay)) return "why-book-now";
  if (/howitworks|how it works/.test(hay)) return "how-it-works";
  if (/includeditems|what's included|whats included/.test(hay)) return "whats-included";
  if (/destinationfaqs|faq/.test(hay)) return "faqs";
  if (/visarequirements|documents required/.test(hay)) return "documents";
  if (/destinationvisainfo|destinationsectionheadings|visa info/.test(hay)) return "info-section";
  if (/site-logo|navbar logo|header branding/.test(hay)) return "site-logo";
  if (/searchbar|herosearchplaceholder|navbarsearchplaceholder/.test(hay)) return "searchbar";
  if (/landingherohighlights|landing highlights/.test(hay)) return "landing-highlights";
  if (/popularcountries|hero filter/.test(hay)) return "filter";
  if (/startapplicationpagecopy|enablegdrive|enablefile/.test(hay)) return "upload-methods";
  if (/paymentsummarypageconfig|coupon/.test(hay)) return "payment-summary-coupons";
  if (/razorpay|gst/.test(hay)) return "payments-razorpay";
  if (/theme/.test(hay)) return "theme-settings";
  if (/seo/.test(hay)) return "seo-manager";
  if (/maintenance/.test(hay)) return "maintenance-mode";
  if (/backup/.test(hay)) return "database-backup";
  if (/profile/.test(hay)) return "profile-manager";
  if (/dashboard/.test(hay)) return "dashboard-manager";
  if (/customerchat|chat widget|whatsapp/.test(hay)) return "customer-support";
  if (/footercopyright/.test(hay)) return "footer-legal";
  if (/footer/.test(hay)) return "footer-description";
  if (/static page|staticpage/.test(hay)) return "static-pages";
  if (/blog/.test(hay)) return "blog-manager";
  if (/testimonial/.test(hay)) return "testimonials";
  if (/auth|otp|login|signup/.test(hay)) return "register-page";
  return rawKey === "adminSettings" ? "theme-settings" : rawKey;
};

export const findControlBreadcrumb = (controlGroups = [], targetSectionKey = "") => {
  const cleanKey = String(targetSectionKey || "").trim();
  if (!cleanKey || !Array.isArray(controlGroups)) return [];

  const searchNodes = (nodes = [], trail = []) => {
    for (const node of nodes) {
      const nextTrail = [...trail, node.label];
      if (node.key === cleanKey) return nextTrail;
      if (Array.isArray(node.children) && node.children.length > 0) {
        const found = searchNodes(node.children, nextTrail);
        if (found) return found;
      }
      if (Array.isArray(node.subTabs) && node.subTabs.length > 0) {
        const found = searchNodes(node.subTabs, nextTrail);
        if (found) return found;
      }
    }
    return null;
  };

  for (const group of controlGroups) {
    const found = searchNodes(group.sections || [], [group.label]);
    if (found) return found;
  }
  return [];
};

export const resolveEventNavigation = (ev, controlGroups = []) => {
  if (!ev) return { kind: "none" };
  if (ev.targetType === "Application" && ev.targetId) {
    return {
      kind: "app",
      appId: String(ev.targetId),
      sectionKey: "applications",
      breadcrumb: ["Activity Center", "Applications", `#${ev.targetId}`],
    };
  }
  const sectionKey = inferSectionKeyFromEvent(ev);
  if (!sectionKey) return { kind: "none" };
  const breadcrumb = findControlBreadcrumb(controlGroups, sectionKey);
  return {
    kind: "section",
    sectionKey,
    breadcrumb:
      breadcrumb.length > 0
        ? breadcrumb
        : ev?.metadata?.sectionLabel
        ? String(ev.metadata.sectionLabel).split("→").map((s) => s.trim()).filter(Boolean)
        : [sectionKey],
  };
};

export const countUnreadSectionKeysInNode = (email, nodeOrSections, recentSectionUpdates = []) => {
  if (!nodeOrSections || !Array.isArray(recentSectionUpdates) || recentSectionUpdates.length === 0) {
    return 0;
  }
  const collectLeafKeys = (item) => {
    if (!item) return [];
    if (Array.isArray(item)) return item.flatMap(collectLeafKeys);
    if (Array.isArray(item.children) && item.children.length > 0) return collectLeafKeys(item.children);
    if (Array.isArray(item.sections) && item.sections.length > 0) return collectLeafKeys(item.sections);
    if (Array.isArray(item.subTabs) && item.subTabs.length > 0) return collectLeafKeys(item.subTabs);
    return item.key ? [item.key] : [];
  };
  const keys = Array.from(new Set(collectLeafKeys(nodeOrSections)));
  let count = 0;
  for (const key of keys) {
    if (findUnreadPeerSectionUpdate(email, key, recentSectionUpdates)) {
      count += 1;
    }
  }
  return count;
};

export const buildCollabStreamUrl = () => {
  const token =
    typeof window !== "undefined" ? localStorage.getItem(ADMIN_TOKEN_KEY) : "";
  if (!token) return null;
  const baseUrl = String(api.defaults.baseURL || "/api").replace(/\/+$/, "");
  return `${baseUrl}/admin/collab/stream?token=${encodeURIComponent(token)}`;
};

export const emitCollabEvent = (eventPayload) => {
  if (typeof window === "undefined" || !eventPayload) return;
  window.dispatchEvent(
    new CustomEvent(ADMIN_COLLAB_EVENT, { detail: eventPayload })
  );
};

export const emitActivitySignal = (signalPayload) => {
  if (typeof window === "undefined" || !signalPayload) return;
  window.dispatchEvent(
    new CustomEvent(ADMIN_ACTIVITY_SIGNAL_EVENT, { detail: signalPayload })
  );
};
