import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bot,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Headphones,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import Input, { Textarea } from "../ui/Input";

const BUILTIN_CHIPS = [
  {
    actionType: "application_status",
    defaultLabel: "Application Status",
    badge: "Built-in · Application Status",
    desc: "Built-in smart flow — automatically fetches live user applications & current status.",
  },
  {
    actionType: "required_documents",
    defaultLabel: "Require Document Needed",
    badge: "Built-in · Required Documents",
    desc: "Built-in smart flow — automatically checks document requirements & upload status.",
  },
  {
    actionType: "refund_policy",
    defaultLabel: "Refund Related",
    badge: "Built-in · Refund Policy",
    desc: "Built-in smart flow — automatically shares refund rules & payment status.",
  },
  {
    actionType: "human_support",
    defaultLabel: "Talk to Human",
    badge: "Built-in · Connect to Human",
    desc: "Built-in smart flow — automatically escalates the conversation to a live support agent.",
  },
];

const BUILTIN_CHIP_MAP = Object.fromEntries(BUILTIN_CHIPS.map((c) => [c.actionType, c]));

const TEMPLATE_VARIABLES = [
  "{{userName}}",
  "{{country}}",
  "{{visaType}}",
  "{{travelDate}}",
  "{{applicationId}}",
];

/**
 * SaaS-grade configuration workspace for the Website Floating Chat & WhatsApp Widget.
 */
