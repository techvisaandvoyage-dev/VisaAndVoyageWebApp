import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Save,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  User,
  PlusCircle,
  Mail,
  Smartphone,
  FileText,
  CheckCircle,
  TrendingUp,
  Clock,
  Download,
  Search,
  Filter,
  LogOut,
  FolderDown,
  Layers,
  AlertTriangle,
  Calendar,
  ArrowUpDown,
  Eye,
  CreditCard,
} from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import Input from "../common/Input";
import { api } from "../../store/authStore";

const DEFAULT_DASHBOARD_COPY = {
  // Header & Actions
  backToHomepageText: "Back to Homepage",
  heroHeading: "Your visa applications",
  overviewSubtitle: "Here's an overview of your visa applications.",
  myProfileButtonText: "My Profile",
  newApplicationButtonText: "New Application",
  signOutButtonText: "Sign Out",

  // Your Account Card
  yourAccountTitle: "YOUR ACCOUNT",
  emailLabel: "Email",
  phoneLabel: "Phone",
  emptyAccountPlaceholder: "—",

  // Summary Statistics Cards & Status Tabs
  totalApplicationsLabel: "Total Applications",
  approvedLabel: "Approved",
  underReviewLabel: "Under Review",
  pendingActionLabel: "Pending Action",

  // Urgent Action & All Caught Up Banner
  urgentNeedActionSingleText: "application needs your action",
  urgentNeedActionPluralText: "applications need your action",
  urgentMostUrgentPrefix: "Most urgent:",
  urgentTravelPrefix: "travel",
  urgentPayButtonPrefix: "Pay",
  urgentUploadDocsButtonText: "Upload docs",
  allCaughtUpTitle: "You are all caught up",
  allCaughtUpSubtitle: "No pending payments or missing documents right now.",

  // Received Visa Files Section
  receivedVisaFilesTitle: "Received Visa Files",
  receivedVisaFilesEmptyText: "Approved visa files sent by admin will appear here.",
  openFileButtonText: "Open File",
  sentOnPrefix: "Sent on",

  // My Applications Section & Filters
  myApplicationsTitle: "My Applications",
  searchCountryPlaceholder: "Search country...",
  travelDateRangePlaceholder: "Travel date range",
  sortTravelDateLabel: "Travel date",
  sortRecentlyAppliedLabel: "Recently applied",
  allStatusFilterLabel: "All Status",
  docPendingFilterLabel: "Doc Pending",
  uploadDriveLinkFilterLabel: "Upload Drive Link",
  underReviewFilterLabel: "Under Review",
  approvedFilterLabel: "Approved",
  rejectedFilterLabel: "Rejected",
  noApplicationsFoundText: "No applications found.",
  startNewApplicationButtonText: "Start New Application",

  // Application Card & Progress Bar
  pendingPaymentChipText: "Pending payment",
  documentsPendingChipText: "Documents pending",
  appIdLabel: "App ID:",
  appliedLabel: "Applied:",
  travelLabel: "Travel:",
  documentsUploadedText: "Documents uploaded",
  noDocumentsText: "No documents",
  passportUploadedText: "Passport uploaded",
  noPassportText: "No passport",
  driveLinkAddedText: "Drive link added",
  noDriveLinkText: "No drive link",
  govFeeLabel: "Government Fee",
  serviceFeeLabel: "Our Service Fee",
  gstLabel: "GST",
  totalAmountLabel: "Total Amount",
  travelDatePassedText: "Travel date passed",
  uploadDocumentsButtonText: "Upload documents",
  downloadVisaButtonText: "Download visa",
  viewButtonText: "View",
  expiredDateSubtitle: "Update your travel date before completing payment.",
  updateTravelDateButtonText: "Update travel date",
  stepAppliedLabel: "Applied",
  stepPaymentLabel: "Payment",
  stepDocumentsLabel: "Documents",
  stepReviewLabel: "Review",
  stepVisaLabel: "Visa",
};

