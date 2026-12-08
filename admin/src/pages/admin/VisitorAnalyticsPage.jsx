import { useState, useEffect, useCallback } from "react";
import {
  Loader2,
  Users,
  FileText,
  IndianRupee,
  Clock,
  TrendingUp,
  CheckCircle2,
  XCircle,
  UserPlus,
  UserCheck,
  UserX,
  Info,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { api } from "../../store/authStore";
import VisitorTable from "./VisitorTable";

const PERIOD_OPTIONS = [
  { label: "Today", value: "Today" },
  { label: "7D", value: "7 Days" },
  { label: "30D", value: "30 Days" },
  { label: "3M", value: "3 Months" },
  { label: "6M", value: "6 Months" },
  { label: "1Y", value: "1 Year" },
  { label: "All Time", value: "All Time" },
];

const VisitorAnalyticsPage = () => {
  const [period, setPeriod] = useState("30 Days");
  const [overviewData, setOverviewData] = useState(null);
  const [acquisitionFunnel, setAcquisitionFunnel] = useState([]);
  const [orderFunnel, setOrderFunnel] = useState([]);
  const [fallbackFunnel, setFallbackFunnel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAnalytics = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setRefreshing(true);
    try {
      const [overviewRes, funnelRes] = await Promise.all([
        api.get(`/analytics/admin/overview?period=${encodeURIComponent(period)}`),
        api.get(`/analytics/admin/funnel?period=${encodeURIComponent(period)}`),
      ]);

      if (overviewRes.data?.success) setOverviewData(overviewRes.data.data);
      if (funnelRes.data?.success) {
        if (Array.isArray(funnelRes.data.acquisitionFunnel)) {
          setAcquisitionFunnel(funnelRes.data.acquisitionFunnel);
        } else {
          setAcquisitionFunnel([]);
        }
        if (Array.isArray(funnelRes.data.orderFunnel)) {
          setOrderFunnel(funnelRes.data.orderFunnel);
        } else {
          setOrderFunnel([]);
        }
        if (Array.isArray(funnelRes.data.funnel)) {
          setFallbackFunnel(funnelRes.data.funnel);
        }
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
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

  const totalVisitors = Number(overviewData?.totalVisitors || 0);
  const newVisitors = Number(overviewData?.newVisitors ?? totalVisitors);
  const newSignups = Number(overviewData?.totalRegistrations || 0);
  const returningUsers = Number(overviewData?.returningRegisteredUsers || 0);
  const guestVisitors = Number(
    overviewData?.guestVisitors ?? Math.max(0, totalVisitors - newSignups - returningUsers)
  );
  const totalUsersAllTime = overviewData?.totalUsersAllTime ?? newSignups;
  const appsCreated = Number(
    overviewData?.totalApplicationsCreated ?? overviewData?.totalApplications ?? 0
  );
  const appsStartedClicks = Number(overviewData?.totalApplications || 0);
  const paidApps = Number(overviewData?.paidApplicationsCount || 0);
  const approvedApps = Number(overviewData?.approvedApplications || 0);
  const pendingApps = Number(overviewData?.pendingApplications || 0);
  const rejectedApps = Number(overviewData?.rejectedApplications || 0);

  const acqMax = Math.max(1, ...acquisitionFunnel.map((s) => Number(s?.count) || 0));
  const orderMax = Math.max(1, ...orderFunnel.map((s) => Number(s?.count) || 0));

  return (
    <div className="space-y-4">
      {/* ── Page Header + Period Switcher ──────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-[-0.045em] text-[#0b1220] leading-tight">
            Visitor &amp; Conversion Analytics
          </h2>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            Clear breakdown of guest visitors, new signups, returning members, and real visa applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={() => fetchAnalytics({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 bg-white text-[#0b1220] border border-[#e9edf3] rounded-[10px] px-3 py-2 text-[12px] font-bold hover:bg-[#f8fafc] transition-colors cursor-pointer disabled:opacity-60"
            title="Refresh analytics"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin text-[#2563eb]" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {overviewData && (
        <>
          {/* ── Plain-English Executive Insight Callout ───────────── */}
          <div className="rounded-[12px] border border-[#cfe0ff] bg-[#eff4ff] px-4 py-3 flex items-start gap-3">
            <div className="w-7 h-7 rounded-lg bg-[#2563eb] text-white grid place-items-center flex-shrink-0 mt-0.5">
              <Info size={15} />
            </div>
            <div className="text-[12.5px] text-[#0b1220] leading-relaxed">
              <strong className="font-bold">Summary ({period}): </strong>
              <strong>{totalVisitors}</strong> visitor{totalVisitors === 1 ? "" : "s"} active on the site —{" "}
              <strong>{newSignups}</strong> new account signup{newSignups === 1 ? "" : "s"}, while{" "}
              <strong>{returningUsers}</strong> returning registered user{returningUsers === 1 ? "" : "s"} (from{" "}
              {totalUsersAllTime} total accounts) &amp; visitors created{" "}
              <strong>{appsCreated} application{appsCreated === 1 ? "" : "s"}</strong>, completed{" "}
              <strong>{paidApps} payment{paidApps === 1 ? "" : "s"}</strong>, and received{" "}
              <strong>{approvedApps} visa approval{approvedApps === 1 ? "" : "s"}</strong> (
              <strong>₹{Number(overviewData.totalRevenue || 0).toLocaleString("en-IN")}</strong>).
            </div>
          </div>

          {/* ── Primary 4 KPI Cards (Business-Readable) ──────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                  Active Visitors
                </span>
                <div className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                  <Users size={16} />
                </div>
              </div>
              <b className="block text-[26px] font-extrabold tracking-[-0.04em] text-[#0b1220] leading-tight">
                {totalVisitors.toLocaleString("en-IN")}
              </b>
              <span className="text-[12px] text-[#64748b] mt-1 block">
                {newVisitors} first-time · {returningUsers} returning members
              </span>
            </div>

            <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                  Visitor → New Signup
                </span>
                <div className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                  <UserPlus size={16} />
                </div>
              </div>
              <b className="block text-[26px] font-extrabold tracking-[-0.04em] text-[#0b1220] leading-tight">
                {newSignups.toLocaleString("en-IN")}
              </b>
              <span className="text-[12px] text-[#64748b] mt-1 block">
                {overviewData.registrationRate || 0}% signup rate · {totalUsersAllTime} total accounts
              </span>
            </div>

            <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
                  Applications Created
                </span>
                <div className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                  <FileText size={16} />
                </div>
              </div>
              <b className="block text-[26px] font-extrabold tracking-[-0.04em] text-[#0b1220] leading-tight">
                {appsCreated.toLocaleString("en-IN")}
              </b>
              <span className="text-[12px] text-[#64748b] mt-1 block">
                {paidApps} paid ({overviewData.conversionRate || 0}%) · {appsStartedClicks} flow clicks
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
                {approvedApps} approved · {pendingApps} in progress
              </span>
            </div>
          </div>

          {/* ── Audience Cohorts: Guest vs Converted vs Returning ── */}
          <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[14.5px] font-bold text-[#0b1220]">
                  Audience Breakdown — Who Is Using Your Portal?
                </h4>
                <p className="text-[12px] text-[#64748b]">
                  Separates anonymous visitors from newly signed-up users and existing returning customers.
                </p>
              </div>
              <span className="text-[11.5px] font-semibold text-[#64748b]">{period}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Cohort 1: Anonymous Guests */}
              <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#fef3c7] text-[#b45309]">
                    <UserX size={11} />
                    Guest Visitors
                  </span>
                  <span className="text-[20px] font-extrabold text-[#0b1220]">
                    {guestVisitors}
                  </span>
                </div>
                <p className="text-[12px] font-semibold text-[#0b1220]">
                  Not Registered Yet
                </p>
                <p className="text-[11.5px] text-[#64748b]">
                  People browsing countries or visa details without creating an account yet.
                </p>
              </div>

              {/* Cohort 2: Visitor -> Registered */}
              <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#dcfce7] text-[#15803d]">
                    <UserPlus size={11} />
                    Visitor <ArrowRight size={10} /> Registered
                  </span>
                  <span className="text-[20px] font-extrabold text-[#0b1220]">
                    {newSignups}
                  </span>
                </div>
                <p className="text-[12px] font-semibold text-[#0b1220]">
                  New Accounts Created ({period})
                </p>
                <p className="text-[11.5px] text-[#64748b]">
                  Visitors who verified OTP/Google and joined as brand-new users in this window.
                </p>
              </div>

              {/* Cohort 3: Already Registered (Returning) */}
              <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#dbeafe] text-[#1d4ed8]">
                    <UserCheck size={11} />
                    Returning Members
                  </span>
                  <span className="text-[20px] font-extrabold text-[#0b1220]">
                    {returningUsers}
                  </span>
                </div>
                <p className="text-[12px] font-semibold text-[#0b1220]">
                  Already Registered Earlier ({totalUsersAllTime} Total)
                </p>
                <p className="text-[11.5px] text-[#64748b]">
                  Existing customers who logged back in to apply, pay, or check visa status.
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Two Side-by-Side Funnels (Acquisition vs Order Delivery) ── */}
      {acquisitionFunnel.length > 0 || orderFunnel.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Funnel 1: Visitor Acquisition */}
          <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h4 className="text-[14.5px] font-bold text-[#0b1220] flex items-center gap-2">
                  <TrendingUp size={16} className="text-[#2563eb]" />
                  1. Visitor Acquisition Journey
                </h4>
                <span className="text-[11.5px] font-semibold text-[#64748b]">{period}</span>
              </div>
              <p className="text-[12px] text-[#64748b] mb-4">
                Shows how visitors discover Visa &amp; Voyage vs existing members returning.
              </p>

              <div className="space-y-3">
                {acquisitionFunnel.map((step) => {
                  const count = Number(step?.count) || 0;
                  const pct = Math.min(100, Math.max(0, Math.round((count / acqMax) * 100)));
                  const shareOfVisitors = totalVisitors
                    ? Math.round((count / totalVisitors) * 100)
                    : 0;

                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-semibold text-[#0b1220]">{step.label}</span>
                        <span className="font-bold text-[#0b1220] whitespace-nowrap">
                          {count.toLocaleString("en-IN")}{" "}
                          <span className="text-[11px] font-medium text-[#64748b]">
                            ({Math.min(100, shareOfVisitors)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-[9px] bg-[#f1f5f9] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2563eb] rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(count > 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                      {step.sub && (
                        <p className="text-[11px] text-[#64748b]">{step.sub}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Funnel 2: Real Application & Visa Funnel */}
          <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h4 className="text-[14.5px] font-bold text-[#0b1220] flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-[#2563eb]" />
                  2. Application &amp; Visa Fulfillment
                </h4>
                <span className="text-[11.5px] font-semibold text-[#64748b]">{period}</span>
              </div>
              <p className="text-[12px] text-[#64748b] mb-4">
                Tracks every real application from creation to payment and final visa approval.
              </p>

              <div className="space-y-3">
                {orderFunnel.map((step, idx) => {
                  const count = Number(step?.count) || 0;
                  const pct = Math.min(100, Math.max(0, Math.round((count / orderMax) * 100)));
                  const baseCount = Number(orderFunnel[0]?.count) || 0;
                  const convPct = baseCount ? Math.round((count / baseCount) * 100) : 0;

                  return (
                    <div key={step.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-semibold text-[#0b1220]">
                          {idx + 1}. {step.label}
                        </span>
                        <span className="font-bold text-[#0b1220] whitespace-nowrap">
                          {count.toLocaleString("en-IN")}{" "}
                          <span className="text-[11px] font-medium text-[#64748b]">
                            ({Math.min(100, convPct)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-[9px] bg-[#f1f5f9] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2563eb] rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(count > 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                      {step.sub && (
                        <p className="text-[11px] text-[#64748b]">{step.sub}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#e9edf3] grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[9px] bg-[#f8fafc] border border-[#e9edf3] py-2 px-2">
                <div className="text-[10.5px] font-bold uppercase text-[#64748b]">
                  Pending / Sub
                </div>
                <div className="text-[15px] font-extrabold text-[#0b1220] inline-flex items-center gap-1 mt-0.5">
                  <Clock size={12} className="text-[#b45309]" />
                  {pendingApps}
                </div>
              </div>
              <div className="rounded-[9px] bg-[#f8fafc] border border-[#e9edf3] py-2 px-2">
                <div className="text-[10.5px] font-bold uppercase text-[#64748b]">
                  Approved
                </div>
                <div className="text-[15px] font-extrabold text-[#0b1220] inline-flex items-center gap-1 mt-0.5">
                  <CheckCircle2 size={12} className="text-[#15803d]" />
                  {approvedApps}
                </div>
              </div>
              <div className="rounded-[9px] bg-[#f8fafc] border border-[#e9edf3] py-2 px-2">
                <div className="text-[10.5px] font-bold uppercase text-[#64748b]">
                  Rejected
                </div>
                <div className="text-[15px] font-extrabold text-[#0b1220] inline-flex items-center gap-1 mt-0.5">
                  <XCircle size={12} className="text-[#b91c1c]" />
                  {rejectedApps}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h4 className="text-[14.5px] font-bold text-[#0b1220] flex items-center gap-2">
              <TrendingUp size={16} className="text-[#2563eb]" />
              Visitor Funnel
            </h4>
            <span className="text-[11.5px] font-semibold text-[#64748b]">{period}</span>
          </div>
          {fallbackFunnel.length === 0 ? (
            <p className="text-[12.5px] text-[#64748b] py-4">
              No funnel events recorded for this period.
            </p>
          ) : (
            <div className="space-y-2.5">
              {fallbackFunnel.map((step) => {
                const count = Number(step?.count) || 0;
                const maxVal = Math.max(1, ...fallbackFunnel.map((s) => Number(s?.count) || 0));
                const pct = Math.min(100, Math.round((count / maxVal) * 100));
                return (
                  <div key={step.label} className="grid grid-cols-[140px_1fr_50px] sm:grid-cols-[180px_1fr_60px] items-center gap-3 text-[12.5px]">
                    <span className="font-medium text-[#0b1220] truncate">{step.label}</span>
                    <div className="h-[8px] bg-[#f1f5f9] rounded-full overflow-hidden">
                      <div className="h-full bg-[#2563eb] rounded-full" style={{ width: `${Math.max(count > 0 ? 3 : 0, pct)}%` }} />
                    </div>
                    <span className="text-right font-bold text-[#0b1220]">{count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Live Visitors Table ───────────────────────────────── */}
      <VisitorTable period={period} />
    </div>
  );
};

export default VisitorAnalyticsPage;
