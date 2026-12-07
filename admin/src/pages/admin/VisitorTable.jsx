import { useState, useEffect, useCallback } from "react";
import { api } from "../../store/authStore";
import { Loader2, Eye } from "lucide-react";
import VisitorDetailDrawer from "./VisitorDetailDrawer";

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

const VisitorTable = ({ period }) => {
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedVisitor, setSelectedVisitor] = useState(null);

  const fetchVisitors = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(
        `/analytics/admin/visitors?period=${encodeURIComponent(period)}&page=${page}`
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
  }, [period, page]);

  useEffect(() => {
    setPage(1);
  }, [period]);

  useEffect(() => {
    fetchVisitors();
  }, [fetchVisitors]);

  return (
    <div className="bg-white border border-[#e9edf3] rounded-[14px] overflow-hidden">
      <div className="px-[18px] py-3.5 border-b border-[#e9edf3] flex justify-between items-center">
        <h4 className="text-[14.5px] font-bold text-[#0b1220]">Visitor Logs</h4>
        <span className="text-[12px] text-[#64748b]">{visitors.length} shown</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-[#f8fafc] border-b border-[#e9edf3]">
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                Visitor ID
              </th>
              <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                First Visit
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
                Status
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
                  No visitors found for this period.
                </td>
              </tr>
            ) : (
              visitors.map((v) => (
                <tr key={v.visitorId} className="hover:bg-[#f8fafc] transition-colors">
                  <td className="px-3.5 py-3 text-[12.5px] font-semibold text-[#0b1220] whitespace-nowrap">
                    {v.visitorId}
                  </td>
                  <td className="px-3.5 py-3 text-[12.5px] text-[#475569] whitespace-nowrap">
                    {v.firstVisitAt ? new Date(v.firstVisitAt).toLocaleDateString() : "-"}
                  </td>
                  <td className="px-3.5 py-3 text-[12.5px] text-[#475569] whitespace-nowrap">
                    {v.lastActiveAt ? new Date(v.lastActiveAt).toLocaleString() : "-"}
                  </td>
                  <td className="px-3.5 py-3 text-[12.5px] text-[#0b1220] whitespace-nowrap">
                    {v.country || "Unknown"}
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
              ))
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
