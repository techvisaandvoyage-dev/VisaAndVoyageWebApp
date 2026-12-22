import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Loader2 } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { api, useAuthStore } from "../../store/authStore";
import {
  buildNotificationKey,
  formatNotificationTime,
  mapApplicationNotifications,
  mapBlogNotifications,
  mapSupportNotifications,
  mapTransactionNotifications,
  persistNotificationKeys,
  readNotificationKeys,
  resolveSyntheticRead,
} from "../../utils/notifications";

const NOTIF_CACHE_PREFIX = "vv_notif_cache_";
const NOTIF_DEDUPE_MS = 4000;
const notifInFlight = new Map();
const notifLastFetched = new Map();

const isValidReactComponent = (icon) =>
  typeof icon === "function" || Boolean(icon && typeof icon === "object" && icon.$$typeof);

const resolveNotificationIcon = (icon) => (isValidReactComponent(icon) ? icon : Bell);

const readCachedNotifications = (userId) => {
  if (!userId || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${NOTIF_CACHE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) =>
      item && typeof item === "object" && !isValidReactComponent(item.icon)
        ? { ...item, icon: undefined }
        : item
    );
  } catch {
    return [];
  }
};

const writeCachedNotifications = (userId, items) => {
  if (!userId || typeof window === "undefined") return;
  try {
    const serializable = Array.isArray(items)
      ? items.map(({ icon: _ignoredIcon, ...rest }) => rest)
      : [];
    window.localStorage.setItem(`${NOTIF_CACHE_PREFIX}${userId}`, JSON.stringify(serializable));
    window.dispatchEvent(new CustomEvent("vv-notif-updated", { detail: { userId, items } }));
  } catch {
    /* ignore storage quota errors */
  }
};

const fetchUserNotificationsShared = async (userId, userEmail, force = false) => {
  const key = `${userId}:${userEmail || ""}`;
  const lastAt = notifLastFetched.get(key) || 0;
  if (!force && Date.now() - lastAt < NOTIF_DEDUPE_MS) {
    const cached = readCachedNotifications(userId);
    if (cached.length > 0) return cached;
  }

  if (notifInFlight.has(key)) {
    return notifInFlight.get(key);
  }

  const promise = (async () => {
    const { data } = await api.get("/users/notifications-feed", {
      params: force ? { _ts: Date.now() } : undefined,
    });

    const merged = [
      ...mapBlogNotifications(data?.blogNotifications || []),
      ...mapApplicationNotifications(data?.applications || []),
      ...mapTransactionNotifications(data?.transactions || []),
      ...mapSupportNotifications(data?.conversation || null),
    ]
      .sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      })
      .slice(0, 12);

    notifLastFetched.set(key, Date.now());
    writeCachedNotifications(userId, merged);
    return merged;
  })();

  notifInFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    notifInFlight.delete(key);
  }
};

