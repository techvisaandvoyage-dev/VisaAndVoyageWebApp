import { useState, useEffect, useCallback } from "react";
import { api } from "../../store/authStore";
import { Loader2, Eye, Filter, UserPlus, UserCheck, UserX } from "lucide-react";
import VisitorDetailDrawer from "./VisitorDetailDrawer";
import ThemeSelect from "../../components/ui/ThemeSelect";

const STATUS_PILL_CLASS = (status) => {
  const s = String(status || "").toLowerCase();
  if (["paid", "completed", "approved", "converted", "active"].includes(s)) {
    return "bg-[#dbeafe] text-[#1d4ed8]";
  }
  if (["failed", "rejected", "abandoned"].includes(s)) {
    return "bg-[#fee2e2] text-[#b91c1c]";
  }
  if (["under_review", "review", "submitted"].includes(s)) {
    return "bg-[#e0e7ff] text-[#4338ca]";
  }
  return "bg-[#fef3c7] text-[#b45309]";
};

const VISITOR_TYPE_META = {
  new_signup: {
    label: "New Signup",
    cls: "bg-[#dcfce7] text-[#15803d]",
    Icon: UserPlus,
  },
  returning_user: {
    label: "Returning User",
    cls: "bg-[#dbeafe] text-[#1d4ed8]",
    Icon: UserCheck,
  },
  guest: {
    label: "Guest Visitor",
    cls: "bg-[#fef3c7] text-[#b45309]",
    Icon: UserX,
  },
};

const VisitorTable = ({ period }) => {
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [visitorType, setVisitorType] = useState("all");
  const [selectedVisitor, setSelectedVisitor] = useState(null);

  const fetchVisitors = useCallback(async () => {
    try {
      setLoading(true);
      const typeParam = visitorType !== "all" ? `&visitorType=${encodeURIComponent(visitorType)}` : "";
      const res = await api.get(
        `/analytics/admin/visitors?period=${encodeURIComponent(period)}&page=${page}${typeParam}`
      );
      if (res.data?.success) {
        setVisitors(Array.isArray(res.data.visitors) ? res.data.visitors : []);
        setTotalPages(res.data.pages || 1);
      }
    } catch (e) {
      console.error("Failed to fetch visitors:", e);
    } finally {
      setLoading(false);
    }
  }, [period, page, visitorType]);

  useEffect(() => {
    setPage(1);
  }, [period, visitorType]);

  useEffect(() => {
    fetchVisitors();
  }, [fetchVisitors]);

  return (
    <div className="bg-white border border-[#e9edf3] rounded-[14px] overflow-hidden">
      <div className="px-[18px] py-3.5 border-b border-[#e9edf3] flex flex-wrap justify-between items-center gap-3">
        <div>
          <h4 className="text-[14.5px] font-bold text-[#0b1220]">Visitor Activity &amp; Identity Logs</h4>
          <p className="text-[11.5px] text-[#64748b]">
            Shows whether each visitor is a Guest, a New Signup, or a Returning Registered Member.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSelect
            value={visitorType}
            onChange={setVisitorType}
            icon={Filter}
            menuAlign="right"
            options={[
              { value: "all", label: "All Visitors" },
              { value: "guest", label: "Guests Only" },
              { value: "new_signup", label: "New Signups" },
              { value: "returning_user", label: "Returning Members" },
            ]}
          />
          <span className="text-[12px] text-[#64748b] whitespace-nowrap">{visitors.length} shown</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-[#f8fafc] border-b border-[#e9edf3]">
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Visitor ID
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Identity / Type
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Last Active
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Country
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Device / OS
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Stage
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b] text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e9edf3]">
            {loading ? (
              <tr>
                <td colSpan="7" className="px-4 py-10 text-center">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#2563eb]" />
                </td>
              </tr>
            ) : visitors.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-4 py-10 text-center text-[12.5px] text-[#64748b]">
                  No visitors found for this filter and period.
                </td>
              </tr>
            ) : (
              visitors.map((v) => {
                const typeKey = v.visitorType || (v.userId ? "returning_user" : "guest");
                const typeMeta = VISITOR_TYPE_META[typeKey] || VISITOR_TYPE_META.guest;
                const TypeIcon = typeMeta.Icon;

                return (
                  <tr key={v.visitorId} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="px-3.5 py-3 text-[12.5px] font-mono font-semibold text-[#0b1220] whitespace-nowrap">
                      {v.visitorId}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${typeMeta.cls}`}
                        >
                          <TypeIcon size={11} />
                          {typeMeta.label}
                        </span>
                        {v.displayName && v.displayName !== "Guest Visitor" && (
                          <span className="text-[12px] font-semibold text-[#0b1220]">
                            {v.displayName}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-[12.5px] text-[#475569] whitespace-nowrap">
                      {v.lastActiveAt ? new Date(v.lastActiveAt).toLocaleString("en-IN") : "-"}
                    </td>
                    <td className="px-3.5 py-3 text-[12.5px] text-[#0b1220] whitespace-nowrap">
                      {v.country && v.country !== "Unknown" ? (
                        v.country
                      ) : (
                        <span className="text-[#64748b]">Home</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-[12.5px] text-[#475569] whitespace-nowrap">
                      {v.device || "-"} / {v.os || "-"}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${STATUS_PILL_CLASS(
                          v.status
                        )}`}
                      >
                        {v.status || "Active"}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedVisitor(v.visitorId)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[9px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] text-[12px] font-bold transition-colors cursor-pointer"
                      >
                        <Eye size={14} />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-[18px] py-3 border-t border-[#e9edf3] flex justify-between items-center text-[12px]">
        <span className="text-[#64748b]">
          Page {page} of {totalPages || 1}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 rounded-[9px] border border-[#e9edf3] bg-white text-[#0b1220] font-semibold hover:bg-[#f8fafc] disabled:opacity-45 cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="px-3 py-1.5 rounded-[9px] border border-[#e9edf3] bg-white text-[#0b1220] font-semibold hover:bg-[#f8fafc] disabled:opacity-45 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {selectedVisitor && (
        <VisitorDetailDrawer
          visitorId={selectedVisitor}
          onClose={() => setSelectedVisitor(null)}
        />
      )}
    </div>
  );
};

export default VisitorTable;
