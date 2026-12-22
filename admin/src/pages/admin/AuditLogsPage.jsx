import { useState, useEffect, useCallback } from "react";
import {
  History,
  Search,
  RotateCw,
  ShieldAlert,
  Info,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { api } from "../../store/authStore";
import { getRoleMeta } from "../../utils/adminPermissions";
import { ADMIN_COLLAB_EVENT } from "../../utils/adminCollabClient";
import { ChangeDiffPills } from "../../components/admin/SectionAuditStrip";

const MODULE_OPTIONS = [
  { key: "all", label: "All Modules" },
  { key: "applications", label: "Applications" },
  { key: "refunds", label: "Refunds" },
  { key: "fees", label: "Fees & GST" },
  { key: "countries", label: "Countries & Visas" },
  { key: "branding", label: "Branding & Site" },
  { key: "pages", label: "Static Pages" },
  { key: "blogs", label: "Blogs" },
  { key: "auth_settings", label: "Auth & OTP" },
  { key: "backup", label: "Backups" },
];

const SEVERITY_STYLE = {
  critical: {
    cls: "bg-red-500/10 text-red-600 border-red-500/25",
    Icon: ShieldAlert,
    label: "Critical",
  },
  important: {
    cls: "bg-amber-500/12 text-amber-700 border-amber-500/25",
    Icon: AlertTriangle,
    label: "Important",
  },
  info: {
    cls: "bg-[#eff4ff] text-[#2563eb] border-[#cfe0ff]",
    Icon: Info,
    label: "Update",
  },
};

const formatTimeAgo = (iso) => {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return "";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return "Just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function AuditLogsPage({ onOpenApplication, onNavigateSection }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchLogs = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setLoading(true);
        const { data } = await api.get("/admin/collab/logs", {
          params: {
            module: moduleFilter,
            search: search.trim(),
            page,
            limit: 30,
          },
        });
        if (data?.success) {
          setLogs(Array.isArray(data.logs) ? data.logs : []);
          setTotalPages(data.totalPages || 1);
          setTotal(data.total || 0);
        }
      } catch (err) {
        console.error("Audit log fetch error:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [moduleFilter, search, page]
  );

  useEffect(() => {
    fetchLogs(false);
  }, [fetchLogs]);

  useEffect(() => {
    const onLiveEvent = () => {
      fetchLogs(true);
    };
    window.addEventListener(ADMIN_COLLAB_EVENT, onLiveEvent);
    return () => window.removeEventListener(ADMIN_COLLAB_EVENT, onLiveEvent);
  }, [fetchLogs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] flex items-center justify-center shrink-0">
            <History size={20} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-text-primary">
              Admin Audit Trail
            </h1>
            <p className="text-xs text-text-muted mt-0.5">
              Real-time log of every admin action across applications, refunds, fees, countries, branding &amp; team permissions ({total} events).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchLogs(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface text-xs font-bold text-text-primary hover:bg-surface-2 cursor-pointer"
        >
          <RotateCw size={14} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search admin email, summary, or ID..."
            className="w-full pl-9 pr-3 py-2 bg-surface-2/60 border border-border rounded-xl text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-[#2563eb]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MODULE_OPTIONS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setPage(1);
                setModuleFilter(m.key);
              }}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                moduleFilter === m.key
                  ? "bg-[#2563eb] text-white border-[#2563eb]"
                  : "bg-surface text-text-secondary border-border hover:text-text-primary"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Events List */}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        {loading && logs.length === 0 ? (
          <div className="py-14 text-center text-sm text-text-muted flex items-center justify-center gap-2">
            <RotateCw size={16} className="animate-spin text-[#2563eb]" />
            <span>Loading audit history...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-14 text-center text-sm text-text-muted">
            No audit events recorded for this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((ev) => {
              const sev = SEVERITY_STYLE[ev.severity] || SEVERITY_STYLE.info;
              const SevIcon = sev.Icon;
              const roleMeta = getRoleMeta(ev.actorRole);
              const canJumpApp =
                ev.targetType === "Application" &&
                ev.targetId &&
                typeof onOpenApplication === "function";

              return (
                <div
                  key={ev._id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-2/40 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${sev.cls}`}
                    >
                      <SevIcon size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-bold text-text-primary">
                          {ev.summary}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-border text-[10px] font-bold uppercase text-text-muted">
                          {ev.module}
                        </span>
                        {ev?.metadata?.sectionLabel && (
                          <span className="px-2 py-0.5 rounded-md bg-[#eff4ff] border border-[#cfe0ff] text-[10px] font-bold text-[#2563eb]">
                            {ev.metadata.sectionLabel}
                          </span>
                        )}
                      </div>

                      <ChangeDiffPills changes={ev?.metadata?.changes} />

                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-text-muted">
                        <span className="font-semibold text-text-secondary">
                          {ev.actorName ? `${ev.actorName} (${ev.actorEmail})` : ev.actorEmail}
                        </span>
                        <span
                          className={`px-2 py-0.2 rounded-full text-[10px] font-bold border ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.shortLabel}
                        </span>
                        <span>•</span>
                        <span title={new Date(ev.createdAt).toLocaleString()}>
                          {formatTimeAgo(ev.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {canJumpApp ? (
                    <button
                      type="button"
                      onClick={() => onOpenApplication(ev.targetId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-surface-2 hover:bg-[#eff4ff] hover:text-[#2563eb] text-xs font-bold text-text-primary shrink-0 self-end sm:self-center cursor-pointer"
                    >
                      <span>Open App</span>
                      <ExternalLink size={12} />
                    </button>
                  ) : ev?.metadata?.sectionKey && typeof onNavigateSection === "function" ? (
                    <button
                      type="button"
                      onClick={() => onNavigateSection(ev.metadata.sectionKey)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-surface-2 hover:bg-[#eff4ff] hover:text-[#2563eb] text-xs font-bold text-text-primary shrink-0 self-end sm:self-center cursor-pointer"
                    >
                      <span>Open Page</span>
                      <ExternalLink size={12} />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-2 rounded-lg border border-border bg-surface disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-2 rounded-lg border border-border bg-surface disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
