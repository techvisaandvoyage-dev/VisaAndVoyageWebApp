import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ChevronUp,
  ChevronDown,
  Mail,
  Phone,
  ShieldCheck,
  User,
  FileText,
  Plane,
  ExternalLink,
  Users,
  Search,
} from "lucide-react";
import { api } from "../../store/authStore";
import { fmtDate } from "../../utils/formatDate";
import { areAllTravelersApproved } from "../../utils/applicationProgress";
import ProfileAvatar from "../ui/ProfileAvatar";

const resolveEffectiveDrawerStatus = (app) => {
  const raw = String(app?.status || "pending").trim() || "pending";
  if (raw === "rejected" || raw === "cancelled") return raw;
  if (raw === "approved" || areAllTravelersApproved(app)) return "approved";
  return raw;
};

const isAppPaid = (app) =>
  app?.isPaid === true ||
  ["completed", "paid", "success"].includes(String(app?.paymentStatus || "").toLowerCase());

const formatTimestamp = (val) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusPillClass = (st) => {
  const s = String(st || "").toLowerCase();
  if (["approved", "paid", "completed", "success"].includes(s)) return "bg-[#dbeafe] text-[#1d4ed8]";
  if (["rejected", "failed"].includes(s)) return "bg-[#fee2e2] text-[#b91c1c]";
  if (["review", "under_review", "submitted"].includes(s)) return "bg-[#e0e7ff] text-[#4338ca]";
  return "bg-[#fef3c7] text-[#b45309]";
};

