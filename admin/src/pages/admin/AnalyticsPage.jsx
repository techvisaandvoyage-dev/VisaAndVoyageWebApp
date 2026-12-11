import { useMemo, useState, useEffect, useCallback } from "react";
import {
  FileText,
  IndianRupee,
  Check,
  Users,
  RefreshCw,
  BarChart2,
  ChevronRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { api } from "../../store/authStore";
import {
  ADMIN_THEME_EVENT,
  getStoredAdminTheme,
  isThemeDark,
} from "../../utils/adminTheme";

const SERIES_CONFIG = [
  { key: "Visitors", color: "#2563eb" },
  { key: "Applications", color: "#0f172a" },
  { key: "Payments", color: "#7cb2ff" },
];

const isBookingPaid = (b) =>
  b?.paymentStatus === "completed" ||
  b?.paymentStatus === "paid" ||
  b?.paymentStatus === "success" ||
  b?.isPaid === true ||
  b?.payment?.status === "paid" ||
  b?.payment?.status === "success";

const toLocalDayKey = (dateInput) => {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const ChartTooltip = ({ active, payload, label, isDark = false }) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      className={`pointer-events-none rounded-xl px-3.5 py-2.5 shadow-lg text-xs border ${
        isDark
          ? "bg-[#1e2229] border-[#3c4043] text-[#e8eaed]"
          : "bg-white border-[#e9edf3] text-[#0b1220]"
      }`}
    >
      <p className={`font-bold mb-1.5 ${isDark ? "text-[#e8eaed]" : "text-[#0b1220]"}`}>
        {label}
      </p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span className={`flex items-center gap-1.5 ${isDark ? "text-[#9aa0a6]" : "text-[#475569]"}`}>
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className={`font-bold tabular-nums ${isDark ? "text-[#e8eaed]" : "text-[#0b1220]"}`}>
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

const AnalyticsPage = ({
  liveAnalytics = {},
  bookings = [],
  onNavigateSection,
  onNavigateStage,
  onRefreshStats,
}) => {
  const [chartType, setChartType] = useState("Grouped"); // "Grouped" | "Stacked" | "Wave Area" | "Table"
  const [mode, setMode] = useState("Daily"); // "Daily" | "Cumulative"
  const [range, setRange] = useState("7D"); // "7D" | "14D" | "30D"
  const [activeSeries, setActiveSeries] = useState({
    Visitors: true,
    Applications: true,
    Payments: true,
  });

  const [visitorsList, setVisitorsList] = useState([]);
  const [registeredUsersCount, setRegisteredUsersCount] = useState(null);
  const [allTimeOverview, setAllTimeOverview] = useState({ visitors: 0, registrations: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [isDark, setIsDark] = useState(() => isThemeDark(getStoredAdminTheme()));

  const navigateStage = useCallback(
    (target) => {
      if (typeof onNavigateStage === "function") {
        onNavigateStage(target);
      } else if (target?.section) {
        onNavigateSection?.(target.section);
      }
    },
    [onNavigateStage, onNavigateSection]
  );

  useEffect(() => {
    const syncTheme = (e) => {
      setIsDark(isThemeDark(e?.detail || getStoredAdminTheme()));
    };
    window.addEventListener(ADMIN_THEME_EVENT, syncTheme);
    return () => window.removeEventListener(ADMIN_THEME_EVENT, syncTheme);
  }, []);

  const seriesConfig = useMemo(
    () => [
      { key: "Visitors", color: isDark ? "#4285f4" : "#2563eb" },
      { key: "Applications", color: isDark ? "#e8eaed" : "#0f172a" },
      { key: "Payments", color: "#7cb2ff" },
    ],
    [isDark]
  );

  const fetchAnalyticsExtras = useCallback(async () => {
    const [visitorsRes, usersRes, overviewRes] = await Promise.allSettled([
      api.get("/analytics/admin/visitors?period=30 Days&limit=500"),
      api.get("/analytics/admin/registered-users"),
      api.get("/analytics/admin/overview?period=All%20Time"),
    ]);

    if (visitorsRes.status === "fulfilled" && visitorsRes.value?.data?.success) {
      const list = visitorsRes.value.data.visitors;
      if (Array.isArray(list)) setVisitorsList(list);
    }

    if (usersRes.status === "fulfilled" && usersRes.value?.data?.success) {
      const count = usersRes.value.data.totalUsers ?? usersRes.value.data.users?.length;
      if (typeof count === "number") setRegisteredUsersCount(count);
    }

    if (overviewRes.status === "fulfilled" && overviewRes.value?.data?.success) {
      const d = overviewRes.value.data.data || {};
      setAllTimeOverview({
        visitors: Number(d.totalVisitors || 0),
        registrations: Number(d.totalRegistrations || 0),
      });
    }
  }, []);

  useEffect(() => {
    fetchAnalyticsExtras();
  }, [fetchAnalyticsExtras]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchAnalyticsExtras(),
        typeof onRefreshStats === "function" ? onRefreshStats() : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  // Build real daily Visitors / Applications / Payments series for 7D / 14D / 30D
  const seriesData = useMemo(() => {
    const daysCount = range === "30D" ? 30 : range === "14D" ? 14 : 7;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const buckets = [];
    const bucketMap = new Map();

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toLocalDayKey(d);
      const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const row = { dayKey: key, label, Visitors: 0, Applications: 0, Payments: 0 };
      buckets.push(row);
      bucketMap.set(key, row);
    }

    for (const v of visitorsList) {
      const key = toLocalDayKey(v?.lastActiveAt || v?.updatedAt || v?.firstVisitAt || v?.createdAt);
      const target = key ? bucketMap.get(key) : null;
      if (target) target.Visitors += 1;
    }

    for (const b of bookings) {
      const appKey = toLocalDayKey(b?.createdAt);
      const appTarget = appKey ? bucketMap.get(appKey) : null;
      if (appTarget) {
        appTarget.Applications += 1;
      }
      if (isBookingPaid(b)) {
        const payKey = toLocalDayKey(
          b?.paidAt || b?.payment?.paidAt || b?.paymentDate || b?.updatedAt || b?.createdAt
        );
        const payTarget = payKey ? bucketMap.get(payKey) : null;
        if (payTarget) {
          payTarget.Payments += 1;
        }
      }
    }

    if (mode === "Cumulative") {
      let vSum = 0;
      let aSum = 0;
      let pSum = 0;
      return buckets.map((row) => {
        vSum += row.Visitors;
        aSum += row.Applications;
        pSum += row.Payments;
        return {
          ...row,
          Visitors: vSum,
          Applications: aSum,
          Payments: pSum,
        };
      });
    }

    return buckets;
  }, [range, mode, visitorsList, bookings]);

  const seriesTotals = useMemo(() => {
    if (!seriesData.length) {
      return { Visitors: 0, Applications: 0, Payments: 0 };
    }
    if (mode === "Cumulative") {
      const last = seriesData[seriesData.length - 1];
      return {
        Visitors: last.Visitors,
        Applications: last.Applications,
        Payments: last.Payments,
      };
    }
    return seriesData.reduce(
      (acc, row) => ({
        Visitors: acc.Visitors + row.Visitors,
        Applications: acc.Applications + row.Applications,
        Payments: acc.Payments + row.Payments,
      }),
      { Visitors: 0, Applications: 0, Payments: 0 }
    );
  }, [seriesData, mode]);

  const visibleSeries = useMemo(
    () => seriesConfig.filter((s) => activeSeries[s.key]),
    [activeSeries, seriesConfig]
  );

  const toggleSeries = (key) => {
    setActiveSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  const pieData = useMemo(
    () => [
      {
        name: "Pending",
        value: liveAnalytics?.statusCounts?.pending || 0,
        color: "#93b4ff",
        target: { section: "applications", status: "pending", stage: "paid" },
      },
      {
        name: "Under Review",
        value: liveAnalytics?.statusCounts?.review || 0,
        color: "#2563eb",
        target: { section: "applications", status: "review", stage: "all" },
      },
      {
        name: "Submitted",
        value: liveAnalytics?.statusCounts?.submitted || 0,
        color: "#0ea5e9",
        target: { section: "applications", status: "submitted", stage: "all" },
      },
      {
        name: "Approved",
        value: liveAnalytics?.statusCounts?.approved || 0,
        color: "#10b981",
        target: { section: "applications", status: "approved", stage: "all" },
      },
      {
        name: "Rejected",
        value: liveAnalytics?.statusCounts?.rejected || 0,
        color: "#ef4444",
        target: { section: "applications", status: "rejected", stage: "all" },
      },
    ],
    [liveAnalytics]
  );

  const paymentData = useMemo(() => {
    let paid = 0;
    let pending = 0;
    for (const b of bookings) {
      if (isBookingPaid(b)) paid += 1;
      else pending += 1;
    }
    return [
      {
        name: "Paid",
        value: paid,
        color: "#2563eb",
        target: { section: "applications", status: "all", stage: "paid" },
      },
      {
        name: "Pending",
        value: pending,
        color: "#f59e0b",
        target: { section: "applications", status: "all", stage: "pending_payment" },
      },
    ];
  }, [bookings]);

  const totalPie = liveAnalytics?.total || 0;
  const totalPayment = paymentData.reduce((acc, c) => acc + c.value, 0);

  const uniqueBookingUsersCount = useMemo(
    () =>
      new Set(
        (bookings || [])
          .map((b) => String(b?.user?._id || b?.user?.id || b?.userId || b?.email || b?.userEmail || ""))
          .filter(Boolean)
      ).size,
    [bookings]
  );

  const registrationsCount = Math.max(
    Number(allTimeOverview.registrations || 0),
    Number(liveAnalytics?.registrations || 0),
    Number(registeredUsersCount ?? 0)
  );

  const rawVisitorsCount = Math.max(
    Number(allTimeOverview.visitors || 0),
    Number(liveAnalytics?.visitors || 0)
  );
  const visitorsCount =
    rawVisitorsCount > 0
      ? Math.max(rawVisitorsCount, registrationsCount)
      : Math.max(registrationsCount, uniqueBookingUsersCount);

  const conversionStages = useMemo(
    () => [
      { label: "Visitors", count: visitorsCount },
      { label: "Registrations", count: registrationsCount },
      { label: "Start App", count: bookings?.length || 0 },
      { label: "Payments", count: paymentData[0]?.value || 0 },
      { label: "Travelers", count: liveAnalytics?.total || 0 },
      { label: "Doc Upload", count: liveAnalytics?.statusCounts?.documents_uploaded || 0 },
      { label: "Under Review", count: liveAnalytics?.lifetimeUnderReview || 0 },
      { label: "Submitted", count: liveAnalytics?.lifetimeSubmitted || 0 },
      { label: "Approved", count: liveAnalytics?.statusCounts?.approved || 0 },
      { label: "Rejected", count: liveAnalytics?.statusCounts?.rejected || 0 },
    ],
    [visitorsCount, registrationsCount, bookings, paymentData, liveAnalytics]
  );

  const kpiCards = [
    {
      label: "TOTAL APPLICATIONS",
      value: (bookings?.length || 0).toLocaleString("en-IN"),
      pill: "Applications",
      icon: FileText,
      onClick: () => navigateStage({ section: "applications", status: "all", stage: "all" }),
    },
    {
      label: "TOTAL REVENUE",
      value: `₹${Number(liveAnalytics?.revenue || 0).toLocaleString("en-IN")}`,
      pill: "Collected",
      icon: IndianRupee,
    },
    {
      label: "APPROVAL RATE",
      value: `${liveAnalytics?.approvalRate ?? 0}%`,
      pill: "Approved",
      icon: Check,
      onClick: () => navigateStage({ section: "applications", status: "approved", stage: "all" }),
    },
    {
      label: "REGISTERED USERS",
      value: (
        registeredUsersCount !== null
          ? registeredUsersCount
          : uniqueBookingUsersCount
      ).toLocaleString("en-IN"),
      pill: "Users",
      icon: Users,
      onClick: () => navigateStage({ section: "registered-users" }),
    },
  ];

  const miniCards = [
    {
      key: "Visitors",
      label: "VISITOR INFLOW",
      value: seriesTotals.Visitors,
      className: "bg-[#f8fafc] border-[#e9edf3]",
      labelClass: "text-[#1d4ed8]",
    },
    {
      key: "Applications",
      label: "APPLICATION VELOCITY",
      value: seriesTotals.Applications,
      className: isDark
        ? "bg-[#28292c] border-[#3c4043]"
        : "bg-gradient-to-br from-[#eff6ff] to-[#f8fbff] border-[#cfe0ff]",
      labelClass: isDark ? "text-[#8ab4f8]" : "text-[#1d4ed8]",
    },
    {
      key: "Payments",
      label: "PAYMENTS RECEIVED",
      value: seriesTotals.Payments,
      className: isDark
        ? "bg-[#28292c] border-[#3c4043]"
        : "bg-gradient-to-br from-[#e8efff] to-[#f4f7ff] border-[#cfe0ff]",
      labelClass: isDark ? "text-[#8ab4f8]" : "text-[#1d4ed8]",
    },
  ];

  return (
    <div className="space-y-4">
      {/* ── Page Header ───────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-[-0.045em] text-[#0b1220] leading-tight">
            Visa &amp; Voyage Portal Overview
          </h2>
          <p className="text-[13px] text-[#64748b] mt-0.5">
            Real-time statistics for applications, visitors, and payments.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 bg-white text-[#0b1220] border border-[#e9edf3] rounded-[10px] px-3.5 py-2 text-[12.5px] font-bold hover:bg-[#f8fafc] transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin text-[#2563eb]" : ""} />
          <span>{refreshing ? "Refreshing..." : "Refresh Stats"}</span>
        </button>
      </div>

      {/* ── KPI Stat Cards ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {kpiCards.map(({ label, value, pill, icon: Icon, onClick }) => (
          <div
            key={label}
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            onClick={onClick}
            onKeyDown={
              onClick
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onClick();
                    }
                  }
                : undefined
            }
            className={`bg-white border border-[#e9edf3] rounded-[14px] p-[18px] text-left transition-all ${
              onClick
                ? "cursor-pointer hover:border-[#cfe0ff] hover:bg-[#fcfdff] group"
                : ""
            }`}
          >
            <div className="flex items-start justify-between mb-3.5">
              <div className="w-10 h-10 rounded-[12px] bg-[#eff4ff] text-[#2563eb] grid place-items-center">
                <Icon size={20} />
              </div>
              {onClick && (
                <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2563eb] group-hover:text-[#1d4ed8]">
                  <span>View All</span>
                  <ChevronRight size={14} />
                </span>
              )}
            </div>
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
              {label}
            </div>
            <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
              <span className="text-[26px] font-extrabold tracking-[-0.05em] text-[#0b1220] leading-[1.1]">
                {value}
              </span>
              <span className="bg-[#eff4ff] text-[#2563eb] text-[12px] font-semibold px-2.5 py-0.5 rounded-[7px]">
                {pill}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Application Intake & Growth Analytics Card ────────── */}
      <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
        {/* Header + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#eff4ff] text-[#2563eb] grid place-items-center flex-shrink-0">
              <BarChart2 size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-[15.5px] font-extrabold tracking-[-0.03em] text-[#0b1220]">
                  Application Intake &amp; Growth Analytics
                </h4>
                <span className="bg-[#eff4ff] text-[#2563eb] text-[10px] font-bold px-2 py-0.5 rounded-full tracking-[0.04em]">
                  ● LIVE REALTIME
                </span>
              </div>
              <p className="text-[12px] text-[#64748b] mt-0.5">
                Multi-metric activity across visitors, applications, and payments.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-[#f8fafc] border border-[#e9edf3] rounded-[11px] p-[3px] gap-0.5">
              {["Grouped", "Stacked", "Wave Area", "Table"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setChartType(opt)}
                  className={`px-3 py-1.5 text-[12px] font-semibold rounded-[8px] transition-all cursor-pointer ${
                    chartType === opt
                      ? "bg-white text-[#2563eb] shadow-sm"
                      : "text-[#64748b] hover:text-[#0b1220]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <div className="inline-flex bg-[#f8fafc] border border-[#e9edf3] rounded-[11px] p-[3px] gap-0.5">
              {["Daily", "Cumulative"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMode(opt)}
                  className={`px-3 py-1.5 text-[12px] font-semibold rounded-[8px] transition-all cursor-pointer ${
                    mode === opt
                      ? "bg-[#2563eb] text-white"
                      : "text-[#64748b] hover:text-[#0b1220]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <div className="inline-flex bg-[#f8fafc] border border-[#e9edf3] rounded-[11px] p-[3px] gap-0.5">
              {["7D", "14D", "30D"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRange(opt)}
                  className={`px-3 py-1.5 text-[12px] font-semibold rounded-[8px] transition-all cursor-pointer ${
                    range === opt
                      ? "bg-white text-[#2563eb] shadow-sm"
                      : "text-[#64748b] hover:text-[#0b1220]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3 Mini Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          {miniCards.map((mc) => (
            <div key={mc.key} className={`rounded-[12px] border px-4 py-3.5 ${mc.className}`}>
              <div className={`text-[11px] font-bold uppercase tracking-[0.06em] ${mc.labelClass}`}>
                {mc.label}
              </div>
              <div className="flex items-center gap-2.5 mt-1">
                <span className="text-[22px] font-extrabold tracking-[-0.04em] text-[#0b1220]">
                  +{mc.value.toLocaleString("en-IN")}
                </span>
                <span className="bg-white text-[#64748b] text-[11.5px] font-semibold px-2 py-0.5 rounded-[7px] border border-[#e9edf3]">
                  {range}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Active Series Bar */}
        <div className="flex flex-wrap items-center gap-2 bg-[#f8fafc] border border-[#e9edf3] rounded-[12px] px-3.5 py-2.5 mb-3.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#64748b]">
            Active Series:
          </span>
          {seriesConfig.map((s) => {
            const on = activeSeries[s.key];
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
                  on
                    ? "border-[#cfe0ff] bg-[#eff4ff] text-[#2563eb]"
                    : "border-[#e9edf3] bg-white text-[#64748b]"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.key}</span>
                <span className="bg-white px-2 py-0.5 rounded-[7px] text-[11px] text-[#64748b]">
                  +{seriesTotals[s.key].toLocaleString("en-IN")}
                </span>
              </button>
            );
          })}
          <span className="ml-auto text-[12px] text-[#64748b]">
            Mode: <strong className="text-[#0b1220]">{mode.toUpperCase()}</strong>
          </span>
        </div>

        {/* Chart / Table Body */}
        {chartType === "Table" ? (
          <div className="overflow-x-auto border border-[#e9edf3] rounded-xl">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e9edf3]">
                  <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]">
                    Date
                  </th>
                  {visibleSeries.map((s) => (
                    <th
                      key={s.key}
                      className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b]"
                    >
                      {s.key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9edf3]">
                {seriesData.map((row) => (
                  <tr key={row.dayKey} className="hover:bg-[#f8fafc]">
                    <td className="px-3.5 py-2.5 text-[12.5px] font-medium text-[#0b1220]">
                      {row.label}
                    </td>
                    {visibleSeries.map((s) => (
                      <td key={s.key} className="px-3.5 py-2.5 text-[12.5px] text-[#334155]">
                        {row[s.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : chartType === "Wave Area" ? (
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={seriesData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke={isDark ? "#3c4043" : "#e9edf3"} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: isDark ? "#9aa0a6" : "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  dy={8}
                />
                <YAxis
                  tick={{ fill: isDark ? "#9aa0a6" : "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={<ChartTooltip isDark={isDark} />}
                  isAnimationActive={false}
                  wrapperStyle={{ pointerEvents: "none", transition: "none", zIndex: 30 }}
                />
                {visibleSeries.map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    stroke={s.color}
                    strokeWidth={2.5}
                    fill={s.color}
                    fillOpacity={0.12}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seriesData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke={isDark ? "#3c4043" : "#e9edf3"} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: isDark ? "#9aa0a6" : "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  dy={8}
                />
                <YAxis
                  tick={{ fill: isDark ? "#9aa0a6" : "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={<ChartTooltip isDark={isDark} />}
                  isAnimationActive={false}
                  wrapperStyle={{ pointerEvents: "none", transition: "none", zIndex: 30 }}
                  cursor={{
                    fill: isDark ? "rgba(138, 180, 248, 0.1)" : "rgba(37, 99, 235, 0.06)",
                    radius: 6,
                  }}
                />
                {visibleSeries.map((s) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    stackId={chartType === "Stacked" ? "intake" : undefined}
                    fill={s.color}
                    barSize={chartType === "Stacked" ? 22 : 14}
                    radius={chartType === "Stacked" ? [2, 2, 0, 0] : [4, 4, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Secondary Breakdown Cards ─────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
          <h4 className="text-[14.5px] font-bold text-[#0b1220] mb-4">
            Application Status Distribution
          </h4>
          <div className="flex items-center gap-6 flex-wrap sm:flex-nowrap">
            <div className="relative w-32 h-32 flex-shrink-0">
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-extrabold text-[#0b1220]">{totalPie}</span>
                <span className="text-[10px] text-[#64748b]">Travelers</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    innerRadius={44}
                    outerRadius={58}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                  content={<ChartTooltip isDark={isDark} />}
                  isAnimationActive={false}
                  wrapperStyle={{ pointerEvents: "none", transition: "none", zIndex: 30 }}
                />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 w-full divide-y divide-[#e9edf3]">
              {pieData.map((item) => {
                const pct = totalPie > 0 ? ((item.value / totalPie) * 100).toFixed(1) : "0.0";
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => navigateStage(item.target)}
                    className="w-full flex items-center justify-between py-2 px-1.5 -mx-1.5 rounded-lg text-[12.5px] hover:bg-[#f8fafc] transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2 text-[#475569]">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-bold text-[#0b1220]">
                      {item.value}{" "}
                      <span className="text-[#64748b] font-normal text-[11.5px]">({pct}%)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
          <h4 className="text-[14.5px] font-bold text-[#0b1220] mb-4">Payment Status</h4>
          <div className="flex items-center gap-6 flex-wrap sm:flex-nowrap">
            <div className="relative w-32 h-32 flex-shrink-0">
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-extrabold text-[#0b1220]">{totalPayment}</span>
                <span className="text-[10px] text-[#64748b]">Apps</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    innerRadius={44}
                    outerRadius={58}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {paymentData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                  content={<ChartTooltip isDark={isDark} />}
                  isAnimationActive={false}
                  wrapperStyle={{ pointerEvents: "none", transition: "none", zIndex: 30 }}
                />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 w-full divide-y divide-[#e9edf3]">
              {paymentData.map((item) => {
                const pct = totalPayment > 0 ? ((item.value / totalPayment) * 100).toFixed(1) : "0.0";
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => navigateStage(item.target)}
                    className="w-full flex items-center justify-between py-2.5 px-1.5 -mx-1.5 rounded-lg text-[12.5px] hover:bg-[#f8fafc] transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2 text-[#475569]">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-bold text-[#0b1220]">
                      {item.value}{" "}
                      <span className="text-[#64748b] font-normal text-[11.5px]">({pct}%)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── 10-Stage Conversion Summary Strip ─────────────────── */}
      <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h4 className="text-[14.5px] font-bold text-[#0b1220]">
            Portal Conversion Stages
          </h4>
          <span className="text-[11px] font-medium text-[#64748b]">
            All Time
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-10 gap-2.5">
          {conversionStages.map(({ label, count }) => (
            <div
              key={label}
              className="rounded-xl border border-[#e9edf3] bg-[#f8fafc] px-3 py-3 text-center select-none"
            >
              <div className="text-[20px] font-extrabold text-[#0b1220] tracking-[-0.03em]">
                {Number(count || 0).toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] font-medium text-[#64748b] mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};

export default AnalyticsPage;
