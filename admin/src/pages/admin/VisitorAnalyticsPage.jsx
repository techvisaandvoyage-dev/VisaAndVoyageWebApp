import { useState, useEffect, useCallback } from "react";
import { Loader2, Users, FileText, IndianRupee, Clock, TrendingUp, CheckCircle2, XCircle } from "lucide-react";
import { api } from "../../store/authStore";
import VisitorTable from "./VisitorTable";

const PERIOD_OPTIONS = [
  { label: "Today", value: "Today" },
  { label: "7D", value: "7 Days" },
  { label: "30D", value: "30 Days" },
  { label: "3M", value: "3 Months" },
  { label: "6M", value: "6 Months" },
  { label: "1Y", value: "1 Year" },
];

const VisitorAnalyticsPage = () => {
  const [period, setPeriod] = useState("30 Days");
  const [overviewData, setOverviewData] = useState(null);
  const [funnelData, setFunnelData] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, funnelRes] = await Promise.all([
        api.get(`/analytics/admin/overview?period=${encodeURIComponent(period)}`),
        api.get(`/analytics/admin/funnel?period=${encodeURIComponent(period)}`),
      ]);

      if (overviewRes.data?.success) setOverviewData(overviewRes.data.data);
      if (funnelRes.data?.success && Array.isArray(funnelRes.data.funnel)) {
        setFunnelData(funnelRes.data.funnel);
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading && !overviewData) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-7 h-7 animate-spin text-[#2563eb]" />
      </div>
    );
  }

  const maxFunnelCount = Math.max(
    1,
    ...funnelData.map((step) => Number(step?.count) || 0)
  );

  return (
    <div className="space-y-4">
      {/* ── Page Header + Segmented Period Switcher ───────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-[-0.045em] text-[#0b1220] leading-tight">
            Visitor Analytics
          </h2>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            Visitors, conversion funnel, and session activity for the selected period.
          </p>
        </div>

        <div className="inline-flex flex-wrap bg-[#f8fafc] border border-[#e9edf3] rounded-[11px] p-[3px] gap-0.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 text-[12px] font-semibold rounded-[8px] transition-all cursor-pointer ${
                period === opt.value
                  ? "bg-[#2563eb] text-white"
                  : "text-[#64748b] hover:text-[#0b1220]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Primary 3-Card Row (Prototype st grid) ────────────── */}
      {overviewData && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                  Total Visitors
                </span>
                <div className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                  <Users size={16} />
                </div>
              </div>
              <b className="block text-[26px] font-extrabold tracking-[-0.04em] text-[#0b1220] leading-tight">
                {Number(overviewData.totalVisitors || 0).toLocaleString("en-IN")}
              </b>
              <span className="text-[12px] text-[#64748b] mt-1 block">
                {overviewData.totalRegistrations || 0} registrations ({overviewData.registrationRate || 0}%)
              </span>
            </div>

            <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                  Applications Started
                </span>
                <div className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                  <FileText size={16} />
                </div>
              </div>
              <b className="block text-[26px] font-extrabold tracking-[-0.04em] text-[#0b1220] leading-tight">
                {Number(overviewData.totalApplications || 0).toLocaleString("en-IN")}
              </b>
              <span className="text-[12px] text-[#64748b] mt-1 block">
                {overviewData.conversionRate || 0}% completion rate
              </span>
            </div>

            <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                  Period Revenue
                </span>
                <div className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                  <IndianRupee size={16} />
                </div>
              </div>
              <b className="block text-[26px] font-extrabold tracking-[-0.04em] text-[#0b1220] leading-tight">
                ₹{Number(overviewData.totalRevenue || 0).toLocaleString("en-IN")}
              </b>
              <span className="text-[12px] text-[#64748b] mt-1 block">
                {overviewData.approvedApplications || 0} approved · {overviewData.pendingApplications || 0} submitted
              </span>
            </div>
          </div>

          {/* ── Secondary Status Strip (Preserves all KPI metrics) ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Registrations", value: overviewData.totalRegistrations || 0, icon: Users },
              { label: "Pending / Submitted", value: overviewData.pendingApplications || 0, icon: Clock },
              { label: "Approved Apps", value: overviewData.approvedApplications || 0, icon: CheckCircle2 },
              { label: "Rejected Apps", value: overviewData.rejectedApplications || 0, icon: XCircle },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="bg-[#f8fafc] border border-[#e9edf3] rounded-[12px] px-4 py-3 flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                    {label}
                  </div>
                  <div className="text-[18px] font-extrabold text-[#0b1220] mt-0.5">
                    {value}
                  </div>
                </div>
                <Icon size={17} className="text-[#2563eb] opacity-80" />
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── Visitor Funnel (Prototype horizontal bar style) ────── */}
      <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h4 className="text-[14.5px] font-bold text-[#0b1220] flex items-center gap-2">
            <TrendingUp size={16} className="text-[#2563eb]" />
            Visitor Funnel
          </h4>
          <span className="text-[11.5px] font-semibold text-[#64748b]">{period}</span>
        </div>

        {funnelData.length === 0 ? (
          <p className="text-[12.5px] text-[#64748b] py-4">No funnel events recorded for this period.</p>
        ) : (
          <div className="space-y-2.5">
            {funnelData.map((step) => {
              const count = Number(step?.count) || 0;
              const pct = Math.max((count / maxFunnelCount) * 100, count > 0 ? 3 : 1);
              return (
                <div
                  key={step.label}
                  className="grid grid-cols-[140px_1fr_48px] sm:grid-cols-[170px_1fr_56px] items-center gap-3"
                >
                  <span className="text-[12.5px] font-medium text-[#334155] truncate">
                    {step.label}
                  </span>
                  <div className="w-full bg-[#f8fafc] rounded-full h-2.5 overflow-hidden border border-[#e9edf3]">
                    <div
                      className="h-full rounded-full bg-[#2563eb] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <b className="text-[12.5px] font-bold text-[#0b1220] text-right">
                    {count}
                  </b>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Visitor Logs Table ────────────────────────────────── */}
      <VisitorTable period={period} />
    </div>
  );
};

export default VisitorAnalyticsPage;