export default function UserDashboardEditor({ showToast }) {
  const [formData, setFormData] = useState(DEFAULT_DASHBOARD_COPY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState("header");

  const notify = (msg, type = "success") => {
    if (showToast) {
      showToast(msg, type);
    } else {
      alert(msg);
    }
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/admin/settings");
      if (data?.success && data.settings?.userDashboardPageCopy) {
        setFormData({
          ...DEFAULT_DASHBOARD_COPY,
          ...data.settings.userDashboardPageCopy,
        });
      }
    } catch (err) {
      console.warn("Could not load user dashboard copy:", err);
      try {
        const { data: publicData } = await api.get("/config/dashboard-copy");
        if (publicData?.success && publicData?.copy) {
          setFormData({
            ...DEFAULT_DASHBOARD_COPY,
            ...publicData.copy,
          });
        }
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetDefaults = () => {
    if (window.confirm("Are you sure you want to restore default dashboard texts?")) {
      setFormData(DEFAULT_DASHBOARD_COPY);
      notify("Default dashboard copy restored in editor (click Save to publish).", "info");
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await api.put("/admin/settings", {
        userDashboardPageCopy: formData,
      });
      if (res?.data?.success) {
        notify("User Dashboard texts saved successfully!", "success");
      } else {
        notify(res?.data?.message || "Failed to save dashboard copy", "error");
      }
    } catch (err) {
      console.error("Save error:", err);
      notify(err.response?.data?.message || "Error saving dashboard copy", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-8 text-center text-text-muted">
        <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-cyan border-t-transparent" />
        <p className="mt-3 text-sm">Loading Dashboard Page Copy...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Main Editor Header ── */}
      <Card className="overflow-hidden border border-border bg-surface p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan/10 text-cyan">
              <LayoutDashboard size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-text-primary">
                  User Dashboard Page Text Editor
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan/20 bg-cyan/5 px-2.5 py-0.5 text-2xs font-semibold text-cyan">
                  <Sparkles size={11} /> Live Client Sync
                </span>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                Control and customize all titles, action buttons, KPI stat labels, empty state guidance, and filter labels displayed on the client User Dashboard.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw size={14} />}
              onClick={handleResetDefaults}
              className="text-text-muted hover:text-text-primary"
            >
              Reset Defaults
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Save size={15} />}
              loading={saving}
              onClick={handleSave}
              className="bg-cyan hover:bg-cyan-dim text-white"
            >
              Save Dashboard Copy
            </Button>
          </div>
        </div>

        {/* ── Visual Interactive Mini-Preview ── */}
        <div className="mt-6 rounded-2xl border border-border/80 bg-surface-2/60 p-4">
          <div className="mb-2 flex items-center justify-between text-2xs font-semibold uppercase tracking-wider text-text-muted">
            <span>Visual Preview Sample</span>
            <span className="text-cyan">Live Simulation</span>
          </div>

          <div className="rounded-xl border border-border bg-white p-4 shadow-xs space-y-4">
            {/* Top link, Hero Heading & Action Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 mb-1.5">
                  <ArrowLeft size={12} />
                  <span>{formData.backToHomepageText || "Back to Homepage"}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900">
                  {formData.heroHeading || "Your visa applications"}
                </h4>
                <p className="text-xs text-slate-500">{formData.overviewSubtitle || "Here's an overview of your visa applications."}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-2xs font-semibold text-slate-700 shadow-2xs">
                  <User size={12} />
                  {formData.myProfileButtonText || "My Profile"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-2xs font-semibold text-white shadow-2xs">
                  <PlusCircle size={12} />
                  {formData.newApplicationButtonText || "New Application"}
                </span>
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex justify-center">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-700">
                <span>{formData.pendingActionLabel || "Pending Action"} <b className="text-slate-900">3</b></span>
                <span className="text-slate-300">|</span>
                <span>{formData.underReviewLabel || "Under Review"} <b className="text-slate-900">4</b></span>
                <span className="text-slate-300">|</span>
                <span>{formData.approvedLabel || "Approved"} <b className="text-slate-900">1</b></span>
                <span className="text-slate-300">|</span>
                <span>{formData.rejectedFilterLabel || "Rejected"} <b className="text-slate-900">0</b></span>
              </div>
            </div>

            {/* Urgent Action Banner Preview */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                  <AlertTriangle size={14} />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    3 {formData.urgentNeedActionPluralText || "applications need your action"}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {formData.urgentMostUrgentPrefix || "Most urgent:"} Algeria, {formData.urgentTravelPrefix || "travel"} 8th Dec 2026.
                  </p>
                </div>
              </div>
              <span className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white">
                {formData.urgentPayButtonPrefix || "Pay"} ₹136
              </span>
            </div>

            {/* My Applications Toolbar + Boarding Pass Card + Progress Bar Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">{formData.myApplicationsTitle || "My Applications"}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-400">
                    <Search size={10} />
                    <span>{formData.searchCountryPlaceholder || "Search country..."}</span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-600">
                    <Calendar size={10} />
                    <span>{formData.travelDateRangePlaceholder || "Travel date range"}</span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-600">
                    <ArrowUpDown size={10} />
                    <span>{formData.sortTravelDateLabel || "Travel date"}</span>
                  </div>
                </div>
              </div>

              {/* Sample Boarding Pass Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-[11px]">
                  <div>
                    <p className="font-bold text-slate-900">Australia</p>
                    <span className="inline-block mt-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                      {formData.underReviewLabel || "Under Review"}
                    </span>
                  </div>
                  <div className="space-y-1 text-[10px] text-slate-600">
                    <p>{formData.appIdLabel || "App ID:"} 1045605</p>
                    <p>{formData.appliedLabel || "Applied:"} 26th Nov 2026 · {formData.travelLabel || "Travel:"} 27th Nov 2026</p>
                    <p className="text-amber-700">{formData.noPassportText || "No passport"} · <span className="text-emerald-700">{formData.driveLinkAddedText || "Drive link added"}</span></p>
                  </div>
                  <div className="flex sm:flex-col items-end justify-between gap-1">
                    <span className="text-sm font-bold text-slate-900">₹520</span>
                    <span className="text-[10px] text-slate-500">{formData.travelDatePassedText || "Travel date passed"}</span>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      <Eye size={10} />
                      {formData.viewButtonText || "View"}
                    </span>
                  </div>
                </div>

                {/* 5-Step Progress Bar Preview */}
                <div className="border-t border-dashed border-slate-200 pt-2.5">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-700">
                    {[
                      { key: "stepAppliedLabel", fallback: "Applied", state: "done" },
                      { key: "stepPaymentLabel", fallback: "Payment", state: "done" },
                      { key: "stepDocumentsLabel", fallback: "Documents", state: "done" },
                      { key: "stepReviewLabel", fallback: "Review", state: "now" },
                      { key: "stepVisaLabel", fallback: "Visa", state: "pending" },
                    ].map((st, idx) => (
                      <div key={st.key} className="flex items-center gap-1 flex-1 last:flex-none">
                        <span
                          className={`inline-block h-2.5 w-2.5 rounded-full shrink-0 ${
                            st.state === "done"
                              ? "bg-emerald-600"
                              : st.state === "now"
                              ? "bg-amber-500"
                              : "bg-slate-300"
                          }`}
                        />
                        <span className="truncate">{formData[st.key] || st.fallback}</span>
                        {idx < 4 && (
                          <div className={`h-0.5 flex-1 mx-1 ${idx < 2 ? "bg-emerald-600" : "bg-slate-200"}`} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Received Visa Files Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">{formData.receivedVisaFilesTitle || "Received Visa Files"}</span>
              </div>
              <p className="mt-1 text-2xs text-slate-500">{formData.receivedVisaFilesEmptyText || "Approved visa files sent by admin will appear here."}</p>
            </div>
          </div>
        </div>

        {/* ── Sub Navigation Tabs ── */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-border pb-3">
          {[
            { id: "header", label: "Header & Actions", icon: ArrowLeft },
            { id: "stats", label: "Status Tabs & Alert Banner", icon: AlertTriangle },
            { id: "applications", label: "Toolbar & Filters", icon: Layers },
            { id: "card", label: "Card & Progress Bar", icon: CreditCard },
            { id: "files", label: "Received Visa Files", icon: FolderDown },
            { id: "account", label: "Your Account Card", icon: Mail },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-cyan text-white shadow-sm"
                    : "bg-surface-2 text-text-secondary hover:bg-surface-3 hover:text-text-primary"
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* ── Tab 1: Header & Actions ── */}
      {activeSubTab === "header" && (
        <Card className="border border-border bg-surface p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <ArrowLeft size={16} className="text-cyan" />
              Header Navigation & Action Buttons
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Top return link, dashboard overview subtitle, profile & new application trigger buttons, and sign out label.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-text-secondary">"Back to Homepage" Link Text</label>
              <Input
                value={formData.backToHomepageText}
                onChange={(e) => handleChange("backToHomepageText", e.target.value)}
                placeholder="e.g. Back to Homepage"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Main Hero Heading</label>
              <Input
                value={formData.heroHeading}
                onChange={(e) => handleChange("heroHeading", e.target.value)}
                placeholder="e.g. Your visa applications"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Overview Subtitle Description</label>
              <Input
                value={formData.overviewSubtitle}
                onChange={(e) => handleChange("overviewSubtitle", e.target.value)}
                placeholder="e.g. Here's an overview of your visa applications."
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"My Profile" Button Text</label>
              <Input
                value={formData.myProfileButtonText}
                onChange={(e) => handleChange("myProfileButtonText", e.target.value)}
                placeholder="e.g. My Profile"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"New Application" Button Text</label>
              <Input
                value={formData.newApplicationButtonText}
                onChange={(e) => handleChange("newApplicationButtonText", e.target.value)}
                placeholder="e.g. New Application"
                className="mt-1.5"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-text-secondary">"Sign Out" Button Text</label>
              <Input
                value={formData.signOutButtonText}
                onChange={(e) => handleChange("signOutButtonText", e.target.value)}
                placeholder="e.g. Sign Out"
                className="mt-1.5"
              />
            </div>
          </div>
        </Card>
      )}

      {/* ── Tab 2: Your Account Card ── */}
      {activeSubTab === "account" && (
        <Card className="border border-border bg-surface p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Mail size={16} className="text-cyan" />
              "Your Account" Banner Card
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Labels for the account summary card displaying the logged-in user's email and phone number.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-text-secondary">Card Heading</label>
              <Input
                value={formData.yourAccountTitle}
                onChange={(e) => handleChange("yourAccountTitle", e.target.value)}
                placeholder="e.g. YOUR ACCOUNT"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Empty Value Placeholder</label>
              <Input
                value={formData.emptyAccountPlaceholder}
                onChange={(e) => handleChange("emptyAccountPlaceholder", e.target.value)}
                placeholder="e.g. —"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Email Field Label</label>
              <Input
                value={formData.emailLabel}
                onChange={(e) => handleChange("emailLabel", e.target.value)}
                placeholder="e.g. Email"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Phone Field Label</label>
              <Input
                value={formData.phoneLabel}
                onChange={(e) => handleChange("phoneLabel", e.target.value)}
                placeholder="e.g. Phone"
                className="mt-1.5"
              />
            </div>
          </div>
        </Card>
      )}

      {/* ── Tab 3: Status Tabs & Urgent Action Banner ── */}
      {activeSubTab === "stats" && (
        <Card className="border border-border bg-surface p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <AlertTriangle size={16} className="text-cyan" />
              Status Filter Tabs & Urgent Action Banner
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Customize the segmented status tab labels and the urgent action / all-caught-up banner messages.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-text-secondary">Tab 1: Pending Action Label</label>
              <Input
                value={formData.pendingActionLabel}
                onChange={(e) => handleChange("pendingActionLabel", e.target.value)}
                placeholder="e.g. Pending Action"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Tab 2: Under Review Label</label>
              <Input
                value={formData.underReviewLabel}
                onChange={(e) => handleChange("underReviewLabel", e.target.value)}
                placeholder="e.g. Under Review"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Tab 3: Approved Label</label>
              <Input
                value={formData.approvedLabel}
                onChange={(e) => handleChange("approvedLabel", e.target.value)}
                placeholder="e.g. Approved"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Tab 4: Rejected Label</label>
              <Input
                value={formData.rejectedFilterLabel}
                onChange={(e) => handleChange("rejectedFilterLabel", e.target.value)}
                placeholder="e.g. Rejected"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Urgent Banner Title (Singular: 1)</label>
              <Input
                value={formData.urgentNeedActionSingleText}
                onChange={(e) => handleChange("urgentNeedActionSingleText", e.target.value)}
                placeholder="e.g. application needs your action"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Urgent Banner Title (Plural: 2+)</label>
              <Input
                value={formData.urgentNeedActionPluralText}
                onChange={(e) => handleChange("urgentNeedActionPluralText", e.target.value)}
                placeholder="e.g. applications need your action"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"Most urgent:" Prefix</label>
              <Input
                value={formData.urgentMostUrgentPrefix}
                onChange={(e) => handleChange("urgentMostUrgentPrefix", e.target.value)}
                placeholder="e.g. Most urgent:"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"travel" Date Prefix</label>
              <Input
                value={formData.urgentTravelPrefix}
                onChange={(e) => handleChange("urgentTravelPrefix", e.target.value)}
                placeholder="e.g. travel"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Pay Button Prefix (before ₹ amount)</label>
              <Input
                value={formData.urgentPayButtonPrefix}
                onChange={(e) => handleChange("urgentPayButtonPrefix", e.target.value)}
                placeholder="e.g. Pay"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"Upload docs" Banner Button Text</label>
              <Input
                value={formData.urgentUploadDocsButtonText}
                onChange={(e) => handleChange("urgentUploadDocsButtonText", e.target.value)}
                placeholder="e.g. Upload docs"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"All Caught Up" Banner Title</label>
              <Input
                value={formData.allCaughtUpTitle}
                onChange={(e) => handleChange("allCaughtUpTitle", e.target.value)}
                placeholder="e.g. You are all caught up"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"All Caught Up" Banner Subtitle</label>
              <Input
                value={formData.allCaughtUpSubtitle}
                onChange={(e) => handleChange("allCaughtUpSubtitle", e.target.value)}
                placeholder="e.g. No pending payments or missing documents right now."
                className="mt-1.5"
              />
            </div>
          </div>
        </Card>
      )}

      {/* ── Tab 4: Received Visa Files ── */}
      {activeSubTab === "files" && (
        <Card className="border border-border bg-surface p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <FolderDown size={16} className="text-cyan" />
              Received Visa Files Section
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Section heading, empty state notification, and document action button for received visa files.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-text-secondary">Section Heading</label>
              <Input
                value={formData.receivedVisaFilesTitle}
                onChange={(e) => handleChange("receivedVisaFilesTitle", e.target.value)}
                placeholder="e.g. Received Visa Files"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Empty State Guidance Text</label>
              <Input
                value={formData.receivedVisaFilesEmptyText}
                onChange={(e) => handleChange("receivedVisaFilesEmptyText", e.target.value)}
                placeholder="e.g. Approved visa files sent by admin will appear here."
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"Open File" Button Text</label>
              <Input
                value={formData.openFileButtonText}
                onChange={(e) => handleChange("openFileButtonText", e.target.value)}
                placeholder="e.g. Open File"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">"Sent on" Date Prefix</label>
              <Input
                value={formData.sentOnPrefix}
                onChange={(e) => handleChange("sentOnPrefix", e.target.value)}
                placeholder="e.g. Sent on"
                className="mt-1.5"
              />
            </div>
          </div>
        </Card>
      )}

      {/* ── Tab 5: My Applications & Filters ── */}
      {activeSubTab === "applications" && (
        <Card className="border border-border bg-surface p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Layers size={16} className="text-cyan" />
              My Applications & Filter Controls
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Section title, search input placeholder, filter dropdown option labels, and empty state CTA.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-text-secondary">Section Heading</label>
              <Input
                value={formData.myApplicationsTitle}
                onChange={(e) => handleChange("myApplicationsTitle", e.target.value)}
                placeholder="e.g. My Applications"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Search Country Input Placeholder</label>
              <Input
                value={formData.searchCountryPlaceholder}
                onChange={(e) => handleChange("searchCountryPlaceholder", e.target.value)}
                placeholder="e.g. Search country..."
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Travel Date Range Placeholder</label>
              <Input
                value={formData.travelDateRangePlaceholder}
                onChange={(e) => handleChange("travelDateRangePlaceholder", e.target.value)}
                placeholder="e.g. Travel date range"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Sort Option: "Travel date"</label>
              <Input
                value={formData.sortTravelDateLabel}
                onChange={(e) => handleChange("sortTravelDateLabel", e.target.value)}
                placeholder="e.g. Travel date"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Sort Option: "Recently applied"</label>
              <Input
                value={formData.sortRecentlyAppliedLabel}
                onChange={(e) => handleChange("sortRecentlyAppliedLabel", e.target.value)}
                placeholder="e.g. Recently applied"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Filter Option: "All Status"</label>
              <Input
                value={formData.allStatusFilterLabel}
                onChange={(e) => handleChange("allStatusFilterLabel", e.target.value)}
                placeholder="e.g. All Status"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Filter Option: "Doc Pending"</label>
              <Input
                value={formData.docPendingFilterLabel}
                onChange={(e) => handleChange("docPendingFilterLabel", e.target.value)}
                placeholder="e.g. Doc Pending"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Filter Option: "Upload Drive Link"</label>
              <Input
                value={formData.uploadDriveLinkFilterLabel}
                onChange={(e) => handleChange("uploadDriveLinkFilterLabel", e.target.value)}
                placeholder="e.g. Upload Drive Link"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Filter Option: "Under Review"</label>
              <Input
                value={formData.underReviewFilterLabel}
                onChange={(e) => handleChange("underReviewFilterLabel", e.target.value)}
                placeholder="e.g. Under Review"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Filter Option: "Approved"</label>
              <Input
                value={formData.approvedFilterLabel}
                onChange={(e) => handleChange("approvedFilterLabel", e.target.value)}
                placeholder="e.g. Approved"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Filter Option: "Rejected"</label>
              <Input
                value={formData.rejectedFilterLabel}
                onChange={(e) => handleChange("rejectedFilterLabel", e.target.value)}
                placeholder="e.g. Rejected"
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Empty State: "No applications found."</label>
              <Input
                value={formData.noApplicationsFoundText}
                onChange={(e) => handleChange("noApplicationsFoundText", e.target.value)}
                placeholder="e.g. No applications found."
                className="mt-1.5"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-text-secondary">Empty State CTA Button Text</label>
              <Input
                value={formData.startNewApplicationButtonText}
                onChange={(e) => handleChange("startNewApplicationButtonText", e.target.value)}
                placeholder="e.g. Start New Application"
                className="mt-1.5"
              />
            </div>
          </div>
        </Card>
      )}

      {/* ── Tab 6: Application Card & 5-Step Progress Bar ── */}
      {activeSubTab === "card" && (
        <div className="space-y-6">
          <Card className="border border-border bg-surface p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <TrendingUp size={16} className="text-cyan" />
                5-Step Progress Bar Labels
              </h3>
              <p className="text-xs text-text-muted mt-1">
                Customize all 5 step labels shown in the bottom progress bar of every application card.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
              <div>
                <label className="text-xs font-semibold text-text-secondary">Step 1 Label</label>
                <Input
                  value={formData.stepAppliedLabel}
                  onChange={(e) => handleChange("stepAppliedLabel", e.target.value)}
                  placeholder="Applied"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Step 2 Label</label>
                <Input
                  value={formData.stepPaymentLabel}
                  onChange={(e) => handleChange("stepPaymentLabel", e.target.value)}
                  placeholder="Payment"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Step 3 Label</label>
                <Input
                  value={formData.stepDocumentsLabel}
                  onChange={(e) => handleChange("stepDocumentsLabel", e.target.value)}
                  placeholder="Documents"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Step 4 Label</label>
                <Input
                  value={formData.stepReviewLabel}
                  onChange={(e) => handleChange("stepReviewLabel", e.target.value)}
                  placeholder="Review"
                  className="mt-1.5"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Step 5 Label</label>
                <Input
                  value={formData.stepVisaLabel}
                  onChange={(e) => handleChange("stepVisaLabel", e.target.value)}
                  placeholder="Visa"
                  className="mt-1.5"
                />
              </div>
            </div>
          </Card>

          <Card className="border border-border bg-surface p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <CreditCard size={16} className="text-cyan" />
                Application Card Metadata, Status Chips & Actions
              </h3>
              <p className="text-xs text-text-muted mt-1">
                Customize all labels, status badges, fee tooltip labels, and action buttons inside each application card.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-text-secondary">Status Chip: "Pending payment"</label>
                <Input value={formData.pendingPaymentChipText} onChange={(e) => handleChange("pendingPaymentChipText", e.target.value)} placeholder="Pending payment" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Status Chip: "Documents pending"</label>
                <Input value={formData.documentsPendingChipText} onChange={(e) => handleChange("documentsPendingChipText", e.target.value)} placeholder="Documents pending" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"App ID:" Label</label>
                <Input value={formData.appIdLabel} onChange={(e) => handleChange("appIdLabel", e.target.value)} placeholder="App ID:" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Applied:" Date Label</label>
                <Input value={formData.appliedLabel} onChange={(e) => handleChange("appliedLabel", e.target.value)} placeholder="Applied:" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Travel:" Date Label</label>
                <Input value={formData.travelLabel} onChange={(e) => handleChange("travelLabel", e.target.value)} placeholder="Travel:" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Documents uploaded" Text</label>
                <Input value={formData.documentsUploadedText} onChange={(e) => handleChange("documentsUploadedText", e.target.value)} placeholder="Documents uploaded" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"No documents" Text</label>
                <Input value={formData.noDocumentsText} onChange={(e) => handleChange("noDocumentsText", e.target.value)} placeholder="No documents" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Passport uploaded" Text</label>
                <Input value={formData.passportUploadedText} onChange={(e) => handleChange("passportUploadedText", e.target.value)} placeholder="Passport uploaded" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"No passport" Text</label>
                <Input value={formData.noPassportText} onChange={(e) => handleChange("noPassportText", e.target.value)} placeholder="No passport" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Drive link added" Text</label>
                <Input value={formData.driveLinkAddedText} onChange={(e) => handleChange("driveLinkAddedText", e.target.value)} placeholder="Drive link added" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"No drive link" Text</label>
                <Input value={formData.noDriveLinkText} onChange={(e) => handleChange("noDriveLinkText", e.target.value)} placeholder="No drive link" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"View" Button Text</label>
                <Input value={formData.viewButtonText} onChange={(e) => handleChange("viewButtonText", e.target.value)} placeholder="View" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Upload documents" Button Text</label>
                <Input value={formData.uploadDocumentsButtonText} onChange={(e) => handleChange("uploadDocumentsButtonText", e.target.value)} placeholder="Upload documents" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Download visa" Button Text</label>
                <Input value={formData.downloadVisaButtonText} onChange={(e) => handleChange("downloadVisaButtonText", e.target.value)} placeholder="Download visa" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Travel date passed" Text</label>
                <Input value={formData.travelDatePassedText} onChange={(e) => handleChange("travelDatePassedText", e.target.value)} placeholder="Travel date passed" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">"Update travel date" Button Text</label>
                <Input value={formData.updateTravelDateButtonText} onChange={(e) => handleChange("updateTravelDateButtonText", e.target.value)} placeholder="Update travel date" className="mt-1.5" />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-text-secondary">Expired Travel Date Subtitle</label>
                <Input value={formData.expiredDateSubtitle} onChange={(e) => handleChange("expiredDateSubtitle", e.target.value)} placeholder="Update your travel date before completing payment." className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Fee Tooltip: Government Fee</label>
                <Input value={formData.govFeeLabel} onChange={(e) => handleChange("govFeeLabel", e.target.value)} placeholder="Government Fee" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Fee Tooltip: Our Service Fee</label>
                <Input value={formData.serviceFeeLabel} onChange={(e) => handleChange("serviceFeeLabel", e.target.value)} placeholder="Our Service Fee" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Fee Tooltip: GST</label>
                <Input value={formData.gstLabel} onChange={(e) => handleChange("gstLabel", e.target.value)} placeholder="GST" className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-semibold text-text-secondary">Fee Tooltip: Total Amount</label>
                <Input value={formData.totalAmountLabel} onChange={(e) => handleChange("totalAmountLabel", e.target.value)} placeholder="Total Amount" className="mt-1.5" />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ── Bottom Floating Save Bar ── */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleResetDefaults}
          className="text-text-muted hover:text-text-primary"
        >
          Reset Defaults
        </Button>
        <Button
          type="button"
          variant="primary"
          leftIcon={<Save size={16} />}
          loading={saving}
          onClick={handleSave}
          className="bg-cyan hover:bg-cyan-dim text-white px-6 py-2.5 rounded-xl font-semibold shadow-md"
        >
          Save Dashboard Copy
        </Button>
      </div>
    </div>
  );
}

