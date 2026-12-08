import { AlertTriangle, CheckCircle2, Globe, Lock, ShieldCheck, Wrench } from "lucide-react";
import Card from "../ui/Card";

/**
 * Full-width SaaS Maintenance Mode control panel with live site status & behavioral summary.
 */
export default function SiteMaintenanceSettings({
  displayToggles,
  togglingDisplayKey,
  runToggleDisplay,
  DisplayToggle,
}) {
  const isMaintenanceOn = Boolean(displayToggles?.maintenanceModeEnabled);

  return (
    <div className="space-y-5 w-full">
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl border grid place-items-center shrink-0 ${
                isMaintenanceOn
                  ? "bg-amber-500/15 border-amber-500/30 text-amber-400"
                  : "bg-cyan/12 border-cyan/25 text-cyan"
              }`}
            >
              <Wrench size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-bold text-text-primary">Site Maintenance Mode</h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    isMaintenanceOn
                      ? "border-amber-500/35 bg-amber-500/15 text-amber-300"
                      : "border-emerald-500/30 bg-emerald-500/12 text-emerald-400"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isMaintenanceOn ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
                    }`}
                  />
                  {isMaintenanceOn ? "Maintenance Active" : "Public Site Live"}
                </span>
              </div>
              <p className="text-xs text-text-muted mt-1 max-w-2xl leading-relaxed">
                Temporarily switch the public customer website to a scheduled maintenance screen while performing updates or database maintenance.
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <DisplayToggle
              active={isMaintenanceOn}
              busy={togglingDisplayKey === "maintenanceModeEnabled"}
              onClick={() => runToggleDisplay("maintenanceModeEnabled")}
              labelOn="Maintenance Enabled"
              labelOff="Maintenance Disabled"
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl border grid place-items-center shrink-0 ${
                isMaintenanceOn
                  ? "border-amber-500/30 bg-amber-500/12 text-amber-400"
                  : "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
              }`}
            >
              {isMaintenanceOn ? <AlertTriangle size={18} /> : <Globe size={18} />}
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-text-primary">Public Customer Website</h3>
              <p className="text-xs text-text-muted leading-relaxed">
                {isMaintenanceOn
                  ? "All public pages and new visa applications are currently paused behind the maintenance notice screen."
                  : "Visitors can browse destinations, apply for visas, pay fees, and access their dashboards normally."}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl border border-cyan/25 bg-cyan/10 text-cyan grid place-items-center shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-text-primary flex items-center gap-1.5">
                <span>Admin Portal Always Accessible</span>
                <Lock size={12} className="text-text-muted" />
              </h3>
              <p className="text-xs text-text-muted leading-relaxed">
                Authorized admins stay unaffected by maintenance mode so you can configure pages, verify backups, and re-enable the site anytime.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div
        className={`rounded-2xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
          isMaintenanceOn
            ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
            : "border-emerald-500/25 bg-emerald-500/8 text-emerald-400"
        }`}
      >
        {isMaintenanceOn ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
        <span>
          {isMaintenanceOn
            ? "Maintenance Mode is currently ON. Remember to disable it once your updates are complete."
            : "Your public storefront is operating normally with zero downtime."}
        </span>
      </div>
    </div>
  );
}
