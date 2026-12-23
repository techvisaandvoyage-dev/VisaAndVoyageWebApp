import { useState, useEffect, useMemo, useCallback } from "react";
import {
  ArrowLeft,
  Search,
  RefreshCw,
  Loader2,
  Mail,
  Phone,
  Filter,
  ChevronRight,
  X,
} from "lucide-react";
import { api, useAuthStore } from "../../store/authStore";
import UserDetailsDrawer from "../../components/admin/UserDetailsDrawer";
import ApplicationDetailsDrawer from "../../components/application/ApplicationDetailsDrawer";
import ThemeSelect from "../../components/ui/ThemeSelect";
import ProfileAvatar from "../../components/ui/ProfileAvatar";
import {
  ADMIN_ACTIVITY_SIGNAL_EVENT,
  getSessionCutoff,
  isUserNewlyRegistered,
} from "../../utils/adminCollabClient";

const EMPTY_COLUMN_FILTERS = {
  accountId: "",
  user: "",
  contact: "",
  appsTravelers: "",
  totalSpent: "",
  joined: "",
};

const USER_FILTER_COLUMNS = [
  { key: "accountId", label: "Account ID" },
  { key: "user", label: "User" },
  { key: "contact", label: "Contact" },
  { key: "appsTravelers", label: "Apps / Travelers" },
  { key: "totalSpent", label: "Total Spent" },
  { key: "joined", label: "Joined" },
];

const matchesNumericOrText = (rawQuery, numericValue, textHaystack) => {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;
  const opMatch = trimmed.match(/^(>=|<=|>|<|=)\s*(\d+(?:\.\d+)?)$/);
  if (opMatch) {
    const [, op, numStr] = opMatch;
    const target = Number(numStr);
    const val = Number(numericValue || 0);
    if (op === ">") return val > target;
    if (op === ">=") return val >= target;
    if (op === "<") return val < target;
    if (op === "<=") return val <= target;
    return val === target;
  }
  return textHaystack.toLowerCase().includes(trimmed.toLowerCase());
};

const isBookingPaid = (b) =>
  b?.paymentStatus === "completed" ||
  b?.paymentStatus === "paid" ||
  b?.paymentStatus === "success" ||
  b?.isPaid === true ||
  b?.payment?.status === "paid" ||
  b?.payment?.status === "success";

