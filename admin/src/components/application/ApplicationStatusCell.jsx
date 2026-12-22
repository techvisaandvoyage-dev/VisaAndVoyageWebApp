import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, RotateCcw, Loader2, X, AlertTriangle, Lock } from "lucide-react";
import { getEffectiveTravellerCount } from "../../utils/applicationProgress";

const STATUS_STYLES = {
  approved: {
    label: "Approved",
    pill: "bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]",
    dot: "bg-[#10b981]",
  },
  partial_approved: {
    label: "Partially Approved",
    pill: "bg-[#f0fdfa] text-[#0f766e] border-[#99f6e4]",
    dot: "bg-[#14b8a6]",
  },
  review: {
    label: "Under Review",
    pill: "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
    dot: "bg-[#3b82f6]",
  },
  submitted: {
    label: "Submitted",
    pill: "bg-[#f5f3ff] text-[#6d28d9] border-[#ddd6fe]",
    dot: "bg-[#8b5cf6]",
  },
  pending: {
    label: "Pending",
    pill: "bg-[#fffbeb] text-[#b45309] border-[#fde68a]",
    dot: "bg-[#f59e0b]",
  },
  doc_pending: {
    label: "Docs Pending",
    pill: "bg-[#fffbeb] text-[#b45309] border-[#fde68a]",
    dot: "bg-[#f59e0b]",
  },
  pending_payment: {
    label: "Pending Payment",
    pill: "bg-[#fff7ed] text-[#c2410c] border-[#fed7aa]",
    dot: "bg-[#f97316]",
  },
  rejected: {
    label: "Rejected",
    pill: "bg-[#fef2f2] text-[#b91c1c] border-[#fecaca]",
    dot: "bg-[#ef4444]",
  },
  cancelled: {
    label: "Cancelled",
    pill: "bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]",
    dot: "bg-[#64748b]",
  },
  refunded: {
    label: "Refunded",
    pill: "bg-[#faf5ff] text-[#7e22ce] border-[#e9d5ff]",
    dot: "bg-[#a855f7]",
  },
};

const QUICK_STATUS_OPTIONS = [
  { key: "pending", label: "Pending / Docs Pending" },
  { key: "review", label: "Under Review" },
  { key: "submitted", label: "Submitted" },
  { key: "approved", label: "Approved" },
];

const ACTION_STATUS_OPTIONS = [
  { key: "rejected", label: "Rejected", hint: "Reject & optional refund" },
  { key: "cancelled", label: "Cancelled", hint: "Cancel & optional refund" },
  { key: "refunded", label: "Refunded", hint: "Issue full / partial refund" },
];

const normalizeStatusKey = (raw) => {
  const s = String(raw || "").trim().toLowerCase().replace(/\s+/g, "_");
  if (s === "under_review") return "review";
  if (["pending", "review", "submitted", "approved", "rejected", "cancelled"].includes(s)) {
    return s;
  }
  return "";
};