const formatStatusLabel = (raw, fallback = "Pending") => {
  const s = String(raw || "").trim().toLowerCase();
  if (!s || s === "pending") return fallback;
  if (s === "pending_payment") return "Pending";
  if (s === "under_review" || s === "review") return "Under Review";
  if (["completed", "paid", "success"].includes(s)) return "Paid";
  return s
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const getAppAccentBorderClass = (effectiveStatus, paid) => {
  const status = String(effectiveStatus || "").toLowerCase();
  if (status === "approved") return "border-l-4 border-l-[#10b981]";
  if (status === "rejected") {
    return "border-l-4 border-l-[#ef4444]";
  }
  if (paid) return "border-l-4 border-l-[#2563eb]";
  return "border-l-4 border-l-[#f59e0b]";
};

const UserDetailsDrawer = ({
  userId,
  summaryUser,
  users = [],
  bookings = [],
  onSelectUser,
  onOpenApplication,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "applications"
  const [appFilter, setAppFilter] = useState("all"); // "all" | "paid" | "unpaid" | "approved"
  const [appSearch, setAppSearch] = useState("");
  const [expandedTravelersMap, setExpandedTravelersMap] = useState({});
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    setAppFilter("all");
    setAppSearch("");
    setExpandedTravelersMap({});
    if (!userId) {
      setDetails(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchDetails = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(
          `/analytics/admin/registered-users/${encodeURIComponent(userId)}`
        );
        if (!cancelled && data?.success) {
          setDetails(data);
        }
      } catch (err) {
        console.error("Failed to fetch user 360 details:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchDetails();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const currentIndex = useMemo(() => {
    if (!userId || !users.length) return -1;
    const target = String(userId);
    return users.findIndex((u) => String(u?._id || "") === target);
  }, [userId, users]);

  const prevUser = currentIndex > 0 ? users[currentIndex - 1] : null;
  const nextUser =
    currentIndex >= 0 && currentIndex < users.length - 1 ? users[currentIndex + 1] : null;

  const switchUser = (targetUser) => {
    if (!targetUser || typeof onSelectUser !== "function") return;
    onSelectUser(targetUser);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  // Fallback applications derived from bookings if API not restarted yet
  const fallbackApplications = useMemo(() => {
    if (!summaryUser) return [];
    const uid = String(summaryUser._id || "");
    const uEmail = String(summaryUser.email || "").trim().toLowerCase();
    return bookings
      .filter((b) => {
        const bUid = String(b?.user?._id || b?.user?.id || b?.userId || b?.user || "");
        const bEmail = String(b?.email || b?.userEmail || b?.user?.email || "").trim().toLowerCase();
        return (uid && bUid === uid) || (uEmail && bEmail === uEmail);
      })
      .sort((a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0));
  }, [summaryUser, bookings]);

  const apiMatchesUser =
    details?.user && String(details.user._id || "") === String(userId || "");

  const user = apiMatchesUser ? details.user : summaryUser;
  const applications = apiMatchesUser ? details.applications || [] : fallbackApplications;
  const travelerProfiles = apiMatchesUser ? details.travelerProfiles || [] : [];
  const visitors = apiMatchesUser ? details.visitors || [] : [];

  const appCounts = useMemo(() => {
    const paidCount = applications.filter(isAppPaid).length;
    const approvedCount = applications.filter(
      (a) => String(resolveEffectiveDrawerStatus(a) || "").toLowerCase() === "approved"
    ).length;
    return {
      all: applications.length,
      paid: paidCount,
      unpaid: applications.length - paidCount,
      approved: approvedCount,
    };
  }, [applications]);

  const filteredDrawerApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((app) => {
      const paid = isAppPaid(app);
      const isApproved =
        String(resolveEffectiveDrawerStatus(app) || "").toLowerCase() === "approved";
      if (appFilter === "paid" && !paid) return false;
      if (appFilter === "unpaid" && paid) return false;
      if (appFilter === "approved" && !isApproved) return false;
      if (!q) return true;
      const appNo = String(app.applicationId || app._id || app.id || "");
      return `${app.countryName || ""} ${app.visaType || ""} ${appNo} ${app.transactionId || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [applications, appFilter, appSearch]);

  const stats = apiMatchesUser
    ? details.stats
    : {
        applicationsCount: applications.length,
        paidApplicationsCount: applications.filter(isAppPaid).length,
        totalTravelers: Math.max(
          summaryUser?.travelersCount || 0,
          applications.reduce((s, a) => s + Math.max(1, Number(a?.travellerCount || 1)), 0)
        ),
        totalSpent: applications.reduce((s, a) => (isAppPaid(a) ? s + Number(a?.fee || 0) : s), 0),
        sessionsCount: 0,
      };

  const latestVisitor = visitors[0] || null;
  const rawPhone = user?.phone || user?.deletedPhone || "";
  const formattedPhone = rawPhone
    ? String(rawPhone).replace(/\D/g, "").length === 10
      ? `+91 ${String(rawPhone).replace(/\D/g, "").slice(0, 5)} ${String(rawPhone).replace(/\D/g, "").slice(5)}`
      : rawPhone
    : "N/A";

  return createPortal(
    <AnimatePresence>
      {userId && (
        <div className="fixed inset-0 z-[9999] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/25"
            onClick={onClose}
          />
          <motion.div
            key="user-details-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            className="relative w-full max-w-[680px] bg-white h-full border-l border-[#e9edf3] shadow-[-8px_0_30px_rgba(0,0,0,0.08)] flex flex-col overflow-hidden"
          >
            {/* ── Sticky Header ── */}
            <div className="sticky top-0 z-20 bg-white border-b border-[#e9edf3] px-5 py-3 flex items-center justify-between gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 bg-white text-[#0b1220] border border-[#e9edf3] rounded-[10px] px-3.5 py-2 text-[12.5px] font-bold hover:bg-[#f8fafc] transition-colors cursor-pointer"
              >
                ← Registered Users
              </button>
              <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#64748b] truncate">
                {user?.accountId ? `ACCOUNT #${user.accountId}` : "USER PROFILE"}
              </span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {typeof onSelectUser === "function" && users.length > 1 && (
                  <div className="inline-flex items-center rounded-[10px] border border-[#e9edf3] bg-white overflow-hidden divide-x divide-[#e9edf3]">
                    <button
                      type="button"
                      disabled={!prevUser}
                      onClick={() => switchUser(prevUser)}
                      className="w-8 h-8 grid place-items-center text-[#0b1220] hover:bg-[#f8fafc] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      title="Previous user"
                    >
                      <ChevronUp size={15} />
                    </button>
                    <button
                      type="button"
                      disabled={!nextUser}
                      onClick={() => switchUser(nextUser)}
                      className="w-8 h-8 grid place-items-center text-[#0b1220] hover:bg-[#f8fafc] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      title="Next user"
                    >
                      <ChevronDown size={15} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] grid place-items-center font-bold transition-colors cursor-pointer"
                  aria-label="Close user details"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* ── Scrollable Body ── */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-5 custom-scrollbar">
              {!user ? (
                <div className="flex items-center justify-center py-20">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#e9edf3] border-t-[#2563eb]" />
                </div>
              ) : (
                <>
                  {/* ── User Hero Card ── */}
                  <div className="rounded-[14px] border border-[#e9edf3] bg-[#f8fafc] p-4 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <ProfileAvatar
                          src={user.profileImage}
                          name={user.name}
                          subtitle={user.email || (formattedPhone !== "N/A" ? formattedPhone : "")}
                          sizeClass="w-14 h-14"
                          textClass="text-[20px]"
                          bgClass="bg-[#2563eb] text-white"
                          ringClass="ring-2 ring-white shadow-sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-[20px] font-extrabold tracking-[-0.03em] text-[#0b1220] truncate">
                              {user.name}
                            </h2>
                            {user.isDeleted ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca]">
                                Deleted Account
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  user.isVerified
                                    ? "bg-[#dbeafe] text-[#1d4ed8]"
                                    : "bg-[#fef3c7] text-[#b45309]"
                                }`}
                              >
                                <ShieldCheck size={11} />
                                {user.isVerified ? "Verified" : "Unverified"}
                              </span>
                            )}
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] border border-[#e9edf3] text-[#0b1220]">
                              {user.authProvider || "Email / OTP"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 mt-1 text-[12px] text-[#64748b]">
                            {(user.email || user.deletedEmail) && (
                              <span className="inline-flex items-center gap-1 break-all">
                                <Mail size={12} /> {user.email || user.deletedEmail}
                              </span>
                            )}
                            {rawPhone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone size={12} /> {formattedPhone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {user.isDeleted && (
                      <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#991b1b] font-medium">
                        Account deleted{user.deletedAt ? ` on ${formatTimestamp(user.deletedAt)}` : ""}. Account ID, contact snapshot, and linked applications are preserved for admin &amp; financial audit. The user can re-register with the same email or phone as a fresh account.
                      </div>
                    )}

                    {/* 4 Mini Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        { label: "Applications", value: stats?.applicationsCount || 0 },
                        { label: "Travelers", value: stats?.totalTravelers || 0 },
                        {
                          label: "Total Spent",
                          value: `₹${Number(stats?.totalSpent || 0).toLocaleString("en-IN")}`,
                        },
                        { label: "Paid Apps", value: stats?.paidApplicationsCount || 0 },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-[11px] border border-[#e9edf3] bg-white px-3 py-2.5"
                        >
                          <div className="text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#64748b]">
                            {item.label}
                          </div>
                          <div className="text-[16px] font-extrabold text-[#0b1220] mt-0.5">
                            {item.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Segmented Sub-Navigation ── */}
                  <div className="inline-flex w-full sm:w-auto bg-[#f8fafc] border border-[#e9edf3] rounded-[11px] p-[3px] gap-1">
                    {[
                      { id: "overview", label: "Profile & Overview", Icon: User },
                      { id: "applications", label: `Applications (${applications.length})`, Icon: FileText },
                    ].map(({ id, label, Icon }) => {
                      const active = activeTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveTab(id)}
                          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[8px] text-[12.5px] font-bold transition-all cursor-pointer ${
                            active
                              ? "bg-[#2563eb] text-white"
                              : "text-[#64748b] hover:text-[#0b1220]"
                          }`}
                        >
                          <Icon size={13} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {loading && !apiMatchesUser && (
                    <div className="text-[11.5px] text-[#2563eb] font-medium">
                      Syncing complete user history &amp; activity…
                    </div>
                  )}

                  {/* ── TAB 1: PROFILE & OVERVIEW ── */}
                  {activeTab === "overview" && (
                    <div className="space-y-5">
                      <div>
                        <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] mb-2">
                          Account &amp; Identity Details
                        </div>
                        <div className="divide-y divide-[#e9edf3] border-y border-[#e9edf3] text-[13px]">
                          {[
                            ["Full Name", user.name || "N/A"],
                            ["Account Status", user.isDeleted ? "Deleted Account" : "Active"],
                            ...(user.isDeleted && user.deletedAt
                              ? [["Deleted On", formatTimestamp(user.deletedAt)]]
                              : []),
                            ["Account ID", user.accountId ? `#${user.accountId}` : "N/A"],
                            ["Email", user.email || user.deletedEmail || "N/A"],
                            ["Mobile", formattedPhone],
                            ["Age", user.age || "N/A"],
                            ["Gender", user.gender || "N/A"],
                            ["Passport No.", user.passportNumber || "N/A"],
                            ["Auth Provider", user.authProvider || "Email / OTP"],
                            ["Joined On", formatTimestamp(user.createdAt)],
                            ["Last Updated", formatTimestamp(user.updatedAt)],
                          ].map(([k, v]) => (
                            <div key={k} className="grid grid-cols-[140px_1fr] gap-3 py-2.5 items-start">
                              <span className="text-[#64748b]">{k}</span>
                              <b className="font-semibold text-[#0b1220] break-all">{v}</b>
                            </div>
                          ))}
                        </div>
                      </div>

                      {latestVisitor && (
                        <div>
                          <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] mb-2">
                            Latest Visitor &amp; Device Session
                          </div>
                          <div className="divide-y divide-[#e9edf3] border-y border-[#e9edf3] text-[13px]">
                            {[
                              ["Visitor ID", latestVisitor.visitorId],
                              [
                                "Device / Browser",
                                `${latestVisitor.device || "Unknown"} · ${latestVisitor.os || "Unknown"} · ${latestVisitor.browser || "Unknown"}`,
                              ],
                              ["Status", latestVisitor.status || "Active"],
                              ["Sessions", latestVisitor.sessionCount || 1],
                              [
                                "Browsed Country",
                                latestVisitor.country && latestVisitor.country !== "Unknown"
                                  ? latestVisitor.country
                                  : "Home",
                              ],
                              ["Current Page", latestVisitor.currentPage || "/"],
                              ["First Visit", formatTimestamp(latestVisitor.firstVisitAt)],
                              ["Last Active", formatTimestamp(latestVisitor.lastActiveAt)],
                            ].map(([k, v]) => (
                              <div key={k} className="grid grid-cols-[140px_1fr] gap-3 py-2.5 items-start">
                                <span className="text-[#64748b]">{k}</span>
                                <b className="font-semibold text-[#0b1220] break-all">{v}</b>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {travelerProfiles.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] mb-2">
                            <span className="inline-flex items-center gap-1.5">
                              <Users size={13} className="text-[#2563eb]" />
                              Saved Traveler Profiles
                            </span>
                            <span className="text-[#64748b]">({travelerProfiles.length})</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {travelerProfiles.map((tp) => {
                              const tpName =
                                [tp.firstName, tp.lastName].filter(Boolean).join(" ").trim() ||
                                tp.fullName ||
                                "Traveler";
                              return (
                                <div
                                  key={tp._id}
                                  className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-3 text-[12px]"
                                >
                                  <div className="font-bold text-[#0b1220]">{tpName}</div>
                                  <div className="text-[#64748b] mt-1 space-y-0.5">
                                    {tp.passportNumber && <div>Passport: {tp.passportNumber}</div>}
                                    {tp.nationality && <div>Nationality: {tp.nationality}</div>}
                                    {tp.gender && <div>Gender: {tp.gender}</div>}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── TAB 2: ALL USER APPLICATIONS ── */}
                  {activeTab === "applications" && (
                    <div className="space-y-4">
                      {applications.length === 0 ? (
                        <div className="rounded-[14px] border border-[#e9edf3] bg-[#f8fafc] p-8 text-center text-[13px] text-[#64748b]">
                          This user has not created any visa applications yet.
                        </div>
                      ) : (
                        <>
                          {/* Filter & Quick Search Bar */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {[
                                { id: "all", label: `All (${appCounts.all})` },
                                { id: "paid", label: `Paid (${appCounts.paid})` },
                                { id: "unpaid", label: `Payment Pending (${appCounts.unpaid})` },
                                ...(appCounts.approved > 0
                                  ? [{ id: "approved", label: `Approved (${appCounts.approved})` }]
                                  : []),
                              ].map((pill) => {
                                const active = appFilter === pill.id;
                                return (
                                  <button
                                    key={pill.id}
                                    type="button"
                                    onClick={() => setAppFilter(pill.id)}
                                    className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold border transition-colors cursor-pointer ${
                                      active
                                        ? "bg-[#2563eb] text-white border-[#2563eb]"
                                        : "bg-[#f8fafc] text-[#475569] border-[#e2e8f0] hover:border-[#cbd5e1]"
                                    }`}
                                  >
                                    {pill.label}
                                  </button>
                                );
                              })}
                            </div>

                            {applications.length > 2 && (
                              <div className="relative w-full sm:w-48">
                                <Search
                                  size={13}
                                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]"
                                />
                                <input
                                  type="text"
                                  value={appSearch}
                                  onChange={(e) => setAppSearch(e.target.value)}
                                  placeholder="Search country or #ID..."
                                  className="w-full rounded-[9px] border border-[#e2e8f0] bg-[#f8fafc] py-1.5 pl-7 pr-7 text-[12px] text-[#0b1220] placeholder-[#94a3b8] focus:border-[#2563eb] focus:bg-white focus:outline-none"
                                />
                                {appSearch && (
                                  <button
                                    type="button"
                                    onClick={() => setAppSearch("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#0b1220] cursor-pointer"
                                    aria-label="Clear application search"
                                  >
                                    <X size={12} />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Recessed Slate Tray for Crisp Visual Card Separation */}
                          <div className="rounded-[16px] bg-[#f1f5f9]/85 border border-[#e2e8f0] p-3.5 space-y-4">
                            {filteredDrawerApps.length === 0 ? (
                              <div className="rounded-[12px] bg-white border border-[#e2e8f0] p-6 text-center text-[12.5px] text-[#64748b]">
                                No applications match this filter.
                              </div>
                            ) : (
                              filteredDrawerApps.map((app, idx) => {
                                const appKey = String(app._id || app.id || app.applicationId || idx);
                                const appNo = app.applicationId || app._id || app.id;
                                const paid = isAppPaid(app);
                                const effectiveStatus = resolveEffectiveDrawerStatus(app);
                                const travellers = Array.isArray(app.travellerDocuments)
                                  ? app.travellerDocuments
                                  : [];
                                const totalTravellers = Math.max(
                                  1,
                                  Number(app.travellerCount || 0),
                                  travellers.length
                                );
                                const isExpanded = Boolean(expandedTravelersMap[appKey]);
                                const visibleTravelerCount = isExpanded
                                  ? totalTravellers
                                  : Math.min(2, totalTravellers);

                                return (
                                  <div
                                    key={appKey}
                                    className={`rounded-[14px] border border-[#cbd5e1]/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)] overflow-hidden ${getAppAccentBorderClass(
                                      effectiveStatus === "rejected" ||
                                      String(app?.paymentStatus || "").toLowerCase() === "failed"
                                        ? "rejected"
                                        : effectiveStatus,
                                      paid
                                    )}`}
                                  >
                                    {/* 1. Card Header */}
                                    <div className="px-4 py-3.5 border-b border-[#f1f5f9] flex flex-wrap items-start justify-between gap-2.5">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="inline-flex items-center justify-center rounded-md bg-[#eff4ff] px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#2563eb]">
                                            #{idx + 1}
                                          </span>
                                          {app.flagEmoji && <span className="text-base leading-none">{app.flagEmoji}</span>}
                                          <h4 className="text-[14.5px] font-extrabold text-[#0b1220]">
                                            {app.countryName || "Visa"} Application
                                          </h4>
                                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#f8fafc] border border-[#e2e8f0] text-[#475569]">
                                            #{appNo}
                                          </span>
                                        </div>
                                        <p className="text-[12px] text-[#64748b] mt-1">
                                          {app.visaType || "Visa"} · Travel:{" "}
                                          <span className="font-medium text-[#334155]">
                                            {app.travelDate ? fmtDate(app.travelDate) : "-"}
                                            {app.returnDate ? ` → ${fmtDate(app.returnDate)}` : ""}
                                          </span>
                                        </p>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span
                                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${statusPillClass(
                                            paid ? "paid" : app.paymentStatus
                                          )}`}
                                        >
                                          Payment: {paid ? "Paid" : formatStatusLabel(app.paymentStatus, "Pending")}
                                        </span>
                                        <span
                                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${statusPillClass(
                                            effectiveStatus
                                          )}`}
                                        >
                                          Visa: {formatStatusLabel(effectiveStatus, "Pending")}
                                        </span>
                                      </div>
                                    </div>

                                    {/* 2. Stacked 3-Column Metrics Strip */}
                                    <div className="grid grid-cols-3 gap-3 bg-[#f8fafc]/80 border-b border-[#f1f5f9] px-4 py-2.5">
                                      <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                                          Fee
                                        </div>
                                        <div className="text-[13px] font-extrabold text-[#0b1220] mt-0.5">
                                          ₹{Number(app.fee || 0).toLocaleString("en-IN")}
                                        </div>
                                      </div>
                                      <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                                          Travelers
                                        </div>
                                        <div className="text-[13px] font-bold text-[#0b1220] mt-0.5">
                                          {totalTravellers} {totalTravellers === 1 ? "Traveler" : "Travelers"}
                                        </div>
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                                          Transaction ID
                                        </div>
                                        <div className="font-mono text-[11.5px] font-semibold text-[#334155] truncate mt-0.5">
                                          {app.transactionId && app.transactionId !== "pending"
                                            ? app.transactionId
                                            : "Not paid"}
                                        </div>
                                      </div>
                                    </div>

                                    {/* 3. Travelers & Documents */}
                                    <div className="px-4 py-3 space-y-2">
                                      <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                                        Travelers &amp; Documents ({totalTravellers})
                                      </div>

                                      <div className="space-y-1.5">
                                        {Array.from({ length: visibleTravelerCount }, (_, tIdx) => {
                                          const tNo = tIdx + 1;
                                          const tDoc = travellers.find((t) => Number(t?.travelerNo) === tNo) || {};
                                          const tName =
                                            String(tDoc.travelerName || "").trim() ||
                                            app.travelerNames?.[tIdx] ||
                                            `Traveler ${tNo}`;
                                          const docsCount = tDoc.documents
                                            ? Object.keys(tDoc.documents).filter((k) => Boolean(tDoc.documents[k])).length
                                            : 0;

                                          return (
                                            <div
                                              key={tNo}
                                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[#f8fafc] border border-[#e9edf3] text-[12px]"
                                            >
                                              <div className="flex items-center gap-2 min-w-0">
                                                <Plane size={13} className="text-[#2563eb] flex-shrink-0" />
                                                <span className="font-semibold text-[#0b1220] truncate">
                                                  {tNo}. {tName}
                                                </span>
                                                <span className="rounded-md bg-white border border-[#e2e8f0] px-1.5 py-0.5 text-[10.5px] font-medium text-[#64748b] shrink-0">
                                                  {docsCount} doc{docsCount === 1 ? "" : "s"}
                                                </span>
                                              </div>
                                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                                {tDoc.visaFilePath && (
                                                  <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10.5px] font-bold">
                                                    Visa Issued
                                                  </span>
                                                )}
                                                <span
                                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${statusPillClass(
                                                    tDoc.status
                                                  )}`}
                                                >
                                                  {formatStatusLabel(tDoc.status, "Pending")}
                                                </span>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      {totalTravellers > 2 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedTravelersMap((prev) => ({
                                              ...prev,
                                              [appKey]: !prev[appKey],
                                            }))
                                          }
                                          className="text-[11.5px] font-bold text-[#2563eb] hover:underline cursor-pointer"
                                        >
                                          {isExpanded
                                            ? "Show fewer travelers"
                                            : `+ Show ${totalTravellers - 2} more traveler${totalTravellers - 2 === 1 ? "" : "s"}`}
                                        </button>
                                      )}

                                      {String(app.adminEmailNote || "").trim() && (
                                        <div className="rounded-[10px] border border-[#cfe0ff] bg-[#eff4ff] px-3 py-2 text-[11.5px] text-[#0b1220]">
                                          <strong className="text-[#2563eb]">Admin Email Note: </strong>
                                          {app.adminEmailNote}
                                        </div>
                                      )}
                                    </div>

                                    {/* 4. Distinct Card Footer */}
                                    <div className="px-4 py-2.5 bg-[#f8fafc] border-t border-[#e9edf3] flex items-center justify-between gap-3">
                                      <span className="text-[11px] font-medium text-[#64748b]">
                                        Applied {app.createdAt ? fmtDate(app.createdAt) : "-"}
                                      </span>
                                      {typeof onOpenApplication === "function" && (
                                        <button
                                          type="button"
                                          onClick={() => onOpenApplication(app.id || app._id || app.applicationId)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#2563eb] hover:text-white text-[12px] font-bold transition-colors cursor-pointer"
                                        >
                                          <span>Open Full Application</span>
                                          <ExternalLink size={12} />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default UserDetailsDrawer;
