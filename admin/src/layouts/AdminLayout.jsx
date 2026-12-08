import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, ChevronDown, LogOut, Shield, Sun, Moon } from "lucide-react";
import { useAuthStore, api } from "../store/authStore";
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
  onSelectGroup,
  onSelectSection,
  children,
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [collapsedBranches, setCollapsedBranches] = useState({});
  const [isDark, setIsDark] = useState(() => isThemeDark(getStoredAdminTheme()));
  const userMenuRef = useRef(null);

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
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") return;
    const fetchUnread = async () => {
      try {
        const { data } = await api.get("/support/conversations");
        if (data?.success && Array.isArray(data?.conversations)) {
          const total = data.conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
          setUnreadCount(total);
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

  const userInitial = useMemo(() => {
    const src = String(user?.name || user?.email || "A").trim();
    return src ? src.charAt(0).toUpperCase() : "A";
  }, [user]);

  const mobileLeaves = useMemo(
    () => (activeGroup ? flattenLeaves(activeGroup.sections) : []),
    [activeGroup]
  );

  const toggleBranch = (key) => {
    setCollapsedBranches((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderSidebarNodes = (nodes = [], depth = 0) =>
    nodes.map((node) => {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
      if (hasChildren) {
        const containsActive = branchContainsKey(node, activeSectionKey);
        const isNested = depth > 0;
        const isCollapsed = isNested
          ? collapsedBranches[node.key] ?? !containsActive
          : Boolean(collapsedBranches[node.key]);

        return (
          <div key={node.key} className={depth === 0 ? "mt-3.5 first:mt-0" : "mt-1.5 pl-2"}>
            <button
              type="button"
              onClick={() => toggleBranch(node.key)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748b] hover:text-[#0b1220] transition-colors text-left"
            >
              <span className="truncate">{node.label}</span>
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

      return (
        <button
          key={node.key}
          type="button"
          onClick={() => onSelectSection?.(node.key)}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-semibold transition-all border text-left mb-0.5 ${
            isActive
              ? "bg-[#eff4ff] text-[#2563eb] border-[#cfe0ff]"
              : "border-transparent text-[#475569] hover:bg-[#f8fafc] hover:text-[#0b1220]"
          }`}
        >
          <NodeIcon size={16} className="flex-shrink-0" />
          <span className="truncate">{node.label}</span>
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
            const Icon = group.icon;
            const isActive = activeGroup?.key === group.key;
            const badge = group.key === "chat" && unreadCount > 0 ? unreadCount : null;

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

        {/* Right Dark Mode Toggle + User Avatar & Sign Out Menu */}
        <div className="flex items-center gap-2 flex-shrink-0">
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
    </div>
  );
};

export default AdminLayout;
