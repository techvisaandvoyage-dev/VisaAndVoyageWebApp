import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { SERVER_URL } from '../store/authStore';

let pendingVisitorPromise = null;
let lastPageView = { path: null, ts: 0 };

// We use native fetch to ensure it doesn't get blocked by auth interceptors if anonymous
const trackApi = async (endpoint, payload) => {
  try {
    const res = await fetch(`${SERVER_URL}/api/analytics/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if ((endpoint === 'session' || endpoint === 'event') && data?.success && data?.visitorId) {
      localStorage.setItem('visitorId', data.visitorId);
    }
    return data;
  } catch (err) {
    console.error('Tracking Error:', err);
    return null;
  }
};

const getStoredUserId = () => {
  try {
    for (const key of ['visa-voyage-auth', 'auth-storage']) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const u = parsed?.state?.user;
      if (u?._id) return u._id;
      if (u?.id) return u.id;
    }
  } catch {
    // ignore storage errors
  }
  return null;
};

const ensureSessionId = () => {
  let sessionId = sessionStorage.getItem('sessionId');
  if (!sessionId) {
    sessionId = `SES${Date.now()}${Math.floor(Math.random() * 1000)}`;
    sessionStorage.setItem('sessionId', sessionId);
  }
  return sessionId;
};

const getBrowser = () => {
  const ua = navigator.userAgent;
  if (ua.includes('Chrome')) return 'Chrome';
  if (ua.includes('Firefox')) return 'Firefox';
  if (ua.includes('Safari')) return 'Safari';
  if (ua.includes('Edge')) return 'Edge';
  return 'Unknown';
};

const getOS = () => {
  const ua = navigator.userAgent;
  if (ua.includes('Win')) return 'Windows';
  if (ua.includes('Mac')) return 'MacOS';
  if (ua.includes('Linux')) return 'Linux';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('like Mac')) return 'iOS';
  return 'Unknown';
};

const getDevice = () => {
  return /Mobile|Android|iP(hone|od|ad)/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop';
};

const ensureVisitorId = async () => {
  const existing = localStorage.getItem('visitorId');
  if (existing) return existing;

  if (!pendingVisitorPromise) {
    pendingVisitorPromise = fetch(`${SERVER_URL}/api/analytics/visitor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: getDevice(),
        browser: getBrowser(),
        os: getOS(),
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data?.visitorId) {
          localStorage.setItem('visitorId', data.visitorId);
          return data.visitorId;
        }
        return null;
      })
      .catch((err) => {
        console.error('Failed to initialize visitor', err);
        return null;
      })
      .finally(() => {
        pendingVisitorPromise = null;
      });
  }

  return pendingVisitorPromise;
};

export const identifyVisitor = async (explicitUserId) => {
  const userId = explicitUserId || getStoredUserId();
  if (!userId) return;

  const visitorId = await ensureVisitorId();
  if (!visitorId) return;

  const sessionId = ensureSessionId();
  await trackApi('session', { visitorId, sessionId, userId, touchOnly: true });
};

export const useVisitorTracking = () => {
  const location = useLocation();
  const initialized = useRef(false);

  // Initialize Visitor and Session
  useEffect(() => {
    const startFreshOrSyncSession = async () => {
      const visitorId = await ensureVisitorId();
      if (!visitorId) return;

      const existingSession = sessionStorage.getItem('sessionId');
      const userId = getStoredUserId();

      if (!existingSession) {
        const sessionId = ensureSessionId();
        await trackApi('session', {
          visitorId,
          sessionId,
          ...(userId ? { userId } : {}),
        });
      } else if (userId) {
        // Links temporary guest visitorId back to registered user's canonical visitorId
        await trackApi('session', {
          visitorId,
          sessionId: existingSession,
          userId,
          touchOnly: true,
        });
      }
    };

    let cancelIdle = null;
    if (!initialized.current) {
      initialized.current = true;
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(() => startFreshOrSyncSession(), { timeout: 2200 });
        cancelIdle = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(startFreshOrSyncSession, 1200);
        cancelIdle = () => window.clearTimeout(id);
      }
    }

    // Re-create anonymous guest visitor immediately on logout in SPA
    const handleReset = () => {
      startFreshOrSyncSession();
    };
    window.addEventListener('vv-visitor-reset', handleReset);
    return () => {
      cancelIdle?.();
      window.removeEventListener('vv-visitor-reset', handleReset);
    };
  }, []);

  // Track Page Views (debounced against React StrictMode double-fire)
  useEffect(() => {
    const visitorId = localStorage.getItem('visitorId');
    if (!visitorId) return;

    const now = Date.now();
    if (lastPageView.path === location.pathname && now - lastPageView.ts < 1500) {
      return;
    }
    lastPageView = { path: location.pathname, ts: now };

    const sessionId = ensureSessionId();
    const userId = getStoredUserId();

    trackApi('event', {
      visitorId,
      sessionId,
      eventType: 'page_view',
      page: location.pathname,
      userId,
    });
  }, [location.pathname]);
};

export const trackEvent = (eventType, metadata = {}) => {
  const visitorId = localStorage.getItem('visitorId');
  if (!visitorId) return;
  const sessionId = ensureSessionId();
  const userId = metadata?.userId || getStoredUserId();

  trackApi('event', {
    visitorId,
    sessionId,
    eventType,
    page: window.location.pathname,
    userId,
    ...metadata,
  });
};