export const getApplicationStatusOverview = (booking, resolvedStatus = "pending", progress = null) => {
  const totalTravelers = getEffectiveTravellerCount(booking);
  const travellerDocs = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
  const rawAppStatus = normalizeStatusKey(booking?.status);

  const counts = {
    approved: 0,
    submitted: 0,
    review: 0,
    pending: 0,
    rejected: 0,
    cancelled: 0,
  };

  const travelers = Array.from({ length: totalTravelers }, (_, idx) => {
    const tNo = idx + 1;
    const doc = travellerDocs.find((d) => Number(d?.travelerNo) === tNo) || travellerDocs[idx] || null;
    let tStatus = normalizeStatusKey(doc?.status);
    if (doc?.visaFilePath && tStatus !== "rejected" && tStatus !== "cancelled") {
      tStatus = "approved";
    }
    if (!tStatus) {
      tStatus = normalizeStatusKey(resolvedStatus) || rawAppStatus || "pending";
    }
    if (rawAppStatus === "cancelled") {
      tStatus = "cancelled";
    }
    counts[tStatus] = (counts[tStatus] || 0) + 1;

    const fallbackName =
      (Array.isArray(booking?.travelerNames) && booking.travelerNames[idx]) ||
      (tNo === 1 ? [booking?.firstName, booking?.lastName].filter(Boolean).join(" ").trim() : "") ||
      `Traveler ${tNo}`;

    return {
      travelerNo: tNo,
      travelerName: String(doc?.travelerName || fallbackName).trim() || `Traveler ${tNo}`,
      status: tStatus,
      refundAmount: Number(doc?.refundAmount || 0),
    };
  });

  const paymentStatus = String(booking?.paymentStatus || "").trim().toLowerCase();
  const isPaymentDone = ["completed", "partial_refund", "paid", "success"].includes(paymentStatus) || booking?.isPaid === true;
  const refundAmount = Number(booking?.refundAmount || 0);
  const isFullRefund = paymentStatus === "refunded";
  const isPartialRefund = paymentStatus === "partial_refund";
  const isRefundPending = paymentStatus === "refund_pending";
  const hasRefund = isFullRefund || isPartialRefund || isRefundPending || refundAmount > 0;
  const docsMissing = progress ? !progress.allDocumentsUploaded : false;

  let primaryKey = normalizeStatusKey(resolvedStatus) || rawAppStatus || "pending";
  let primaryLabel = STATUS_STYLES[primaryKey]?.label || "Pending";

  if (rawAppStatus === "cancelled") {
    primaryKey = "cancelled";
    primaryLabel = "Cancelled";
  } else if (counts.approved === totalTravelers && totalTravelers > 0) {
    primaryKey = "approved";
    primaryLabel = totalTravelers > 1 ? `${counts.approved}/${totalTravelers} Approved` : "Approved";
  } else if (counts.approved > 0) {
    primaryKey = "partial_approved";
    primaryLabel = `${counts.approved}/${totalTravelers} Approved`;
  } else if (rawAppStatus === "rejected" || (totalTravelers > 0 && counts.rejected === totalTravelers)) {
    primaryKey = "rejected";
    primaryLabel = "Rejected";
  } else if (counts.rejected > 0 && totalTravelers > 1) {
    primaryKey = "rejected";
    primaryLabel = `${counts.rejected}/${totalTravelers} Rejected`;
  } else if (counts.cancelled > 0 && totalTravelers > 1) {
    primaryKey = "cancelled";
    primaryLabel =
      counts.cancelled === totalTravelers ? "Cancelled" : `${counts.cancelled}/${totalTravelers} Cancelled`;
  } else if (isFullRefund) {
    primaryKey = "refunded";
    primaryLabel = "Refunded";
  } else if (primaryKey === "pending") {
    if (!isPaymentDone) {
      primaryKey = "pending_payment";
      primaryLabel = "Pending Payment";
    } else if (docsMissing) {
      primaryKey = "doc_pending";
      primaryLabel = "Docs Pending";
    } else {
      primaryLabel = "Pending";
    }
  } else {
    primaryLabel = STATUS_STYLES[primaryKey]?.label || "Pending";
  }

  const breakdownParts = [];
  if (counts.approved > 0) breakdownParts.push(`${counts.approved} Appr`);
  if (counts.submitted > 0) breakdownParts.push(`${counts.submitted} Sub`);
  if (counts.review > 0) breakdownParts.push(`${counts.review} Rev`);
  if (counts.rejected > 0) breakdownParts.push(`${counts.rejected} Rej`);
  if (counts.cancelled > 0) breakdownParts.push(`${counts.cancelled} Canc`);
  if (counts.pending > 0) breakdownParts.push(`${counts.pending} Pend`);

  const searchableText = [
    primaryKey,
    primaryLabel,
    rawAppStatus,
    resolvedStatus,
    paymentStatus,
    hasRefund ? "refunded" : "",
    isPartialRefund ? "partial refund" : "",
    counts.approved > 0 && counts.approved < totalTravelers ? "partially approved" : "",
    breakdownParts.join(" "),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return {
    totalTravelers,
    travelers,
    counts,
    primaryKey,
    primaryLabel,
    breakdownParts,
    hasRefund,
    isFullRefund,
    isPartialRefund,
    isRefundPending,
    refundAmount,
    searchableText,
  };
};

export const ApplicationStatusCell = ({
  booking,
  resolvedStatus,
  progress = null,
  updating = false,
  onQuickStatusChange,
  onOpenActionModal,
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const overview = useMemo(
    () => getApplicationStatusOverview(booking, resolvedStatus, progress),
    [booking, resolvedStatus, progress]
  );

  const style = STATUS_STYLES[overview.primaryKey] || STATUS_STYLES.pending;
  const hasMixedTravelers =
    overview.totalTravelers > 1 &&
    Object.values(overview.counts).filter((c) => c > 0).length > 1;

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const menuWidth = 224;
      const estimatedHeight = 320;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow >= estimatedHeight || spaceBelow >= rect.top
          ? rect.bottom + 6
          : Math.max(12, rect.top - estimatedHeight - 6);
      const left = Math.min(
        Math.max(12, rect.right - menuWidth),
        window.innerWidth - menuWidth - 12
      );
      setMenuPos({ top, left });
    };

    updatePosition();

    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleScroll = () => updatePosition();

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open]);

  const segments = [
    { key: "approved", count: overview.counts.approved, color: "bg-[#10b981]" },
    { key: "submitted", count: overview.counts.submitted, color: "bg-[#8b5cf6]" },
    { key: "review", count: overview.counts.review, color: "bg-[#3b82f6]" },
    { key: "pending", count: overview.counts.pending, color: "bg-[#f59e0b]" },
    { key: "rejected", count: overview.counts.rejected, color: "bg-[#ef4444]" },
    { key: "cancelled", count: overview.counts.cancelled, color: "bg-[#94a3b8]" },
  ].filter((seg) => seg.count > 0);

  return (
    <div
      className="space-y-1"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={updating}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer hover:brightness-95 disabled:opacity-60 ${style.pill}`}
        title={
          hasMixedTravelers
            ? `${overview.breakdownParts.join(" · ")} — Click to update`
            : "Click to update application status"
        }
      >
        {updating ? (
          <Loader2 size={11} className="animate-spin shrink-0" />
        ) : (
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} />
        )}
        <span className="whitespace-nowrap">{overview.primaryLabel}</span>
        <ChevronDown
          size={11}
          className={`shrink-0 opacity-70 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {hasMixedTravelers && (
        <p className="text-[11px] text-[#64748b] whitespace-nowrap">
          {overview.breakdownParts.join(" · ")}
        </p>
      )}

      {open &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-[9999] w-56 rounded-2xl border border-[#e2e8f0] bg-white p-1.5 shadow-2xl"
          >
            <div className="px-2.5 py-2 border-b border-[#f1f5f9] mb-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0b1220]">
                <span>Update Status</span>
                <span className="text-[#64748b] font-semibold">
                  {overview.totalTravelers} {overview.totalTravelers === 1 ? "Traveler" : "Travelers"}
                </span>
              </div>
              {overview.totalTravelers > 1 && (
                <>
                  <div className="h-1.5 w-full rounded-full bg-[#e2e8f0] overflow-hidden flex">
                    {segments.map((seg) => (
                      <div
                        key={seg.key}
                        className={seg.color}
                        style={{ width: `${(seg.count / Math.max(1, overview.totalTravelers)) * 100}%` }}
                      />
                    ))}
                  </div>
                  <p className="text-[10.5px] text-[#64748b] truncate">
                    {overview.breakdownParts.join(" · ")}
                  </p>
                </>
              )}
            </div>

            <div className="space-y-0.5">
              {QUICK_STATUS_OPTIONS.map((opt) => {
                const optStyle = STATUS_STYLES[opt.key];
                const isCurrent =
                  overview.primaryKey === opt.key ||
                  (opt.key === "pending" && ["doc_pending", "pending_payment"].includes(overview.primaryKey));
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onQuickStatusChange?.(booking, opt.key);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-[#eff6ff] text-[#1d4ed8]"
                        : "text-[#0b1220] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${optStyle.dot}`} />
                      <span>{opt.label}</span>
                    </span>
                    {isCurrent && <Check size={13} className="text-[#2563eb]" />}
                  </button>
                );
              })}
            </div>

            <div className="my-1 border-t border-[#f1f5f9]" />

            <div className="space-y-0.5">
              {ACTION_STATUS_OPTIONS.map((opt) => {
                const optStyle = STATUS_STYLES[opt.key];
                const isCurrent =
                  overview.primaryKey === opt.key ||
                  (opt.key === "refunded" && overview.isFullRefund);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenActionModal?.(booking, opt.key);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-[#fef2f2] text-[#b91c1c]"
                        : "text-[#0b1220] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${optStyle.dot}`} />
                      <span>
                        <span className="block text-[12px] font-semibold leading-tight">{opt.label}</span>
                        <span className="block text-[10px] text-[#64748b] leading-tight">{opt.hint}</span>
                      </span>
                    </span>
                    {isCurrent && <Check size={13} />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const QuickStatusRefundModal = ({
  modalState,
  onClose,
  onSubmit,
  submitting = false,
  refundFailure = null,
  onClearRefundFailure,
}) => {
  const booking = modalState?.booking || null;
  const initialAction = modalState?.action || "cancelled";

  const [statusAction, setStatusAction] = useState("cancelled");
  const [issueRefund, setIssueRefund] = useState(false);
  const [scope, setScope] = useState("all");
  const [travelerNos, setTravelerNos] = useState([]);
  const [amount, setAmount] = useState("");
  const [refundMode, setRefundMode] = useState("manual");
  const [reason, setReason] = useState("");
  const [sendEmail, setSendEmail] = useState(true);

  const overview = useMemo(
    () => (booking ? getApplicationStatusOverview(booking, booking.status) : null),
    [booking]
  );

  const feeVal = Number(booking?.totalAmount ?? booking?.fee ?? 0);
  const alreadyRefunded = Number(booking?.refundAmount || 0);
  const remainingRefundable = Math.max(0, feeVal - alreadyRefunded);
  const canIssueRefund =
    Boolean(booking) &&
    ["completed", "partial_refund", "paid", "success"].includes(
      String(booking?.paymentStatus || "").toLowerCase()
    ) &&
    remainingRefundable > 0;

  useEffect(() => {
    if (!booking) return;
    const isRefundDefault = initialAction === "refunded";
    setStatusAction(isRefundDefault ? "none" : initialAction);
    setIssueRefund(Boolean(canIssueRefund && isRefundDefault));
    setScope("all");
    setTravelerNos([]);
    setAmount(remainingRefundable > 0 ? String(remainingRefundable) : feeVal > 0 ? String(feeVal) : "");
    const txId = String(booking?.transactionId || booking?.paymentIntentId || "");
    setRefundMode(txId.startsWith("pay_") ? "auto" : "manual");
    setReason(booking?.refundReason || "");
    setSendEmail(true);
  }, [booking, initialAction, canIssueRefund, remainingRefundable, feeVal]);

  if (!booking || !overview) return null;

  const toggleTraveler = (tNo) => {
    setTravelerNos((prev) => {
      const next = prev.includes(tNo) ? prev.filter((n) => n !== tNo) : [...prev, tNo];
      if (next.length > 0 && overview.totalTravelers > 0 && remainingRefundable > 0) {
        const suggested = Math.min(
          remainingRefundable,
          Math.round((feeVal / overview.totalTravelers) * next.length)
        );
        setAmount(String(suggested));
      }
      return next;
    });
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmit?.({
      booking,
      statusAction,
      issueRefund,
      scope,
      travelerNos: scope === "specific" ? travelerNos : [],
      amount: issueRefund ? Number(amount) : undefined,
      refundMode,
      reason,
      sendEmailNotification: sendEmail,
    });
  };

  const applicantName =
    [booking.firstName, booking.lastName].filter(Boolean).join(" ").trim() ||
    booking.userName ||
    booking.email ||
    "Applicant";

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={() => !submitting && onClose?.()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e9edf3] bg-[#f8fafc]">
          <div>
            <h3 className="text-[15px] font-bold text-[#0b1220]">
              Update Application Status &amp; Refund
            </h3>
            <p className="text-[12px] text-[#64748b] mt-0.5">
              #{booking.applicationId || booking._id} · {applicantName} · {booking.countryName}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748b] hover:bg-[#e2e8f0]/60 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Status Action */}
          <div>
            <label className="block text-[11.5px] font-bold uppercase tracking-wide text-[#475569] mb-2">
              1. Visa / Application Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "none", label: "Refund Only", sub: "Keep current status" },
                { key: "cancelled", label: "Cancelled", sub: "Mark cancelled" },
                { key: "rejected", label: "Rejected", sub: "Mark rejected" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusAction(opt.key)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                    statusAction === opt.key
                      ? "border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]"
                      : "border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
                  }`}
                >
                  <div className="text-[12px] font-bold">{opt.label}</div>
                  <div className="text-[10.5px] opacity-75">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Scope (when multiple travelers) */}
          {overview.totalTravelers > 1 && (
            <div>
              <label className="block text-[11.5px] font-bold uppercase tracking-wide text-[#475569] mb-2">
                2. Apply To
              </label>
              <div className="flex gap-2 mb-2">
                {[
                  { key: "all", label: `All Travelers (${overview.totalTravelers})` },
                  { key: "specific", label: "Specific Travelers" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setScope(opt.key)}
                    className={`flex-1 rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                      scope === opt.key
                        ? "border-[#0f172a] bg-[#0f172a] text-white"
                        : "border-[#e2e8f0] text-[#334155] hover:bg-[#f8fafc]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {scope === "specific" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                  {overview.travelers.map((t) => {
                    const checked = travelerNos.includes(t.travelerNo);
                    const tStyle = STATUS_STYLES[t.status] || STATUS_STYLES.pending;
                    return (
                      <button
                        key={t.travelerNo}
                        type="button"
                        onClick={() => toggleTraveler(t.travelerNo)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                          checked
                            ? "border-[#2563eb] bg-[#eff6ff] text-[#0b1220]"
                            : "border-[#e2e8f0] bg-white text-[#334155]"
                        }`}
                      >
                        <span className="truncate font-semibold">
                          {t.travelerNo}. {t.travelerName}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${tStyle.pill}`}>
                          {tStyle.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Money Refund Toggle & Fields */}
          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-[12.5px] font-bold text-[#0b1220]">Issue Money Refund</div>
                <div className="text-[11px] text-[#64748b]">
                  {canIssueRefund
                    ? `Paid: ₹${feeVal.toLocaleString("en-IN")} · Remaining refundable: ₹${remainingRefundable.toLocaleString("en-IN")}`
                    : booking.paymentStatus === "refunded"
                    ? "This application is already fully refunded."
                    : "No completed payment found to refund."}
                </div>
              </div>
              <input
                type="checkbox"
                checked={issueRefund}
                disabled={!canIssueRefund}
                onChange={(e) => setIssueRefund(e.target.checked)}
                className="h-4 w-4 accent-[#2563eb]"
              />
            </label>

            {issueRefund && canIssueRefund && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Refund Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={remainingRefundable}
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[13px] font-semibold text-[#0b1220] focus:border-[#2563eb] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Refund Mode
                  </label>
                  <select
                    value={refundMode}
                    onChange={(e) => setRefundMode(e.target.value)}
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[13px] font-semibold text-[#0b1220] focus:border-[#2563eb] focus:outline-none"
                  >
                    {String(booking?.transactionId || "").startsWith("pay_") && (
                      <option value="auto">Razorpay Auto Refund</option>
                    )}
                    <option value="manual">Manual Refund Record</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Reason */}
          <div>
            <label className="block text-[11.5px] font-bold uppercase tracking-wide text-[#475569] mb-1.5">
              Reason / Remark (Optional)
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Cancelled by admin / Refund processed..."
              className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[12.5px] text-[#0b1220] focus:border-[#2563eb] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-[12px] font-medium text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="h-4 w-4 accent-[#2563eb]"
            />
            <span>Send status / refund email notification to applicant</span>
          </label>

          {refundFailure && (
            <div
              role="alert"
              className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12px] text-[#991b1b] space-y-1"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#b91c1c]">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{refundFailure.title || "Refund Failed"}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#fca5a5] bg-white px-2 py-0.5 text-[10px] font-bold text-[#b91c1c]">
                    <Lock size={9} />
                    Admin Only
                  </span>
                  {onClearRefundFailure && (
                    <button
                      type="button"
                      onClick={onClearRefundFailure}
                      className="p-0.5 rounded hover:bg-[#fee2e2] text-[#b91c1c] cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[12px] font-semibold text-[#7f1d1d]">
                Reason: {refundFailure.reason}
              </p>
              {refundFailure.hint && (
                <p className="text-[11px] text-[#991b1b]/85">{refundFailure.hint}</p>
              )}
              <p className="text-[10.5px] text-[#991b1b]/75">
                Visible to Admins only — not shown to the applicant.
              </p>
            </div>
          )}

          {!canIssueRefund && statusAction === "none" && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800">
              <AlertTriangle size={14} className="shrink-0" />
              <span>Select Cancelled or Rejected to update an unpaid/already-refunded application.</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f1f5f9]">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#e2e8f0] text-[12.5px] font-semibold text-[#475569] hover:bg-[#f8fafc] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (statusAction === "none" && !issueRefund)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563eb] text-white text-[12.5px] font-bold hover:bg-[#1d4ed8] disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              <span>
                {submitting
                  ? "Processing..."
                  : issueRefund && statusAction !== "none"
                  ? `Refund & Mark ${statusAction === "rejected" ? "Rejected" : "Cancelled"}`
                  : issueRefund
                  ? "Confirm Refund"
                  : statusAction === "rejected"
                  ? "Mark Rejected"
                  : "Mark Cancelled"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
