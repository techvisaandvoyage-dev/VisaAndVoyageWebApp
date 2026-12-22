import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, ChevronDown, LogOut, Shield, Sun, Moon, Bell, Users, History, Radio } from "lucide-react";
import { useAuthStore, api, ADMIN_TOKEN_KEY, getEffectiveSessionExpiresAt } from "../store/authStore";
import { hasAnyAdminPermission, getRoleMeta } from "../utils/adminPermissions";
import {
  buildCollabStreamUrl,
  emitCollabEvent,
  emitActivitySignal,
  getSeenSince,
  getSessionCutoff,
  markSectionSeen,
  mergeServerSeenState,
  setLiveUnseenState,
  findUnreadPeerAppUpdate,
  findUnreadPeerSectionUpdate,
  countUnreadSectionKeysInNode,
  markSectionUpdatesRead,
  resolveEventNavigation,
  inferSectionKeyFromEvent,
  ADMIN_UNSEEN_SYNC_EVENT,
} from "../utils/adminCollabClient";
import { ChangeDiffPills } from "../components/admin/SectionAuditStrip";
import {
  ADMIN_THEME_EVENT,
  getStoredAdminTheme,
  isThemeDark,
  toggleAdminDarkMode,
} from "../utils/adminTheme";

const flattenLeaves = (sections = []) =>
  sections.flatMap((sec) =>
    Array.isArray(sec.children) && sec.children.length > 0
      ? flattenLeaves(sec.children)
      : [sec]
  );

const branchContainsKey = (node, targetKey) => {
  if (!node) return false;
  if (node.key === targetKey) return true;
  if (Array.isArray(node.children)) {
    return node.children.some((child) => branchContainsKey(child, targetKey));
  }
  return false;
};