const RegisteredUsersPage = ({
  bookings = [],
  onTotalUsersLoaded,
  showBackToAnalytics = true,
  onBackToAnalytics,
}) => {
  const adminUser = useAuthStore((s) => s.user);
  const usersSessionCutoff = getSessionCutoff("users", adminUser?.email);
  const [users, setUsers] = useState([]);
  const [loadedFromApi, setLoadedFromApi] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all"); // "all" | "with_apps" | "paid"
  const [columnFilters, setColumnFilters] = useState(EMPTY_COLUMN_FILTERS);
  const [selectedUser, setSelectedUser] = useState(null);
  const [fallbackAvatars, setFallbackAvatars] = useState({});
  const [selectedAppId, setSelectedAppIdState] = useState(() => {
    try {
      return localStorage.getItem("admin_registered_users_app_id") || null;
    } catch {
      return null;
    }
  });
  const setSelectedAppId = (nextId) => {
    const resolvedId = nextId || null;
    setSelectedAppIdState(resolvedId);
    try {
      if (resolvedId) {
        localStorage.setItem("admin_registered_users_app_id", String(resolvedId));
      } else {
        localStorage.removeItem("admin_registered_users_app_id");
      }
    } catch {}
  };

  const fetchUsers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setRefreshing(true);
    try {
      const { data } = await api.get("/analytics/admin/registered-users");
      if (data?.success && Array.isArray(data?.users)) {
        setUsers(data.users);
        setLoadedFromApi(true);
        onTotalUsersLoaded?.(data.totalUsers ?? data.users.length);

        const missingAvatarUsers = data.users
          .filter((u) => u && u._id && u.profileImage === undefined)
          .slice(0, 25);
        if (missingAvatarUsers.length > 0) {
          Promise.all(
            missingAvatarUsers.map((u) =>
              api
                .get(`/analytics/admin/registered-users/${encodeURIComponent(u._id)}`)
                .then((res) => [String(u._id), res?.data?.user?.profileImage || ""])
                .catch(() => [String(u._id), ""])
            )
          ).then((entries) => {
            setFallbackAvatars((prev) => {
              const next = { ...prev };
              for (const [id, img] of entries) {
                if (img) next[id] = img;
              }
              return next;
            });
          });
        }
      }
    } catch (err) {
      console.error("Failed to fetch registered users:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onTotalUsersLoaded]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const onSignal = (e) => {
      const kind = e?.detail?.kind;
      if (
        kind === "new_user" ||
        kind === "user_updated" ||
        kind === "new_application" ||
        kind === "application_updated" ||
        kind === "payment_updated"
      ) {
        fetchUsers({ silent: true });
      }
    };
    window.addEventListener(ADMIN_ACTIVITY_SIGNAL_EVENT, onSignal);
    return () => window.removeEventListener(ADMIN_ACTIVITY_SIGNAL_EVENT, onSignal);
  }, [fetchUsers]);

  // Precompute fallback traveler counts from bookings per user so even before API restart it's accurate
  const bookingStatsByUser = useMemo(() => {
    const map = new Map();
    for (const b of bookings) {
      const u = b?.user && typeof b.user === "object" ? b.user : {};
      const uid = String(u._id || u.id || b?.userId || b?.user || "");
      const email = String(u.email || b?.email || b?.userEmail || "").trim().toLowerCase();
      const keys = [uid, email].filter(Boolean);
      const tCount = Math.max(
        1,
        Number(b?.travellerCount || 0),
        Array.isArray(b?.travellerDocuments) ? b.travellerDocuments.length : 0
      );
      for (const k of keys) {
        const prev = map.get(k) || { apps: 0, travelers: 0, paid: 0, spent: 0 };
        prev.apps += 1;
        prev.travelers += tCount;
        if (isBookingPaid(b)) {
          prev.paid += 1;
          prev.spent += Number(b?.fee || 0);
        }
        map.set(k, prev);
      }
    }
    return map;
  }, [bookings]);

  // Fallback derived users list if backend server hasn't restarted yet
  const effectiveUsers = useMemo(() => {
    if (loadedFromApi) {
      return users.map((u) => {
        const bStats =
          bookingStatsByUser.get(String(u._id)) ||
          (!u.isDeleted ? bookingStatsByUser.get(String(u.email || "").toLowerCase()) : null);
        return {
          ...u,
          profileImage: u.profileImage || fallbackAvatars[String(u._id)] || "",
          travelersCount: Math.max(Number(u.travelersCount || 0), Number(bStats?.travelers || 0)),
        };
      });
    }

    const map = new Map();
    for (const b of bookings) {
      const u = b?.user && typeof b.user === "object" ? b.user : {};
      const email = String(u.email || u.deletedEmail || b?.email || b?.userEmail || "").trim().toLowerCase();
      const key = String(u._id || u.id || email || b?.userId || b?._id || "");
      if (!key) continue;

      const existing = map.get(key) || {
        _id: key,
        accountId: u.accountId || null,
        name:
          String(u.name || "").trim() ||
          [b?.firstName || u.firstName, b?.lastName || u.lastName].filter(Boolean).join(" ").trim() ||
          b?.userName ||
          "Registered User",
        email: u.email || u.deletedEmail || b?.email || b?.userEmail || "",
        phone: u.phone || u.deletedPhone || b?.phone || "",
        profileImage: u.profileImage || "",
        isVerified: Boolean(u.isVerified),
        isDeleted: Boolean(u.isDeleted),
        deletedAt: u.deletedAt || null,
        authProvider: "User Account",
        applicationsCount: 0,
        paidCount: 0,
        totalSpent: 0,
        travelersCount: 0,
        createdAt: u.createdAt || b?.createdAt,
      };
      existing.applicationsCount += 1;
      existing.travelersCount += Math.max(1, parseInt(b?.travellerCount) || 1);
      if (isBookingPaid(b)) {
        existing.paidCount += 1;
        existing.totalSpent += Number(b?.fee || 0);
      }
      map.set(key, existing);
    }
    return Array.from(map.values());
  }, [loadedFromApi, users, bookings, bookingStatsByUser, fallbackAvatars]);

  const paidUsersCount = useMemo(
    () => effectiveUsers.filter((u) => (u.paidCount || 0) > 0).length,
    [effectiveUsers]
  );

  const deletedUsersCount = useMemo(
    () => effectiveUsers.filter((u) => Boolean(u.isDeleted)).length,
    [effectiveUsers]
  );

  const activeUsersCount = effectiveUsers.length - deletedUsersCount;

  const hasActiveColumnFilters = useMemo(
    () => Object.values(columnFilters).some((v) => v.trim() !== ""),
    [columnFilters]
  );

  const clearColumnFilters = useCallback(() => {
    setColumnFilters(EMPTY_COLUMN_FILTERS);
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const accountIdFilter = columnFilters.accountId.trim().toLowerCase().replace(/^#/, "");
    const userFilter = columnFilters.user.trim().toLowerCase();
    const contactFilter = columnFilters.contact.trim().toLowerCase();
    const joinedFilter = columnFilters.joined.trim().toLowerCase();

    return effectiveUsers.filter((u) => {
      const isDeleted = Boolean(u.isDeleted);
      if (filterType === "active" && isDeleted) return false;
      if (filterType === "deleted" && !isDeleted) return false;
      if (filterType === "with_apps" && (u.applicationsCount || 0) === 0) return false;
      if (filterType === "paid" && (u.paidCount || 0) === 0) return false;

      if (q) {
        const statusTag = isDeleted ? "deleted account" : "active";
        const matchesGlobal = `${u.name} ${u.email} ${u.phone} ${u.accountId || ""} ${statusTag}`
          .toLowerCase()
          .includes(q);
        if (!matchesGlobal) return false;
      }

      if (accountIdFilter) {
        const accountText = String(u.accountId || "-").toLowerCase();
        if (!accountText.includes(accountIdFilter)) return false;
      }

      if (userFilter) {
        const userText = `${u.name || ""} ${isDeleted ? "deleted account" : "active"}`.toLowerCase();
        if (!userText.includes(userFilter)) return false;
      }

      if (contactFilter) {
        const contactText = `${u.email || ""} ${u.phone || ""}`.toLowerCase();
        if (!contactText.includes(contactFilter)) return false;
      }

      if (columnFilters.appsTravelers.trim()) {
        const appsCount = u.applicationsCount || 0;
        const travelersCount = u.travelersCount || 0;
        const appsText = `${appsCount} apps ${travelersCount} travelers`;
        if (!matchesNumericOrText(columnFilters.appsTravelers, appsCount, appsText)) {
          return false;
        }
      }

      if (columnFilters.totalSpent.trim()) {
        const spent = Number(u.totalSpent || 0);
        const spentText = `${spent} ₹${spent} ₹${spent.toLocaleString("en-IN")} ${spent.toLocaleString("en-IN")}`;
        if (!matchesNumericOrText(columnFilters.totalSpent, spent, spentText)) {
          return false;
        }
      }

      if (joinedFilter) {
        const joinedText = u.createdAt
          ? new Date(u.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "—";
        if (!joinedText.toLowerCase().includes(joinedFilter)) return false;
      }

      return true;
    });
  }, [effectiveUsers, search, filterType, columnFilters]);

  return (
    <div className="space-y-4">
      {showBackToAnalytics && onBackToAnalytics && (
        <div>
          <button
            type="button"
            onClick={onBackToAnalytics}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#e9edf3] bg-white px-3 py-1.5 text-[12.5px] font-bold text-[#0b1220] hover:bg-[#f8fafc] transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Analytics</span>
          </button>
        </div>
      )}

      {/* ── Page Header ───────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[22px] font-extrabold tracking-[-0.045em] text-[#0b1220] leading-tight">
              Registered Users
            </h2>
            <span className="bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] text-[12px] font-bold px-2.5 py-0.5 rounded-full">
              {effectiveUsers.length.toLocaleString("en-IN")} Registered
            </span>
            {deletedUsersCount > 0 && (
              <span className="bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca] text-[12px] font-bold px-2.5 py-0.5 rounded-full">
                {deletedUsersCount.toLocaleString("en-IN")} Deleted
              </span>
            )}
          </div>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            Click any user to view their full profile and applications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchUsers({ silent: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-2 bg-white text-[#0b1220] border border-[#e9edf3] rounded-[10px] px-3.5 py-2 text-[12.5px] font-bold hover:bg-[#f8fafc] transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin text-[#2563eb]" : ""} />
          <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      {/* ── Users Table Card ──────────────────────────────────── */}
      <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="flex items-center gap-2 bg-white border border-[#e9edf3] rounded-[10px] px-3 py-2 flex-1 min-w-[210px] max-w-[360px] focus-within:border-[#2563eb]">
              <Search size={14} className="text-[#64748b] flex-shrink-0" />
              <input
                type="text"
                placeholder="Search by name, email, phone, account ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-transparent text-[13px] text-[#0b1220] placeholder-[#64748b] focus:outline-none w-full"
              />
            </div>

            <ThemeSelect
              value={filterType}
              onChange={setFilterType}
              icon={Filter}
              options={[
                { value: "all", label: `All Users (${effectiveUsers.length})` },
                { value: "active", label: `Active Users (${activeUsersCount})` },
                { value: "deleted", label: `Deleted Accounts (${deletedUsersCount})` },
                { value: "with_apps", label: "With Applications" },
                { value: "paid", label: `Paying Users (${paidUsersCount})` },
              ]}
            />
          </div>

          <span className="text-[12px] font-medium text-[#64748b]">
            Showing {filteredUsers.length} of {effectiveUsers.length} users
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[720px] text-left">
            <thead>
              <tr className="bg-[#f8fafc] border-y border-[#e9edf3]">
                {["Account ID", "User", "Contact", "Apps / Travelers", "Total Spent", "Joined", ""].map(
                  (h, idx) => (
                    <th
                      key={idx}
                      className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
              <tr className="border-b border-[#e9edf3] bg-white">
                {USER_FILTER_COLUMNS.map((col) => (
                  <th key={col.key} className="px-2 py-2">
                    <input
                      type="text"
                      placeholder="Filter..."
                      aria-label={`Filter by ${col.label}`}
                      className="w-full min-w-[80px] bg-white border border-[#e9edf3] rounded-[8px] px-2.5 py-1.5 text-[12px] font-normal text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:border-[#2563eb]"
                      value={columnFilters[col.key] || ""}
                      onChange={(e) =>
                        setColumnFilters((prev) => ({
                          ...prev,
                          [col.key]: e.target.value,
                        }))
                      }
                    />
                  </th>
                ))}
                <th className="px-2 py-2 text-right">
                  {hasActiveColumnFilters && (
                    <button
                      type="button"
                      onClick={clearColumnFilters}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] text-[11px] font-semibold text-[#64748b] hover:text-[#0b1220] hover:bg-[#f1f5f9] transition cursor-pointer whitespace-nowrap"
                      title="Clear column filters"
                    >
                      <X className="w-3 h-3" />
                      Clear
                    </button>
                  )}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9edf3]">
              {loading && !loadedFromApi && effectiveUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#2563eb]" />
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-[13px] text-[#64748b]">
                    <span>No registered users match your search.</span>
                    {hasActiveColumnFilters && (
                      <button
                        type="button"
                        onClick={clearColumnFilters}
                        className="ml-2 text-[#2563eb] font-semibold hover:underline cursor-pointer"
                      >
                        Clear column filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr
                    key={u._id}
                    onClick={() => setSelectedUser(u)}
                    className={`transition-colors cursor-pointer group ${
                      u.isDeleted
                        ? "bg-[#fffafa] hover:bg-[#fef2f2]/60"
                        : "hover:bg-[#eff4ff]/50"
                    }`}
                  >
                    <td className="px-3 py-3 font-mono text-[12px] text-[#64748b] whitespace-nowrap">
                      {u.accountId ? `#${u.accountId}` : "-"}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <ProfileAvatar
                          src={u.profileImage}
                          name={u.name}
                          subtitle={u.email || u.phone || (u.accountId ? `Account #${u.accountId}` : "")}
                          sizeClass="w-9 h-9"
                          textClass="text-[12px]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[13px] font-semibold transition-colors ${
                                u.isDeleted
                                  ? "text-[#475569] group-hover:text-[#b91c1c]"
                                  : "text-[#0b1220] group-hover:text-[#2563eb]"
                              }`}
                            >
                              {u.name}
                            </span>
                            {!u.isDeleted && isUserNewlyRegistered(u, usersSessionCutoff) && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold bg-red-500 text-white tracking-wide uppercase">
                                NEW
                              </span>
                            )}
                            {u.isDeleted && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca]">
                                Deleted Account
                              </span>
                            )}
                          </div>
                          {u.isDeleted && u.deletedAt && (
                            <p className="text-[11px] text-[#b91c1c]/80 mt-0.5">
                              Deleted on{" "}
                              {new Date(u.deletedAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="space-y-0.5 text-[12px] text-[#475569]">
                        {u.email && (
                          <div className="flex items-center gap-1.5">
                            <Mail size={12} className="text-[#64748b]" />
                            <span>{u.email}</span>
                          </div>
                        )}
                        {u.phone && (
                          <div className="flex items-center gap-1.5">
                            <Phone size={12} className="text-[#64748b]" />
                            <span>{u.phone}</span>
                          </div>
                        )}
                        {!u.email && !u.phone && <span className="text-[#94a3b8]">-</span>}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-[#0b1220] whitespace-nowrap">
                      <span className="font-bold">{u.applicationsCount || 0}</span>{" "}
                      <span className="text-[#64748b]">apps</span> ·{" "}
                      <span className="font-bold">{u.travelersCount || 0}</span>{" "}
                      <span className="text-[#64748b]">travelers</span>
                    </td>
                    <td className="px-3 py-3 text-[13px] font-bold text-[#0b1220] whitespace-nowrap">
                      ₹{Number(u.totalSpent || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="px-3 py-3 text-[12px] text-[#64748b] whitespace-nowrap">
                      {u.createdAt
                        ? new Date(u.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "-"}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#eff4ff] text-[#2563eb] text-[11.5px] font-bold group-hover:bg-[#dbeafe] transition-colors">
                        View Details
                        <ChevronRight size={13} />
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── User 360° Sidebar Drawer ──────────────────────────── */}
      <UserDetailsDrawer
        userId={selectedUser?._id}
        summaryUser={selectedUser}
        users={filteredUsers}
        bookings={bookings}
        onSelectUser={(nextU) => setSelectedUser(nextU)}
        onOpenApplication={(appId) => setSelectedAppId(appId)}
        onClose={() => setSelectedUser(null)}
      />

      {/* ── Nested Full Application Drawer (on Open Full Application) ── */}
      <ApplicationDetailsDrawer
        appId={selectedAppId}
        applications={bookings}
        onSelectApp={(nextId) => setSelectedAppId(nextId)}
        onClose={() => setSelectedAppId(null)}
      />
    </div>
  );
};

export default RegisteredUsersPage;
