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
} from "lucide-react";
import { api } from "../../store/authStore";
import UserDetailsDrawer from "../../components/admin/UserDetailsDrawer";
import ApplicationDetailsDrawer from "../../components/application/ApplicationDetailsDrawer";
import ThemeSelect from "../../components/ui/ThemeSelect";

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
  const [users, setUsers] = useState([]);
  const [loadedFromApi, setLoadedFromApi] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all"); // "all" | "with_apps" | "paid"
  const [selectedUser, setSelectedUser] = useState(null);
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
          bookingStatsByUser.get(String(u.email || "").toLowerCase());
        return {
          ...u,
          travelersCount: Math.max(Number(u.travelersCount || 0), Number(bStats?.travelers || 0)),
        };
      });
    }

    const map = new Map();
    for (const b of bookings) {
      const u = b?.user && typeof b.user === "object" ? b.user : {};
      const email = String(u.email || b?.email || b?.userEmail || "").trim().toLowerCase();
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
        email: u.email || b?.email || b?.userEmail || "",
        phone: u.phone || b?.phone || "",
        isVerified: Boolean(u.isVerified),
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
  }, [loadedFromApi, users, bookings, bookingStatsByUser]);

  const paidUsersCount = useMemo(
    () => effectiveUsers.filter((u) => (u.paidCount || 0) > 0).length,
    [effectiveUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return effectiveUsers.filter((u) => {
      if (filterType === "with_apps" && (u.applicationsCount || 0) === 0) return false;
      if (filterType === "paid" && (u.paidCount || 0) === 0) return false;

      if (!q) return true;
      return `${u.name} ${u.email} ${u.phone} ${u.accountId || ""}`.toLowerCase().includes(q);
    });
  }, [effectiveUsers, search, filterType]);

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
                    No registered users match your search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr
                    key={u._id}
                    onClick={() => setSelectedUser(u)}
                    className="hover:bg-[#eff4ff]/50 transition-colors cursor-pointer group"
                  >
                    <td className="px-3 py-3 font-mono text-[12px] text-[#64748b] whitespace-nowrap">
                      {u.accountId ? `#${u.accountId}` : "-"}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#eff4ff] text-[#2563eb] font-extrabold text-[12px] grid place-items-center flex-shrink-0">
                          {String(u.name || "U").charAt(0).toUpperCase()}
                        </div>
                        <span className="text-[13px] font-semibold text-[#0b1220] group-hover:text-[#2563eb] transition-colors">
                          {u.name}
                        </span>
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
