import {
  AlertCircle,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  Info,
  Link as LinkIcon,
  Plus,
  Receipt,
  Save,
  ShieldCheck,
  Tag,
  Trash2,
  Type,
  Users,
} from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Input, { Select, Textarea } from "../ui/Input";
import { buildPreviewPalette } from "../admin/TypographyControlsShared";

const StartApplicationAndPaymentSections = ({
  isControlSectionVisible,
  settingsForm,
  setSettingsForm,
  saveSettingsPartial,
  savingSettingsKey,
  handleInstantSettingToggle,
  instantToggleBusyKey,
  newCouponDraft,
  setNewCouponDraft,
  calendarPreviewMode,
  setCalendarPreviewMode,
  travelerFormPreviewTab,
  setTravelerFormPreviewTab,
  setActiveControlGroupKey,
  setExpandedControlTabKeys,
  setActiveControlNavKey,
  selectControlSection,
  DEFAULT_START_APPLICATION_PAGE_COPY,
}) => {
  const pv = buildPreviewPalette(settingsForm?.frontendTheme);
  return (
    <>
              <div className={isControlSectionVisible("calendar-manager") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan/10 text-cyan">
                        <CalendarDays size={20} />
                      </div>
                      <div>
                        <h2 className="font-semibold text-text-primary">Calendar Manager</h2>
                        <p className="text-xs text-text-muted">Configure calendar section title, departure/return labels, placeholders, and validation notice on the Start Application page.</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Left Column: Form Settings (7 cols) */}
                    <div className="xl:col-span-7 space-y-6">
                      <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">Calendar Header & Notice</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input
                            label="Section Heading"
                            placeholder="Select Travel Date"
                            value={settingsForm.startApplicationPageCopy?.calendarHeading ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  calendarHeading: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Missing Date Warning Notice"
                            placeholder="Select both travel dates to continue."
                            value={settingsForm.startApplicationPageCopy?.dateWarningText ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  dateWarningText: e.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">Date Trigger Pills</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input
                            label="Departure Pill Label"
                            placeholder="DEPARTURE"
                            value={settingsForm.startApplicationPageCopy?.departureLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  departureLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Departure Placeholder"
                            placeholder="Select start date"
                            value={settingsForm.startApplicationPageCopy?.departurePlaceholder ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  departurePlaceholder: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Return Pill Label"
                            placeholder="RETURN"
                            value={settingsForm.startApplicationPageCopy?.returnLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  returnLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Return Placeholder"
                            placeholder="Select end date"
                            value={settingsForm.startApplicationPageCopy?.returnPlaceholder ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  returnPlaceholder: e.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <Button
                          variant="primary"
                          leftIcon={<Save size={16} />}
                          loading={savingSettingsKey === "calendar-manager"}
                          onClick={() =>
                            saveSettingsPartial(
                              "calendar-manager",
                              { startApplicationPageCopy: settingsForm.startApplicationPageCopy },
                              "Calendar settings saved successfully"
                            )
                          }
                        >
                          Save Calendar Settings
                        </Button>
                      </div>
                    </div>

                    {/* Right Column: Real-Time Live Preview (5 cols, sticky) */}
                    <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-24">
                      <div className="bg-surface-2 border border-border rounded-2xl p-4 shadow-sm space-y-4">
                        {/* Live Preview Header with Mode Switcher */}
                        <div className="flex items-center justify-between pb-3 border-b border-border">
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/10 text-cyan">
                              <Eye size={14} />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold uppercase tracking-wider text-text-primary">Live Preview</span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Live
                                </span>
                              </div>
                              <span className="text-[10px] text-text-muted">Updates as you type</span>
                            </div>
                          </div>
                          <div className="flex items-center bg-surface-3 p-0.5 rounded-lg border border-border text-[11px]">
                            <button
                              type="button"
                              onClick={() => setCalendarPreviewMode("default")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                calendarPreviewMode === "default" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Default
                            </button>
                            <button
                              type="button"
                              onClick={() => setCalendarPreviewMode("selected")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                calendarPreviewMode === "selected" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Selected
                            </button>
                            <button
                              type="button"
                              onClick={() => setCalendarPreviewMode("warning")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                calendarPreviewMode === "warning" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Warning
                            </button>
                            <button
                              type="button"
                              onClick={() => setCalendarPreviewMode("popup")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                calendarPreviewMode === "popup" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Popup
                            </button>
                          </div>
                        </div>

                        {/* Calendar Component Live Mock (1:1 Live Website Theme) */}
                        <div
                          className="rounded-[20px] border p-4 space-y-3"
                          style={{
                            backgroundColor: pv.bg,
                            borderColor: pv.line,
                            color: pv.ink,
                            boxShadow: pv.raised,
                            fontFamily: '"Urbanist", "Inter", system-ui, sans-serif',
                          }}
                        >
                          <div className="flex items-center justify-between pb-1">
                            <div className="flex items-center gap-2 text-sm font-bold" style={{ color: pv.ink }}>
                              <CalendarDays size={16} style={{ color: pv.accent }} className="shrink-0" />
                              <span>{settingsForm.startApplicationPageCopy?.calendarHeading || "Select Travel Date"}</span>
                            </div>
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: pv.surfaceBg, color: pv.muted }}
                            >
                              Step 1
                            </span>
                          </div>

                          {/* Trigger Pills */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Departure Pill */}
                            <div
                              onClick={() => setCalendarPreviewMode(calendarPreviewMode === "popup" ? "default" : "popup")}
                              className="text-left border rounded-xl px-3 py-2.5 transition-all flex items-center gap-3 cursor-pointer"
                              style={{
                                backgroundColor: pv.bg,
                                borderColor:
                                  calendarPreviewMode === "warning"
                                    ? "#dc2626"
                                    : calendarPreviewMode === "popup"
                                      ? pv.accent
                                      : pv.line,
                                boxShadow:
                                  calendarPreviewMode === "popup"
                                    ? `0 0 0 2px color-mix(in srgb, ${pv.accent} 22%, transparent), ${pv.inset}`
                                    : pv.inset,
                              }}
                            >
                              <CalendarDays size={16} style={{ color: pv.accent }} className="shrink-0" />
                              <span className="flex flex-col min-w-0">
                                <span
                                  className="text-[10px] uppercase font-bold tracking-wider"
                                  style={{ color: pv.muted }}
                                >
                                  {settingsForm.startApplicationPageCopy?.departureLabel || "DEPARTURE"}
                                </span>
                                <span
                                  className="text-xs font-semibold truncate"
                                  style={{
                                    color: calendarPreviewMode === "selected" ? pv.ink : pv.muted,
                                  }}
                                >
                                  {calendarPreviewMode === "selected"
                                    ? "15 Nov 2026"
                                    : settingsForm.startApplicationPageCopy?.departurePlaceholder || "Select start date"}
                                </span>
                              </span>
                            </div>

                            {/* Return Pill */}
                            <div
                              onClick={() => setCalendarPreviewMode(calendarPreviewMode === "popup" ? "default" : "popup")}
                              className="text-left border rounded-xl px-3 py-2.5 transition-all flex items-center gap-3 cursor-pointer"
                              style={{
                                backgroundColor: pv.bg,
                                borderColor:
                                  calendarPreviewMode === "warning"
                                    ? "#dc2626"
                                    : pv.line,
                                boxShadow: pv.inset,
                              }}
                            >
                              <CalendarDays size={16} style={{ color: pv.accent }} className="shrink-0" />
                              <span className="flex flex-col min-w-0">
                                <span
                                  className="text-[10px] uppercase font-bold tracking-wider"
                                  style={{ color: pv.muted }}
                                >
                                  {settingsForm.startApplicationPageCopy?.returnLabel || "RETURN"}
                                </span>
                                <span
                                  className="text-xs font-semibold truncate"
                                  style={{
                                    color: calendarPreviewMode === "selected" ? pv.ink : pv.muted,
                                  }}
                                >
                                  {calendarPreviewMode === "selected"
                                    ? "25 Nov 2026"
                                    : settingsForm.startApplicationPageCopy?.returnPlaceholder || "Select end date"}
                                </span>
                              </span>
                            </div>
                          </div>

                          {/* Warning State Notice */}
                          {calendarPreviewMode === "warning" && (
                            <p
                              className="text-xs mt-2 font-semibold flex items-center gap-1.5 rounded-xl px-3 py-2 border"
                              style={{
                                color: "#b91c1c",
                                borderColor: "rgba(220,38,38,0.28)",
                                backgroundColor: "rgba(220,38,38,0.08)",
                              }}
                            >
                              <AlertCircle size={13} className="shrink-0 text-red-600" />
                              <span>{settingsForm.startApplicationPageCopy?.dateWarningText || "Select both travel dates to continue."}</span>
                            </p>
                          )}

                          {/* Calendar Dropdown Popup Mock */}
                          {calendarPreviewMode === "popup" && (
                            <div
                              className="mt-3 rounded-2xl border p-3.5 space-y-3"
                              style={{
                                backgroundColor: pv.bg,
                                borderColor: pv.line,
                                boxShadow: pv.raised,
                              }}
                            >
                              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: pv.line }}>
                                <button
                                  type="button"
                                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg border transition-colors"
                                  style={{
                                    backgroundColor: pv.bg,
                                    borderColor: pv.line,
                                    color: pv.ink,
                                    boxShadow: pv.btnShadow,
                                  }}
                                >
                                  <ChevronLeft size={14} />
                                </button>
                                <span className="text-xs font-extrabold" style={{ color: pv.ink }}>November 2026</span>
                                <button
                                  type="button"
                                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg border transition-colors"
                                  style={{
                                    backgroundColor: pv.bg,
                                    borderColor: pv.line,
                                    color: pv.ink,
                                    boxShadow: pv.btnShadow,
                                  }}
                                >
                                  <ChevronRight size={14} />
                                </button>
                              </div>

                              <div className="grid grid-cols-7 gap-1 text-center">
                                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                                  <span key={i} className="text-[10px] font-bold" style={{ color: pv.muted }}>{d}</span>
                                ))}
                              </div>

                              <div className="grid grid-cols-7 gap-1 text-center">
                                {Array.from({ length: 30 }, (_, i) => {
                                  const day = i + 1;
                                  const isStart = day === 15;
                                  const isEnd = day === 25;
                                  const inRange = day > 15 && day < 25;

                                  const dayStyle =
                                    isStart || isEnd
                                      ? {
                                          backgroundColor: pv.accent,
                                          color: pv.buttonText,
                                          boxShadow: pv.btnShadow,
                                          fontWeight: 800,
                                        }
                                      : inRange
                                        ? {
                                            backgroundColor: `color-mix(in srgb, ${pv.accent} 18%, ${pv.bg})`,
                                            color: pv.ink,
                                            borderRadius: 0,
                                          }
                                        : day < 5
                                          ? { color: `color-mix(in srgb, ${pv.muted} 50%, transparent)` }
                                          : { color: pv.ink };

                                  return (
                                    <span
                                      key={day}
                                      className="h-7 w-7 mx-auto inline-flex items-center justify-center text-xs rounded-lg select-none font-medium transition-colors"
                                      style={dayStyle}
                                    >
                                      {day}
                                    </span>
                                  );
                                })}
                              </div>

                              <div
                                className="pt-2 border-t flex items-center justify-between text-[11px]"
                                style={{ borderColor: pv.line, color: pv.muted }}
                              >
                                <span className="font-bold" style={{ color: pv.accent }}>11 days selected</span>
                                <span className="text-[10px]" style={{ color: pv.muted }}>15 Nov – 25 Nov 2026</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Informational tip */}
                        <div className="flex items-center gap-2 rounded-xl bg-cyan/5 border border-cyan/20 p-2.5 text-[11px] text-text-secondary">
                          <Info size={14} className="text-cyan shrink-0" />
                          <span>Interactive live preview reflects real-time changes to headers, labels, and placeholders on the frontend date picker.</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              {/* 2. TRAVELER FORM MANAGER */}
              <div className={isControlSectionVisible("traveler-form-manager") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan/10 text-cyan">
                        <Users size={20} />
                      </div>
                      <div>
                        <h2 className="font-semibold text-text-primary">Traveler Form & Summary Manager</h2>
                        <p className="text-xs text-text-muted">Configure applicant form headings, traveler rows, and the sticky summary card texts on the Start Application page.</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Left Column: Form & Summary Input Fields (7 cols) */}
                    <div className="xl:col-span-7 space-y-6">
                      {/* Part A: Left Form Headings & Traveler Fields */}
                      <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">Page Header & Traveler Form Fields</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input
                            label="Back Button Text"
                            placeholder="Back"
                            value={settingsForm.startApplicationPageCopy?.backButtonText ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  backButtonText: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Top Badge Text"
                            placeholder="TRAVEL DETAILS"
                            value={settingsForm.startApplicationPageCopy?.badgeText ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  badgeText: e.target.value,
                                },
                              }))
                            }
                          />
                          <div className="md:col-span-2">
                            <Input
                              label="Main Page Heading"
                              placeholder="Start your application"
                              value={settingsForm.startApplicationPageCopy?.title ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    title: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                          <div className="md:col-span-2">
                            <Input
                              label="Page Subtitle (Use {country} as dynamic destination placeholder)"
                              placeholder="Fill travel details below to continue with your {country} visa process."
                              value={settingsForm.startApplicationPageCopy?.subtitle ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    subtitle: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                          <Input
                            label="Visa Type Card Heading"
                            placeholder="Type of Visa"
                            value={settingsForm.startApplicationPageCopy?.visaTypeCardTitle ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  visaTypeCardTitle: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Visa Type Dropdown Label"
                            placeholder="Type of Visa"
                            value={settingsForm.startApplicationPageCopy?.visaTypeLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  visaTypeLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Traveler Section Heading"
                            placeholder="Who is travelling?"
                            value={settingsForm.startApplicationPageCopy?.travelerSectionHeading ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  travelerSectionHeading: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="People Applying Stepper Label"
                            placeholder="How many people are applying?"
                            value={settingsForm.startApplicationPageCopy?.stepperHeading ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  stepperHeading: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Traveler Row Prefix"
                            placeholder="Traveler"
                            value={settingsForm.startApplicationPageCopy?.travelerPrefix ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  travelerPrefix: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Name Only Badge"
                            placeholder="Name only"
                            value={settingsForm.startApplicationPageCopy?.nameOnlyTag ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  nameOnlyTag: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Full Name Input Label"
                            placeholder="Full name (as on passport)"
                            value={settingsForm.startApplicationPageCopy?.fullNameLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  fullNameLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Full Name Placeholder"
                            placeholder="Enter name"
                            value={settingsForm.startApplicationPageCopy?.fullNamePlaceholder ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  fullNamePlaceholder: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Name Validation Error Message"
                            placeholder="Traveler name is required."
                            value={settingsForm.startApplicationPageCopy?.nameRequiredError ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  nameRequiredError: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Add Traveler Button Text"
                            placeholder="Add traveler"
                            value={settingsForm.startApplicationPageCopy?.addTravelerButtonText ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  addTravelerButtonText: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Proceed Button Text"
                            placeholder="Proceed to Summary"
                            value={settingsForm.startApplicationPageCopy?.proceedButtonText ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  proceedButtonText: e.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      </div>

                      {/* Part B: Right Sticky Summary Card */}
                      <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">Right Sticky Summary Card Copy</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input
                            label="Apply For Title (Use {country} placeholder)"
                            placeholder="Apply for {country}"
                            value={settingsForm.startApplicationPageCopy?.applyForTitle ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  applyForTitle: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Travel Summary Badge"
                            placeholder="Travel Summary"
                            value={settingsForm.startApplicationPageCopy?.travelSummaryBadge ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  travelSummaryBadge: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Traveller Details Subtitle"
                            placeholder="TRAVELLER DETAILS"
                            value={settingsForm.startApplicationPageCopy?.travellerDetailsSubtitle ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  travellerDetailsSubtitle: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Travelers Counter Label"
                            placeholder="TRAVELLERS"
                            value={settingsForm.startApplicationPageCopy?.travellersCountLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  travellersCountLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Amount To Be Paid Label"
                            placeholder="AMOUNT TO BE PAID NOW"
                            value={settingsForm.startApplicationPageCopy?.amountToPayLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  amountToPayLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Visa Type Summary Label"
                            placeholder="VISA TYPE"
                            value={settingsForm.startApplicationPageCopy?.summaryVisaTypeLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryVisaTypeLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Travel Dates Summary Label"
                            placeholder="TRAVEL DATES"
                            value={settingsForm.startApplicationPageCopy?.summaryTravelDatesLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryTravelDatesLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Traveler Names Summary Label"
                            placeholder="TRAVELER NAMES"
                            value={settingsForm.startApplicationPageCopy?.summaryTravelerNamesLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryTravelerNamesLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Added In Form Badge"
                            placeholder="Added in form"
                            value={settingsForm.startApplicationPageCopy?.summaryAddedInFormBadge ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryAddedInFormBadge: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Government Fee Label"
                            placeholder="Government Fee"
                            value={settingsForm.startApplicationPageCopy?.summaryGovFeeLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryGovFeeLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Our Service Fee Label"
                            placeholder="Our Service Fee"
                            value={settingsForm.startApplicationPageCopy?.summaryServiceFeeLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryServiceFeeLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <Input
                            label="Total To Pay Label"
                            placeholder="Total to pay"
                            value={settingsForm.startApplicationPageCopy?.summaryTotalToPayLabel ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                  ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                  summaryTotalToPayLabel: e.target.value,
                                },
                              }))
                            }
                          />
                          <div className="md:col-span-2">
                            <Input
                              label="Bottom Security Note"
                              placeholder="Your payment is safe and fully encrypted."
                              value={settingsForm.startApplicationPageCopy?.summarySecurityNote ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    summarySecurityNote: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                        </div>
                      </div>

                      {/* Part C: Payment Summary Ã¢â‚¬â€ Upload Documents Later Notice */}
                      <div className="bg-surface-2 border border-border rounded-xl p-4 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-border">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">
                            Payment Summary Ã¢â‚¬â€ "Upload Documents Later" Notice
                          </h3>
                        </div>
                        <p className="text-xs text-text-muted">
                          Configure the blue notice box that appears on the Payment Summary page above Billing when documents can be uploaded later.
                        </p>
                        <Input
                          label="Notice Title"
                          placeholder="No worries Ã¢â‚¬â€ you can upload your documents anytime later."
                          value={settingsForm.startApplicationPageCopy?.summaryDocNoticeTitle ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                summaryDocNoticeTitle: e.target.value,
                              },
                            }))
                          }
                        />
                        <Textarea
                          label="Notice Description"
                          rows={3}
                          placeholder="After payment, your application will remain available in My Dashboard Ã¢â€ â€™ Open Your Application Ã¢â€ â€™ Upload Documents, where you can upload documents for each traveler whenever itÃ¢â‚¬â„¢s convenient for you."
                          value={settingsForm.startApplicationPageCopy?.summaryDocNoticeDescription ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                summaryDocNoticeDescription: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>

                      <div className="flex justify-end pt-2">
                        <Button
                          variant="primary"
                          leftIcon={<Save size={16} />}
                          loading={savingSettingsKey === "traveler-form-manager"}
                          onClick={() =>
                            saveSettingsPartial(
                              "traveler-form-manager",
                              { startApplicationPageCopy: settingsForm.startApplicationPageCopy },
                              "Traveler form settings saved successfully"
                            )
                          }
                        >
                          Save Traveler Form Settings
                        </Button>
                      </div>
                    </div>

                    {/* Right Column: Real-Time Live Preview (5 cols, sticky) */}
                    <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-24">
                      <div className="bg-surface-2 border border-border rounded-2xl p-4 shadow-sm space-y-4">
                        {/* Live Preview Header with Tab Switcher */}
                        <div className="flex items-center justify-between pb-3 border-b border-border">
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/10 text-cyan">
                              <Eye size={14} />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold uppercase tracking-wider text-text-primary">Live Preview</span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Live
                                </span>
                              </div>
                              <span className="text-[10px] text-text-muted">Updates as you type</span>
                            </div>
                          </div>
                          <div className="flex items-center bg-surface-3 p-0.5 rounded-lg border border-border text-[11px]">
                            <button
                              type="button"
                              onClick={() => setTravelerFormPreviewTab("form")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                travelerFormPreviewTab === "form" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Form
                            </button>
                            <button
                              type="button"
                              onClick={() => setTravelerFormPreviewTab("summary")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                travelerFormPreviewTab === "summary" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Summary
                            </button>
                            <button
                              type="button"
                              onClick={() => setTravelerFormPreviewTab("both")}
                              className={`px-2 py-1 rounded-md font-medium transition-all ${
                                travelerFormPreviewTab === "both" ? "bg-white text-slate-900 shadow-xs" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Both
                            </button>
                          </div>
                        </div>

                        {/* Form Preview Card */}
                        {(travelerFormPreviewTab === "form" || travelerFormPreviewTab === "both") && (
                          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] uppercase font-bold text-cyan tracking-wider">
                                {settingsForm.startApplicationPageCopy?.badgeText || "TRAVEL DETAILS"}
                              </span>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] text-slate-500 font-medium">
                                Start Application
                              </span>
                            </div>

                            <div>
                              <h3 className="text-base font-bold text-slate-950 leading-snug">
                                {settingsForm.startApplicationPageCopy?.title || "Start your application"}
                              </h3>
                              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                {(settingsForm.startApplicationPageCopy?.subtitle || "Fill travel details below to continue with your {country} visa process.").replace("{country}", "Afghanistan")}
                              </p>
                            </div>

                            {/* Visa Type mock */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
                              <p className="text-xs font-bold text-slate-900">
                                {settingsForm.startApplicationPageCopy?.visaTypeCardTitle || settingsForm.startApplicationPageCopy?.visaTypeLabel || "Type of Visa"}
                              </p>
                              <label className="text-[11px] font-medium text-slate-500 block">
                                {settingsForm.startApplicationPageCopy?.visaTypeLabel || "Type of Visa"}
                              </label>
                              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-2xs">
                                <span className="font-medium">Tourist Visa</span>
                                <ChevronDown size={14} className="text-slate-400" />
                              </div>
                            </div>

                            {/* Who is travelling & Stepper mock */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                              <p className="text-xs font-bold text-slate-900">
                                {settingsForm.startApplicationPageCopy?.travelerSectionHeading || "Who is travelling?"}
                              </p>
                              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                                <span>{settingsForm.startApplicationPageCopy?.stepperHeading || "How many people are applying?"}</span>
                                <span className="text-slate-500">- 1 +</span>
                              </div>
                            </div>

                            {/* Traveler 1 Row Mock */}
                            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-900">
                                  {(settingsForm.startApplicationPageCopy?.travelerPrefix || "Traveler")} 1
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                    {settingsForm.startApplicationPageCopy?.nameOnlyTag || "Name only"}
                                  </span>
                                  <span className="h-6 w-6 rounded-md border border-slate-200 flex items-center justify-center text-slate-400">
                                    <Trash2 size={12} />
                                  </span>
                                </div>
                              </div>

                              <div>
                                <label className="text-[11px] text-slate-500 block mb-1">
                                  {settingsForm.startApplicationPageCopy?.fullNameLabel || "Full name (as on passport)"}
                                </label>
                                <div className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-400">
                                  {settingsForm.startApplicationPageCopy?.fullNamePlaceholder || "Enter name"}
                                </div>
                                <p className="text-[10px] text-red-500 mt-1 font-medium">
                                  {settingsForm.startApplicationPageCopy?.nameRequiredError || "Traveler name is required."}
                                </p>
                              </div>
                            </div>

                            {/* Add Traveler button mock */}
                            <div className="flex justify-end pt-1">
                              <div className="inline-flex items-center gap-1.5 rounded-lg border border-cyan/30 bg-cyan/10 px-3 py-1.5 text-xs font-semibold text-cyan">
                                <Plus size={13} />
                                {settingsForm.startApplicationPageCopy?.addTravelerButtonText || "Add traveler"}
                              </div>
                            </div>

                            {/* Proceed button mock */}
                            <div className="rounded-xl bg-blue-600 py-2.5 text-center text-xs font-bold text-white shadow-xs">
                              {settingsForm.startApplicationPageCopy?.proceedButtonText || "Proceed to Summary"}
                            </div>
                          </div>
                        )}

                        {/* Summary Preview Card */}
                        {(travelerFormPreviewTab === "summary" || travelerFormPreviewTab === "both") && (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <h4 className="text-sm font-bold text-slate-950">
                                {(settingsForm.startApplicationPageCopy?.applyForTitle || "Apply for {country}").replace("{country}", "Afghanistan")}
                              </h4>
                              <span className="text-[10px] font-semibold text-sky-600 uppercase tracking-wider">
                                Summary Card
                              </span>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-xs">
                              {/* Blue Banner */}
                              <div className="relative bg-[linear-gradient(135deg,#0f3ecf_0%,#214cf2_38%,#3d7bff_100%)] p-4 text-white">
                              </div>

                              {/* Summary Details */}
                              <div className="p-3.5 space-y-2.5 bg-slate-50/50 text-xs">
                                <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                                  <div className="flex items-start gap-2">
                                    <Receipt size={14} className="text-sky-600 mt-0.5 shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                                        {settingsForm.startApplicationPageCopy?.summaryVisaTypeLabel || "VISA TYPE"}
                                      </p>
                                      <p className="font-semibold text-slate-800 text-[11px] mt-0.5">Tourist Visa</p>
                                    </div>
                                  </div>
                                  <div className="border-t border-slate-100 pt-2 flex items-start gap-2">
                                    <CalendarDays size={14} className="text-sky-600 mt-0.5 shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                                        {settingsForm.startApplicationPageCopy?.summaryTravelDatesLabel || "TRAVEL DATES"}
                                      </p>
                                      <p className="font-semibold text-slate-800 text-[11px] mt-0.5">12 Nov 2026 - 20 Nov 2026</p>
                                    </div>
                                  </div>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                                      {settingsForm.startApplicationPageCopy?.summaryTravelerNamesLabel || "TRAVELER NAMES"}
                                    </p>
                                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[9px] font-semibold text-sky-700">
                                      {settingsForm.startApplicationPageCopy?.summaryAddedInFormBadge || "Added in form"}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    <span className="rounded-full border border-sky-100 bg-sky-50 px-2 py-0.5 text-[10px] text-slate-700 font-medium">
                                      Traveler 1
                                    </span>
                                  </div>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-medium text-slate-700">
                                      {settingsForm.startApplicationPageCopy?.summaryGovFeeLabel || "Government Fee"}
                                    </span>
                                    <span className="font-bold text-slate-900">₹8,000</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-medium text-slate-700">
                                      {settingsForm.startApplicationPageCopy?.summaryServiceFeeLabel || "Our Service Fee"}
                                    </span>
                                    <span className="font-bold text-slate-900">₹1,605</span>
                                  </div>
                                  <div className="border-t border-slate-100 pt-1.5 flex items-center justify-between text-[11px]">
                                    <span className="font-bold uppercase text-slate-900">
                                      {settingsForm.startApplicationPageCopy?.summaryTotalToPayLabel || "Total to pay"}
                                    </span>
                                    <span className="font-extrabold text-slate-900">₹9,605</span>
                                  </div>
                                </div>

                                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-[10px] font-medium text-emerald-800">
                                  {settingsForm.startApplicationPageCopy?.summarySecurityNote || "Your payment is safe and fully encrypted."}
                                </div>

                                {/* Payment Summary Upload Later Notice Box Preview */}
                                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                                  <div className="flex items-start gap-2">
                                    <Info size={14} className="text-sky-600 mt-0.5 shrink-0" />
                                    <div>
                                      <p className="text-[11px] font-semibold text-slate-900 leading-snug">
                                        {settingsForm.startApplicationPageCopy?.summaryDocNoticeTitle || "No worries — you can upload your documents anytime later."}
                                      </p>
                                      <p className="text-[10px] text-slate-600 mt-1 leading-relaxed">
                                        {settingsForm.startApplicationPageCopy?.summaryDocNoticeDescription || "After payment, your application will remain available in My Dashboard → Open Your Application → Upload Documents, where you can upload documents for each traveler whenever it’s convenient for you."}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              {/* 4. DOCUMENTS (APPLICATION DOCUMENTS) */}
              <div className={isControlSectionVisible("application-documents") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan/10 text-cyan">
                        <FileText size={20} />
                      </div>
                      <div>
                        <h2 className="font-semibold text-text-primary">Documents & Passport Upload Settings</h2>
                        <p className="text-xs text-text-muted">Configure passport upload copy, file hints, button labels, and required document settings on the Start Application page.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-text-muted">Document Settings</span>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {/* 1. GOOGLE DRIVE UPLOAD SECTION (FIRST) */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">1. Google Drive Upload Section (Drive Link & Guide)</h3>
                        </div>
                        <label className={`flex items-center gap-2 cursor-pointer ${instantToggleBusyKey === "gdrive-docs" ? "opacity-60 cursor-wait" : ""}`}>
                          <span className="text-xs font-medium text-text-muted">
                            {(settingsForm.enableGDriveUpload ?? true) ? "Visible" : "Hidden"}
                          </span>
                          <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${(settingsForm.enableGDriveUpload ?? true) ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={settingsForm.enableGDriveUpload ?? true}
                              disabled={instantToggleBusyKey === "gdrive-docs"}
                              onChange={(e) =>
                                handleInstantSettingToggle({
                                  key: "gdrive-docs",
                                  nextValue: e.target.checked,
                                  fieldKey: "enableGDriveUpload",
                                  copyKey: "showGDriveUpload",
                                  label: "Google Drive Upload Section",
                                })
                              }
                            />
                            <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${(settingsForm.enableGDriveUpload ?? true) ? 'translate-x-5' : 'translate-x-0'}`} />
                          </div>
                        </label>
                      </div>

                      <div className="space-y-4">
                        <div className="border-t border-border/60 pt-4">
                          <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Google Drive Card Copy</h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input
                              label="Drive Card Title"
                              placeholder="Document Drive Link (for all travelers)"
                              value={settingsForm.startApplicationPageCopy?.driveCardTitle ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveCardTitle: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Drive Card Badge"
                              placeholder="Optional"
                              value={settingsForm.startApplicationPageCopy?.driveCardBadge ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveCardBadge: e.target.value,
                                  },
                                }))
                              }
                            />
                            <div className="md:col-span-2">
                              <Input
                                label="Card Info Hover Tooltip"
                                placeholder="You can continue to payment now and share the Google Drive link later from your application dashboard."
                                value={settingsForm.startApplicationPageCopy?.driveCardTooltip ?? ""}
                                onChange={(e) =>
                                  setSettingsForm((p) => ({
                                    ...p,
                                    startApplicationPageCopy: {
                                      ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                      driveCardTooltip: e.target.value,
                                    },
                                  }))
                                }
                              />
                            </div>
                            <div className="md:col-span-2">
                              <Textarea
                                label="Drive Card Description"
                                rows={2}
                                placeholder="Upload all required and optional documents to Google Drive and share the folder link here. This link will be applicable for all travelers."
                                value={settingsForm.startApplicationPageCopy?.driveCardDescription ?? ""}
                                onChange={(e) =>
                                  setSettingsForm((p) => ({
                                    ...p,
                                    startApplicationPageCopy: {
                                      ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                      driveCardDescription: e.target.value,
                                    },
                                  }))
                                }
                              />
                            </div>
                            <Input
                              label="Drive Link Input Label"
                              placeholder="Google Drive Link"
                              value={settingsForm.startApplicationPageCopy?.driveInputLabel ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveInputLabel: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Drive Link Input Placeholder"
                              placeholder="https://drive.google.com/your-folder-link"
                              value={settingsForm.startApplicationPageCopy?.driveInputPlaceholder ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveInputPlaceholder: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                        </div>

                        <div className="border-t border-border/60 pt-4">
                          <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">Folder Sharing Guide Steps (Modal / Popover)</h4>
                          <div className="space-y-3">
                            <Input
                              label="Guide Title"
                              placeholder="How to Share Folder Link"
                              value={settingsForm.startApplicationPageCopy?.driveGuideTitle ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveGuideTitle: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Step 1"
                              placeholder="Upload all required documents to your Google Drive folder."
                              value={settingsForm.startApplicationPageCopy?.driveGuideStep1 ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveGuideStep1: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Step 2"
                              placeholder="Right-click the folder and select Share > Share."
                              value={settingsForm.startApplicationPageCopy?.driveGuideStep2 ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveGuideStep2: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Step 3"
                              placeholder="Under General access, change Restricted to Anyone with the link."
                              value={settingsForm.startApplicationPageCopy?.driveGuideStep3 ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveGuideStep3: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Step 4"
                              placeholder="Make sure the role is set to Viewer."
                              value={settingsForm.startApplicationPageCopy?.driveGuideStep4 ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveGuideStep4: e.target.value,
                                  },
                                }))
                              }
                            />
                            <Input
                              label="Step 5"
                              placeholder="Click Copy link and paste it in the field below."
                              value={settingsForm.startApplicationPageCopy?.driveGuideStep5 ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => ({
                                  ...p,
                                  startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    driveGuideStep5: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. REQUIRED DOCUMENTS SECTION */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">2. Required Documents Section (Documents Required)</h3>
                        </div>
                        <label className={`flex items-center gap-2 cursor-pointer ${instantToggleBusyKey === "required-docs" ? "opacity-60 cursor-wait" : ""}`}>
                          <span className="text-xs font-medium text-text-muted">
                            {(settingsForm.startApplicationPageCopy?.showRequiredDocs ?? true) ? "Visible" : "Hidden"}
                          </span>
                          <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${(settingsForm.startApplicationPageCopy?.showRequiredDocs ?? true) ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={settingsForm.startApplicationPageCopy?.showRequiredDocs ?? true}
                              disabled={instantToggleBusyKey === "required-docs"}
                              onChange={(e) =>
                                handleInstantSettingToggle({
                                  key: "required-docs",
                                  nextValue: e.target.checked,
                                  copyKey: "showRequiredDocs",
                                  label: "Required Documents Section",
                                })
                              }
                            />
                            <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${(settingsForm.startApplicationPageCopy?.showRequiredDocs ?? true) ? 'translate-x-5' : 'translate-x-0'}`} />
                          </div>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Section Heading / Title"
                          placeholder="Documents Required"
                          value={settingsForm.startApplicationPageCopy?.requiredDocsHeading ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                requiredDocsHeading: e.target.value,
                              },
                            }))
                          }
                        />
                        <div className="md:col-span-2">
                          <Textarea
                            label="Section Description / Subtitle"
                            placeholder="These are the country documents required for this application."
                            rows={2}
                            value={settingsForm.startApplicationPageCopy?.requiredDocsDescription ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    requiredDocsDescription: e.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {/* 3. NORMAL DOCUMENT UPLOAD / PASSPORT */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">3. Normal Document Upload (Passport & Traveler Docs)</h3>
                        </div>
                        <label className={`flex items-center gap-2 cursor-pointer ${instantToggleBusyKey === "passport-docs" ? "opacity-60 cursor-wait" : ""}`}>
                          <span className="text-xs font-medium text-text-muted">
                            {(settingsForm.startApplicationPageCopy?.showPassportUpload ?? true) ? "Visible" : "Hidden"}
                          </span>
                          <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${(settingsForm.startApplicationPageCopy?.showPassportUpload ?? true) ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={settingsForm.startApplicationPageCopy?.showPassportUpload ?? true}
                              disabled={instantToggleBusyKey === "passport-docs"}
                              onChange={(e) =>
                                handleInstantSettingToggle({
                                  key: "passport-docs",
                                  nextValue: e.target.checked,
                                  copyKey: "showPassportUpload",
                                  fieldKey: "enableFileUpload",
                                  label: "Normal Document Upload Section",
                                })
                              }
                            />
                            <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${(settingsForm.startApplicationPageCopy?.showPassportUpload ?? true) ? 'translate-x-5' : 'translate-x-0'}`} />
                          </div>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Passport Upload Field Label"
                          placeholder="Passport Upload"
                          value={settingsForm.startApplicationPageCopy?.passportUploadLabel ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                passportUploadLabel: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Upload Button Text"
                          placeholder="Upload"
                          value={settingsForm.startApplicationPageCopy?.uploadButtonText ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                uploadButtonText: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Preview Button Text"
                          placeholder="Preview"
                          value={settingsForm.startApplicationPageCopy?.previewButtonText ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                previewButtonText: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Replace File Button Text"
                          placeholder="Replace File"
                          value={settingsForm.startApplicationPageCopy?.replaceButtonText ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                replaceButtonText: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Remove File Button Text"
                          placeholder="Remove"
                          value={settingsForm.startApplicationPageCopy?.removeButtonText ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                removeButtonText: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Upload Success Text"
                          placeholder="Passport uploaded"
                          value={settingsForm.startApplicationPageCopy?.passportUploadedText ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                passportUploadedText: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>

                    {/* 4. OPTIONAL DOCUMENTS SECTION */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">4. Optional Documents Section (Optional Documents)</h3>
                        </div>
                        <label className={`flex items-center gap-2 cursor-pointer ${instantToggleBusyKey === "optional-docs" ? "opacity-60 cursor-wait" : ""}`}>
                          <span className="text-xs font-medium text-text-muted">
                            {(settingsForm.startApplicationPageCopy?.showOptionalDocs ?? true) ? "Visible" : "Hidden"}
                          </span>
                          <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${(settingsForm.startApplicationPageCopy?.showOptionalDocs ?? true) ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={settingsForm.startApplicationPageCopy?.showOptionalDocs ?? true}
                              disabled={instantToggleBusyKey === "optional-docs"}
                              onChange={(e) =>
                                handleInstantSettingToggle({
                                  key: "optional-docs",
                                  nextValue: e.target.checked,
                                  copyKey: "showOptionalDocs",
                                  label: "Optional Documents Section",
                                })
                              }
                            />
                            <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${(settingsForm.startApplicationPageCopy?.showOptionalDocs ?? true) ? 'translate-x-5' : 'translate-x-0'}`} />
                          </div>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Section Heading / Title"
                          placeholder="Optional Documents"
                          value={settingsForm.startApplicationPageCopy?.optionalDocsHeading ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              startApplicationPageCopy: {
                                ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                optionalDocsHeading: e.target.value,
                              },
                            }))
                          }
                        />
                        <div className="md:col-span-2">
                          <Textarea
                            label="Section Description / Subtitle"
                            placeholder="You can also attach other documents in the same Drive link."
                            rows={2}
                            value={settingsForm.startApplicationPageCopy?.optionalDocsDescription ?? ""}
                            onChange={(e) =>
                              setSettingsForm((p) => ({
                                ...p,
                                startApplicationPageCopy: {
                                    ...(p.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                    optionalDocsDescription: e.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>

                    <div className="bg-surface-2 border border-border rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <h4 className="text-sm font-semibold text-text-primary">Document Catalog & Checklist</h4>
                        <p className="text-xs text-text-muted mt-0.5">Manage which documents are required or optional across destination pages.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveControlGroupKey("body");
                          setActiveControlNavKey("visa-details-table");
                          setExpandedControlTabKeys({ "section-cards": true, "visa-details-and-fee-manager": true });
                          selectControlSection("visa-details-table");
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-cyan px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-cyan/90 shrink-0"
                      >
                        Edit Document Catalog
                      </button>
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button
                        variant="primary"
                        leftIcon={<Save size={16} />}
                        loading={savingSettingsKey === "application-documents"}
                        onClick={() =>
                          saveSettingsPartial(
                            "application-documents",
                            {
                              startApplicationPageCopy: {
                                ...(settingsForm.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                showGDriveUpload: settingsForm.enableGDriveUpload,
                              },
                              enableGDriveUpload: settingsForm.enableGDriveUpload,
                            },
                            "Document copy settings saved successfully"
                          )
                        }
                      >
                        Save Document Copy Settings
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>

              <div className={isControlSectionVisible("payment-summary-coupons") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan/10 text-cyan">
                        <Tag size={20} />
                      </div>
                      <div>
                        <h2 className="font-semibold text-text-primary">Payment Summary Page — Coupon Codes</h2>
                        <p className="text-xs text-text-muted">Enable coupon input, customize labels, and create/manage discount coupons for the Payment Summary page.</p>
                      </div>
                    </div>
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <span className="text-xs font-medium text-text-muted">
                        {(settingsForm.paymentSummaryPageConfig?.couponsEnabled ?? true) ? "Enabled" : "Disabled"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsForm((p) => ({
                            ...p,
                            paymentSummaryPageConfig: {
                              ...(p.paymentSummaryPageConfig || {}),
                              couponsEnabled: !(p.paymentSummaryPageConfig?.couponsEnabled ?? true),
                            },
                          }))
                        }
                        className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${(settingsForm.paymentSummaryPageConfig?.couponsEnabled ?? true) ? "bg-emerald-500" : "bg-surface-3 border border-border"}`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${(settingsForm.paymentSummaryPageConfig?.couponsEnabled ?? true) ? "translate-x-5" : "translate-x-0"}`} />
                      </button>
                    </label>
                  </div>

                  <div className="space-y-6">
                    {/* UI Copy Settings */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="h-3.5 w-1 rounded-full bg-cyan" />
                        <h3 className="text-sm font-semibold text-text-primary">Coupon Box Labels</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input
                          label="Section Label"
                          placeholder="Have a coupon code?"
                          value={settingsForm.paymentSummaryPageConfig?.couponSectionLabel ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              paymentSummaryPageConfig: {
                                ...(p.paymentSummaryPageConfig || {}),
                                couponSectionLabel: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Input Placeholder"
                          placeholder="Enter coupon code"
                          value={settingsForm.paymentSummaryPageConfig?.couponPlaceholder ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              paymentSummaryPageConfig: {
                                ...(p.paymentSummaryPageConfig || {}),
                                couponPlaceholder: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          label="Apply Button Text"
                          placeholder="Apply"
                          value={settingsForm.paymentSummaryPageConfig?.couponApplyButtonText ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              paymentSummaryPageConfig: {
                                ...(p.paymentSummaryPageConfig || {}),
                                couponApplyButtonText: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>

                    {/* Add / Edit Coupon */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">
                            {newCouponDraft.editingId ? "Edit Coupon" : "Add New Coupon"}
                          </h3>
                        </div>
                        {newCouponDraft.editingId && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewCouponDraft({
                                editingId: null,
                                code: "",
                                discountType: "percentage",
                                discountValue: "",
                                description: "",
                              })
                            }
                            className="text-xs font-medium text-text-muted hover:text-text-primary"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                        <Input
                          label="Coupon Code"
                          placeholder="e.g. VISA10"
                          value={newCouponDraft.code}
                          onChange={(e) =>
                            setNewCouponDraft((d) => ({
                              ...d,
                              code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                            }))
                          }
                        />
                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-text-secondary">
                            Discount Type
                          </label>
                          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface p-1">
                            <button
                              type="button"
                              onClick={() =>
                                setNewCouponDraft((d) => ({ ...d, discountType: "percentage" }))
                              }
                              className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                                newCouponDraft.discountType === "percentage"
                                  ? "bg-cyan text-white shadow-sm"
                                  : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              % Percentage
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setNewCouponDraft((d) => ({ ...d, discountType: "flat" }))
                              }
                              className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-all ${
                                newCouponDraft.discountType === "flat"
                                  ? "bg-cyan text-white shadow-sm"
                                  : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              ₹ Flat Off
                            </button>
                          </div>
                        </div>
                        <Input
                          label={newCouponDraft.discountType === "percentage" ? "Discount (%)" : "Discount Amount (₹)"}
                          type="number"
                          min="1"
                          placeholder={newCouponDraft.discountType === "percentage" ? "e.g. 10" : "e.g. 150"}
                          value={newCouponDraft.discountValue}
                          onChange={(e) =>
                            setNewCouponDraft((d) => ({ ...d, discountValue: e.target.value }))
                          }
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                        <div className="flex-1">
                          <Input
                            label="Description / Note (Optional)"
                            placeholder="e.g. 10% off on total amount"
                            value={newCouponDraft.description}
                            onChange={(e) =>
                              setNewCouponDraft((d) => ({ ...d, description: e.target.value }))
                            }
                          />
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          leftIcon={newCouponDraft.editingId ? <CheckCircle size={16} /> : <Plus size={16} />}
                          onClick={() => {
                            const code = String(newCouponDraft.code || "").trim().toUpperCase();
                            const val = Number(newCouponDraft.discountValue);
                            if (!code) {
                              showToast("Please enter a coupon code", "error");
                              return;
                            }
                            if (!Number.isFinite(val) || val <= 0) {
                              showToast("Please enter a valid discount value", "error");
                              return;
                            }
                            const existing = settingsForm.paymentSummaryPageConfig?.coupons || [];
                            const duplicate = existing.find(
                              (c) =>
                                c.code === code &&
                                (c.id || c.code) !== newCouponDraft.editingId
                            );
                            if (duplicate) {
                              showToast(`Coupon ${code} already exists`, "error");
                              return;
                            }
                            const nextCoupon = {
                              id: newCouponDraft.editingId || `coupon_${Date.now()}`,
                              code,
                              discountType: newCouponDraft.discountType === "flat" ? "flat" : "percentage",
                              discountValue: newCouponDraft.discountType === "percentage" ? Math.min(100, val) : val,
                              maxDiscount: 0,
                              minOrderAmount: 0,
                              applyOn: "total",
                              active: newCouponDraft.editingId
                                ? (existing.find((c) => (c.id || c.code) === newCouponDraft.editingId)?.active ?? true)
                                : true,
                              description: String(newCouponDraft.description || "").trim(),
                            };
                            setSettingsForm((p) => {
                              const list = p.paymentSummaryPageConfig?.coupons || [];
                              const updatedList = newCouponDraft.editingId
                                ? list.map((c) =>
                                    (c.id || c.code) === newCouponDraft.editingId ? nextCoupon : c
                                  )
                                : [...list, nextCoupon];
                              return {
                                ...p,
                                paymentSummaryPageConfig: {
                                  ...(p.paymentSummaryPageConfig || {}),
                                  coupons: updatedList,
                                },
                              };
                            });
                            setNewCouponDraft({
                              editingId: null,
                              code: "",
                              discountType: "percentage",
                              discountValue: "",
                              description: "",
                            });
                          }}
                        >
                          {newCouponDraft.editingId ? "Update Coupon" : "Add Coupon"}
                        </Button>
                      </div>
                    </div>

                    {/* Active & Saved Coupons List */}
                    <div className="bg-surface-2 border border-border rounded-xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-3.5 w-1 rounded-full bg-cyan" />
                          <h3 className="text-sm font-semibold text-text-primary">
                            Configured Coupons ({(settingsForm.paymentSummaryPageConfig?.coupons || []).length})
                          </h3>
                        </div>
                      </div>

                      {(settingsForm.paymentSummaryPageConfig?.coupons || []).length === 0 ? (
                        <p className="text-xs text-text-muted py-4 text-center">
                          No coupons created yet. Add a coupon above and click Save to publish it.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {(settingsForm.paymentSummaryPageConfig?.coupons || []).map((coupon) => (
                            <div
                              key={coupon.id || coupon.code}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center rounded-md bg-cyan/10 px-2.5 py-0.5 text-xs font-bold tracking-wider text-cyan">
                                    {coupon.code}
                                  </span>
                                  <span className="text-xs font-semibold text-text-primary">
                                    {coupon.discountType === "percentage"
                                      ? `${coupon.discountValue}% OFF`
                                      : `₹${coupon.discountValue} OFF`}
                                  </span>
                                  <span className="text-[11px] text-text-muted">
                                    · On Total Amount
                                  </span>
                                </div>
                                {coupon.description && (
                                  <p className="text-xs text-text-muted">{coupon.description}</p>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSettingsForm((p) => ({
                                      ...p,
                                      paymentSummaryPageConfig: {
                                        ...(p.paymentSummaryPageConfig || {}),
                                        coupons: (p.paymentSummaryPageConfig?.coupons || []).map((c) =>
                                          (c.id || c.code) === (coupon.id || coupon.code)
                                            ? { ...c, active: !c.active }
                                            : c
                                        ),
                                      },
                                    }))
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                    coupon.active !== false
                                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                                      : "bg-surface-2 text-text-muted border-border"
                                  }`}
                                >
                                  {coupon.active !== false ? "Active" : "Inactive"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setNewCouponDraft({
                                      editingId: coupon.id || coupon.code,
                                      code: coupon.code,
                                      discountType: coupon.discountType === "flat" ? "flat" : "percentage",
                                      discountValue: String(coupon.discountValue ?? ""),
                                      description: coupon.description || "",
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-text-muted hover:text-cyan hover:bg-cyan/10 transition-colors"
                                  title="Edit coupon"
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSettingsForm((p) => ({
                                      ...p,
                                      paymentSummaryPageConfig: {
                                        ...(p.paymentSummaryPageConfig || {}),
                                        coupons: (p.paymentSummaryPageConfig?.coupons || []).filter(
                                          (c) => (c.id || c.code) !== (coupon.id || coupon.code)
                                        ),
                                      },
                                    }))
                                  }
                                  className="p-1.5 rounded-lg text-text-muted hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                  title="Delete coupon"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button
                        variant="primary"
                        leftIcon={<Save size={16} />}
                        loading={savingSettingsKey === "payment-summary-coupons"}
                        onClick={() =>
                          saveSettingsPartial(
                            "payment-summary-coupons",
                            { paymentSummaryPageConfig: settingsForm.paymentSummaryPageConfig },
                            "Payment Summary coupon settings saved successfully"
                          )
                        }
                      >
                        Save Payment Summary Settings
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
    </>
  );
};

export default StartApplicationAndPaymentSections;
