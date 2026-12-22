import { useState, useEffect, useCallback } from "react";
import { History, ChevronDown, ChevronUp, ArrowRight, RotateCw } from "lucide-react";
import { api } from "../../store/authStore";
import { getRoleMeta } from "../../utils/adminPermissions";
import { ADMIN_COLLAB_EVENT } from "../../utils/adminCollabClient";

const formatShortAgo = (iso) => {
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

export function ChangeDiffPills({ changes = [], compact = false }) {
  if (!Array.isArray(changes) || changes.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${compact ? "mt-0.5" : "mt-1.5"}`}>
      {changes.slice(0, 4).map((c, idx) => (
        <span
          key={`${c.field}-${idx}`}
          className="inline-flex items-center gap-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[10.5px] font-medium text-[#334155]"
        >
          <span className="text-[#64748b]">{c.field}:</span>
          {c.from !== undefined && c.from !== "" && (
            <>
              <span className="line-through text-[#94a3b8]">{String(c.from)}</span>
              <ArrowRight size={10} className="text-[#2563eb] shrink-0" />
            </>
          )}
          <span className="font-bold text-[#1d4ed8]">{String(c.to)}</span>
        </span>
      ))}
    </div>
  );
}

const ActorAvatarBadge = ({ name, email }) => {
  const initial = String(name || email || "A").trim().charAt(0).toUpperCase();
  return (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] text-[10px] font-extrabold shrink-0">
      {initial}
    </span>
  );
};

/**
 * Sleek, low-profile per-section / per-application "Who Changed What (Before -> After)" bar.
 */
export default function SectionAuditStrip({
  module = "all",
  sectionKey = "",
  targetId = "",
  title = "Recent Changes",
  limit = 6,
  defaultExpanded = false,
  className = "",
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/admin/collab/logs", {
        params: {
          module: targetId ? "all" : module,
          sectionKey: sectionKey || undefined,
          targetId: targetId || undefined,
          limit,
          page: 1,
        },
      });
      if (data?.success && Array.isArray(data.logs)) {
        setLogs(data.logs);
      }
    } catch {
      // non-blocking
    } finally {
      setLoading(false);
    }
  }, [module, sectionKey, targetId, limit]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    const onLiveEvent = (e) => {
      const ev = e?.detail;
      if (!ev) return;
      const evSectionKey = String(ev?.metadata?.sectionKey || "");
      const matchesTarget = targetId && String(ev.targetId || "") === String(targetId);
      const matchesSection = sectionKey && evSectionKey === String(sectionKey);
      const matchesModule =
        !targetId &&
        !sectionKey &&
        (module === "all" ||
          String(module)
            .split(",")
            .map((s) => s.trim())
            .includes(ev.module));
      if (matchesTarget || matchesSection || matchesModule) {
        fetchHistory();
      }
    };
    window.addEventListener(ADMIN_COLLAB_EVENT, onLiveEvent);
    return () => window.removeEventListener(ADMIN_COLLAB_EVENT, onLiveEvent);
  }, [fetchHistory, module, sectionKey, targetId]);

  const latest = logs[0];

  // Quiet single-line subtle indicator when a section has no logged edits yet
  if (!loading && logs.length === 0) {
    return (
      <div className={`flex items-center justify-end gap-2 px-1 -my-2 text-[11px] text-text-muted ${className}`}>
        <History size={12} className="text-text-muted/70 shrink-0" />
        <span>No edits recorded here yet</span>
        <button
          type="button"
          onClick={fetchHistory}
          title="Refresh change history"
          className="p-1 rounded-md hover:bg-surface-2 hover:text-text-primary transition-colors cursor-pointer"
        >
          <RotateCw size={11} />
        </button>
      </div>
    );
  }

  const latestRole = latest ? getRoleMeta(latest.actorRole) : null;
  const latestChanges = Array.isArray(latest?.metadata?.changes) ? latest.metadata.changes : [];
  const latestActorLabel = latest?.actorName || latest?.actorEmail || "Admin";

  return (
    <div
      className={`rounded-xl border border-[#e2e8f0] bg-white/95 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden transition-all ${className}`}
    >
      {/* Slim 1-line summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#f8fafc]/80">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex flex-wrap items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#eff4ff] text-[#2563eb] shrink-0">
            <History size={13} />
          </span>

          {latest ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 flex-1 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0b1220]">
                <ActorAvatarBadge name={latest.actorName} email={latest.actorEmail} />
                <span className="truncate max-w-[160px]">{latestActorLabel}</span>
              </span>
              {latestRole && (
                <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${latestRole.badgeClass}`}>
                  {latestRole.shortLabel}
                </span>
              )}
              <span className="text-[#64748b] truncate">
                {latest.summary}
              </span>
              <span className="text-[11px] text-[#94a3b8] shrink-0">
                · {formatShortAgo(latest.createdAt)}
              </span>
            </div>
          ) : (
            <span className="text-xs font-semibold text-[#64748b]">{title}</span>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={fetchHistory}
            title="Refresh history"
            className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0b1220] hover:bg-white transition-colors cursor-pointer"
          >
            <RotateCw size={12} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#e2e8f0] bg-white hover:border-[#cbd5e1] text-[11px] font-bold text-[#334155] hover:text-[#0b1220] transition-colors cursor-pointer"
          >
            <span>
              {expanded ? "Hide" : `History (${logs.length})`}
            </span>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {/* Inline latest Before -> After pill preview when collapsed */}
      {!expanded && latestChanges.length > 0 && (
        <div className="px-3 pb-2 pt-0.5 bg-[#f8fafc]/80 border-t border-[#f1f5f9]">
          <ChangeDiffPills changes={latestChanges} compact />
        </div>
      )}

      {/* Clean timeline view when expanded */}
      {expanded && (
        <div className="border-t border-[#e2e8f0] px-3.5 py-3 bg-white">
          <div className="relative pl-4 space-y-3 before:content-[''] before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-[1.5px] before:bg-[#e2e8f0]">
            {logs.map((ev, idx) => {
              const roleMeta = getRoleMeta(ev.actorRole);
              const changes = Array.isArray(ev?.metadata?.changes) ? ev.metadata.changes : [];
              const secLabel = !sectionKey ? ev?.metadata?.sectionLabel : "";
              return (
                <div key={ev._id || idx} className="relative text-xs">
                  <span
                    className={`absolute -left-[15px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                      idx === 0 ? "bg-[#2563eb]" : "bg-[#cbd5e1]"
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <ActorAvatarBadge name={ev.actorName} email={ev.actorEmail} />
                      <span className="font-bold text-[#0b1220]">
                        {ev.actorName || ev.actorEmail}
                      </span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${roleMeta.badgeClass}`}>
                        {roleMeta.shortLabel}
                      </span>
                      {ev.actorName && ev.actorEmail && (
                        <span className="text-[10.5px] text-[#94a3b8] hidden sm:inline">
                          ({ev.actorEmail})
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] font-medium text-[#64748b] shrink-0">
                      {formatShortAgo(ev.createdAt)}
                    </span>
                  </div>

                  <p className="mt-1 text-[12px] font-semibold text-[#334155]">
                    {ev.summary}
                  </p>

                  <ChangeDiffPills changes={changes} compact />

                  {secLabel && (
                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#f8fafc] border border-[#e2e8f0] text-[10px] font-semibold text-[#64748b]">
                      {secLabel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
