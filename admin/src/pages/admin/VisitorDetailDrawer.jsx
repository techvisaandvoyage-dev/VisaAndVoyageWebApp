import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { api } from "../../store/authStore";
import {
  Loader2,
  X,
  Clock,
  ChevronRight,
  User,
  Globe,
  FileText,
  CreditCard,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import UserDetailsDrawer from "../../components/admin/UserDetailsDrawer";
import ApplicationDetailsDrawer from "../../components/application/ApplicationDetailsDrawer";

const KEY_ACTION_TYPES = new Set([
  "registration_completed",
  "login_completed",
  "country_selected",
  "visa_selected",
  "start_application",
  "name_entered",
  "traveler_details_completed",
  "document_uploaded",
  "payment_summary_viewed",
  "payment_started",
  "payment_completed",
  "application_submitted",
  "application_under_review",
  "application_approved",
  "application_rejected",
]);

const formatFriendlyPage = (pagePath) => {
  const p = String(pagePath || "").trim();
  if (!p || p === "/") return "Home Page";
  if (p === "/dashboard") return "User Dashboard";
  if (p === "/profile") return "Profile Settings";
  if (p.startsWith("/dashboard/application/")) return "Application Workspace";
  if (p.startsWith("/apply")) return "Visa Application Form";
  if (p.startsWith("/visas/") || p.startsWith("/country/")) {
    const slug = p.split("/").filter(Boolean).pop() || "";
    const nice = slug
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return nice ? `${nice} Visa Page` : "Country Visa Page";
  }
  if (p === "/login") return "Login Page";
  if (p === "/register") return "Registration Page";
  return p;
};

const formatTimeShort = (ts) => {
  if (!ts) return "-";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDateShort = (ts) => {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const getEventVisual = (type) => {
  const t = String(type || "");
  if (t.includes("payment")) return { Icon: CreditCard, cls: "bg-[#dbeafe] text-[#1d4ed8]" };
  if (t.includes("approved") || t.includes("submitted"))
    return { Icon: CheckCircle2, cls: "bg-[#dcfce7] text-[#15803d]" };
  if (t.includes("registration") || t.includes("login"))
    return { Icon: User, cls: "bg-[#e0e7ff] text-[#4338ca]" };
  if (t.includes("application") || t.includes("document") || t.includes("traveler"))
    return { Icon: FileText, cls: "bg-[#eff4ff] text-[#2563eb]" };
  return { Icon: Globe, cls: "bg-[#f8fafc] text-[#64748b]" };
};

const collapseEvents = (rawEvents = []) => {
  const collapsed = [];
  for (const ev of rawEvents) {
    const type = String(ev?.eventType || "event");
    const page = String(ev?.page || "");
    const country = String(ev?.country || "");
    const visaType = String(ev?.visaType || "");
    const signature = `${type}::${page}::${country}::${visaType}`;
    const prev = collapsed[collapsed.length - 1];

    if (prev && prev.signature === signature) {
      prev.count += 1;
      prev.endTimestamp = ev.timestamp;
    } else {
      collapsed.push({
        id: ev._id || `${signature}-${collapsed.length}`,
        signature,
        eventType: type,
        page,
        country,
        visaType,
        startTimestamp: ev.timestamp,
        endTimestamp: ev.timestamp,
        count: 1,
      });
    }
  }
  return collapsed;
};

const VisitorDetailDrawer = ({ visitorId, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("highlights"); // "highlights" | "all"
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedAppId, setSelectedAppId] = useState(null);

  useEffect(() => {
    if (visitorId) fetchDetails();
  }, [visitorId]);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/analytics/admin/visitors/${visitorId}`);
      if (res.data?.success) {
        setData(res.data);
        const evs = Array.isArray(res.data.events) ? res.data.events : [];
        const hasHighlights = evs.some((e) => KEY_ACTION_TYPES.has(e?.eventType));
        setViewMode(hasHighlights ? "highlights" : "all");
      }
    } catch (e) {
      console.error("Failed to fetch visitor details:", e);
    } finally {
      setLoading(false);
    }
  };

  const allCollapsed = useMemo(
    () => collapseEvents(Array.isArray(data?.events) ? data.events : []).reverse(),
    [data?.events]
  );

  const highlightEvents = useMemo(
    () =>
      collapseEvents(
        (Array.isArray(data?.events) ? data.events : []).filter((e) =>
          KEY_ACTION_TYPES.has(e?.eventType)
        )
      ).reverse(),
    [data?.events]
  );

  const displayedEvents = viewMode === "highlights" ? highlightEvents : allCollapsed;

  const linkedUserObj =
    data?.visitor?.userId && typeof data.visitor.userId === "object"
      ? data.visitor.userId
      : data?.visitor?.userId
      ? { _id: data.visitor.userId }
      : null;

  const linkedDisplayName = linkedUserObj
    ? String(linkedUserObj.name || "").trim() ||
      [linkedUserObj.firstName, linkedUserObj.lastName].filter(Boolean).join(" ").trim() ||
      linkedUserObj.email ||
      "Registered User"
    : "";

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9998] flex justify-end">
        <div className="absolute inset-0 bg-black/35" onClick={onClose} />

        <div className="relative w-full max-w-md bg-white border-l border-[#e9edf3] h-full shadow-[-8px_0_30px_rgba(0,0,0,0.12)] flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-[#e9edf3] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-[17px] tracking-[-0.02em] text-[#0b1220]">
                    Visitor {visitorId}
                  </h3>
                  {linkedUserObj ? (
                    <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#dbeafe] text-[#1d4ed8]">
                      Registered
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#fef3c7] text-[#b45309]">
                      Guest
                    </span>
                  )}
                </div>

                {linkedUserObj && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-[12px] text-[#64748b] truncate max-w-[230px]">
                      {linkedDisplayName}
                      {linkedUserObj.email && linkedDisplayName !== linkedUserObj.email
                        ? ` · ${linkedUserObj.email}`
                        : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedUser(linkedUserObj)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] hover:bg-[#dbeafe] text-[11.5px] font-bold transition-colors cursor-pointer"
                    >
                      <User size={12} />
                      <span>View Profile</span>
                      <ChevronRight size={12} />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] grid place-items-center flex-shrink-0 transition-colors cursor-pointer"
                aria-label="Close visitor details"
              >
                <X size={16} />
              </button>
            </div>

            {/* Clean Segmented Filter */}
            <div className="inline-flex w-full bg-[#f8fafc] border border-[#e9edf3] rounded-[10px] p-0.5 gap-1">
              <button
                type="button"
                onClick={() => setViewMode("highlights")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
                  viewMode === "highlights"
                    ? "bg-[#2563eb] text-white"
                    : "text-[#64748b] hover:text-[#0b1220]"
                }`}
              >
                <Sparkles size={12} />
                <span>Key Actions ({highlightEvents.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("all")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
                  viewMode === "all"
                    ? "bg-[#2563eb] text-white"
                    : "text-[#64748b] hover:text-[#0b1220]"
                }`}
              >
                <Clock size={12} />
                <span>All Activity ({allCollapsed.length})</span>
              </button>
            </div>
          </div>

          {/* Deduplicated Clean Timeline */}
          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-7 h-7 animate-spin text-[#2563eb]" />
              </div>
            ) : displayedEvents.length === 0 ? (
              <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-6 text-center space-y-2">
                <p className="text-[13px] font-semibold text-[#0b1220]">
                  {viewMode === "highlights"
                    ? "No key application actions yet"
                    : "No activity recorded yet."}
                </p>
                {viewMode === "highlights" && allCollapsed.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewMode("all")}
                    className="text-[12px] font-bold text-[#2563eb] hover:underline cursor-pointer"
                  >
                    View {allCollapsed.length} browsing step{allCollapsed.length === 1 ? "" : "s"} →
                  </button>
                )}
              </div>
            ) : (
              <div className="relative pl-6 space-y-3">
                <div
                  aria-hidden="true"
                  className="absolute left-[11px] top-3 bottom-3 w-[1.5px]"
                  style={{ backgroundColor: "var(--vv-line, #e9edf3)" }}
                />

                {displayedEvents.map((ev) => {
                  const { Icon, cls } = getEventVisual(ev.eventType);
                  const isPageView = ev.eventType === "page_view";
                  const title = isPageView
                    ? `Visited ${formatFriendlyPage(ev.page)}`
                    : String(ev.eventType || "event").replace(/_/g, " ");

                  const startTime = formatTimeShort(ev.startTimestamp);
                  const endTime = formatTimeShort(ev.endTimestamp);
                  const dateLabel = formatDateShort(ev.endTimestamp || ev.startTimestamp);
                  const timeRange =
                    ev.count > 1 && startTime !== endTime
                      ? `${startTime} – ${endTime}`
                      : startTime;

                  return (
                    <div key={ev.id} className="relative">
                      <div
                        className={`absolute -left-6 top-2.5 w-6 h-6 rounded-full grid place-items-center border border-[#e9edf3] ${cls}`}
                      >
                        <Icon size={12} />
                      </div>

                      <div className="bg-[#f8fafc] rounded-[12px] px-3.5 py-2.5 border border-[#e9edf3]">
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="font-bold text-[#0b1220] text-[12.5px] capitalize">
                              {title}
                            </span>
                            {ev.count > 1 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#eff4ff] text-[#2563eb] text-[10.5px] font-extrabold">
                                ×{ev.count}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#64748b] whitespace-nowrap flex-shrink-0">
                            {dateLabel ? `${dateLabel} · ` : ""}
                            {timeRange}
                          </span>
                        </div>

                        {ev.country && (
                          <p className="text-[11.5px] text-[#475569] mt-1 flex items-center gap-1">
                            <span>{ev.country}</span>
                            {ev.visaType && (
                              <>
                                <ChevronRight size={11} />
                                <span>{ev.visaType}</span>
                              </>
                            )}
                          </p>
                        )}

                        {!isPageView && ev.page && (
                          <p className="text-[11px] text-[#64748b] mt-0.5 truncate">
                            On {formatFriendlyPage(ev.page)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Nested Registered User Profile Drawer */}
      <UserDetailsDrawer
        userId={selectedUser?._id}
        summaryUser={selectedUser}
        onOpenApplication={(appId) => setSelectedAppId(appId)}
        onClose={() => setSelectedUser(null)}
      />

      {/* Nested Application Details Drawer */}
      <ApplicationDetailsDrawer
        appId={selectedAppId}
        onClose={() => setSelectedAppId(null)}
      />
    </>,
    document.body
  );
};

export default VisitorDetailDrawer;
