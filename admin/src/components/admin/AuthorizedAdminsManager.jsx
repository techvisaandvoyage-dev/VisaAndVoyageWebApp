import React, { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  Mail,
  Plus,
  Trash2,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  X,
  Lock,
  Pencil,
  Search,
  PauseCircle,
  PlayCircle,
  Sliders,
  Check,
  Crown,
  Briefcase,
  FileCheck2,
  BarChart3,
  Globe,
  Palette,
  Headphones,
  Wallet,
  ServerCog,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Sparkles,
  BookmarkPlus,
  BookmarkCheck,
} from "lucide-react";
import Button from "../common/Button";
import { useAuthStore, api } from "../../store/authStore";
import {
  PERMISSION_GROUPS,
  PERMISSION_LABEL_MAP,
  ROLE_PRESETS,
  ALL_PERMISSION_KEYS,
  getRoleMeta,
  setCustomPresetsRegistry,
} from "../../utils/adminPermissions";

const BUILTIN_ROLE_ORDER = [
  "super_admin",
  "operations_manager",
  "application_specialist",
  "support_executive",
  "finance_refund_officer",
  "pricing_country_manager",
  "content_designer",
  "analyst",
  "system_security_admin",
  "custom",
];

const ROLE_VISUAL_META = {
  super_admin: {
    Icon: Crown,
    scopeTag: "Full Access",
    scopeTone: "bg-amber-500/15 text-amber-700 border-amber-500/30",
    iconTone: "bg-amber-500/15 text-amber-600",
    highlights: ["All Modules", "Team Roles", "Backups"],
  },
  operations_manager: {
    Icon: Briefcase,
    scopeTag: "Ops Lead",
    scopeTone: "bg-blue-500/10 text-blue-700 border-blue-500/25",
    iconTone: "bg-blue-500/10 text-blue-600",
    highlights: ["Applications", "Refunds", "Support Chat"],
  },
  application_specialist: {
    Icon: FileCheck2,
    scopeTag: "Visa Review",
    scopeTone: "bg-indigo-500/10 text-indigo-700 border-indigo-500/25",
    iconTone: "bg-indigo-500/10 text-indigo-600",
    highlights: ["Approve/Reject", "Upload Visa", "No Refunds"],
  },
  support_executive: {
    Icon: Headphones,
    scopeTag: "Chat + View",
    scopeTone: "bg-cyan-500/10 text-cyan-700 border-cyan-500/25",
    iconTone: "bg-cyan-500/10 text-cyan-600",
    highlights: ["Live Chat", "Status Lookup", "Read-Only Apps"],
  },
  finance_refund_officer: {
    Icon: Wallet,
    scopeTag: "Money & GST",
    scopeTone: "bg-rose-500/10 text-rose-700 border-rose-500/25",
    iconTone: "bg-rose-500/10 text-rose-600",
    highlights: ["Refunds", "Fees & GST", "Analytics"],
  },
  pricing_country_manager: {
    Icon: Globe,
    scopeTag: "Countries",
    scopeTone: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25",
    iconTone: "bg-emerald-500/10 text-emerald-600",
    highlights: ["Countries", "Visa Rules", "Banners"],
  },
  content_designer: {
    Icon: Palette,
    scopeTag: "CMS + SEO",
    scopeTone: "bg-purple-500/10 text-purple-700 border-purple-500/25",
    iconTone: "bg-purple-500/10 text-purple-600",
    highlights: ["Logo & Text", "Pages & Blogs", "SEO"],
  },
  analyst: {
    Icon: BarChart3,
    scopeTag: "100% View",
    scopeTone: "bg-slate-500/10 text-slate-700 border-slate-500/25",
    iconTone: "bg-slate-500/10 text-slate-600",
    highlights: ["Analytics", "Visitors", "Zero Edits"],
  },
  system_security_admin: {
    Icon: ServerCog,
    scopeTag: "Tech & DB",
    scopeTone: "bg-orange-500/10 text-orange-700 border-orange-500/25",
    iconTone: "bg-orange-500/10 text-orange-600",
    highlights: ["OTP Gateways", "Backups", "Maintenance"],
  },
  custom: {
    Icon: Sliders,
    scopeTag: "Custom",
    scopeTone: "bg-slate-500/10 text-slate-700 border-border",
    iconTone: "bg-[#eff4ff] text-[#2563eb]",
    highlights: ["Pick Switches", "Save as Preset"],
  },
};

const CUSTOM_COLOR_OPTIONS = [
  { key: "sky", dot: "bg-sky-500", label: "Sky" },
  { key: "indigo", dot: "bg-indigo-500", label: "Indigo" },
  { key: "emerald", dot: "bg-emerald-500", label: "Emerald" },
  { key: "purple", dot: "bg-purple-500", label: "Purple" },
  { key: "amber", dot: "bg-amber-500", label: "Amber" },
  { key: "rose", dot: "bg-rose-500", label: "Rose" },
  { key: "teal", dot: "bg-teal-500", label: "Teal" },
];

const SENSITIVE_PERMISSIONS = new Set([
  "applications.refund",
  "admins.manage",
  "system.backup",
  "auth_controls.manage",
]);

const getPermissionRiskBadge = (permKey) => {
  if (SENSITIVE_PERMISSIONS.has(permKey)) {
    return {
      label: "Sensitive",
      cls: "bg-amber-500/15 text-amber-700 border-amber-500/30",
    };
  }
  if (permKey.endsWith(".view")) {
    return {
      label: "View",
      cls: "bg-slate-500/10 text-slate-600 border-slate-400/25",
    };
  }
  return {
    label: "Edit",
    cls: "bg-[#eff4ff] text-[#2563eb] border-[#cfe0ff]",
  };
};

const formatShortDate = (val) => {
  if (!val) return "Never";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "Never";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const ToggleSwitch = ({ checked, onChange, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={onChange}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
      checked ? "bg-[#2563eb] border-[#2563eb]" : "bg-surface border-border"
    }`}
  >
    <span
      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
        checked ? "translate-x-[18px]" : "translate-x-[2px]"
      }`}
    />
  </button>
);