const NotificationBell = ({ className = "", onOpen }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const buttonRef = useRef(null);
  const dropdownRef = useRef(null);
  const [notifications, setNotifications] = useState(() => readCachedNotifications(user?.id));
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 76, right: 16 });
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [markingNotificationsRead, setMarkingNotificationsRead] = useState(false);
  const [notificationReadKeys, setNotificationReadKeys] = useState(() => readNotificationKeys());

  useEffect(() => {
    if (user?.id) {
      const cached = readCachedNotifications(user.id);
      if (cached.length > 0) {
        setNotifications((prev) => (prev.length > 0 ? prev : cached));
      }
    } else {
      setNotifications([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const handlePointerDown = (event) => {
      if (buttonRef.current?.contains(event.target) || dropdownRef.current?.contains(event.target)) return;
      setNotificationsOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!notificationsOpen) return undefined;

    const updateDropdownPosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;

      const isMobile = window.innerWidth < 768;

      setDropdownPosition({
        top: rect.bottom + 12,
        right: isMobile ? 16 : Math.max(16, window.innerWidth - rect.right),
      });
    };

    const handleWindowScroll = (event) => {
      if (dropdownRef.current?.contains(event.target)) return;
      updateDropdownPosition();
    };

    updateDropdownPosition();
    window.addEventListener("resize", updateDropdownPosition);
    window.addEventListener("scroll", handleWindowScroll, true);

    return () => {
      window.removeEventListener("resize", updateDropdownPosition);
      window.removeEventListener("scroll", handleWindowScroll, true);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    let alive = true;

    const handleSharedUpdate = (ev) => {
      if (alive && ev?.detail?.userId === user?.id && Array.isArray(ev.detail.items)) {
        setNotifications(ev.detail.items);
      }
    };
    window.addEventListener("vv-notif-updated", handleSharedUpdate);

    const loadNotifications = async (force = false) => {
      if (!user?.id) return;
      // Only show spinner if we don't already have cached notifications
      setNotificationsLoading((prev) => (notifications.length === 0 ? true : prev));
      try {
        const merged = await fetchUserNotificationsShared(user.id, user.email, force);
        if (!alive) return;
        setNotifications(merged);
      } catch (error) {
        if (alive) {
          console.error("Failed to load notifications:", error);
        }
      } finally {
        if (alive) setNotificationsLoading(false);
      }
    };

    const handleForceRefresh = () => loadNotifications(true);
    const handleVisibilityRefresh = () => {
      if (document.visibilityState === "visible") {
        loadNotifications(false);
      }
    };

    window.addEventListener("vv-notif-refresh", handleForceRefresh);
    window.addEventListener("focus", handleForceRefresh);
    document.addEventListener("visibilitychange", handleVisibilityRefresh);

    loadNotifications(false);
    return () => {
      alive = false;
      window.removeEventListener("vv-notif-updated", handleSharedUpdate);
      window.removeEventListener("vv-notif-refresh", handleForceRefresh);
      window.removeEventListener("focus", handleForceRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityRefresh);
    };
  }, [user?.id, user?.email]);

  if (!isAuthenticated) return null;

  const resolvedNotifications = notifications.map((item) => ({
    ...item,
    read: resolveSyntheticRead(item, notificationReadKeys),
  }));
  const unreadNotifications = resolvedNotifications.filter((item) => !item.read);

  const handleNotificationClick = async (notification) => {
    try {
      if (!notification.read && notification.source === "blog") {
        await api.patch("/blog/me/notifications/read", { ids: [notification.id] });
      }
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    } finally {
      const nextKeys = new Set(notificationReadKeys);
      nextKeys.add(buildNotificationKey(notification));
      persistNotificationKeys(nextKeys);
      setNotificationReadKeys(nextKeys);
      setNotifications((prev) =>
        prev.map((item) =>
          buildNotificationKey(item) === buildNotificationKey(notification)
            ? { ...item, read: true }
            : item
        )
      );
      setNotificationsOpen(false);
      if (notification?.openSupportChat) {
        window.dispatchEvent(new CustomEvent("open-support-chat"));
      } else if (notification?.route) {
        navigate(notification.route);
      } else if (notification?.blogSlug) {
        navigate(`/blog/${notification.blogSlug}`);
      }
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!unreadNotifications.length) return;
    setMarkingNotificationsRead(true);
    try {
      const blogUnread = unreadNotifications.filter((item) => item.source === "blog");
      if (blogUnread.length) {
        await api.patch("/blog/me/notifications/read", { all: true });
      }

      const nextKeys = new Set(notificationReadKeys);
      unreadNotifications.forEach((item) => nextKeys.add(buildNotificationKey(item)));
      persistNotificationKeys(nextKeys);
      setNotificationReadKeys(nextKeys);
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch (error) {
      console.error("Failed to update notifications:", error);
    } finally {
      setMarkingNotificationsRead(false);
    }
  };

  const notificationListBody = (
    <div
      className="max-h-[min(360px,calc(100vh-140px))] overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-[#dfd2bc]/50 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#607938]/45 hover:[&::-webkit-scrollbar-thumb]:bg-[#607938]/70"
      style={{ scrollbarWidth: "thin", scrollbarColor: "color-mix(in srgb, var(--ac, #607938) 50%, transparent) transparent" }}
    >
      {notificationsLoading ? (
        <div className="flex items-center justify-center px-5 py-8 text-[#607938]">
          <Loader2 size={18} className="animate-spin" />
        </div>
      ) : resolvedNotifications.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--ink,#2D2B22)_10%,transparent)] bg-[var(--surface-bg,#E4D3B7)] text-[var(--mu,#6E6A59)]">
            <Bell size={18} />
          </div>
          <p className="text-sm font-bold text-[var(--ink,#2D2B22)]">No notifications yet</p>
          <p className="mt-1 text-xs text-[var(--mu,#6E6A59)]">
            Replies, application updates, payments, and support messages will show here.
          </p>
        </div>
      ) : (
        resolvedNotifications.map((notification) => {
          const NotificationIcon = resolveNotificationIcon(notification.icon);
          const isUnread = !notification.read;
          return (
            <button
              key={notification.id}
              type="button"
              onClick={() => handleNotificationClick(notification)}
              className={`flex w-full items-start gap-3 border-b border-[color-mix(in_srgb,var(--ink,#2D2B22)_9%,transparent)] last:border-b-0 border-l-[3px] px-4 py-3 text-left transition-colors ${
                isUnread
                  ? "border-l-[var(--ac,#607938)] bg-[color-mix(in_srgb,var(--ac,#607938)_8%,var(--bg,#EEDFC7))] hover:bg-[color-mix(in_srgb,var(--ac,#607938)_13%,var(--bg,#EEDFC7))]"
                  : "border-l-transparent bg-[var(--bg,#EEDFC7)] hover:bg-[color-mix(in_srgb,var(--ink,#2D2B22)_4%,var(--bg,#EEDFC7))]"
              }`}
            >
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                  isUnread
                    ? "border-[color-mix(in_srgb,var(--ac,#607938)_30%,transparent)] bg-[color-mix(in_srgb,var(--ac,#607938)_14%,var(--bg,#EEDFC7))] text-[var(--ac,#607938)]"
                    : "border-[color-mix(in_srgb,var(--ink,#2D2B22)_10%,transparent)] bg-[color-mix(in_srgb,var(--ink,#2D2B22)_5%,var(--bg,#EEDFC7))] text-[var(--mu,#6E6A59)]"
                }`}
              >
                <NotificationIcon size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span
                    className={`notif-item-title truncate text-sm ${
                      isUnread ? "font-bold text-[var(--ink,#2D2B22)]" : "font-medium text-[var(--mu,#6E6A59)]"
                    }`}
                  >
                    {notification.title || "Notification"}
                  </span>
                  {isUnread && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--ac,#607938)]" />}
                </span>
                <span
                  className={`notif-item-body mt-0.5 block text-xs leading-relaxed ${
                    isUnread ? "font-semibold text-[var(--ink,#2D2B22)]" : "font-normal text-[var(--mu,#6E6A59)]"
                  }`}
                >
                  {notification.subtitle || "You have a new update."}
                </span>
                {notification.body && (
                  <span
                    className={`notif-item-body mt-1 block line-clamp-2 text-xs ${
                      isUnread ? "font-medium text-[var(--ink,#2D2B22)] opacity-85" : "text-[var(--mu,#6E6A59)] opacity-80"
                    }`}
                  >
                    {notification.body}
                  </span>
                )}
                <span
                  className={`notif-item-time mt-1.5 block text-[11px] ${
                    isUnread ? "font-bold text-[var(--ac,#607938)]" : "font-medium text-[var(--mu,#6E6A59)] opacity-70"
                  }`}
                >
                  {formatNotificationTime(notification.createdAt)}
                </span>
              </span>
            </button>
          );
        })
      )}
    </div>
  );

  return (
    <div className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setNotificationsOpen((prev) => {
            const next = !prev;
            if (next) {
              if (user?.id) {
                fetchUserNotificationsShared(user.id, user.email, true)
                  .then((merged) => setNotifications(merged))
                  .catch(() => {});
              }
              onOpen?.();
            }
            return next;
          });
        }}
        className="ib relative"
        aria-label="Notifications"
      >
        <Bell size={20} />
        {unreadNotifications.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadNotifications.length}
          </span>
        )}
      </button>

      {notificationsOpen && createPortal(
        <div
          ref={dropdownRef}
          className="notif-dropdown fixed z-[300] w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-[20px] border border-[color-mix(in_srgb,var(--ink,#2D2B22)_14%,transparent)] bg-[var(--bg,#EEDFC7)] text-[var(--ink,#2D2B22)] shadow-[0_22px_54px_rgba(45,43,34,0.24),0_4px_12px_rgba(45,43,34,0.12)]"
          style={{ top: dropdownPosition.top, right: dropdownPosition.right }}
        >
          <div className="flex items-center justify-between border-b border-[color-mix(in_srgb,var(--ink,#2D2B22)_10%,transparent)] bg-[var(--surface-bg,#E4D3B7)] px-5 py-3.5">
            <div>
              <h3 className="notif-panel-heading text-base font-extrabold text-[var(--ink,#2D2B22)]">Notifications</h3>
              <p className="notif-panel-subtitle text-xs font-medium text-[var(--mu,#6E6A59)]">
                {unreadNotifications.length
                  ? `${unreadNotifications.length} unread update${unreadNotifications.length === 1 ? "" : "s"}`
                  : "You are all caught up"}
              </p>
            </div>
            <button
              type="button"
              disabled={!unreadNotifications.length || markingNotificationsRead}
              onClick={handleMarkAllNotificationsRead}
              className="notif-action-btn rounded-lg px-2.5 py-1 text-xs font-bold text-[var(--ac,#607938)] transition-colors hover:bg-[color-mix(in_srgb,var(--ac,#607938)_12%,transparent)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
            >
              Mark all read
            </button>
          </div>
          {notificationListBody}
        </div>,
        document.body
      )}
    </div>
  );
};

export default NotificationBell;