export default function CustomerSupportWidgetSettings({
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
  DisplayToggle,
}) {
  const [activeSubTab, setActiveSubTab] = useState("bot"); // "bot" | "whatsapp"
  const [expandedTabIdx, setExpandedTabIdx] = useState(0);

  const quickTabs = Array.isArray(settingsForm.customerChatQuickTabs)
    ? settingsForm.customerChatQuickTabs
    : [];

  const handleSave = () => {
    saveSettingsPartial(
      "customer-chat",
      {
        customerChatEnabled: settingsForm.customerChatEnabled,
        customerChatMode: "external_link",
        customerChatLink: settingsForm.customerChatLink,
        customerChatTitle: settingsForm.customerChatTitle,
        customerChatDescription: settingsForm.customerChatDescription,
        customerChatHeaderTitle: settingsForm.customerChatHeaderTitle,
        customerChatHeaderSubtitle: settingsForm.customerChatHeaderSubtitle,
        customerChatQuickTabs: settingsForm.customerChatQuickTabs,
        whatsappTemplate: settingsForm.whatsappTemplate,
        hideWhatsAppSection: settingsForm.hideWhatsAppSection,
      },
      "Customer chat widget settings saved."
    );
  };

  const updateQuickTab = (idx, patch) => {
    const next = [...quickTabs];
    next[idx] = { ...next[idx], ...patch };
    setSettingsForm((prev) => ({ ...prev, customerChatQuickTabs: next }));
  };

  const addQuickTab = () => {
    const next = [...quickTabs, { label: "Custom Topic", actionType: "custom_reply", replyText: "" }];
    setSettingsForm((prev) => ({ ...prev, customerChatQuickTabs: next }));
    setExpandedTabIdx(next.length - 1);
  };

  const restoreBuiltinTab = (builtin) => {
    const next = [
      ...quickTabs,
      { label: builtin.defaultLabel, actionType: builtin.actionType, replyText: "" },
    ];
    setSettingsForm((prev) => ({ ...prev, customerChatQuickTabs: next }));
    setExpandedTabIdx(next.length - 1);
  };

  const missingBuiltins = BUILTIN_CHIPS.filter(
    (b) => !quickTabs.some((t) => t?.actionType === b.actionType)
  );

  const removeQuickTab = (idx) => {
    const next = quickTabs.filter((_, i) => i !== idx);
    setSettingsForm((prev) => ({ ...prev, customerChatQuickTabs: next }));
    if (expandedTabIdx === idx) setExpandedTabIdx(Math.max(0, idx - 1));
  };

  const moveQuickTab = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= quickTabs.length) return;
    const next = [...quickTabs];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setSettingsForm((prev) => ({ ...prev, customerChatQuickTabs: next }));
    setExpandedTabIdx(target);
  };

  const rawLink = String(settingsForm.customerChatLink || "").trim();
  const digitsOnly = rawLink.replace(/[\s\-+()]/g, "");
  const looksLikeBarePhone = /^\d{8,15}$/.test(digitsOnly) && !/^https?:\/\//i.test(rawLink);
  const suggestedWaUrl = looksLikeBarePhone
    ? `https://wa.me/${digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly}`
    : "";

  const appendTemplateVariable = (token) => {
    setSettingsForm((prev) => {
      const current = String(prev.whatsappTemplate || "");
      const sep = current && !current.endsWith(" ") && !current.endsWith("\n") ? " " : "";
      return { ...prev, whatsappTemplate: `${current}${sep}${token}` };
    });
  };

  return (
    <div className="space-y-5 w-full">
      {/* Top SaaS Action Header */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-cyan/12 border border-cyan/25 text-cyan grid place-items-center shrink-0">
              <Headphones size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-bold text-text-primary">Customer Support Widget</h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    settingsForm.customerChatEnabled
                      ? "bg-emerald-500/12 text-emerald-400 border-emerald-500/25"
                      : "bg-surface-2 text-text-muted border-border"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      settingsForm.customerChatEnabled ? "bg-emerald-400" : "bg-text-muted"
                    }`}
                  />
                  {settingsForm.customerChatEnabled ? "Live on Website" : "Hidden"}
                </span>
              </div>
              <p className="text-xs text-text-muted mt-1">
                Customize your floating website assistant, interactive quick reply chips, and WhatsApp handoff CTA.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <DisplayToggle
              active={settingsForm.customerChatEnabled}
              busy={savingSettingsKey === "customer-chat"}
              onClick={() =>
                setSettingsForm((prev) => ({
                  ...prev,
                  customerChatEnabled: !prev.customerChatEnabled,
                }))
              }
              labelOn="Widget Active"
              labelOff="Widget Hidden"
            />
            <Button
              id="save-customer-chat"
              variant="primary"
              size="sm"
              leftIcon={<Save size={15} />}
              loading={savingSettingsKey === "customer-chat"}
              onClick={handleSave}
            >
              Save Widget Settings
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Configurator */}
      <Card>
            {/* Sub-navigation pills */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-border">
              <div className="inline-flex rounded-xl border border-border bg-surface-2 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveSubTab("bot")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-colors cursor-pointer ${
                    activeSubTab === "bot"
                      ? "bg-cyan text-white shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <Bot size={14} />
                  <span>Widget &amp; Quick Replies</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      activeSubTab === "bot" ? "bg-white/20 text-white" : "bg-surface text-text-muted"
                    }`}
                  >
                    {quickTabs.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab("whatsapp")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-colors cursor-pointer ${
                    activeSubTab === "whatsapp"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <MessageCircle size={14} />
                  <span>WhatsApp Channel</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      activeSubTab === "whatsapp"
                        ? "bg-white/20 text-white"
                        : !settingsForm.hideWhatsAppSection
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-surface text-text-muted"
                    }`}
                  >
                    {!settingsForm.hideWhatsAppSection ? "On" : "Off"}
                  </span>
                </button>
              </div>
            </div>

            {activeSubTab === "bot" ? (
              <div className="space-y-6">
                {/* Widget Header Branding */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    id="customer-chat-header-title"
                    label="Widget Header Title"
                    placeholder="Chat with us"
                    value={settingsForm.customerChatHeaderTitle || ""}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        customerChatHeaderTitle: e.target.value,
                      }))
                    }
                  />
                  <Input
                    id="customer-chat-header-subtitle"
                    label="Widget Header Subtitle"
                    placeholder="We typically reply in a few minutes"
                    value={settingsForm.customerChatHeaderSubtitle || ""}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        customerChatHeaderSubtitle: e.target.value,
                      }))
                    }
                  />
                </div>

                {/* Quick Reply Chips Builder */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-text-primary">Quick Reply Chips</h3>
                      <p className="text-xs text-text-muted">
                        Built-in chips keep their fixed smart system behavior. You can reorder, rename, or add custom reply chips.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Plus size={14} />}
                      onClick={addQuickTab}
                    >
                      Add Custom Chip
                    </Button>
                  </div>

                  {quickTabs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-surface-2/25 p-8 text-center">
                      <Sparkles size={22} className="mx-auto text-text-muted mb-2" />
                      <p className="text-sm font-semibold text-text-primary">No quick reply chips yet</p>
                      <p className="text-xs text-text-muted mt-1">
                        Add a custom auto-reply chip or restore a built-in chip below.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {quickTabs.map((tab, idx) => {
                        const isExpanded = expandedTabIdx === idx;
                        const builtinMeta = BUILTIN_CHIP_MAP[tab.actionType] || null;
                        const isBuiltin = Boolean(builtinMeta);
                        const chipTypeLabel = isBuiltin ? builtinMeta.badge : "Custom Auto-Reply";
                        return (
                          <div
                            key={idx}
                            className={`rounded-2xl border transition-colors ${
                              isExpanded
                                ? "border-cyan/40 bg-surface-2/40"
                                : "border-border bg-surface-2/20 hover:bg-surface-2/35"
                            }`}
                          >
                            {/* Chip Header Row */}
                            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                              <button
                                type="button"
                                onClick={() => setExpandedTabIdx(isExpanded ? -1 : idx)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <span className="text-text-muted shrink-0">
                                  {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                                </span>
                                <span className="w-5 h-5 rounded-md bg-surface border border-border text-[11px] font-bold text-text-secondary grid place-items-center shrink-0">
                                  {idx + 1}
                                </span>
                                <span className="text-xs font-bold text-text-primary truncate">
                                  {tab.label || "Untitled Chip"}
                                </span>
                                <span
                                  className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                                    isBuiltin
                                      ? "bg-surface text-text-secondary border-border"
                                      : "bg-cyan/10 text-cyan border-cyan/20"
                                  }`}
                                >
                                  {chipTypeLabel}
                                </span>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => moveQuickTab(idx, -1)}
                                  disabled={idx === 0}
                                  title="Move up"
                                  className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveQuickTab(idx, 1)}
                                  disabled={idx === quickTabs.length - 1}
                                  title="Move down"
                                  className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeQuickTab(idx)}
                                  title="Delete chip"
                                  className="p-1.5 rounded-lg text-text-muted hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Editor */}
                            {isExpanded && (
                              <div className="px-3.5 pb-3.5 pt-2.5 border-t border-border/60 space-y-3">
                                {isBuiltin ? (
                                  <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                                      <div>
                                        <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                                          Chip Button Label
                                        </label>
                                        <input
                                          type="text"
                                          value={tab.label || ""}
                                          placeholder={builtinMeta.defaultLabel}
                                          onChange={(e) => updateQuickTab(idx, { label: e.target.value })}
                                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text-primary focus:border-cyan focus:outline-none"
                                        />
                                      </div>
                                      <div className="rounded-xl border border-border bg-surface/60 px-3 py-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[11px] font-semibold text-text-secondary">
                                            System Behavior
                                          </span>
                                          <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                            Fixed
                                          </span>
                                        </div>
                                        <p className="mt-1 text-[11px] text-text-muted leading-snug">
                                          {builtinMeta.desc}
                                        </p>
                                      </div>
                                    </div>

                                    {tab.replyText ? (
                                      <div className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-surface/50 px-3 py-2 text-[11px]">
                                        <span className="text-text-muted truncate">
                                          Custom override saved: &ldquo;{tab.replyText}&rdquo;
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => updateQuickTab(idx, { replyText: "" })}
                                          className="inline-flex items-center gap-1 shrink-0 font-semibold text-cyan hover:underline cursor-pointer"
                                        >
                                          <RotateCcw size={10} />
                                          Reset default
                                        </button>
                                      </div>
                                    ) : null}
                                  </>
                                ) : (
                                  <>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                                        Custom Chip Button Label
                                      </label>
                                      <input
                                        type="text"
                                        value={tab.label || ""}
                                        placeholder="e.g. Visa Fee & Timeline"
                                        onChange={(e) => updateQuickTab(idx, { label: e.target.value })}
                                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-text-primary focus:border-cyan focus:outline-none"
                                      />
                                    </div>

                                    <div>
                                      <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                                        Custom Auto-Reply Message
                                      </label>
                                      <textarea
                                        rows={3}
                                        value={tab.replyText || ""}
                                        placeholder="Enter the automatic bot reply shown when a visitor clicks this custom chip..."
                                        onChange={(e) => updateQuickTab(idx, { replyText: e.target.value })}
                                        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text-primary placeholder:text-text-muted/80 focus:border-cyan focus:outline-none resize-y"
                                      />
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {missingBuiltins.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-surface-2/25 px-3 py-2 text-[11px]">
                      <span className="font-semibold text-text-muted">Restore built-in chips:</span>
                      {missingBuiltins.map((builtin) => (
                        <button
                          key={builtin.actionType}
                          type="button"
                          onClick={() => restoreBuiltinTab(builtin)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-primary hover:border-cyan/40 transition-colors cursor-pointer"
                        >
                          <Plus size={11} className="text-cyan" />
                          <span>{builtin.defaultLabel}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* WhatsApp Section Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2/40 p-4">
                  <div>
                    <h3 className="text-sm font-bold text-text-primary">Show WhatsApp Card in Widget</h3>
                    <p className="text-xs text-text-muted mt-0.5">
                      Displays a prominent WhatsApp direct-chat CTA button inside the popup widget.
                    </p>
                  </div>
                  <DisplayToggle
                    active={!settingsForm.hideWhatsAppSection}
                    onClick={() => {
                      const newValue = !settingsForm.hideWhatsAppSection;
                      setSettingsForm((prev) => ({ ...prev, hideWhatsAppSection: newValue }));
                      saveSettingsPartial(
                        "customer-chat",
                        { hideWhatsAppSection: newValue },
                        "WhatsApp visibility updated.",
                        "Failed to update WhatsApp visibility"
                      );
                    }}
                    labelOn="Visible"
                    labelOff="Hidden"
                  />
                </div>

                {/* WhatsApp Connection URL + Smart Phone Formatter */}
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-text-primary">WhatsApp Target Link</h4>
                      <p className="text-xs text-text-muted">
                        Use a full `https://wa.me/...` link so visitors launch WhatsApp reliably on mobile &amp; desktop.
                      </p>
                    </div>
                    {rawLink && /^https?:\/\//i.test(rawLink) && (
                      <a
                        href={rawLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/25 shrink-0"
                      >
                        Test Link <ExternalLink size={11} />
                      </a>
                    )}
                  </div>

                  <Input
                    id="customer-chat-link"
                    label="WhatsApp URL"
                    placeholder="https://wa.me/918905886481"
                    value={settingsForm.customerChatLink || ""}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, customerChatLink: e.target.value }))
                    }
                  />

                  {suggestedWaUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
                      <span className="text-amber-300">
                        You entered a raw phone number. Format it as a working WhatsApp URL?
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsForm((prev) => ({ ...prev, customerChatLink: suggestedWaUrl }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        <Wand2 size={11} />
                        Use {suggestedWaUrl}
                      </button>
                    </div>
                  )}
                </div>

                {/* Button Labels */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    id="customer-chat-title"
                    label="WhatsApp Button Title"
                    placeholder="Continue with WhatsApp"
                    value={settingsForm.customerChatTitle || ""}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, customerChatTitle: e.target.value }))
                    }
                  />
                  <Input
                    id="customer-chat-description"
                    label="Button Subtitle / CTA Description"
                    placeholder="Get instant support from our visa team"
                    value={settingsForm.customerChatDescription || ""}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, customerChatDescription: e.target.value }))
                    }
                  />
                </div>

                {/* Pre-filled Message Template + Clickable Variables */}
                <div>
                  <Textarea
                    id="customer-chat-whatsapp-template"
                    label="Pre-filled WhatsApp Message Template"
                    placeholder="Hello Visa & Voyage team, I need assistance with my {{country}} {{visaType}} application ({{applicationId}})."
                    value={settingsForm.whatsappTemplate || ""}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, whatsappTemplate: e.target.value }))
                    }
                    rows={5}
                    className="w-full font-mono text-xs leading-relaxed"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-text-muted mr-1">Click to insert variable:</span>
                    {TEMPLATE_VARIABLES.map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => appendTemplateVariable(token)}
                        className="px-2 py-0.5 rounded-md bg-surface-2 border border-border hover:border-emerald-500/40 text-emerald-400 font-mono text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        + {token}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
        )}
      </Card>
    </div>
  );
}