const PermissionMatrixEditor = ({
  selectedRole,
  selectedPermissions,
  onSelectRole,
  onChangePermissions,
  customPresets = [],
  onSavePreset,
  onDeletePreset,
  savingPreset = false,
}) => {
  const [presetCategory, setPresetCategory] = useState("all");
  const [showMatrix, setShowMatrix] = useState(selectedRole === "custom");
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [presetDesc, setPresetDesc] = useState("");
  const [presetColor, setPresetColor] = useState("sky");

  useEffect(() => {
    if (selectedRole === "custom") {
      setShowMatrix(true);
    }
  }, [selectedRole]);

  const isSuper =
    selectedRole === "super_admin" || selectedPermissions.includes("*");
  const effectivePerms = isSuper ? ALL_PERMISSION_KEYS : selectedPermissions;

  const allRoleCards = useMemo(() => {
    const builtins = BUILTIN_ROLE_ORDER.map((rk) => ({
      ...ROLE_PRESETS[rk],
      visual: ROLE_VISUAL_META[rk] || ROLE_VISUAL_META.custom,
      isSavedCustom: false,
    }));
    const saved = (Array.isArray(customPresets) ? customPresets : []).map((cp) => ({
      ...cp,
      category: "saved",
      visual: {
        Icon: BookmarkCheck,
        scopeTag: `${(cp.permissions || []).length} perms`,
        scopeTone: "bg-sky-500/10 text-sky-700 border-sky-500/25",
        iconTone: "bg-sky-500/10 text-sky-600",
        highlights: (cp.permissions || [])
          .slice(0, 3)
          .map((pk) => (PERMISSION_LABEL_MAP[pk] || pk).split("&")[0].trim()),
      },
      isSavedCustom: true,
    }));
    return [...builtins, ...saved];
  }, [customPresets]);

  const visibleRoleCards = useMemo(() => {
    if (presetCategory === "all") return allRoleCards;
    if (presetCategory === "saved") return allRoleCards.filter((c) => c.isSavedCustom);
    if (presetCategory === "operations") {
      return allRoleCards.filter((c) => c.category === "operations" || c.key === "core" || c.key === "super_admin");
    }
    if (presetCategory === "finance") {
      return allRoleCards.filter((c) => c.category === "finance" || c.category === "growth");
    }
    return allRoleCards;
  }, [allRoleCards, presetCategory]);

  const accessPreview = useMemo(() => {
    const allowedGroups = [];
    const restrictedItems = [];

    for (const group of PERMISSION_GROUPS) {
      const groupKeys = group.items.map((i) => i.key);
      const activeCount = groupKeys.filter((k) => effectivePerms.includes(k)).length;
      if (activeCount === groupKeys.length) {
        allowedGroups.push(`${group.label.split("&")[0].trim()} (Full)`);
      } else if (activeCount > 0) {
        allowedGroups.push(
          `${group.label.split("&")[0].trim()} (${activeCount}/${groupKeys.length})`
        );
      }
    }

    if (!isSuper) {
      if (!effectivePerms.includes("applications.refund")) restrictedItems.push("Refunds");
      if (!effectivePerms.includes("admins.manage")) restrictedItems.push("Team Security");
      if (!effectivePerms.includes("system.backup")) restrictedItems.push("DB Backups");
      if (!effectivePerms.includes("fees.manage")) restrictedItems.push("Fee Edits");
      if (!effectivePerms.includes("frontend.branding")) restrictedItems.push("Site Branding");
    }

    return { allowedGroups, restrictedItems };
  }, [effectivePerms, isSuper]);

  const matchPresetOrCustom = (nextPerms) => {
    if (nextPerms.length === ALL_PERMISSION_KEYS.length) {
      onSelectRole("super_admin");
      onChangePermissions(["*"]);
      return;
    }

    // First check saved custom presets
    const matchedSaved = (customPresets || []).find((cp) => {
      const list = cp.permissions || [];
      return list.length === nextPerms.length && list.every((p) => nextPerms.includes(p));
    });
    if (matchedSaved) {
      onSelectRole(matchedSaved.key);
      onChangePermissions(nextPerms);
      return;
    }

    const matchedBuiltin = BUILTIN_ROLE_ORDER.find((rk) => {
      if (rk === "custom" || rk === "super_admin") return false;
      const list = ROLE_PRESETS[rk]?.permissions || [];
      return list.length === nextPerms.length && list.every((p) => nextPerms.includes(p));
    });
    if (matchedBuiltin) {
      onSelectRole(matchedBuiltin);
      onChangePermissions(nextPerms);
    } else {
      onSelectRole("custom");
      onChangePermissions(nextPerms);
    }
  };

  const handleRolePick = (card) => {
    onSelectRole(card.key);
    if (card.key === "super_admin") {
      onChangePermissions(["*"]);
      setShowMatrix(false);
    } else if (card.key === "custom") {
      onChangePermissions(
        isSuper ? ["analytics.view", "applications.view"] : [...effectivePerms]
      );
      setShowMatrix(true);
    } else {
      onChangePermissions([...(card.permissions || [])]);
    }
  };

  const togglePerm = (permKey) => {
    const base = isSuper ? [...ALL_PERMISSION_KEYS] : [...selectedPermissions];
    const next = base.includes(permKey)
      ? base.filter((p) => p !== permKey)
      : [...base, permKey];
    matchPresetOrCustom(next);
  };

  const toggleGroupAll = (group) => {
    const groupKeys = group.items.map((i) => i.key);
    const base = isSuper ? [...ALL_PERMISSION_KEYS] : [...selectedPermissions];
    const allChecked = groupKeys.every((k) => base.includes(k));
    const next = allChecked
      ? base.filter((k) => !groupKeys.includes(k))
      : Array.from(new Set([...base, ...groupKeys]));
    matchPresetOrCustom(next);
  };

  const handleSaveNewPreset = async () => {
    if (!onSavePreset) return;
    const saved = await onSavePreset({
      label: presetName.trim(),
      description: presetDesc.trim(),
      badgeColor: presetColor,
      permissions: isSuper ? [...ALL_PERMISSION_KEYS] : effectivePerms,
    });
    if (saved?.key) {
      onSelectRole(saved.key);
      onChangePermissions([...(saved.permissions || effectivePerms)]);
      setPresetName("");
      setPresetDesc("");
      setShowSavePresetForm(false);
      setPresetCategory("all");
    }
  };

  const activeMeta = getRoleMeta(selectedRole, customPresets);

  return (
    <div className="space-y-4">
      {/* Step 2: Categorized Role Preset Picker */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2563eb] text-white text-[11px] font-extrabold">
              2
            </span>
            <span className="text-xs font-extrabold uppercase tracking-wider text-text-primary">
              Choose Role Preset
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: `All (${allRoleCards.length})` },
              { key: "operations", label: "Ops & Support" },
              { key: "finance", label: "Finance, Countries & Growth" },
              { key: "saved", label: `Saved Custom (${customPresets.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPresetCategory(tab.key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  presetCategory === tab.key
                    ? "bg-[#2563eb] text-white border-[#2563eb]"
                    : "bg-surface-2/60 text-text-secondary border-border hover:text-text-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleRoleCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface-2/40 p-5 text-center space-y-2">
            <p className="text-xs font-semibold text-text-secondary">
              No saved custom presets yet.
            </p>
            <p className="text-[11px] text-text-muted">
              Flip any switches below and click <strong>Save as Reusable Preset</strong> to keep your own named role forever!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleRoleCards.map((card) => {
              const visual = card.visual || ROLE_VISUAL_META.custom;
              const RoleIcon = visual.Icon;
              const active = selectedRole === card.key;

              return (
                <div
                  key={card.key}
                  onClick={() => handleRolePick(card)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleRolePick(card);
                    }
                  }}
                  className={`group relative text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    active
                      ? "border-[#2563eb] bg-[#eff4ff]/80 ring-2 ring-[#2563eb]/20 shadow-xs"
                      : "border-border bg-surface hover:border-[#94a3b8] hover:bg-surface-2/60"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${visual.iconTone}`}
                        >
                          <RoleIcon size={14} />
                        </div>
                        <span
                          className={`text-[13px] font-extrabold leading-tight truncate ${
                            active ? "text-[#1d4ed8]" : "text-text-primary"
                          }`}
                        >
                          {card.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${visual.scopeTone}`}
                        >
                          {visual.scopeTag}
                        </span>
                        {card.isSavedCustom && onDeletePreset && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeletePreset(card.key, card.label);
                            }}
                            title={`Delete preset "${card.label}"`}
                            className="p-1 rounded-md text-text-muted hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-text-muted leading-snug line-clamp-2">
                      {card.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/50">
                    <div className="flex flex-wrap items-center gap-1 min-w-0">
                      {(visual.highlights || []).slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded bg-surface-2 border border-border/80 text-[9.5px] font-semibold text-text-secondary truncate max-w-[92px]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    {active && <Check size={14} className="text-[#2563eb] shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Plain-English Access Preview + Actions Bar */}
      <div className="rounded-2xl border border-border bg-surface-2/60 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-text-primary flex-wrap">
            <Sparkles size={13} className="text-[#2563eb]" />
            <span>
              Active Selection:{" "}
              <strong className="text-[#1d4ed8]">{activeMeta.label}</strong>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10.5px] font-bold text-text-secondary">
              {isSuper ? "All 22 permissions" : `${effectivePerms.length}/${ALL_PERMISSION_KEYS.length} enabled`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onSavePreset && !isSuper && effectivePerms.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSavePresetForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 text-[11px] font-bold hover:bg-emerald-500/15 transition-colors cursor-pointer"
              >
                <BookmarkPlus size={12} />
                <span>{showSavePresetForm ? "Cancel Save" : "Save as Reusable Preset"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMatrix((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#cfe0ff] bg-[#eff4ff] text-[#1d4ed8] text-[11px] font-bold hover:bg-[#dfeaff] transition-colors cursor-pointer"
            >
              <Sliders size={12} />
              <span>{showMatrix ? "Hide Switches" : "Customize Switches"}</span>
              {showMatrix ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>

        {/* Save Named Custom Preset Bar */}
        {showSavePresetForm && (
          <div className="rounded-xl border border-emerald-500/30 bg-surface p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-text-primary flex items-center gap-1.5">
                <BookmarkPlus size={14} className="text-emerald-600" />
                Save Current {effectivePerms.length} Permissions as a Reusable Preset
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-text-secondary mb-1">
                  Preset Name *
                </label>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="e.g. Junior Visa Reviewer"
                  maxLength={40}
                  className="w-full px-3 py-2 bg-surface-2/60 border border-border rounded-xl text-xs text-text-primary outline-none focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-text-secondary mb-1">
                  Short Description (Optional)
                </label>
                <input
                  type="text"
                  value={presetDesc}
                  onChange={(e) => setPresetDesc(e.target.value)}
                  placeholder="e.g. Checks documents & replies to customer chat"
                  maxLength={140}
                  className="w-full px-3 py-2 bg-surface-2/60 border border-border rounded-xl text-xs text-text-primary outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-text-muted mr-1">Badge Color:</span>
                {CUSTOM_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setPresetColor(c.key)}
                    title={c.label}
                    className={`w-5 h-5 rounded-full ${c.dot} cursor-pointer transition-transform ${
                      presetColor === c.key ? "ring-2 ring-offset-2 ring-[#2563eb] scale-110" : "opacity-65 hover:opacity-100"
                    }`}
                  />
                ))}
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={savingPreset}
                disabled={savingPreset || presetName.trim().length < 2}
                onClick={handleSaveNewPreset}
                leftIcon={<BookmarkCheck size={13} />}
              >
                Save Preset Permanently
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
          <div className="rounded-xl bg-surface border border-border px-3 py-2 flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-emerald-700 mr-1 flex items-center gap-1">
              <CheckCircle2 size={12} /> Can Access:
            </span>
            {isSuper ? (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 font-bold">
                Everything Unlocked (*)
              </span>
            ) : accessPreview.allowedGroups.length > 0 ? (
              accessPreview.allowedGroups.map((g) => (
                <span
                  key={g}
                  className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 font-semibold"
                >
                  {g}
                </span>
              ))
            ) : (
              <span className="text-red-500 font-semibold">No sections enabled yet</span>
            )}
          </div>

          <div className="rounded-xl bg-surface border border-border px-3 py-2 flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-text-secondary mr-1 flex items-center gap-1">
              <Lock size={12} /> Locked / Hidden:
            </span>
            {isSuper ? (
              <span className="text-text-muted font-medium">None — full Super Admin privileges</span>
            ) : accessPreview.restrictedItems.length > 0 ? (
              accessPreview.restrictedItems.map((r) => (
                <span
                  key={r}
                  className="px-2 py-0.5 rounded-full bg-surface-2 text-text-muted border border-border font-semibold"
                >
                  {r}
                </span>
              ))
            ) : (
              <span className="text-text-muted font-medium">Customized partial scope</span>
            )}
          </div>
        </div>
      </div>

      {/* Step 3: Expandable Granular Switch Matrix */}
      {showMatrix && (
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2563eb] text-white text-[11px] font-extrabold">
                3
              </span>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-text-primary">
                  Fine-Tune Individual Permissions
                </span>
                <p className="text-[11px] text-text-muted">
                  Flip any switch below, then optionally save it as a named reusable preset above.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleRolePick(allRoleCards[0])}
                className="px-2.5 py-1 rounded-lg border border-border bg-surface-2 text-[11px] font-bold text-[#2563eb] hover:bg-[#eff4ff] cursor-pointer"
              >
                Enable All
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectRole("custom");
                  onChangePermissions([]);
                }}
                className="px-2.5 py-1 rounded-lg border border-border bg-surface-2 text-[11px] font-bold text-text-muted hover:text-red-500 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PERMISSION_GROUPS.map((group) => {
              const groupKeys = group.items.map((i) => i.key);
              const selectedCount = groupKeys.filter((k) => effectivePerms.includes(k)).length;
              const allSelected = selectedCount === groupKeys.length;

              return (
                <div
                  key={group.key}
                  className="rounded-xl border border-border bg-surface-2/40 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-extrabold text-text-primary truncate">
                        {group.label}
                      </p>
                      <p className="text-[10.5px] text-text-muted truncate">
                        {selectedCount} of {groupKeys.length} enabled
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleGroupAll(group)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer shrink-0 ${
                        allSelected
                          ? "bg-[#eff4ff] text-[#2563eb] border-[#cfe0ff]"
                          : "bg-surface text-text-secondary border-border hover:text-text-primary"
                      }`}
                    >
                      {allSelected ? "Uncheck All" : "Select All"}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {group.items.map((item) => {
                      const checked = effectivePerms.includes(item.key);
                      const risk = getPermissionRiskBadge(item.key);

                      return (
                        <div
                          key={item.key}
                          onClick={() => togglePerm(item.key)}
                          className={`flex items-center justify-between gap-3 p-2 rounded-xl border transition-colors cursor-pointer ${
                            checked
                              ? "bg-surface border-[#cfe0ff]/80"
                              : "bg-transparent border-transparent hover:bg-surface/70"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[12px] font-bold text-text-primary leading-tight">
                                {item.label}
                              </span>
                              <span
                                className={`px-1.5 py-[1px] rounded text-[9.5px] font-bold border ${risk.cls}`}
                              >
                                {risk.label}
                              </span>
                            </div>
                            <p className="text-[10.5px] text-text-muted leading-snug mt-0.5">
                              {item.description}
                            </p>
                          </div>

                          <div onClick={(e) => e.stopPropagation()}>
                            <ToggleSwitch
                              checked={checked}
                              onChange={() => togglePerm(item.key)}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default function AuthorizedAdminsManager({ showToast: parentShowToast }) {
  const { user, syncSessionFromServer } = useAuthStore();
  const [admins, setAdmins] = useState([]);
  const [customPresets, setCustomPresets] = useState([]);
  const [savingPreset, setSavingPreset] = useState(false);
  const [loading, setLoading] = useState(true);

  // Add Admin Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("application_specialist");
  const [newPermissions, setNewPermissions] = useState([
    ...(ROLE_PRESETS.application_specialist?.permissions || []),
  ]);
  const [adding, setAdding] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all"); // all | super_admin | scoped | suspended

  // Edit Access Modal state
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("super_admin");
  const [editPermissions, setEditPermissions] = useState(["*"]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Suspend / Delete state
  const [actionEmail, setActionEmail] = useState(null);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState(null);

  // OTP Modal State
  const [otpModal, setOtpModal] = useState(null);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [otpError, setOtpError] = useState("");

  const [toastMessage, setToastMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  const currentLoggedInEmail = (
    user?.email ||
    sessionStorage.getItem("adminEmail") ||
    localStorage.getItem("adminEmail") ||
    ""
  ).toLowerCase();

  const showToast = (msg, type = "success") => {
    if (parentShowToast) {
      parentShowToast(msg, type);
    } else if (type === "error") {
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(null), 4500);
    } else {
      setToastMessage(msg);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  useEffect(() => {
    if (!otpModal || otpModal.cooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpModal((prev) =>
        prev && prev.cooldown > 0 ? { ...prev, cooldown: prev.cooldown - 1 } : prev
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [otpModal?.cooldown]);

  const applyAdminsResponse = (data) => {
    if (Array.isArray(data?.customPresets)) {
      setCustomPresets(data.customPresets);
      setCustomPresetsRegistry(data.customPresets);
    }
    if (Array.isArray(data?.admins)) {
      setAdmins(data.admins);
    } else if (Array.isArray(data?.emails)) {
      setAdmins(
        data.emails.map((em) => ({
          email: String(em).toLowerCase(),
          name: "",
          adminRole: "super_admin",
          permissions: ["*"],
          status: "active",
          isSuperAdmin: true,
        }))
      );
    }
  };

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/admin/auth/emails");
      if (data?.success) {
        applyAdminsResponse(data);
        const list = (data.emails || []).map((e) => String(e).toLowerCase());
        if (currentLoggedInEmail && list.length > 0 && !list.includes(currentLoggedInEmail)) {
          showToast("Your admin account is no longer authorized. Logging out...", "error");
          sessionStorage.clear();
          localStorage.removeItem("admin_token");
          localStorage.removeItem("adminEmail");
          localStorage.removeItem("adminAuthenticated");
          setTimeout(() => {
            window.location.href = "/login";
          }, 1000);
        }
      } else {
        showToast(data?.message || "Failed to load admin team.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to fetch authorized admin team.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleSaveCustomPreset = async ({ label, description, permissions, badgeColor }) => {
    try {
      setSavingPreset(true);
      const { data } = await api.post("/admin/auth/presets", {
        label,
        description,
        permissions,
        badgeColor,
      });
      if (data?.success) {
        if (Array.isArray(data.customPresets)) {
          setCustomPresets(data.customPresets);
          setCustomPresetsRegistry(data.customPresets);
        }
        showToast(data.message || `Preset "${label}" saved!`);
        return data.preset;
      }
      showToast(data?.message || "Could not save preset.", "error");
      return null;
    } catch (err) {
      showToast(err.response?.data?.message || "Could not save preset.", "error");
      return null;
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeleteCustomPreset = async (presetKey, label) => {
    try {
      const { data } = await api.delete(`/admin/auth/presets/${encodeURIComponent(presetKey)}`);
      if (data?.success) {
        applyAdminsResponse(data);
        if (newRole === presetKey) setNewRole("custom");
        if (editRole === presetKey) setEditRole("custom");
        showToast(data.message || `Deleted preset "${label}".`);
      } else {
        showToast(data?.message || "Failed to delete preset.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete preset.", "error");
    }
  };

  const stats = useMemo(() => {
    const total = admins.length;
    const superCount = admins.filter((a) => a.isSuperAdmin && a.status === "active").length;
    const scopedCount = admins.filter((a) => !a.isSuperAdmin && a.status === "active").length;
    const suspendedCount = admins.filter((a) => a.status === "suspended").length;
    return { total, superCount, scopedCount, suspendedCount };
  }, [admins]);

  const activeSuperAdminCount = stats.superCount;

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((a) => {
      if (roleFilter === "super_admin" && !a.isSuperAdmin) return false;
      if (roleFilter === "scoped" && (a.isSuperAdmin || a.status === "suspended")) return false;
      if (roleFilter === "suspended" && a.status !== "suspended") return false;
      if (!q) return true;
      const roleLabel = getRoleMeta(a.adminRole, customPresets).label;
      return `${a.email} ${a.name || ""} ${roleLabel}`.toLowerCase().includes(q);
    });
  }, [admins, searchQuery, roleFilter, customPresets]);

  const openAddModal = () => {
    setNewEmail("");
    setNewName("");
    setNewRole("application_specialist");
    setNewPermissions([...(ROLE_PRESETS.application_specialist?.permissions || [])]);
    setShowAddModal(true);
  };

  const handleInitiateAdd = async (e) => {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    if (!clean) {
      showToast("Please enter an email address.", "error");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(clean)) {
      showToast("Please enter a valid email address.", "error");
      return;
    }
    if (admins.some((a) => a.email === clean)) {
      showToast("This email is already in the authorized administrator list.", "error");
      return;
    }
    if (newRole !== "super_admin" && (!newPermissions || newPermissions.length === 0)) {
      showToast("Select at least one permission or choose a role preset.", "error");
      return;
    }

    try {
      setAdding(true);
      const { data } = await api.post("/admin/auth/emails/send-otp", { email: clean });
      if (data?.success) {
        setOtpModal({
          email: clean,
          name: newName.trim(),
          adminRole: newRole,
          permissions: newRole === "super_admin" ? ["*"] : newPermissions,
          otp: "",
          cooldown: data.cooldownSeconds || 30,
        });
        setOtpError("");
        showToast(data.message || `Verification code sent to ${clean}`);
      } else {
        showToast(data?.message || "Failed to send verification code.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Error requesting verification code.", "error");
    } finally {
      setAdding(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpModal?.email || otpModal.cooldown > 0 || resendingOtp) return;
    try {
      setResendingOtp(true);
      setOtpError("");
      const { data } = await api.post("/admin/auth/emails/resend-otp", {
        email: otpModal.email,
      });
      if (data?.success) {
        setOtpModal((prev) => ({ ...prev, cooldown: data.cooldownSeconds || 30 }));
        showToast(`Verification code resent to ${otpModal.email}`);
      } else {
        setOtpError(data?.message || "Failed to resend code.");
      }
    } catch (err) {
      setOtpError(err.response?.data?.message || "Network error while resending code.");
    } finally {
      setResendingOtp(false);
    }
  };

  const handleVerifyAndAdd = async (e) => {
    e.preventDefault();
    const cleanOtp = (otpModal?.otp || "").trim().replace(/\D/g, "");
    if (!cleanOtp) {
      setOtpError("Please enter the verification code.");
      return;
    }

    try {
      setVerifyingOtp(true);
      setOtpError("");
      const { data } = await api.post("/admin/auth/emails", {
        email: otpModal.email,
        otp: cleanOtp,
        name: otpModal.name,
        adminRole: otpModal.adminRole,
        permissions: otpModal.permissions,
      });

      if (data?.success) {
        showToast(data.message || `${otpModal.email} added successfully!`);
        applyAdminsResponse(data);
        setNewEmail("");
        setNewName("");
        setOtpModal(null);
        setShowAddModal(false);
      } else {
        setOtpError(data?.message || "Failed to verify code.");
      }
    } catch (err) {
      setOtpError(err.response?.data?.message || "Invalid or expired verification code.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const openEditModal = (adminItem) => {
    setEditingAdmin(adminItem);
    setEditName(adminItem.name || "");
    setEditRole(adminItem.adminRole || "super_admin");
    setEditPermissions(
      adminItem.isSuperAdmin ? ["*"] : [...(adminItem.permissions || [])]
    );
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingAdmin) return;
    if (editRole !== "super_admin" && editPermissions.length === 0) {
      showToast("Select at least one permission for this administrator.", "error");
      return;
    }
    try {
      setSavingEdit(true);
      const { data } = await api.patch("/admin/auth/emails", {
        email: editingAdmin.email,
        name: editName.trim(),
        adminRole: editRole,
        permissions: editRole === "super_admin" ? ["*"] : editPermissions,
      });
      if (data?.success) {
        applyAdminsResponse(data);
        showToast(data.message || `Updated permissions for ${editingAdmin.email}`);
        if (editingAdmin.email === currentLoggedInEmail) {
          await syncSessionFromServer();
        }
        setEditingAdmin(null);
      } else {
        showToast(data?.message || "Failed to update permissions.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update permissions.", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleSuspend = async (adminItem) => {
    const nextStatus = adminItem.status === "suspended" ? "active" : "suspended";
    try {
      setActionEmail(adminItem.email);
      const { data } = await api.patch("/admin/auth/emails", {
        email: adminItem.email,
        status: nextStatus,
      });
      if (data?.success) {
        applyAdminsResponse(data);
        showToast(
          nextStatus === "suspended"
            ? `${adminItem.email} suspended immediately.`
            : `${adminItem.email} reactivated.`
        );
      } else {
        showToast(data?.message || "Could not update status.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Error updating status.", "error");
    } finally {
      setActionEmail(null);
    }
  };

  const handleRemoveEmail = async (emailToRemove) => {
    const cleanEmailToRemove = String(emailToRemove).trim().toLowerCase();
    const isSelfDelete = cleanEmailToRemove === currentLoggedInEmail;

    try {
      setActionEmail(cleanEmailToRemove);
      const { data } = await api.delete("/admin/auth/emails", {
        params: { email: cleanEmailToRemove },
        data: { email: cleanEmailToRemove },
      });

      if (data?.success) {
        showToast(data.message || "Admin removed successfully!");
        applyAdminsResponse(data);
        setConfirmDeleteModal(null);

        if (isSelfDelete) {
          showToast("You removed your own admin access. Logging out now...", "error");
          sessionStorage.clear();
          localStorage.removeItem("admin_token");
          localStorage.removeItem("adminEmail");
          localStorage.removeItem("adminAuthenticated");
          setTimeout(() => {
            window.location.href = "/login";
          }, 1000);
        }
      } else {
        showToast(data?.message || "Failed to remove admin email.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Error removing admin email.", "error");
    } finally {
      setActionEmail(null);
      setConfirmDeleteModal(null);
    }
  };

  return (
    <div className="space-y-5">
      {!parentShowToast && toastMessage && (
        <div className="fixed bottom-6 right-6 z-[300] bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-500/40">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {!parentShowToast && errorMessage && (
        <div className="fixed bottom-6 right-6 z-[300] bg-red-600 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-white shrink-0" />
          <span className="text-xs font-bold">{errorMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-text-primary tracking-tight">
              Team Access &amp; Admin Roles
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Assign distinct presets, build &amp; save your own reusable custom presets, and control exact section access.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchAdmins}
            disabled={loading}
            leftIcon={<RotateCw size={14} className={loading ? "animate-spin" : ""} />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={openAddModal}
            leftIcon={<Plus size={14} />}
          >
            Invite Admin
          </Button>
        </div>
      </div>

      {/* Interactive KPI Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            filterKey: "all",
            label: "Total Admins",
            value: stats.total,
            sub: "Authorized accounts",
            dot: "bg-[#2563eb]",
            numCls: "text-text-primary",
          },
          {
            filterKey: "super_admin",
            label: "Super Admins",
            value: stats.superCount,
            sub: "Unrestricted full access",
            dot: "bg-amber-500",
            numCls: "text-amber-600",
          },
          {
            filterKey: "scoped",
            label: "Scoped Roles",
            value: stats.scopedCount,
            sub: `${customPresets.length} saved custom preset${customPresets.length === 1 ? "" : "s"}`,
            dot: "bg-indigo-500",
            numCls: "text-[#2563eb]",
          },
          {
            filterKey: "suspended",
            label: "Suspended",
            value: stats.suspendedCount,
            sub: "Temporarily blocked",
            dot: "bg-red-500",
            numCls: "text-red-600",
          },
        ].map((card) => {
          const isSelected = roleFilter === card.filterKey;
          return (
            <button
              key={card.filterKey}
              type="button"
              onClick={() => setRoleFilter(card.filterKey)}
              className={`text-left rounded-2xl border px-4 py-3.5 transition-all cursor-pointer ${
                isSelected
                  ? "border-[#2563eb] bg-[#eff4ff]/50 ring-1 ring-[#2563eb]/20"
                  : "border-border bg-surface-2/40 hover:bg-surface-2/80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                  {card.label}
                </span>
                <span className={`w-2 h-2 rounded-full ${card.dot}`} />
              </div>
              <div className={`text-2xl font-black mt-1 leading-none ${card.numCls}`}>
                {card.value}
              </div>
              <div className="text-[11px] text-text-muted mt-1">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Search Bar & Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="relative flex-1 min-w-[230px] max-w-md">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by email, name, or role..."
            className="w-full pl-9 pr-3.5 py-2 bg-surface border border-border rounded-xl text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-[#2563eb]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "all", label: `All (${stats.total})` },
            { key: "super_admin", label: `Super Admins (${stats.superCount})` },
            { key: "scoped", label: `Scoped (${stats.scopedCount})` },
            { key: "suspended", label: `Suspended (${stats.suspendedCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setRoleFilter(tab.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                roleFilter === tab.key
                  ? "bg-[#2563eb] text-white border-[#2563eb]"
                  : "bg-surface text-text-secondary border-border hover:text-text-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Team Directory Cards */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="py-12 text-center text-text-muted text-sm flex items-center justify-center gap-2 rounded-2xl border border-border bg-surface-2/30">
            <RotateCw className="w-4 h-4 animate-spin text-[#2563eb]" />
            <span>Loading authorized administrators...</span>
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div className="py-12 text-center text-text-muted text-sm bg-surface-2/40 rounded-2xl border border-border">
            No administrators match your current filter.
          </div>
        ) : (
          filteredAdmins.map((adminItem) => {
            const cleanItem = adminItem.email;
            const isCurrent = cleanItem === currentLoggedInEmail;
            const isLastSuper =
              adminItem.isSuperAdmin &&
              adminItem.status === "active" &&
              activeSuperAdminCount <= 1;
            const roleMeta = getRoleMeta(adminItem.adminRole, customPresets);
            const visual = ROLE_VISUAL_META[adminItem.adminRole] || (roleMeta.isSavedCustom ? { Icon: BookmarkCheck } : ROLE_VISUAL_META.custom);
            const RoleIcon = visual.Icon;
            const perms = Array.isArray(adminItem.permissions)
              ? adminItem.permissions
              : [];
            const previewPerms = adminItem.isSuperAdmin ? [] : perms.slice(0, 4);
            const extraPermCount = adminItem.isSuperAdmin
              ? 0
              : Math.max(0, perms.length - previewPerms.length);
            const isSuspended = adminItem.status === "suspended";

            return (
              <div
                key={cleanItem}
                className={`group flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl border transition-all ${
                  isSuspended
                    ? "border-red-500/25 bg-red-500/[0.03] opacity-90"
                    : "border-border bg-surface hover:border-[#2563eb]/40 hover:shadow-xs"
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-11 h-11 rounded-2xl grid place-items-center font-extrabold text-sm shrink-0 ${
                      isSuspended
                        ? "bg-red-500/10 text-red-600"
                        : adminItem.isSuperAdmin
                        ? "bg-amber-500/15 text-amber-700"
                        : "bg-[#eff4ff] text-[#2563eb]"
                    }`}
                  >
                    {(adminItem.name || cleanItem).charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-extrabold text-text-primary truncate">
                        {adminItem.name || cleanItem}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${roleMeta.badgeClass}`}
                      >
                        <RoleIcon size={11} />
                        {roleMeta.label}
                      </span>

                      {isSuspended ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-red-500/10 text-red-600 border border-red-500/25">
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      )}

                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff]">
                          You
                        </span>
                      )}
                    </div>

                    {adminItem.name && (
                      <p className="text-xs text-text-muted font-mono truncate mt-0.5">
                        {cleanItem}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {adminItem.isSuperAdmin ? (
                        <span className="text-[11.5px] text-text-secondary">
                          Full unrestricted access to every section, settings &amp; backups
                        </span>
                      ) : perms.length === 0 ? (
                        <span className="text-[11.5px] text-amber-600 font-semibold">
                          No active permissions assigned
                        </span>
                      ) : (
                        <>
                          {previewPerms.map((pk) => (
                            <span
                              key={pk}
                              className="px-2 py-0.5 rounded-md bg-surface-2 border border-border text-[10.5px] font-semibold text-text-secondary"
                            >
                              {PERMISSION_LABEL_MAP[pk] || pk}
                            </span>
                          ))}
                          {extraPermCount > 0 && (
                            <button
                              type="button"
                              onClick={() => openEditModal(adminItem)}
                              className="px-2 py-0.5 rounded-md bg-[#eff4ff] text-[#2563eb] text-[10.5px] font-bold hover:underline cursor-pointer"
                            >
                              +{extraPermCount} more
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-text-muted">
                      <span>Last login: {formatShortDate(adminItem.lastLoginAt)}</span>
                      {adminItem.addedBy && (
                        <>
                          <span>•</span>
                          <span>Invited by: {adminItem.addedBy}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end lg:self-center">
                  <button
                    type="button"
                    onClick={() => openEditModal(adminItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface-2 hover:bg-[#eff4ff] hover:border-[#cfe0ff] hover:text-[#1d4ed8] text-xs font-bold text-text-primary transition-colors cursor-pointer"
                  >
                    <Pencil size={13} />
                    <span>Edit Access</span>
                  </button>

                  {!isCurrent && (
                    <button
                      type="button"
                      disabled={isLastSuper || actionEmail === cleanItem}
                      onClick={() => handleToggleSuspend(adminItem)}
                      title={
                        isLastSuper
                          ? "Cannot suspend the last active Super Admin"
                          : isSuspended
                          ? "Reactivate account access"
                          : "Temporarily pause account access"
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        isSuspended
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15"
                          : "border-amber-500/25 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15"
                      }`}
                    >
                      {isSuspended ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
                      <span>{isSuspended ? "Activate" : "Suspend"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isLastSuper || admins.length <= 1 || actionEmail === cleanItem}
                    onClick={() => setConfirmDeleteModal(cleanItem)}
                    title={
                      isLastSuper || admins.length <= 1
                        ? "At least one active Super Admin must remain"
                        : `Remove ${cleanItem}`
                    }
                    className="p-2 rounded-xl border border-border text-text-muted hover:text-red-500 hover:border-red-500/30 hover:bg-red-500/10 transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Slim Security Enforcement Strip */}
      <div className="rounded-xl border border-border bg-surface-2/40 px-4 py-2.5 text-[11.5px] text-text-muted flex flex-wrap items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-[#2563eb] shrink-0" />
        <span>
          <strong className="text-text-primary">Real-Time Protection:</strong> Role edits, suspensions, and revocations apply immediately across both UI and APIs. At least one active Super Admin always remains protected.
        </span>
      </div>

      {/* Invite / Add Admin Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[380] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleInitiateAdd}
            className="bg-surface border border-border rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-5 my-auto"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#eff4ff] text-[#2563eb] flex items-center justify-center shrink-0">
                  <Plus size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-text-primary">
                    Invite Team Administrator
                  </h3>
                  <p className="text-xs text-text-muted">
                    Assign a preset or save a new reusable custom preset. We&apos;ll verify their email with an OTP before activation.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-text-muted hover:text-text-primary rounded-lg hover:bg-surface-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: Identity */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2563eb] text-white text-[11px] font-extrabold">
                  1
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-text-primary">
                  Admin Details
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-text-secondary mb-1">
                    Email Address *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-text-muted">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="e.g. ops.manager@visavo.in"
                      required
                      autoFocus
                      className="w-full pl-10 pr-4 py-2.5 bg-surface-2/60 border border-border rounded-xl text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-[#2563eb] focus:bg-surface"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-text-secondary mb-1">
                    Display Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Priya Sharma (Operations)"
                    className="w-full px-3.5 py-2.5 bg-surface-2/60 border border-border rounded-xl text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-[#2563eb] focus:bg-surface"
                  />
                </div>
              </div>
            </div>

            <PermissionMatrixEditor
              selectedRole={newRole}
              selectedPermissions={newPermissions}
              onSelectRole={setNewRole}
              onChangePermissions={setNewPermissions}
              customPresets={customPresets}
              onSavePreset={handleSaveCustomPreset}
              onDeletePreset={handleDeleteCustomPreset}
              savingPreset={savingPreset}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
              <span className="text-[11px] text-text-muted">
                Selected:{" "}
                <strong className="text-text-primary">
                  {getRoleMeta(newRole, customPresets).label}
                </strong>
                {newRole !== "super_admin" &&
                  ` · ${newPermissions.length} permission${
                    newPermissions.length === 1 ? "" : "s"
                  }`}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={adding || !newEmail.trim()}
                  loading={adding}
                  leftIcon={!adding ? <KeyRound size={14} /> : null}
                >
                  Send OTP &amp; Invite Admin
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit Role & Permissions Modal */}
      {editingAdmin && (
        <div className="fixed inset-0 z-[380] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEdit}
            className="bg-surface border border-border rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-5 my-auto"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#eff4ff] text-[#2563eb] flex items-center justify-center shrink-0 font-extrabold text-sm">
                  {(editingAdmin.name || editingAdmin.email).charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-text-primary">
                    Edit Admin Role &amp; Access
                  </h3>
                  <p className="text-xs text-text-muted font-mono mt-0.5">
                    {editingAdmin.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingAdmin(null)}
                className="p-1.5 text-text-muted hover:text-text-primary rounded-lg hover:bg-surface-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: Display Name */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2563eb] text-white text-[11px] font-extrabold">
                  1
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-text-primary">
                  Display Name
                </span>
              </div>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Administrator name (optional)"
                className="w-full max-w-md px-3.5 py-2.5 bg-surface-2/60 border border-border rounded-xl text-sm text-text-primary outline-none focus:border-[#2563eb] focus:bg-surface"
              />
            </div>

            <PermissionMatrixEditor
              selectedRole={editRole}
              selectedPermissions={editPermissions}
              onSelectRole={setEditRole}
              onChangePermissions={setEditPermissions}
              customPresets={customPresets}
              onSavePreset={handleSaveCustomPreset}
              onDeletePreset={handleDeleteCustomPreset}
              savingPreset={savingPreset}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
              <span className="text-[11px] text-text-muted">
                Applying immediately · No re-login needed for target admin
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingAdmin(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={savingEdit}>
                  Save Changes
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* OTP Verification Modal (for Adding New Admin) */}
      {otpModal && (
        <div className="fixed inset-0 z-[410] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#eff4ff] text-[#2563eb] flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-text-primary tracking-tight">
                    Verify Administrator Email
                  </h3>
                  <p className="text-[11px] text-text-muted">
                    Role: {getRoleMeta(otpModal.adminRole, customPresets).label}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpModal(null)}
                className="p-1.5 text-text-muted hover:text-text-primary rounded-lg hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-text-muted leading-relaxed">
                We sent a security verification code to:
              </p>
              <div className="p-2.5 bg-[#eff4ff] border border-[#cfe0ff] rounded-xl flex items-center gap-2 text-xs font-bold text-[#2563eb] truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{otpModal.email}</span>
              </div>
            </div>

            {otpError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-500 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{otpError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyAndAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-text-secondary mb-1.5">
                  Enter One-Time Passcode (OTP)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpModal.otp}
                  onChange={(e) => {
                    setOtpModal((prev) => ({
                      ...prev,
                      otp: e.target.value.replace(/\D/g, ""),
                    }));
                    setOtpError("");
                  }}
                  placeholder="• • • •"
                  autoFocus
                  required
                  className="w-full text-center tracking-[0.45em] text-2xl font-black py-3 bg-surface-2 border border-border rounded-xl outline-none focus:border-[#2563eb] text-[#2563eb] font-mono"
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-[11px] text-text-muted">Valid for 2 minutes</span>
                {otpModal.cooldown > 0 ? (
                  <span className="text-[11px] font-bold text-text-muted">
                    Resend in {otpModal.cooldown}s
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendingOtp}
                    className="text-[11px] font-bold text-[#2563eb] hover:underline cursor-pointer flex items-center gap-1 disabled:opacity-50"
                  >
                    {resendingOtp ? "Resending..." : "Resend Code"}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setOtpModal(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={verifyingOtp}
                  disabled={verifyingOtp || !otpModal.otp.trim()}
                >
                  Confirm &amp; Add Admin
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Delete Modal */}
      {confirmDeleteModal && (
        <div className="fixed inset-0 z-[410] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text-primary tracking-tight">
                  Revoke Admin Access?
                </h3>
                <p className="text-[11px] text-text-muted">
                  Takes effect immediately.
                </p>
              </div>
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
              Are you sure you want to remove{" "}
              <strong className="text-text-primary">{confirmDeleteModal}</strong>? They will
              immediately lose access to the Admin Dashboard.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDeleteModal(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={actionEmail === confirmDeleteModal}
                onClick={() => handleRemoveEmail(confirmDeleteModal)}
              >
                Revoke Access
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
