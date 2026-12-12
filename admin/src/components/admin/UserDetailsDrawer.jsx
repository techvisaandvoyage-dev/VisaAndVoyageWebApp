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
} from "lucide-react";
import { api } from "../../store/authStore";
import { fmtDate } from "../../utils/formatDate";
import ProfileAvatar from "../ui/ProfileAvatar";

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
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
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
  const formattedPhone = user?.phone
    ? String(user.phone).replace(/\D/g, "").length === 10
      ? `+91 ${String(user.phone).replace(/\D/g, "").slice(0, 5)} ${String(user.phone).replace(/\D/g, "").slice(5)}`
      : user.phone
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
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] border border-[#e9edf3] text-[#0b1220]">
                              {user.authProvider || "Email / OTP"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 mt-1 text-[12px] text-[#64748b]">
                            {user.email && (
                              <span className="inline-flex items-center gap-1 break-all">
                                <Mail size={12} /> {user.email}
                              </span>
                            )}
                            {user.phone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone size={12} /> {formattedPhone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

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
                            ["Account ID", user.accountId ? `#${user.accountId}` : "N/A"],
                            ["Email", user.email || "N/A"],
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
                    <div className="space-y-3">
                      {applications.length === 0 ? (
                        <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-8 text-center text-[13px] text-[#64748b]">
                          This user has not created any visa applications yet.
                        </div>
                      ) : (
                        applications.map((app) => {
                          const appNo = app.applicationId || app._id || app.id;
                          const paid = isAppPaid(app);
                          const travellers = Array.isArray(app.travellerDocuments)
                            ? app.travellerDocuments
                            : [];
                          const totalTravellers = Math.max(
                            1,
                            Number(app.travellerCount || 0),
                            travellers.length
                          );

                          return (
                            <div
                              key={app._id || app.id || appNo}
                              className="rounded-[14px] border border-[#e9edf3] bg-white p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2.5">
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-lg">{app.flagEmoji}</span>
                                    <h4 className="text-[15px] font-extrabold text-[#0b1220]">
                                      {app.countryName || "Visa"} Application
                                    </h4>
                                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#f8fafc] border border-[#e9edf3] text-[#64748b]">
                                      #{appNo}
                                    </span>
                                  </div>
                                  <p className="text-[12px] text-[#64748b] mt-0.5">
                                    {app.visaType || "Visa"} · Travel:{" "}
                                    {app.travelDate ? fmtDate(app.travelDate) : "-"}
                                    {app.returnDate ? ` → ${fmtDate(app.returnDate)}` : ""}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusPillClass(
                                      paid ? "paid" : app.paymentStatus
                                    )}`}
                                  >
                                    {paid ? "Paid" : app.paymentStatus || "Pending"}
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusPillClass(
                                      app.status
                                    )}`}
                                  >
                                    {app.status || "Pending"}
                                  </span>
                                </div>
                              </div>

                              {/* Financial & Meta strip */}
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-[10px] bg-[#f8fafc] border border-[#e9edf3] px-3 py-2 text-[12px]">
                                <div>
                                  <span className="text-[#64748b]">Fee: </span>
                                  <strong className="text-[#0b1220]">
                                    ₹{Number(app.fee || 0).toLocaleString("en-IN")}
                                  </strong>
                                </div>
                                <div>
                                  <span className="text-[#64748b]">Travelers: </span>
                                  <strong className="text-[#0b1220]">{totalTravellers}</strong>
                                </div>
                                <div className="col-span-2 sm:col-span-1 truncate">
                                  <span className="text-[#64748b]">TXN: </span>
                                  <strong className="font-mono text-[11px] text-[#0b1220]">
                                    {app.transactionId && app.transactionId !== "pending"
                                      ? app.transactionId
                                      : "N/A"}
                                  </strong>
                                </div>
                              </div>

                              {/* Travelers Breakdown */}
                              <div className="space-y-1.5">
                                {Array.from({ length: totalTravellers }, (_, idx) => {
                                  const tNo = idx + 1;
                                  const tDoc = travellers.find((t) => Number(t?.travelerNo) === tNo) || {};
                                  const tName =
                                    String(tDoc.travelerName || "").trim() ||
                                    app.travelerNames?.[idx] ||
                                    `Traveler ${tNo}`;
                                  const docsCount = tDoc.documents
                                    ? Object.keys(tDoc.documents).filter((k) => Boolean(tDoc.documents[k])).length
                                    : 0;

                                  return (
                                    <div
                                      key={tNo}
                                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-[9px] border border-[#e9edf3] text-[12px]"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <Plane size={13} className="text-[#2563eb] flex-shrink-0" />
                                        <span className="font-semibold text-[#0b1220] truncate">
                                          {tNo}. {tName}
                                        </span>
                                        <span className="text-[#64748b] text-[11px]">
                                          ({docsCount} doc{docsCount === 1 ? "" : "s"})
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
                                          {tDoc.status || "Pending"}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {String(app.adminEmailNote || "").trim() && (
                                <div className="rounded-[9px] border border-[#cfe0ff] bg-[#eff4ff] px-3 py-2 text-[11.5px] text-[#0b1220]">
                                  <strong className="text-[#2563eb]">Admin Email Note: </strong>
                                  {app.adminEmailNote}
                                </div>
                              )}

                              {typeof onOpenApplication === "function" && (
                                <div className="flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => onOpenApplication(app.id || app._id || app.applicationId)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] text-[12px] font-bold transition-colors cursor-pointer"
                                  >
                                    <span>Open Full Application</span>
                                    <ExternalLink size={12} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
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