const AdminLayout = ({
  controlGroups = [],
  activeGroup,
  activeSectionKey,
  activeLeafSectionKey,
  onSelectGroup,
  onSelectSection,
  onOpenApplication,
  children,
}) => {
  const navigate = useNavigate();
  const { user, logout, sessionExpiresAt, syncSessionFromServer } = useAuthStore();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [collabEvents, setCollabEvents] = useState([]);
  const [unreadCollabCount, setUnreadCollabCount] = useState(0);
  const [onlineAdmins, setOnlineAdmins] = useState([]);
  const [liveToastEvent, setLiveToastEvent] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unseenAppsCount, setUnseenAppsCount] = useState(0);
  const [unseenUsersCount, setUnseenUsersCount] = useState(0);
  const [recentAppUpdates, setRecentAppUpdates] = useState([]);
  const [recentSectionUpdates, setRecentSectionUpdates] = useState([]);
  const [seenRevision, setSeenRevision] = useState(0);
  const [collapsedBranches, setCollapsedBranches] = useState({});
  const [isDark, setIsDark] = useState(() => isThemeDark(getStoredAdminTheme()));
  const userMenuRef = useRef(null);
  const notifRef = useRef(null);
  const onlineRef = useRef(null);
  const lastSeenEventTsRef = useRef(Date.now());

  useEffect(() => {
    const syncTheme = (e) => {
      const next = e?.detail || getStoredAdminTheme();
      setIsDark(isThemeDark(next));
    };
    window.addEventListener(ADMIN_THEME_EVENT, syncTheme);
    return () => window.removeEventListener(ADMIN_THEME_EVENT, syncTheme);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (onlineRef.current && !onlineRef.current.contains(e.target)) {
        setOnlineOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Live Multi-Admin Collaboration: Initial Feed + SSE Stream + Presence Heartbeat
  useEffect(() => {
    if (user?.role !== "admin") return;
    let cancelled = false;
    let eventSource = null;
    const currentEmail = String(user?.email || "").trim().toLowerCase();

    const loadInitialFeed = async () => {
      try {
        const { data } = await api.get("/admin/collab/feed?limit=25");
        if (!cancelled && data?.success) {
          if (Array.isArray(data.events)) setCollabEvents(data.events);
          if (Array.isArray(data.onlineAdmins)) setOnlineAdmins(data.onlineAdmins);
        }
      } catch {
        // non-blocking
      }
    };

    const sendPresenceHeartbeat = async () => {
      try {
        const { data } = await api.post("/admin/collab/presence", {
          section: activeSectionKey || activeGroup?.key || "dashboard",
        });
        if (!cancelled && data?.success && Array.isArray(data.onlineAdmins)) {
          setOnlineAdmins(data.onlineAdmins);
        }
      } catch {
        // non-blocking
      }
    };

    const loadUnseenSummary = async () => {
      try {
        const appsSince = getSeenSince("apps", currentEmail);
        const usersSince = getSeenSince("users", currentEmail);
        const appsCutoff = getSessionCutoff("apps", currentEmail);
        const usersCutoff = getSessionCutoff("users", currentEmail);
        const { data } = await api.get("/admin/collab/unseen-summary", {
          params: { appsSince, usersSince },
        });
        if (!cancelled && data?.success) {
          if (data.mySeenState) {
            mergeServerSeenState(currentEmail, data.mySeenState);
          }
          const nextAppsCount = activeSectionKey === "applications" ? 0 : Number(data.newApplicationsCount || 0);
          const nextUsersCount = activeSectionKey === "registered-users" ? 0 : Number(data.newUsersCount || 0);
          const nextUpdates = Array.isArray(data.recentAppUpdates) ? data.recentAppUpdates : [];
          const nextSectionUpdates = Array.isArray(data.recentSectionUpdates) ? data.recentSectionUpdates : [];
          setUnseenAppsCount(nextAppsCount);
          setUnseenUsersCount(nextUsersCount);
          setRecentAppUpdates(nextUpdates);
          setRecentSectionUpdates(nextSectionUpdates);
          setLiveUnseenState({
            newApplicationsCount: nextAppsCount,
            newUsersCount: nextUsersCount,
            recentAppUpdates: nextUpdates,
            recentSectionUpdates: nextSectionUpdates,
            appsSessionCutoff: appsCutoff,
            usersSessionCutoff: usersCutoff,
          });
        }
      } catch {
        // non-blocking
      }
    };

    loadInitialFeed();
    loadUnseenSummary();
    sendPresenceHeartbeat();
    const presenceInterval = setInterval(sendPresenceHeartbeat, 18000);
    const unseenPollInterval = setInterval(loadUnseenSummary, 35000);

    const streamUrl = buildCollabStreamUrl();
    if (streamUrl && typeof EventSource !== "undefined") {
      eventSource = new EventSource(streamUrl);
      eventSource.addEventListener("permission_sync", () => {
        syncSessionFromServer?.();
      });
      eventSource.addEventListener("activity_signal", (msg) => {
        try {
          const sig = JSON.parse(msg.data);
          if (!sig) return;
          emitActivitySignal(sig);
          if (sig.kind === "new_application") {
            if (activeSectionKey !== "applications") {
              setUnseenAppsCount((c) => c + 1);
            } else {
              loadUnseenSummary();
            }
          } else if (sig.kind === "new_user") {
            if (activeSectionKey !== "registered-users") {
              setUnseenUsersCount((c) => c + 1);
            } else {
              loadUnseenSummary();
            }
          }
        } catch {
          // ignore malformed SSE event
        }
      });
      eventSource.addEventListener("admin_event", (msg) => {
        try {
          const ev = JSON.parse(msg.data);
          if (!ev || ev.module === "team") return;
          setCollabEvents((prev) => {
            const exists = prev.some((p) => String(p._id) === String(ev._id));
            if (exists) return prev;
            return [ev, ...prev].slice(0, 30);
          });
          emitCollabEvent(ev);
          const actorEmail = String(ev.actorEmail || "").trim().toLowerCase();
          if ((ev.module === "applications" || ev.module === "refunds") && actorEmail !== currentEmail) {
            setRecentAppUpdates((prev) => {
              const next = [ev, ...prev.filter((p) => String(p._id) !== String(ev._id))].slice(0, 80);
              setLiveUnseenState({ recentAppUpdates: next });
              return next;
            });
          } else if (ev?.metadata?.sectionKey && actorEmail !== currentEmail) {
            setRecentSectionUpdates((prev) => {
              const next = [ev, ...prev.filter((p) => String(p._id) !== String(ev._id))].slice(0, 80);
              setLiveUnseenState({ recentSectionUpdates: next });
              return next;
            });
          }
          if (actorEmail && actorEmail !== currentEmail) {
            setUnreadCollabCount((c) => c + 1);
            setLiveToastEvent(ev);
            setTimeout(() => {
              setLiveToastEvent((cur) => (cur?._id === ev._id ? null : cur));
            }, 5500);
          }
        } catch {
          // ignore malformed SSE event
        }
      });
    }

    const onSyncUnseen = () => setSeenRevision((r) => r + 1);
    window.addEventListener(ADMIN_UNSEEN_SYNC_EVENT, onSyncUnseen);

    return () => {
      cancelled = true;
      clearInterval(presenceInterval);
      clearInterval(unseenPollInterval);
      window.removeEventListener(ADMIN_UNSEEN_SYNC_EVENT, onSyncUnseen);
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [user?.role, user?.email, activeSectionKey, activeGroup?.key]);

  useEffect(() => {
    if (user?.role !== "admin") return;
    const currentEmail = String(user?.email || "").trim().toLowerCase();
    const effectiveKey = activeLeafSectionKey || activeSectionKey;
    if (effectiveKey === "applications") {
      markSectionSeen("apps", currentEmail);
      setUnseenAppsCount(0);
    } else if (effectiveKey === "registered-users") {
      markSectionSeen("users", currentEmail);
      setUnseenUsersCount(0);
    } else if (effectiveKey) {
      markSectionUpdatesRead(currentEmail, effectiveKey);
    }
  }, [activeSectionKey, activeLeafSectionKey, user?.role, user?.email]);

  useEffect(() => {
    if (user?.role !== "admin") return;
    if (!hasAnyAdminPermission(user, ["chat.view", "chat.manage"])) {
      setUnreadCount(0);
      return;
    }
    const fetchUnread = async () => {
      try {
        const { data } = await api.get("/support/conversations/unread-count");
        if (data?.success && typeof data?.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // non-blocking
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 15000);
    return () => clearInterval(interval);
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const unreadUpdatedAppIdsCount = useMemo(() => {
    void seenRevision;
    const me = String(user?.email || "").trim().toLowerCase();
    const seenIds = new Set();
    for (const ev of recentAppUpdates) {
      const tId = String(ev?.targetId || "").trim();
      if (!tId || seenIds.has(tId)) continue;
      const actor = String(ev?.actorEmail || "").trim().toLowerCase();
      if (me && actor && actor === me) continue;
      if (findUnreadPeerAppUpdate(me, { _id: tId, applicationId: tId }, [ev])) {
        seenIds.add(tId);
      }
    }
    return seenIds.size;
  }, [recentAppUpdates, user?.email, seenRevision]);

  const effectiveSectionUpdates = useMemo(() => {
    const combined = [...(recentSectionUpdates || []), ...(collabEvents || [])];
    const seen = new Set();
    const out = [];
    for (const ev of combined) {
      if (!ev || ev.module === "team" || ev.module === "applications" || ev.module === "refunds") continue;
      const inferredKey = inferSectionKeyFromEvent(ev);
      if (!inferredKey) continue;
      const id = String(ev._id || `${ev.createdAt}-${inferredKey}`);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        ...ev,
        metadata: {
          ...(ev.metadata || {}),
          sectionKey: inferredKey,
        },
      });
    }
    return out;
  }, [recentSectionUpdates, collabEvents]);

  useEffect(() => {
    setLiveUnseenState({ recentSectionUpdates: effectiveSectionUpdates });
  }, [effectiveSectionUpdates]);

  const roleMeta = useMemo(() => getRoleMeta(user?.adminRole), [user?.adminRole]);

  const userInitial = useMemo(() => {
    const src = String(user?.name || user?.email || "A").trim();
    return src ? src.charAt(0).toUpperCase() : "A";
  }, [user]);

  const sessionRemainingLabel = useMemo(() => {
    if (!userMenuOpen) return "";
    const token = typeof window !== "undefined" ? localStorage.getItem(ADMIN_TOKEN_KEY) : null;
    const effectiveExpiry = getEffectiveSessionExpiresAt(sessionExpiresAt, token);
    if (!effectiveExpiry) return "24h session limit active";
    const diffMs = Math.max(0, effectiveExpiry - Date.now());
    const totalMins = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `Session expires in ${hours}h ${mins}m`;
  }, [userMenuOpen, sessionExpiresAt]);

  const mobileLeaves = useMemo(
    () => (activeGroup ? flattenLeaves(activeGroup.sections) : []),
    [activeGroup]
  );

  const toggleBranch = (key) => {
    setCollapsedBranches((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderSidebarNodes = (nodes = [], depth = 0) =>
    nodes.map((node) => {
      const currentEmail = String(user?.email || "").trim().toLowerCase();
      void seenRevision;
      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
      if (hasChildren) {
        const containsActive = branchContainsKey(node, activeSectionKey);
        const isNested = depth > 0;
        const isCollapsed = isNested
          ? collapsedBranches[node.key] ?? !containsActive
          : Boolean(collapsedBranches[node.key]);
        const branchUnreadCount = countUnreadSectionKeysInNode(
          currentEmail,
          node,
          effectiveSectionUpdates
        );

        return (
          <div key={node.key} className={depth === 0 ? "mt-3.5 first:mt-0" : "mt-1.5 pl-2"}>
            <button
              type="button"
              onClick={() => toggleBranch(node.key)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748b] hover:text-[#0b1220] transition-colors text-left"
            >
              <span className="truncate flex items-center gap-1.5">
                <span className="truncate">{node.label}</span>
                {branchUnreadCount > 0 && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse flex-shrink-0"
                    title={`${branchUnreadCount} updated page${branchUnreadCount === 1 ? "" : "s"}`}
                  />
                )}
              </span>
              <ChevronDown
                size={13}
                className={`flex-shrink-0 transition-transform duration-150 ${
                  isCollapsed ? "-rotate-90" : "rotate-0"
                }`}
              />
            </button>
            {!isCollapsed && (
              <div className="mt-0.5 space-y-0.5">
                {renderSidebarNodes(node.children, depth + 1)}
              </div>
            )}
          </div>
        );
      }

      const isActive = activeSectionKey === node.key;
      const NodeIcon = node.icon || FileText;
      const appsBadgeCount =
        node.key === "applications" ? unseenAppsCount : 0;
      const usersBadgeCount =
        node.key === "registered-users" ? unseenUsersCount : 0;
      const hasPeerAppUpdatesDot =
        node.key === "applications" && unreadUpdatedAppIdsCount > 0;
      const peerContentUpdate =
        node.key !== "applications" && node.key !== "registered-users"
          ? findUnreadPeerSectionUpdate(currentEmail, node.key, effectiveSectionUpdates) ||
            (countUnreadSectionKeysInNode(currentEmail, node, effectiveSectionUpdates) > 0
              ? { summary: "Content updated by team" }
              : null)
          : null;

      return (
        <button
          key={node.key}
          type="button"
          onClick={() => onSelectSection?.(node.key)}
          title={peerContentUpdate ? `${peerContentUpdate.summary}` : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-semibold transition-all border text-left mb-0.5 ${
            isActive
              ? "bg-[#eff4ff] text-[#2563eb] border-[#cfe0ff]"
              : "border-transparent text-[#475569] hover:bg-[#f8fafc] hover:text-[#0b1220]"
          }`}
        >
          <NodeIcon size={16} className="flex-shrink-0" />
          <span className="truncate flex-1">{node.label}</span>
          {appsBadgeCount > 0 && (
            <span
              title={`${appsBadgeCount} new application${appsBadgeCount === 1 ? "" : "s"}`}
              className="inline-flex h-5 min-w-[20px] px-1.5 items-center justify-center rounded-full bg-red-500 text-[10.5px] font-bold text-white shadow-sm flex-shrink-0"
            >
              {appsBadgeCount > 99 ? "99+" : appsBadgeCount}
            </span>
          )}
          {appsBadgeCount === 0 && hasPeerAppUpdatesDot && (
            <span
              title={`${unreadUpdatedAppIdsCount} application update${unreadUpdatedAppIdsCount === 1 ? "" : "s"} by team`}
              className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-1.5 py-0.5 text-[10px] font-bold text-red-600 flex-shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              {unreadUpdatedAppIdsCount}
            </span>
          )}
          {usersBadgeCount > 0 && (
            <span
              title={`${usersBadgeCount} new registered user${usersBadgeCount === 1 ? "" : "s"}`}
              className="inline-flex h-5 min-w-[20px] px-1.5 items-center justify-center rounded-full bg-red-500 text-[10.5px] font-bold text-white shadow-sm flex-shrink-0"
            >
              {usersBadgeCount > 99 ? "99+" : usersBadgeCount}
            </span>
          )}
          {peerContentUpdate && !isActive && (
            <span
              title={peerContentUpdate.summary || "Updated by team"}
              className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-white animate-pulse flex-shrink-0"
            />
          )}
        </button>
      );
    });

  return (
    <div className="min-h-screen bg-white text-[#0b1220]">
      {/* ── Sticky Top Header (56px) ───────────────────────────── */}
      <header className="sticky top-0 z-40 h-[56px] bg-white border-b border-[#e9edf3] px-3 sm:px-6 flex items-center gap-3 sm:gap-5">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            if (controlGroups[0]) {
              onSelectGroup?.(controlGroups[0].key);
            }
          }}
          className="flex items-center gap-2.5 font-extrabold text-[16px] tracking-[-0.04em] text-[#0b1220] whitespace-nowrap flex-shrink-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-[9px] bg-[#2563eb] text-white grid place-items-center text-[14px] font-extrabold">
            V
          </span>
          <span>Visa &amp; Voyage</span>
          <span className="hidden sm:inline-block border border-[#cfe0ff] bg-[#eff4ff] text-[#2563eb] text-[10px] px-2 py-0.5 rounded-[7px] font-bold tracking-[0.02em]">
            ADMIN
          </span>
        </button>

        {/* Center Top Navigation Tabs */}
        <nav
          id="top"
          aria-label="Admin Top Navigation"
          className="flex items-center gap-1.5 flex-1 overflow-x-auto scrollbar-hide justify-start md:justify-center"
        >
          {controlGroups.map((group) => {
            void seenRevision;
            const currentEmail = String(user?.email || "").trim().toLowerCase();
            const Icon = group.icon;
            const isActive = activeGroup?.key === group.key;
            const activityTotalBadge =
              group.key === "activity" ? unseenAppsCount + unseenUsersCount : 0;
            const sectionUpdatesBadge =
              group.key !== "activity"
                ? countUnreadSectionKeysInNode(currentEmail, group, effectiveSectionUpdates)
                : 0;
            const badge =
              group.key === "chat" && unreadCount > 0
                ? unreadCount
                : activityTotalBadge > 0
                ? activityTotalBadge
                : sectionUpdatesBadge > 0
                ? sectionUpdatesBadge
                : null;

            return (
              <button
                key={group.key}
                type="button"
                onClick={() => onSelectGroup?.(group.key)}
                className={`relative flex items-center gap-2 px-3 py-2 rounded-[10px] text-[13px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#eff4ff] border-[#cfe0ff] text-[#2563eb]"
                    : "border-transparent text-[#334155] hover:bg-[#f8fafc] hover:text-[#0b1220]"
                }`}
              >
                {Icon && <Icon size={16} className="flex-shrink-0" />}
                <span>{group.label}</span>
                {badge && (
                  <span className="ml-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Online Team + Notification Bell + Dark Mode + User Avatar */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Online Team Pill */}
          <div className="relative" ref={onlineRef}>
            <button
              type="button"
              onClick={() => {
                setOnlineOpen((v) => !v);
                setNotifOpen(false);
                setUserMenuOpen(false);
              }}
              title="Admins currently active on the portal"
              className="hidden md:inline-flex items-center gap-1.5 h-[34px] px-2.5 rounded-full border border-[#e9edf3] bg-[#f8fafc] hover:bg-[#eff4ff] hover:border-[#cfe0ff] text-[11.5px] font-bold text-[#334155] transition-colors cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{Math.max(1, onlineAdmins.length)} Online</span>
            </button>

            {onlineOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#e9edf3] bg-white shadow-xl p-2.5 z-50">
                <div className="px-2 py-1.5 border-b border-[#e9edf3] flex items-center justify-between mb-1.5">
                  <span className="text-[11.5px] font-extrabold text-[#0b1220] flex items-center gap-1.5">
                    <Users size={13} className="text-emerald-600" />
                    Active Admins Now
                  </span>
                  <span className="text-[10.5px] font-bold text-emerald-600">
                    {Math.max(1, onlineAdmins.length)} live
                  </span>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {onlineAdmins.length === 0 ? (
                    <div className="px-2.5 py-2 text-[11.5px] text-[#64748b]">
                      {user?.email || "You"} (Active)
                    </div>
                  ) : (
                    onlineAdmins.map((oa) => (
                      <div
                        key={oa.email}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-[#f8fafc]"
                      >
                        <div className="min-w-0">
                          <p className="text-[12px] font-bold text-[#0b1220] truncate">
                            {oa.name || oa.email}
                          </p>
                          <p className="text-[10.5px] text-[#64748b] truncate">
                            {getRoleMeta(oa.adminRole).shortLabel} · {oa.appId ? "Viewing Application" : oa.section || "Dashboard"}
                          </p>
                        </div>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Live Activity Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setOnlineOpen(false);
                setUserMenuOpen(false);
                setUnreadCollabCount(0);
                lastSeenEventTsRef.current = Date.now();
              }}
              title="Live Team Activity Notifications"
              aria-label="Admin Notifications"
              className="relative w-[34px] h-[34px] rounded-full border border-[#e9edf3] bg-[#f8fafc] hover:bg-[#eff4ff] hover:border-[#cfe0ff] text-[#334155] hover:text-[#2563eb] grid place-items-center transition-colors cursor-pointer"
            >
              <Bell size={15} />
              {unreadCollabCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#2563eb] text-[10px] font-bold text-white shadow-xs">
                  {unreadCollabCount > 9 ? "9+" : unreadCollabCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#e9edf3] bg-white shadow-2xl p-2.5 z-50">
                <div className="px-2.5 py-2 border-b border-[#e9edf3] flex items-center justify-between mb-1">
                  <span className="text-[12.5px] font-extrabold text-[#0b1220] flex items-center gap-1.5">
                    <Radio size={13} className="text-[#2563eb]" />
                    Live Team Activity
                  </span>
                  {hasAnyAdminPermission(user, ["admins.manage", "analytics.view"]) && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectSection?.("audit-logs");
                      }}
                      className="text-[11px] font-bold text-[#2563eb] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <History size={11} />
                      <span>Full Audit Log</span>
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#f1f5f9]">
                  {collabEvents.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-[#64748b]">
                      No recent team activity yet.
                    </div>
                  ) : (
                    collabEvents.slice(0, 15).map((ev) => {
                      const nav = resolveEventNavigation(ev, controlGroups);
                      const isClickable =
                        (nav.kind === "app" && typeof onOpenApplication === "function") ||
                        (nav.kind === "section" && typeof onSelectSection === "function");
                      const currentEmail = String(user?.email || "").trim().toLowerCase();
                      const isPeerUnread =
                        (nav.kind === "app" &&
                          Boolean(
                            findUnreadPeerAppUpdate(
                              currentEmail,
                              { _id: nav.appId, applicationId: nav.appId },
                              [ev]
                            )
                          )) ||
                        (nav.kind === "section" &&
                          Boolean(
                            findUnreadPeerSectionUpdate(currentEmail, nav.sectionKey, [
                              {
                                ...ev,
                                metadata: {
                                  ...(ev.metadata || {}),
                                  sectionKey: inferSectionKeyFromEvent(ev),
                                },
                              },
                            ])
                          ));

                      return (
                        <div
                          key={ev._id || ev.createdAt}
                          onClick={() => {
                            if (nav.kind === "app" && typeof onOpenApplication === "function") {
                              setNotifOpen(false);
                              onOpenApplication(nav.appId);
                            } else if (nav.kind === "section" && typeof onSelectSection === "function") {
                              setNotifOpen(false);
                              onSelectSection(nav.sectionKey);
                            }
                          }}
                          className={`px-2.5 py-2.5 rounded-lg transition-colors ${
                            isPeerUnread ? "bg-rose-50/45 border-l-2 border-l-red-500" : ""
                          } ${isClickable ? "hover:bg-[#f8fafc] cursor-pointer" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[12px] font-bold text-[#0b1220] leading-snug">
                              {ev.summary}
                            </p>
                            {isPeerUnread && (
                              <span
                                className="w-2 h-2 rounded-full bg-red-500 animate-pulse mt-1 shrink-0"
                                title="Unread update"
                              />
                            )}
                          </div>
                          <ChangeDiffPills changes={ev?.metadata?.changes} compact />
                          {Array.isArray(nav.breadcrumb) && nav.breadcrumb.length > 0 && (
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1 min-w-0">
                                {nav.breadcrumb.map((part, idx) => (
                                  <span key={`${part}-${idx}`} className="inline-flex items-center gap-1">
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                                        idx === nav.breadcrumb.length - 1
                                          ? "bg-[#eff4ff] text-[#1d4ed8] border-[#bfdbfe]"
                                          : "bg-[#f8fafc] text-[#475569] border-[#e2e8f0]"
                                      }`}
                                    >
                                      {part}
                                    </span>
                                    {idx < nav.breadcrumb.length - 1 && (
                                      <span className="text-[10px] text-[#94a3b8]">›</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                              {isClickable && (
                                <span className="text-[10.5px] font-bold text-[#2563eb] hover:underline shrink-0">
                                  Open →
                                </span>
                              )}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 mt-1.5 text-[10.5px] text-[#64748b]">
                            <span className="truncate">
                              {ev.actorName || ev.actorEmail} · {getRoleMeta(ev.actorRole).shortLabel}
                            </span>
                            <span className="shrink-0">
                              {ev.createdAt
                                ? new Date(ev.createdAt).toLocaleTimeString("en-IN", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "Now"}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = toggleAdminDarkMode();
              setIsDark(isThemeDark(next));
            }}
            title={isDark ? "Switch to Light Mode" : "Switch to Google Dark Mode"}
            aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className={`inline-flex items-center gap-1.5 h-[34px] px-2.5 sm:px-3 rounded-full border text-[12px] font-bold transition-colors cursor-pointer ${
              isDark
                ? "bg-[#28292c] border-[#3c4043] text-[#e8eaed] hover:bg-[#303134]"
                : "bg-[#f8fafc] border-[#e9edf3] text-[#334155] hover:bg-[#eff4ff] hover:border-[#cfe0ff] hover:text-[#2563eb]"
            }`}
          >
            {isDark ? (
              <Sun size={14} className="text-[#fdd663]" />
            ) : (
              <Moon size={14} className="text-[#475569]" />
            )}
            <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
          </button>

          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="w-[34px] h-[34px] rounded-full bg-[#2563eb] text-white grid place-items-center font-bold text-[13px] hover:bg-[#1d4ed8] transition-colors cursor-pointer"
              title={user?.email || "Admin account"}
              aria-label="Admin account menu"
            >
              {userInitial}
            </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#e9edf3] bg-white shadow-lg p-2 z-50">
              <div className="px-3 py-2 border-b border-[#e9edf3] mb-1">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#0b1220] truncate">
                  <Shield size={13} className="text-[#2563eb] flex-shrink-0" />
                  <span className="truncate">{user?.name || "Admin"}</span>
                </div>
                <p className="text-[11px] text-[#64748b] truncate mt-0.5">
                  {user?.email || "Administrator"}
                </p>
                <div className="mt-1.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleMeta.badgeClass}`}
                  >
                    {roleMeta.shortLabel}
                  </span>
                </div>
                {sessionRemainingLabel && (
                  <p className="text-[10.5px] text-[#94a3b8] truncate mt-1">
                    {sessionRemainingLabel}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12.5px] font-semibold text-red-600 hover:bg-red-50 transition-colors text-left"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
          </div>
        </div>
      </header>

      {/* ── Mobile Horizontal Sub-Navigation ───────────────────── */}
      {mobileLeaves.length > 0 && (
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto scrollbar-hide px-3 py-2.5 border-b border-[#e9edf3] bg-white">
          {mobileLeaves.map((node) => {
            const isActive = activeSectionKey === node.key;
            return (
              <button
                key={node.key}
                type="button"
                onClick={() => onSelectSection?.(node.key)}
                className={`px-3 py-1.5 rounded-[10px] text-[12.5px] font-semibold whitespace-nowrap border transition-colors ${
                  isActive
                    ? "bg-[#eff4ff] text-[#2563eb] border-[#cfe0ff]"
                    : "border-transparent text-[#475569] hover:bg-[#f8fafc]"
                }`}
              >
                {node.label}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Desktop Two-Column Shell (230px Sidebar + Main) ────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] min-h-[calc(100vh-56px)]">
        {/* Left Sidebar */}
        <aside
          id="side"
          className="hidden lg:block bg-white border-r border-[#e9edf3] px-3.5 py-5 sticky top-[56px] h-[calc(100vh-56px)] overflow-y-auto"
        >
          {activeGroup && (
            <>
              <div className="px-1 pb-3 mb-3 border-b border-[#e9edf3]">
                <h3 className="text-[17px] font-extrabold tracking-[-0.04em] text-[#0b1220]">
                  {activeGroup.label}
                </h3>
                <p className="text-[12px] text-[#64748b] mt-0.5">
                  {activeGroup.description}
                </p>
              </div>
              <nav aria-label={`${activeGroup.label} sections`}>
                {renderSidebarNodes(activeGroup.sections)}
              </nav>
            </>
          )}
        </aside>

        {/* Main Content */}
        <main className="min-w-0 bg-white px-4 py-5 sm:px-7 sm:py-6">
          {children}
        </main>
      </div>

      {/* Live Multi-Admin Toast Banner */}
      {liveToastEvent && (
        <div className="fixed bottom-5 left-5 z-[350] max-w-sm rounded-2xl border border-[#cfe0ff] bg-white px-4 py-3 shadow-2xl flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#eff4ff] text-[#2563eb] flex items-center justify-center shrink-0">
            <Radio size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold text-[#2563eb] uppercase tracking-wider">
              Team Live Update
            </p>
            <p className="text-[12px] font-bold text-[#0b1220] leading-snug mt-0.5">
              {liveToastEvent.summary}
            </p>
            <ChangeDiffPills changes={liveToastEvent?.metadata?.changes} compact />
            <p className="text-[10.5px] text-[#64748b] mt-0.5 truncate">
              By {liveToastEvent.actorName || liveToastEvent.actorEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLiveToastEvent(null)}
            className="text-xs font-bold text-[#94a3b8] hover:text-[#0b1220] cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminLayout;
