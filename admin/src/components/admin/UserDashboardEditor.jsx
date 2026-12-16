import { useState, useEffect, useRef, createContext, useContext } from "react";
import {
  LayoutDashboard,
  Save,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  User,
  PlusCircle,
  LogOut,
  AlertTriangle,
  CheckCircle,
  Search,
  Calendar,
  ArrowUpDown,
  Layers,
  CreditCard,
  Eye,
  Upload,
  ExternalLink,
  Plane,
  ListFilter,
  Globe,
  FileText,
  Users,
  Link2,
  MessageSquare,
  Download,
  Clipboard,
  Info,
} from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import Input from "../common/Input";
import { api } from "../../store/authStore";

const DEFAULT_DASHBOARD_COPY = {
  // 1. Header & Actions
  backToHomepageText: "Back to Homepage",
  heroHeading: "Your visa applications",
  overviewSubtitle: "Here's an overview of your visa applications.",
  myProfileButtonText: "My Profile",
  newApplicationButtonText: "New Application",
  signOutButtonText: "Sign Out",

  // Legacy keys preserved for API compatibility
  yourAccountTitle: "YOUR ACCOUNT",
  emailLabel: "Email",
  phoneLabel: "Phone",
  emptyAccountPlaceholder: "—",
  totalApplicationsLabel: "Total Applications",

  // 2. Segmented Status Tabs & Badges
  pendingActionLabel: "Pending Action",
  underReviewLabel: "Under Review",
  approvedLabel: "Approved",
  rejectedFilterLabel: "Rejected",

  // 3. Action Banner (Urgent vs All Caught Up)
  urgentNeedActionSingleText: "application needs your action",
  urgentNeedActionPluralText: "applications need your action",
  urgentMostUrgentPrefix: "Most urgent:",
  urgentTravelPrefix: "travel",
  urgentPayButtonPrefix: "Pay",
  urgentUploadDocsButtonText: "Upload docs",
  allCaughtUpTitle: "You are all caught up",
  allCaughtUpSubtitle: "No pending payments or missing documents right now.",

  // Legacy Received Visa Files keys preserved for API compatibility
  receivedVisaFilesTitle: "Received Visa Files",
  receivedVisaFilesEmptyText: "Approved visa files sent by admin will appear here.",
  openFileButtonText: "Open File",
  sentOnPrefix: "Sent on",

  // 4. My Applications & Toolbar
  myApplicationsTitle: "My Applications",
  searchCountryPlaceholder: "Search country...",
  travelDateRangePlaceholder: "Travel date range",
  sortTravelDateLabel: "Travel date",
  sortRecentlyAppliedLabel: "Recently applied",
  allStatusFilterLabel: "All Status",
  docPendingFilterLabel: "Doc Pending",
  uploadDriveLinkFilterLabel: "Upload Drive Link",
  noApplicationsFoundText: "No applications found.",
  startNewApplicationButtonText: "Start New Application",

  // 5. Application Card & 5-Step Progress Bar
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

  // 6. Application Details Page Copy (common labels above auto-sync with Dashboard)
  detailsBackToAppsText: "Back to applications",
  detailsEyebrowText: "Application Details",
  detailsPendingUploadDocText: "Pending Upload Doc",
  detailsDestinationLabel: "Destination",
  detailsVisaTypeLabel: "Visa Type",
  detailsAppIdLabel: "Application ID",
  detailsAppliedOnLabel: "Applied On",
  detailsTravelDateLabel: "Travel Date",
  detailsReturnDateLabel: "Return Date",
  detailsNotSpecifiedText: "Not specified",
  detailsPaymentStatusLabel: "Payment Status",
  detailsPaymentCompletedText: "Completed",
  detailsTransactionIdLabel: "Transaction ID",
  detailsPaymentMethodLabel: "Payment Method",
  detailsTravellersLabel: "Travellers",
  detailsAmountPaidLabel: "Amount paid",
  detailsAmountDueLabel: "Amount due",
  detailsDownloadReceiptText: "Download receipt",
  detailsOpenVisaFileText: "Open Visa File",
  detailsTermsPrefixText: "I agree to the",
  detailsTermsLinkText: "Terms & Conditions",
  detailsTermsSuffixText: "and understand that the amount above covers service charges only.",
  detailsProceedToPaymentText: "Proceed to Payment",
  detailsVisaBannerEyebrow: "Visa Approved & Received",
  detailsVisaBannerTitle: "Your approved visa is ready",
  detailsPreviewButtonText: "Preview",
  detailsProgressTitle: "Application progress",
  detailsTravelerTitle: "Traveler Details",
  detailsPassportsUploadedSuffix: "passports uploaded",
  detailsAddTravelerText: "Add traveler",
  detailsTravelerVisaApprovedText: "Visa Approved",
  detailsTravelerSubmittedText: "Submitted",
  detailsTravelerDocsSubmittedText: "Docs submitted",
  detailsUploadPassportText: "Upload passport",
  detailsRemoveButtonText: "Remove",
  detailsReuploadButtonText: "Re-upload",
  detailsUploadDocsPrefix: "Upload docs",
  detailsDocsReadyPrefix: "Docs ready",
  detailsHideDocsPrefix: "Hide docs",
  detailsReplaceButtonText: "Replace",
  detailsDriveTitle: "Documents & Google Drive",
  detailsDriveSubtitle: "One shared folder for all travelers",
  detailsDriveSubtitlePrefix: "One shared Drive folder for all",
  detailsChecklistTitle: "Documents Checklist",
  detailsChecklistSubtitle: "Required & optional documents for all travelers",
  detailsDriveAlertHighlight: "Documents are not uploaded on this page.",
  detailsDriveAlertBody: "Add them to your Google Drive folder, then",
  detailsDriveAlertBold: "upload the folder link in Step 2 below.",
  detailsDriveGoToStep2Text: "Go to step 2",
  detailsDriveLinkSavedChip: "Link saved",
  detailsDriveLinkNeededChip: "Link needed",
  detailsDriveStep1Title: "Add these documents to your Drive folder",
  detailsDriveStep1Subtitle: "Create one folder in your Google Drive and add these files in it for every traveler. Name files like Aarav_BirthCertificate.pdf.",
  detailsDriveSameFolderNote: "Required and optional documents go in the same Drive folder.",
  detailsDriveTipText: "Tip: name files with the traveler's name (for example Aarav_Aadhaar.pdf) and set sharing to \"Anyone with the link can view\".",
  detailsDriveStep2Title: "Upload your Drive folder link here",
  detailsDriveStep2Subtitle: "Paste the link of your Drive folder in the box below. First make sure the folder is shared with this setting:",
  detailsDriveSetSharingLabel: "Set sharing to",
  detailsDriveSharingAccessBadge: "Anyone with the link",
  detailsDriveSharingRoleBadge: "Viewer",
  detailsSavedLabel: "Saved",
  detailsActionNeededLabel: "Action needed",
  detailsDriveSavedConfirmText: "Google Drive link saved",
  detailsDriveInputPlaceholder: "https://drive.google.com/drive/folders/…",
  detailsPasteButtonText: "Paste",
  detailsSaveLinkButtonText: "Save link",
  detailsUpdateLinkButtonText: "Update link",
  detailsDriveDashboardLaterNote: "You can also add this link later from your application dashboard.",
  detailsDriveGuideTitle: "How to share your documents",
  detailsDriveGuideStep1: "Create one folder in your Google Drive.",
  detailsDriveGuideStep2: "Upload every document listed in step 1 for each traveler, with the traveler's name in the file name.",
  detailsDriveGuideStep3: "Right-click the folder, choose Share, and select Anyone with the link.",
  detailsDriveGuideStep4: "Set the role to Viewer, click Copy link and paste it in step 2.",
  detailsDriveGuideGeneralAccessLabel: "General access",
  detailsDriveGuideRestrictedLabel: "Restricted",
  detailsDriveGuideFooterNote: "Use the link of the folder, not of a single file.",
  detailsFurtherInfoTitle: "Further information",
  detailsMessageLabel: "Message for our team (optional)",
  detailsMessagePlaceholder: "Special requests, travel context, document explanations",
  detailsSaveMessageButtonText: "Save message",
  detailsSavedMessageTitle: "Saved message for our team",
};

const DASHBOARD_SECTIONS = [
  { id: "header", label: "Header & Actions", icon: ArrowLeft },
  { id: "tabs", label: "Status Tabs", icon: ListFilter },
  { id: "banner", label: "Action Banner", icon: AlertTriangle },
  { id: "applications", label: "Toolbar & Empty State", icon: Layers },
  { id: "card", label: "Application Card", icon: CreditCard },
  { id: "details", label: "Application Details", icon: FileText },
];

const DETAILS_SECTIONS = [
  { id: "summary", label: "Back & Summary Card", icon: ArrowLeft, defaultPreview: "review" },
  { id: "visa_banner", label: "Approved Visa Banner", icon: CheckCircle, defaultPreview: "approved_single" },
  { id: "progress", label: "Application Progress", icon: Sparkles, defaultPreview: "review" },
  { id: "travelers", label: "Traveler Details", icon: Users, defaultPreview: "review" },
  { id: "drive", label: "Documents & Drive", icon: Link2, defaultPreview: "review" },
  { id: "further", label: "Further Information", icon: MessageSquare, defaultPreview: "review" },
];

const FIELD_TAB_MAP = {
  // 1. Header & Actions
  backToHomepageText: ["header"],
  signOutButtonText: ["header"],
  heroHeading: ["header"],
  overviewSubtitle: ["header"],
  myProfileButtonText: ["header"],
  newApplicationButtonText: ["header"],
  // 2. Status Tabs
  pendingActionLabel: ["tabs"],
  underReviewLabel: ["tabs"],
  approvedLabel: ["tabs"],
  rejectedFilterLabel: ["tabs"],
  // 3. Action Banner
  urgentNeedActionSingleText: ["banner"],
  urgentNeedActionPluralText: ["banner"],
  urgentMostUrgentPrefix: ["banner"],
  urgentTravelPrefix: ["banner"],
  urgentPayButtonPrefix: ["banner"],
  urgentUploadDocsButtonText: ["banner"],
  allCaughtUpTitle: ["banner"],
  allCaughtUpSubtitle: ["banner"],
  // 4. Toolbar & Empty State
  myApplicationsTitle: ["applications"],
  searchCountryPlaceholder: ["applications"],
  travelDateRangePlaceholder: ["applications"],
  sortTravelDateLabel: ["applications"],
  sortRecentlyAppliedLabel: ["applications"],
  noApplicationsFoundText: ["applications"],
  startNewApplicationButtonText: ["applications"],
  // 5. Application Card
  pendingPaymentChipText: ["card"],
  documentsPendingChipText: ["card"],
  appIdLabel: ["card"],
  appliedLabel: ["card"],
  travelLabel: ["card"],
  documentsUploadedText: ["card"],
  noDocumentsText: ["card"],
  passportUploadedText: ["card"],
  noPassportText: ["card"],
  driveLinkAddedText: ["card"],
  noDriveLinkText: ["card"],
  uploadDocumentsButtonText: ["card"],
  viewButtonText: ["card"],
  travelDatePassedText: ["card"],
  updateTravelDateButtonText: ["card"],
  expiredDateSubtitle: ["card"],
  govFeeLabel: ["card"],
  serviceFeeLabel: ["card"],
  gstLabel: ["card"],
  totalAmountLabel: ["card"],
  stepAppliedLabel: ["card"],
  stepPaymentLabel: ["card"],
  stepDocumentsLabel: ["card"],
  stepReviewLabel: ["card"],
  stepVisaLabel: ["card"],
  // 6. Application Details
  detailsBackToAppsText: ["details", "summary"],
  detailsEyebrowText: ["details", "summary"],
  detailsDestinationLabel: ["details", "summary"],
  detailsVisaTypeLabel: ["details", "summary"],
  detailsAppIdLabel: ["details", "summary"],
  detailsAppliedOnLabel: ["details", "summary"],
  detailsTravelDateLabel: ["details", "summary"],
  detailsReturnDateLabel: ["details", "summary"],
  detailsNotSpecifiedText: ["details", "summary"],
  detailsPaymentStatusLabel: ["details", "summary"],
  detailsPaymentCompletedText: ["details", "summary"],
  detailsTransactionIdLabel: ["details", "summary"],
  detailsPaymentMethodLabel: ["details", "summary"],
  detailsTravellersLabel: ["details", "summary"],
  detailsAmountPaidLabel: ["details", "summary"],
  detailsAmountDueLabel: ["details", "summary"],
  detailsDownloadReceiptText: ["details", "summary"],
  detailsOpenVisaFileText: ["details", "summary"],
  detailsTermsPrefixText: ["details", "summary"],
  detailsTermsLinkText: ["details", "summary"],
  detailsTermsSuffixText: ["details", "summary"],
  detailsProceedToPaymentText: ["details", "summary"],
  detailsVisaBannerEyebrow: ["details", "visa_banner"],
  detailsVisaBannerTitle: ["details", "visa_banner"],
  detailsPreviewButtonText: ["details", "visa_banner"],
  downloadVisaButtonText: ["details", "visa_banner"],
  detailsProgressTitle: ["details", "progress"],
  detailsTravelerTitle: ["details", "travelers"],
  detailsPassportsUploadedSuffix: ["details", "travelers"],
  detailsAddTravelerText: ["details", "travelers"],
  detailsPendingUploadDocText: ["details", "travelers"],
  detailsTravelerSubmittedText: ["details", "travelers"],
  detailsTravelerDocsSubmittedText: ["details", "travelers"],
  detailsTravelerVisaApprovedText: ["details", "travelers"],
  detailsUploadPassportText: ["details", "travelers"],
  detailsReuploadButtonText: ["details", "travelers"],
  detailsRemoveButtonText: ["details", "travelers"],
  detailsUploadDocsPrefix: ["details", "travelers"],
  detailsDocsReadyPrefix: ["details", "travelers"],
  detailsHideDocsPrefix: ["details", "travelers"],
  detailsReplaceButtonText: ["details", "travelers"],
  detailsDriveTitle: ["details", "drive"],
  detailsDriveSubtitle: ["details", "drive"],
  detailsDriveSubtitlePrefix: ["details", "drive"],
  detailsChecklistTitle: ["details", "drive"],
  detailsChecklistSubtitle: ["details", "drive"],
  detailsDriveAlertHighlight: ["details", "drive"],
  detailsDriveAlertBody: ["details", "drive"],
  detailsDriveAlertBold: ["details", "drive"],
  detailsDriveGoToStep2Text: ["details", "drive"],
  detailsDriveLinkSavedChip: ["details", "drive"],
  detailsDriveLinkNeededChip: ["details", "drive"],
  detailsDriveStep1Title: ["details", "drive"],
  detailsDriveStep1Subtitle: ["details", "drive"],
  detailsDriveSameFolderNote: ["details", "drive"],
  detailsDriveTipText: ["details", "drive"],
  detailsDriveStep2Title: ["details", "drive"],
  detailsDriveStep2Subtitle: ["details", "drive"],
  detailsDriveSetSharingLabel: ["details", "drive"],
  detailsDriveSharingAccessBadge: ["details", "drive"],
  detailsDriveSharingRoleBadge: ["details", "drive"],
  detailsSavedLabel: ["details", "drive"],
  detailsActionNeededLabel: ["details", "drive"],
  detailsDriveSavedConfirmText: ["details", "drive"],
  detailsDriveInputPlaceholder: ["details", "drive"],
  detailsPasteButtonText: ["details", "drive"],
  detailsSaveLinkButtonText: ["details", "drive"],
  detailsUpdateLinkButtonText: ["details", "drive"],
  detailsDriveDashboardLaterNote: ["details", "drive"],
  detailsDriveGuideTitle: ["details", "drive"],
  detailsDriveGuideStep1: ["details", "drive"],
  detailsDriveGuideStep2: ["details", "drive"],
  detailsDriveGuideStep3: ["details", "drive"],
  detailsDriveGuideStep4: ["details", "drive"],
  detailsDriveGuideGeneralAccessLabel: ["details", "drive"],
  detailsDriveGuideRestrictedLabel: ["details", "drive"],
  detailsDriveGuideFooterNote: ["details", "drive"],
  detailsFurtherInfoTitle: ["details", "further"],
  detailsMessageLabel: ["details", "further"],
  detailsMessagePlaceholder: ["details", "further"],
  detailsSaveMessageButtonText: ["details", "further"],
  detailsSavedMessageTitle: ["details", "further"],
};

const FieldEditorContext = createContext({
  highlightedKey: "",
});

const PreviewClick = ({ field, override, onJump, className = "", style, children }) => (
  <span
    role="button"
    tabIndex={0}
    title="Click to jump & edit this text"
    onClick={(e) => {
      e.stopPropagation();
      onJump?.(field, override);
    }}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        onJump?.(field, override);
      }
    }}
    style={style}
    className={`cursor-pointer rounded-[3px] transition-all hover:outline hover:outline-1 hover:outline-dashed hover:outline-current ${className}`}
  >
    {children}
  </span>
);

const FieldInput = ({ fieldKey, label, helper, value, onChange, placeholder, className = "" }) => {
  const { highlightedKey } = useContext(FieldEditorContext);
  const isHighlighted = Boolean(fieldKey && highlightedKey === fieldKey);
  return (
    <div className={className}>
      <label
        htmlFor={fieldKey ? `copy-field-${fieldKey}` : undefined}
        className="block text-xs font-semibold text-text-secondary mb-1.5"
      >
        {label}
      </label>
      <Input
        id={fieldKey ? `copy-field-${fieldKey}` : undefined}
        data-copy-field={fieldKey || undefined}
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder}
        className={
          isHighlighted
            ? "border-cyan ring-2 ring-cyan/50 shadow-[0_0_0_4px_rgba(0,212,255,0.18)]"
            : ""
        }
      />
      {helper ? <p className="mt-1 text-[11px] text-text-muted">{helper}</p> : null}
    </div>
  );
};

export default function UserDashboardEditor({ showToast }) {
  const [formData, setFormData] = useState(DEFAULT_DASHBOARD_COPY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState("header");
  const [activeDetailsSubTab, setActiveDetailsSubTab] = useState("summary");

  // Interactive preview controls
  const [previewBannerMode, setPreviewBannerMode] = useState("urgent"); // urgent | clear
  const [previewCardMode, setPreviewCardMode] = useState("expired_unpaid"); // expired_unpaid | review | empty
  const [previewDetailsMode, setPreviewDetailsMode] = useState("review"); // review | unpaid | approved_single | approved_multi
  const [showFeeBreakdown, setShowFeeBreakdown] = useState(false);
  const [highlightedFieldKey, setHighlightedFieldKey] = useState("");
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const jumpToField = (fieldKey, overrideTuple) => {
    const mapped = overrideTuple || FIELD_TAB_MAP[fieldKey];
    if (mapped) {
      const [targetTab, targetDetailsSub] = mapped;
      setActiveSubTab(targetTab);
      if (targetTab === "details" && targetDetailsSub) {
        setActiveDetailsSubTab(targetDetailsSub);
      }
    }
    setHighlightedFieldKey(fieldKey);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedFieldKey("");
    }, 2200);

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.querySelector(`[data-copy-field="${fieldKey}"]`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
          try {
            const len = String(el.value || "").length;
            el.setSelectionRange(len, len);
          } catch {}
        }
      }, 65);
    });
  };

  const handleSelectDetailsSubTab = (sec) => {
    setActiveDetailsSubTab(sec.id);
    if (sec.id === "visa_banner") {
      setPreviewDetailsMode("approved_single");
    }
  };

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
    if (window.confirm("Reset all dashboard page texts back to system defaults?")) {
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
        if (res.data.settings?.userDashboardPageCopy) {
          setFormData({
            ...DEFAULT_DASHBOARD_COPY,
            ...res.data.settings.userDashboardPageCopy,
          });
        }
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
    <FieldEditorContext.Provider value={{ highlightedKey: highlightedFieldKey }}>
    <div className="space-y-5">
      {/* ── Top Header Card ── */}
      <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan/10 text-cyan">
              <LayoutDashboard size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-text-primary">
                  User Dashboard Page Settings
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-cyan">
                  <Sparkles size={11} /> Live Client Sync
                </span>
              </div>
              <p className="mt-1 text-xs text-text-muted max-w-2xl">
                Sections match the exact top-to-bottom order of the live User Dashboard page. Edit any text on the left and inspect it live in the frontend preview on the right.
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
            >
              Save Dashboard Copy
            </Button>
          </div>
        </div>
      </Card>

      {/* ── Ordered Tab Bar matching Login/Signup Settings Style ── */}
      <div className="rounded-2xl border border-border bg-surface p-2">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Dashboard settings sections"
        >
          {DASHBOARD_SECTIONS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "border-cyan bg-cyan text-white shadow-sm"
                    : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                }`}
              >
                <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Two-Column Workspace: Left Controls | Right Live Frontend Preview ── */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_440px] gap-5 items-start">
        {/* LEFT COLUMN: Active Section Controls (Independent Scroll) */}
        <div className="min-w-0 space-y-5 xl:max-h-[calc(100vh-120px)] xl:overflow-y-auto xl:pr-2">
          {/* 1. Header & Actions */}
          {activeSubTab === "header" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <ArrowLeft size={16} className="text-cyan" />
                  1. Top Header & Action Buttons
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  Exact texts shown at the top of the User Dashboard: return link, hero heading, subtitle, action buttons, and floating sign-out button.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldInput
                  fieldKey="backToHomepageText"
                  label="Back Link Text"
                  value={formData.backToHomepageText}
                  onChange={(e) => handleChange("backToHomepageText", e.target.value)}
                  placeholder="Back to Homepage"
                />
                <FieldInput
                  fieldKey="signOutButtonText"
                  label="Floating Sign Out Button"
                  value={formData.signOutButtonText}
                  onChange={(e) => handleChange("signOutButtonText", e.target.value)}
                  placeholder="Sign Out"
                />
                <FieldInput
                  fieldKey="heroHeading"
                  label="Hero Heading"
                  value={formData.heroHeading}
                  onChange={(e) => handleChange("heroHeading", e.target.value)}
                  placeholder="Your visa applications"
                />
                <FieldInput
                  fieldKey="overviewSubtitle"
                  label="Hero Subtitle"
                  value={formData.overviewSubtitle}
                  onChange={(e) => handleChange("overviewSubtitle", e.target.value)}
                  placeholder="Here's an overview of your visa applications."
                />
                <FieldInput
                  fieldKey="myProfileButtonText"
                  label="Profile Button Text"
                  value={formData.myProfileButtonText}
                  onChange={(e) => handleChange("myProfileButtonText", e.target.value)}
                  placeholder="My Profile"
                />
                <FieldInput
                  fieldKey="newApplicationButtonText"
                  label="New Application Button Text"
                  value={formData.newApplicationButtonText}
                  onChange={(e) => handleChange("newApplicationButtonText", e.target.value)}
                  placeholder="New Application"
                />
              </div>
            </Card>
          )}

          {/* 2. Segmented Status Tabs */}
          {activeSubTab === "tabs" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <ListFilter size={16} className="text-cyan" />
                  2. Status Filter Pill Bar
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  The 4 status tabs shown centered below the header. Under Review, Approved, and Rejected also power the status badges inside application cards.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldInput
                  fieldKey="pendingActionLabel"
                  label="Tab 1 — Pending Action"
                  value={formData.pendingActionLabel}
                  onChange={(e) => handleChange("pendingActionLabel", e.target.value)}
                  placeholder="Pending Action"
                />
                <FieldInput
                  fieldKey="underReviewLabel"
                  label="Tab 2 — Under Review (also Card Badge)"
                  value={formData.underReviewLabel}
                  onChange={(e) => handleChange("underReviewLabel", e.target.value)}
                  placeholder="Under Review"
                />
                <FieldInput
                  fieldKey="approvedLabel"
                  label="Tab 3 — Approved (also Card Badge)"
                  value={formData.approvedLabel}
                  onChange={(e) => handleChange("approvedLabel", e.target.value)}
                  placeholder="Approved"
                />
                <FieldInput
                  fieldKey="rejectedFilterLabel"
                  label="Tab 4 — Rejected (also Card Badge)"
                  value={formData.rejectedFilterLabel}
                  onChange={(e) => handleChange("rejectedFilterLabel", e.target.value)}
                  placeholder="Rejected"
                />
              </div>
            </Card>
          )}

          {/* 3. Action Banner */}
          {activeSubTab === "banner" && (
            <div className="space-y-4">
              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="border-b border-border pb-4">
                  <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                    <AlertTriangle size={16} className="text-cyan" />
                    3. Urgent Action Banner (When Pending Actions Exist)
                  </h3>
                  <p className="text-xs text-text-muted mt-1">
                    Displayed in amber whenever the user has pending payments or missing documents.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="urgentNeedActionSingleText"
                    label="Singular Count Suffix (1)"
                    helper='Shown after number, e.g. "1 application needs your action".'
                    value={formData.urgentNeedActionSingleText}
                    onChange={(e) => handleChange("urgentNeedActionSingleText", e.target.value)}
                    placeholder="application needs your action"
                  />
                  <FieldInput
                    fieldKey="urgentNeedActionPluralText"
                    label="Plural Count Suffix (2+)"
                    helper='Shown after number, e.g. "3 applications need your action".'
                    value={formData.urgentNeedActionPluralText}
                    onChange={(e) => handleChange("urgentNeedActionPluralText", e.target.value)}
                    placeholder="applications need your action"
                  />
                  <FieldInput
                    fieldKey="urgentMostUrgentPrefix"
                    label="Urgent Country Prefix"
                    helper='Prefix before country name, e.g. "Most urgent: Algeria".'
                    value={formData.urgentMostUrgentPrefix}
                    onChange={(e) => handleChange("urgentMostUrgentPrefix", e.target.value)}
                    placeholder="Most urgent:"
                  />
                  <FieldInput
                    fieldKey="urgentTravelPrefix"
                    label="Travel Date Word Prefix"
                    helper='Appears before travel date, e.g. "travel 8th Dec 2026".'
                    value={formData.urgentTravelPrefix}
                    onChange={(e) => handleChange("urgentTravelPrefix", e.target.value)}
                    placeholder="travel"
                  />
                  <FieldInput
                    fieldKey="urgentPayButtonPrefix"
                    label="Pay Button Prefix"
                    helper='Also used before amount on card Pay button (e.g. "Pay ₹136").'
                    value={formData.urgentPayButtonPrefix}
                    onChange={(e) => handleChange("urgentPayButtonPrefix", e.target.value)}
                    placeholder="Pay"
                  />
                  <FieldInput
                    fieldKey="urgentUploadDocsButtonText"
                    label="Upload Docs Banner Button"
                    helper="Shown when most urgent item is already paid."
                    value={formData.urgentUploadDocsButtonText}
                    onChange={(e) => handleChange("urgentUploadDocsButtonText", e.target.value)}
                    placeholder="Upload docs"
                  />
                </div>
              </Card>

              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="border-b border-border pb-4">
                  <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                    <CheckCircle size={16} className="text-cyan" />
                    All Caught Up State (When Nothing Is Pending)
                  </h3>
                  <p className="text-xs text-text-muted mt-1">
                    Displayed in green when there are zero pending payments or missing documents. Toggle &quot;Caught Up&quot; in the preview to inspect.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="allCaughtUpTitle"
                    label="All Caught Up Title"
                    value={formData.allCaughtUpTitle}
                    onChange={(e) => handleChange("allCaughtUpTitle", e.target.value)}
                    placeholder="You are all caught up"
                  />
                  <FieldInput
                    fieldKey="allCaughtUpSubtitle"
                    label="All Caught Up Subtitle"
                    value={formData.allCaughtUpSubtitle}
                    onChange={(e) => handleChange("allCaughtUpSubtitle", e.target.value)}
                    placeholder="No pending payments or missing documents right now."
                  />
                </div>
              </Card>
            </div>
          )}

          {/* 4. Toolbar & Empty State */}
          {activeSubTab === "applications" && (
            <div className="space-y-4">
              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="border-b border-border pb-4">
                  <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                    <Layers size={16} className="text-cyan" />
                    4. My Applications Header & Toolbar
                  </h3>
                  <p className="text-xs text-text-muted mt-1">
                    Section heading on the left and the Search, Travel Date Range, and Sort controls on the right.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="myApplicationsTitle"
                    className="sm:col-span-2"
                    label="Section Heading"
                    value={formData.myApplicationsTitle}
                    onChange={(e) => handleChange("myApplicationsTitle", e.target.value)}
                    placeholder="My Applications"
                  />
                  <FieldInput
                    fieldKey="searchCountryPlaceholder"
                    label="Search Input Placeholder"
                    value={formData.searchCountryPlaceholder}
                    onChange={(e) => handleChange("searchCountryPlaceholder", e.target.value)}
                    placeholder="Search country..."
                  />
                  <FieldInput
                    fieldKey="travelDateRangePlaceholder"
                    label="Travel Date Range Placeholder"
                    value={formData.travelDateRangePlaceholder}
                    onChange={(e) => handleChange("travelDateRangePlaceholder", e.target.value)}
                    placeholder="Travel date range"
                  />
                  <FieldInput
                    fieldKey="sortTravelDateLabel"
                    label="Sort Option 1 — Travel Date"
                    value={formData.sortTravelDateLabel}
                    onChange={(e) => handleChange("sortTravelDateLabel", e.target.value)}
                    placeholder="Travel date"
                  />
                  <FieldInput
                    fieldKey="sortRecentlyAppliedLabel"
                    label="Sort Option 2 — Recently Applied"
                    value={formData.sortRecentlyAppliedLabel}
                    onChange={(e) => handleChange("sortRecentlyAppliedLabel", e.target.value)}
                    placeholder="Recently applied"
                  />
                </div>
              </Card>

              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="border-b border-border pb-4">
                  <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                    <Globe size={16} className="text-cyan" />
                    Empty State (No Matching Applications)
                  </h3>
                  <p className="text-xs text-text-muted mt-1">
                    Shown when the user has 0 applications or no results match their search/filter. Toggle &quot;Empty&quot; card view in preview to check.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="noApplicationsFoundText"
                    label="Empty State Message"
                    value={formData.noApplicationsFoundText}
                    onChange={(e) => handleChange("noApplicationsFoundText", e.target.value)}
                    placeholder="No applications found."
                  />
                  <FieldInput
                    fieldKey="startNewApplicationButtonText"
                    label="Empty State CTA Button"
                    value={formData.startNewApplicationButtonText}
                    onChange={(e) => handleChange("startNewApplicationButtonText", e.target.value)}
                    placeholder="Start New Application"
                  />
                </div>
              </Card>
            </div>
          )}

          {/* 5. Application Card & Stepper */}
          {activeSubTab === "card" && (
            <div className="space-y-4">
              {/* Row A: Left Badges & Middle Metadata */}
              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-cyan/15 text-[11px] font-bold text-cyan">
                    A
                  </span>
                  <h3 className="text-sm font-bold text-text-primary">
                    Pending Chips, Metadata Labels & Document Indicators
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="pendingPaymentChipText"
                    label="Pending Chip — Unpaid"
                    value={formData.pendingPaymentChipText}
                    onChange={(e) => handleChange("pendingPaymentChipText", e.target.value)}
                    placeholder="Pending payment"
                  />
                  <FieldInput
                    fieldKey="documentsPendingChipText"
                    label="Pending Chip — Paid, Missing Docs"
                    value={formData.documentsPendingChipText}
                    onChange={(e) => handleChange("documentsPendingChipText", e.target.value)}
                    placeholder="Documents pending"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2 border-t border-border/60">
                  <FieldInput
                    fieldKey="appIdLabel"
                    label="App ID Prefix"
                    value={formData.appIdLabel}
                    onChange={(e) => handleChange("appIdLabel", e.target.value)}
                    placeholder="App ID:"
                  />
                  <FieldInput
                    fieldKey="appliedLabel"
                    label="Applied Date Prefix"
                    value={formData.appliedLabel}
                    onChange={(e) => handleChange("appliedLabel", e.target.value)}
                    placeholder="Applied:"
                  />
                  <FieldInput
                    fieldKey="travelLabel"
                    label="Travel Date Prefix"
                    value={formData.travelLabel}
                    onChange={(e) => handleChange("travelLabel", e.target.value)}
                    placeholder="Travel:"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-border/60">
                  <FieldInput
                    fieldKey="documentsUploadedText"
                    label="Documents Uploaded Status"
                    value={formData.documentsUploadedText}
                    onChange={(e) => handleChange("documentsUploadedText", e.target.value)}
                    placeholder="Documents uploaded"
                  />
                  <FieldInput
                    fieldKey="noDocumentsText"
                    label="No Documents Status"
                    value={formData.noDocumentsText}
                    onChange={(e) => handleChange("noDocumentsText", e.target.value)}
                    placeholder="No documents"
                  />
                  <FieldInput
                    fieldKey="passportUploadedText"
                    label="Passport Uploaded Status"
                    value={formData.passportUploadedText}
                    onChange={(e) => handleChange("passportUploadedText", e.target.value)}
                    placeholder="Passport uploaded"
                  />
                  <FieldInput
                    fieldKey="noPassportText"
                    label="No Passport Status"
                    value={formData.noPassportText}
                    onChange={(e) => handleChange("noPassportText", e.target.value)}
                    placeholder="No passport"
                  />
                  <FieldInput
                    fieldKey="driveLinkAddedText"
                    label="Drive Link Added Status"
                    value={formData.driveLinkAddedText}
                    onChange={(e) => handleChange("driveLinkAddedText", e.target.value)}
                    placeholder="Drive link added"
                  />
                  <FieldInput
                    fieldKey="noDriveLinkText"
                    label="No Drive Link Status"
                    value={formData.noDriveLinkText}
                    onChange={(e) => handleChange("noDriveLinkText", e.target.value)}
                    placeholder="No drive link"
                  />
                </div>
              </Card>

              {/* Row B: Buttons, Fee Breakdown Tooltip & Expired Travel Banner */}
              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-cyan/15 text-[11px] font-bold text-cyan">
                    B
                  </span>
                  <h3 className="text-sm font-bold text-text-primary">
                    Card Action Buttons, Fee Tooltip & Expired Travel Notice
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="uploadDocumentsButtonText"
                    label="Upload Documents Button"
                    value={formData.uploadDocumentsButtonText}
                    onChange={(e) => handleChange("uploadDocumentsButtonText", e.target.value)}
                    placeholder="Upload documents"
                  />
                  <FieldInput
                    fieldKey="viewButtonText"
                    label="View Application Button"
                    value={formData.viewButtonText}
                    onChange={(e) => handleChange("viewButtonText", e.target.value)}
                    placeholder="View"
                  />
                  <FieldInput
                    fieldKey="travelDatePassedText"
                    label="Expired Travel Pill & Title"
                    value={formData.travelDatePassedText}
                    onChange={(e) => handleChange("travelDatePassedText", e.target.value)}
                    placeholder="Travel date passed"
                  />
                  <FieldInput
                    fieldKey="updateTravelDateButtonText"
                    label="Update Travel Date Button"
                    value={formData.updateTravelDateButtonText}
                    onChange={(e) => handleChange("updateTravelDateButtonText", e.target.value)}
                    placeholder="Update travel date"
                  />
                  <FieldInput
                    fieldKey="expiredDateSubtitle"
                    className="sm:col-span-2"
                    label="Expired Travel Date Subtitle"
                    value={formData.expiredDateSubtitle}
                    onChange={(e) => handleChange("expiredDateSubtitle", e.target.value)}
                    placeholder="Update your travel date before completing payment."
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-border/60">
                  <FieldInput
                    fieldKey="govFeeLabel"
                    label="Fee Tooltip — Government Fee"
                    value={formData.govFeeLabel}
                    onChange={(e) => handleChange("govFeeLabel", e.target.value)}
                    placeholder="Government Fee"
                  />
                  <FieldInput
                    fieldKey="serviceFeeLabel"
                    label="Fee Tooltip — Service Fee"
                    value={formData.serviceFeeLabel}
                    onChange={(e) => handleChange("serviceFeeLabel", e.target.value)}
                    placeholder="Our Service Fee"
                  />
                  <FieldInput
                    fieldKey="gstLabel"
                    label="Fee Tooltip — GST"
                    value={formData.gstLabel}
                    onChange={(e) => handleChange("gstLabel", e.target.value)}
                    placeholder="GST"
                  />
                  <FieldInput
                    fieldKey="totalAmountLabel"
                    label="Fee Tooltip — Total Amount"
                    value={formData.totalAmountLabel}
                    onChange={(e) => handleChange("totalAmountLabel", e.target.value)}
                    placeholder="Total Amount"
                  />
                </div>
              </Card>

              {/* Row C: 5-Step Progress Stepper */}
              <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-cyan/15 text-[11px] font-bold text-cyan">
                    C
                  </span>
                  <h3 className="text-sm font-bold text-text-primary">
                    5-Step Bottom Progress Stepper
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <FieldInput
                    fieldKey="stepAppliedLabel"
                    label="Step 1"
                    value={formData.stepAppliedLabel}
                    onChange={(e) => handleChange("stepAppliedLabel", e.target.value)}
                    placeholder="Applied"
                  />
                  <FieldInput
                    fieldKey="stepPaymentLabel"
                    label="Step 2"
                    value={formData.stepPaymentLabel}
                    onChange={(e) => handleChange("stepPaymentLabel", e.target.value)}
                    placeholder="Payment"
                  />
                  <FieldInput
                    fieldKey="stepDocumentsLabel"
                    label="Step 3"
                    value={formData.stepDocumentsLabel}
                    onChange={(e) => handleChange("stepDocumentsLabel", e.target.value)}
                    placeholder="Documents"
                  />
                  <FieldInput
                    fieldKey="stepReviewLabel"
                    label="Step 4"
                    value={formData.stepReviewLabel}
                    onChange={(e) => handleChange("stepReviewLabel", e.target.value)}
                    placeholder="Review"
                  />
                  <FieldInput
                    fieldKey="stepVisaLabel"
                    label="Step 5"
                    value={formData.stepVisaLabel}
                    onChange={(e) => handleChange("stepVisaLabel", e.target.value)}
                    placeholder="Visa"
                  />
                </div>
              </Card>
            </div>
          )}

          {/* 6. Application Details Page (Ordered 1:1 with Frontend Sections) */}
          {activeSubTab === "details" && (
            <div className="space-y-4">
              {/* Section Switcher Bar — Ordered Left -> Right, Top -> Bottom */}
              <div className="rounded-2xl border border-border bg-surface p-2">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Application details sections">
                  {DETAILS_SECTIONS.map((sec, idx) => {
                    const SecIcon = sec.icon;
                    const isSecActive = activeDetailsSubTab === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        role="tab"
                        aria-selected={isSecActive}
                        onClick={() => handleSelectDetailsSubTab(sec)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isSecActive
                            ? "border-cyan bg-cyan text-white shadow-sm"
                            : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                        }`}
                      >
                        <SecIcon size={14} className={isSecActive ? "text-white" : "text-text-muted"} />
                        <span>{idx + 1}. {sec.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1. Back Button & Left Green Summary Sidebar Card */}
              {activeDetailsSubTab === "summary" && (
                <div className="space-y-4">
                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                        <ArrowLeft size={15} className="text-cyan" />
                        Top Back Link, Card Header &amp; Status Badges
                      </h3>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Top navigation button, green card eyebrow, and the status pill badges displayed below the country title.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsBackToAppsText"
                        label="Back Link Button"
                        value={formData.detailsBackToAppsText}
                        onChange={(e) => handleChange("detailsBackToAppsText", e.target.value)}
                        placeholder="Back to applications"
                      />
                      <FieldInput
                        fieldKey="detailsEyebrowText"
                        label="Green Card Eyebrow"
                        value={formData.detailsEyebrowText}
                        onChange={(e) => handleChange("detailsEyebrowText", e.target.value)}
                        placeholder="Application Details"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 pt-2 border-t border-border/60">
                      <FieldInput
                        fieldKey="pendingPaymentChipText"
                        label="Pending Payment Badge"
                        value={formData.pendingPaymentChipText}
                        onChange={(e) => handleChange("pendingPaymentChipText", e.target.value)}
                        placeholder="Pending payment"
                      />
                      <FieldInput
                        fieldKey="underReviewLabel"
                        label="Under Review Badge"
                        value={formData.underReviewLabel}
                        onChange={(e) => handleChange("underReviewLabel", e.target.value)}
                        placeholder="Under Review"
                      />
                      <FieldInput
                        fieldKey="approvedLabel"
                        label="Approved Badge"
                        value={formData.approvedLabel}
                        onChange={(e) => handleChange("approvedLabel", e.target.value)}
                        placeholder="Approved"
                      />
                      <FieldInput
                        fieldKey="rejectedFilterLabel"
                        label="Rejected Badge"
                        value={formData.rejectedFilterLabel}
                        onChange={(e) => handleChange("rejectedFilterLabel", e.target.value)}
                        placeholder="Rejected"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Summary Info Rows (Exact Top-to-Bottom Frontend Order)
                      </h3>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Each field corresponds top-to-bottom to the rows inside the left green summary card.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsDestinationLabel"
                        label="1. Destination Label"
                        value={formData.detailsDestinationLabel}
                        onChange={(e) => handleChange("detailsDestinationLabel", e.target.value)}
                        placeholder="Destination"
                      />
                      <FieldInput
                        fieldKey="detailsVisaTypeLabel"
                        label="2. Visa Type Label"
                        value={formData.detailsVisaTypeLabel}
                        onChange={(e) => handleChange("detailsVisaTypeLabel", e.target.value)}
                        placeholder="Visa Type"
                      />
                      <FieldInput
                        fieldKey="detailsAppIdLabel"
                        label="3. Application ID Label"
                        value={formData.detailsAppIdLabel}
                        onChange={(e) => handleChange("detailsAppIdLabel", e.target.value)}
                        placeholder="Application ID"
                      />
                      <FieldInput
                        fieldKey="detailsAppliedOnLabel"
                        label="4. Applied On Label"
                        value={formData.detailsAppliedOnLabel}
                        onChange={(e) => handleChange("detailsAppliedOnLabel", e.target.value)}
                        placeholder="Applied On"
                      />
                      <FieldInput
                        fieldKey="detailsTravelDateLabel"
                        label="5. Travel Date Label"
                        value={formData.detailsTravelDateLabel}
                        onChange={(e) => handleChange("detailsTravelDateLabel", e.target.value)}
                        placeholder="Travel Date"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <FieldInput
                          fieldKey="detailsReturnDateLabel"
                          label="6. Return Date Label"
                          value={formData.detailsReturnDateLabel}
                          onChange={(e) => handleChange("detailsReturnDateLabel", e.target.value)}
                          placeholder="Return Date"
                        />
                        <FieldInput
                          fieldKey="detailsNotSpecifiedText"
                          label="Empty Fallback"
                          value={formData.detailsNotSpecifiedText}
                          onChange={(e) => handleChange("detailsNotSpecifiedText", e.target.value)}
                          placeholder="Not specified"
                        />
                      </div>
                      <FieldInput
                        fieldKey="detailsPaymentStatusLabel"
                        label="7. Payment Status Label (Paid)"
                        value={formData.detailsPaymentStatusLabel}
                        onChange={(e) => handleChange("detailsPaymentStatusLabel", e.target.value)}
                        placeholder="Payment Status"
                      />
                      <FieldInput
                        fieldKey="detailsPaymentCompletedText"
                        label="Paid Value Text"
                        value={formData.detailsPaymentCompletedText}
                        onChange={(e) => handleChange("detailsPaymentCompletedText", e.target.value)}
                        placeholder="Completed"
                      />
                      <FieldInput
                        fieldKey="detailsTransactionIdLabel"
                        label="8. Transaction ID Label (Paid)"
                        value={formData.detailsTransactionIdLabel}
                        onChange={(e) => handleChange("detailsTransactionIdLabel", e.target.value)}
                        placeholder="Transaction ID"
                      />
                      <FieldInput
                        fieldKey="detailsPaymentMethodLabel"
                        label="9. Payment Method Label (Paid)"
                        value={formData.detailsPaymentMethodLabel}
                        onChange={(e) => handleChange("detailsPaymentMethodLabel", e.target.value)}
                        placeholder="Payment Method"
                      />
                      <FieldInput
                        fieldKey="detailsTravellersLabel"
                        label="10. Travellers Label"
                        value={formData.detailsTravellersLabel}
                        onChange={(e) => handleChange("detailsTravellersLabel", e.target.value)}
                        placeholder="Travellers"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Bottom Amount, Fee Tooltip, Receipt &amp; Payment Consent
                      </h3>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Amount labels, fee breakdown hover tooltip, receipt/visa action buttons, and payment terms.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsAmountPaidLabel"
                        label="Amount Label (When Paid)"
                        value={formData.detailsAmountPaidLabel}
                        onChange={(e) => handleChange("detailsAmountPaidLabel", e.target.value)}
                        placeholder="Amount paid"
                      />
                      <FieldInput
                        fieldKey="detailsDownloadReceiptText"
                        label="Download Receipt Button (Paid)"
                        value={formData.detailsDownloadReceiptText}
                        onChange={(e) => handleChange("detailsDownloadReceiptText", e.target.value)}
                        placeholder="Download receipt"
                      />
                      <FieldInput
                        fieldKey="detailsOpenVisaFileText"
                        label="Open Visa File Button (When Sent)"
                        value={formData.detailsOpenVisaFileText}
                        onChange={(e) => handleChange("detailsOpenVisaFileText", e.target.value)}
                        placeholder="Open Visa File"
                      />
                      <FieldInput
                        fieldKey="detailsAmountDueLabel"
                        label="Amount Label (When Unpaid)"
                        value={formData.detailsAmountDueLabel}
                        onChange={(e) => handleChange("detailsAmountDueLabel", e.target.value)}
                        placeholder="Amount due"
                      />
                      <FieldInput
                        fieldKey="detailsTermsPrefixText"
                        label="Terms Text (Before Link)"
                        value={formData.detailsTermsPrefixText}
                        onChange={(e) => handleChange("detailsTermsPrefixText", e.target.value)}
                        placeholder="I agree to the"
                      />
                      <FieldInput
                        fieldKey="detailsTermsLinkText"
                        label="Terms Checkbox Link Text"
                        value={formData.detailsTermsLinkText}
                        onChange={(e) => handleChange("detailsTermsLinkText", e.target.value)}
                        placeholder="Terms & Conditions"
                      />
                      <FieldInput
                        fieldKey="detailsTermsSuffixText"
                        className="sm:col-span-2"
                        label="Terms Text (After Link)"
                        value={formData.detailsTermsSuffixText}
                        onChange={(e) => handleChange("detailsTermsSuffixText", e.target.value)}
                        placeholder="and understand that the amount above covers service charges only."
                      />
                      <FieldInput
                        fieldKey="detailsProceedToPaymentText"
                        className="sm:col-span-2"
                        label="Proceed to Payment Button (Unpaid)"
                        value={formData.detailsProceedToPaymentText}
                        onChange={(e) => handleChange("detailsProceedToPaymentText", e.target.value)}
                        placeholder="Proceed to Payment"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 pt-3 border-t border-border/60">
                      <FieldInput
                        fieldKey="govFeeLabel"
                        label="Fee — Government Fee"
                        value={formData.govFeeLabel}
                        onChange={(e) => handleChange("govFeeLabel", e.target.value)}
                        placeholder="Government Fee"
                      />
                      <FieldInput
                        fieldKey="serviceFeeLabel"
                        label="Fee — Service Fee"
                        value={formData.serviceFeeLabel}
                        onChange={(e) => handleChange("serviceFeeLabel", e.target.value)}
                        placeholder="Our Service Fee"
                      />
                      <FieldInput
                        fieldKey="gstLabel"
                        label="Fee — GST"
                        value={formData.gstLabel}
                        onChange={(e) => handleChange("gstLabel", e.target.value)}
                        placeholder="GST"
                      />
                      <FieldInput
                        fieldKey="totalAmountLabel"
                        label="Fee — Total Amount"
                        value={formData.totalAmountLabel}
                        onChange={(e) => handleChange("totalAmountLabel", e.target.value)}
                        placeholder="Total Amount"
                      />
                    </div>
                  </Card>
                </div>
              )}

              {/* 2. Approved Visa Banner & Expired Travel Date Banner */}
              {activeDetailsSubTab === "visa_banner" && (
                <div className="space-y-4">
                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                        <CheckCircle size={15} className="text-cyan" />
                        2. Approved Visa Banner (Top Right — Single Traveler)
                      </h3>
                      <p className="text-xs text-text-muted mt-1">
                        Shown cleanly at the top when a single traveler&apos;s visa is approved.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsVisaBannerEyebrow"
                        label="Banner Eyebrow"
                        value={formData.detailsVisaBannerEyebrow}
                        onChange={(e) => handleChange("detailsVisaBannerEyebrow", e.target.value)}
                        placeholder="Visa Approved & Received"
                      />
                      <FieldInput
                        fieldKey="detailsVisaBannerTitle"
                        label="Banner Main Title"
                        value={formData.detailsVisaBannerTitle}
                        onChange={(e) => handleChange("detailsVisaBannerTitle", e.target.value)}
                        placeholder="Your approved visa is ready"
                      />
                      <FieldInput
                        fieldKey="detailsPreviewButtonText"
                        label="Preview Button"
                        value={formData.detailsPreviewButtonText}
                        onChange={(e) => handleChange("detailsPreviewButtonText", e.target.value)}
                        placeholder="Preview"
                      />
                      <FieldInput
                        fieldKey="downloadVisaButtonText"
                        label="Download Visa Button"
                        value={formData.downloadVisaButtonText}
                        onChange={(e) => handleChange("downloadVisaButtonText", e.target.value)}
                        placeholder="Download visa"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                        <AlertTriangle size={15} className="text-cyan" />
                        Expired Travel Date Banner (When Unpaid &amp; Date Passed)
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="travelDatePassedText"
                        label="Expired Travel Title"
                        value={formData.travelDatePassedText}
                        onChange={(e) => handleChange("travelDatePassedText", e.target.value)}
                        placeholder="Travel date passed"
                      />
                      <FieldInput
                        fieldKey="updateTravelDateButtonText"
                        label="Update Travel Date Button"
                        value={formData.updateTravelDateButtonText}
                        onChange={(e) => handleChange("updateTravelDateButtonText", e.target.value)}
                        placeholder="Update travel date"
                      />
                      <FieldInput
                        fieldKey="expiredDateSubtitle"
                        className="sm:col-span-2"
                        label="Expired Travel Subtitle"
                        value={formData.expiredDateSubtitle}
                        onChange={(e) => handleChange("expiredDateSubtitle", e.target.value)}
                        placeholder="Update your travel date before completing payment."
                      />
                    </div>
                  </Card>
                </div>
              )}

              {/* 3. Application Progress */}
              {activeDetailsSubTab === "progress" && (
                <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                  <div className="border-b border-border pb-3">
                    <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                      <Sparkles size={15} className="text-cyan" />
                      3. Application Progress Card
                    </h3>
                  </div>

                  <FieldInput
                    fieldKey="detailsProgressTitle"
                    label="Progress Card Heading"
                    value={formData.detailsProgressTitle}
                    onChange={(e) => handleChange("detailsProgressTitle", e.target.value)}
                    placeholder="Application progress"
                  />

                  <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
                    <span className="text-xs font-semibold text-text-secondary block">
                      5-Step Progress Labels
                    </span>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <FieldInput
                        fieldKey="stepAppliedLabel"
                        label="Step 1"
                        value={formData.stepAppliedLabel}
                        onChange={(e) => handleChange("stepAppliedLabel", e.target.value)}
                        placeholder="Applied"
                      />
                      <FieldInput
                        fieldKey="stepPaymentLabel"
                        label="Step 2"
                        value={formData.stepPaymentLabel}
                        onChange={(e) => handleChange("stepPaymentLabel", e.target.value)}
                        placeholder="Payment"
                      />
                      <FieldInput
                        fieldKey="stepDocumentsLabel"
                        label="Step 3"
                        value={formData.stepDocumentsLabel}
                        onChange={(e) => handleChange("stepDocumentsLabel", e.target.value)}
                        placeholder="Documents"
                      />
                      <FieldInput
                        fieldKey="stepReviewLabel"
                        label="Step 4"
                        value={formData.stepReviewLabel}
                        onChange={(e) => handleChange("stepReviewLabel", e.target.value)}
                        placeholder="Review"
                      />
                      <FieldInput
                        fieldKey="stepVisaLabel"
                        label="Step 5"
                        value={formData.stepVisaLabel}
                        onChange={(e) => handleChange("stepVisaLabel", e.target.value)}
                        placeholder="Visa"
                      />
                    </div>
                  </div>
                </Card>
              )}

              {/* 4. Traveler Details Card */}
              {activeDetailsSubTab === "travelers" && (
                <div className="space-y-4">
                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                        <Users size={15} className="text-cyan" />
                        4. Traveler Details Header
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <FieldInput
                        fieldKey="detailsTravelerTitle"
                        label="Section Heading"
                        value={formData.detailsTravelerTitle}
                        onChange={(e) => handleChange("detailsTravelerTitle", e.target.value)}
                        placeholder="Traveler Details"
                      />
                      <FieldInput
                        fieldKey="detailsPassportsUploadedSuffix"
                        label="Passports Counter Suffix"
                        helper='Shown after "0 of 1".'
                        value={formData.detailsPassportsUploadedSuffix}
                        onChange={(e) => handleChange("detailsPassportsUploadedSuffix", e.target.value)}
                        placeholder="passports uploaded"
                      />
                      <FieldInput
                        fieldKey="detailsAddTravelerText"
                        label="Add Traveler Button"
                        value={formData.detailsAddTravelerText}
                        onChange={(e) => handleChange("detailsAddTravelerText", e.target.value)}
                        placeholder="Add traveler"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Traveler Row Status Badges
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <FieldInput
                        fieldKey="detailsPendingUploadDocText"
                        label="Pending Docs Chip"
                        value={formData.detailsPendingUploadDocText}
                        onChange={(e) => handleChange("detailsPendingUploadDocText", e.target.value)}
                        placeholder="Pending Upload Doc"
                      />
                      <FieldInput
                        fieldKey="passportUploadedText"
                        label="Passport Uploaded Chip"
                        value={formData.passportUploadedText}
                        onChange={(e) => handleChange("passportUploadedText", e.target.value)}
                        placeholder="Passport uploaded"
                      />
                      <FieldInput
                        fieldKey="detailsTravelerSubmittedText"
                        label="Submitted Chip"
                        value={formData.detailsTravelerSubmittedText}
                        onChange={(e) => handleChange("detailsTravelerSubmittedText", e.target.value)}
                        placeholder="Submitted"
                      />
                      <FieldInput
                        fieldKey="detailsTravelerDocsSubmittedText"
                        label="Docs Submitted Chip"
                        value={formData.detailsTravelerDocsSubmittedText}
                        onChange={(e) => handleChange("detailsTravelerDocsSubmittedText", e.target.value)}
                        placeholder="Docs submitted"
                      />
                      <FieldInput
                        fieldKey="underReviewLabel"
                        label="Under Review Chip"
                        value={formData.underReviewLabel}
                        onChange={(e) => handleChange("underReviewLabel", e.target.value)}
                        placeholder="Under Review"
                      />
                      <FieldInput
                        fieldKey="approvedLabel"
                        label="Approved Chip"
                        value={formData.approvedLabel}
                        onChange={(e) => handleChange("approvedLabel", e.target.value)}
                        placeholder="Approved"
                      />
                      <FieldInput
                        fieldKey="rejectedFilterLabel"
                        label="Rejected Chip"
                        value={formData.rejectedFilterLabel}
                        onChange={(e) => handleChange("rejectedFilterLabel", e.target.value)}
                        placeholder="Rejected"
                      />
                      <FieldInput
                        fieldKey="detailsTravelerVisaApprovedText"
                        label="Visa Approved Chip"
                        value={formData.detailsTravelerVisaApprovedText}
                        onChange={(e) => handleChange("detailsTravelerVisaApprovedText", e.target.value)}
                        placeholder="Visa Approved"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Traveler Row Action Buttons (Drive Mode, File Mode &amp; Multi-Traveler Download)
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <FieldInput
                        fieldKey="detailsUploadPassportText"
                        label="Upload Passport"
                        value={formData.detailsUploadPassportText}
                        onChange={(e) => handleChange("detailsUploadPassportText", e.target.value)}
                        placeholder="Upload passport"
                      />
                      <FieldInput
                        fieldKey="detailsReuploadButtonText"
                        label="Re-upload"
                        value={formData.detailsReuploadButtonText}
                        onChange={(e) => handleChange("detailsReuploadButtonText", e.target.value)}
                        placeholder="Re-upload"
                      />
                      <FieldInput
                        fieldKey="detailsRemoveButtonText"
                        label="Remove"
                        value={formData.detailsRemoveButtonText}
                        onChange={(e) => handleChange("detailsRemoveButtonText", e.target.value)}
                        placeholder="Remove"
                      />
                      <FieldInput
                        fieldKey="downloadVisaButtonText"
                        label="Download Visa (Linked)"
                        value={formData.downloadVisaButtonText}
                        onChange={(e) => handleChange("downloadVisaButtonText", e.target.value)}
                        placeholder="Download visa"
                      />
                      <FieldInput
                        fieldKey="detailsUploadDocsPrefix"
                        label="File Mode — Upload"
                        value={formData.detailsUploadDocsPrefix}
                        onChange={(e) => handleChange("detailsUploadDocsPrefix", e.target.value)}
                        placeholder="Upload docs"
                      />
                      <FieldInput
                        fieldKey="detailsDocsReadyPrefix"
                        label="File Mode — Ready"
                        value={formData.detailsDocsReadyPrefix}
                        onChange={(e) => handleChange("detailsDocsReadyPrefix", e.target.value)}
                        placeholder="Docs ready"
                      />
                      <FieldInput
                        fieldKey="detailsHideDocsPrefix"
                        label="File Mode — Hide"
                        value={formData.detailsHideDocsPrefix}
                        onChange={(e) => handleChange("detailsHideDocsPrefix", e.target.value)}
                        placeholder="Hide docs"
                      />
                      <FieldInput
                        fieldKey="detailsReplaceButtonText"
                        label="File Item — Replace"
                        value={formData.detailsReplaceButtonText}
                        onChange={(e) => handleChange("detailsReplaceButtonText", e.target.value)}
                        placeholder="Replace"
                      />
                    </div>
                  </Card>
                </div>
              )}

              {/* 5. Documents & Google Drive Card */}
              {activeDetailsSubTab === "drive" && (
                <div className="space-y-4">
                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                        <Link2 size={15} className="text-cyan" />
                        5. Documents &amp; Google Drive Header &amp; Alert Banner
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsDriveTitle"
                        label="Section Heading (Drive Enabled)"
                        value={formData.detailsDriveTitle}
                        onChange={(e) => handleChange("detailsDriveTitle", e.target.value)}
                        placeholder="Documents & Google Drive"
                      />
                      <FieldInput
                        fieldKey="detailsDriveSubtitle"
                        label="Section Subtitle (Drive Enabled)"
                        value={formData.detailsDriveSubtitle}
                        onChange={(e) => handleChange("detailsDriveSubtitle", e.target.value)}
                        placeholder="One shared folder for all travelers"
                      />
                      <FieldInput
                        fieldKey="detailsDriveLinkSavedChip"
                        label="Status Chip — Link Saved"
                        value={formData.detailsDriveLinkSavedChip}
                        onChange={(e) => handleChange("detailsDriveLinkSavedChip", e.target.value)}
                        placeholder="Link saved"
                      />
                      <FieldInput
                        fieldKey="detailsDriveLinkNeededChip"
                        label="Status Chip — Link Needed"
                        value={formData.detailsDriveLinkNeededChip}
                        onChange={(e) => handleChange("detailsDriveLinkNeededChip", e.target.value)}
                        placeholder="Link needed"
                      />
                      <FieldInput
                        fieldKey="detailsDriveAlertHighlight"
                        label="Amber Banner — Highlighted Lead"
                        value={formData.detailsDriveAlertHighlight}
                        onChange={(e) => handleChange("detailsDriveAlertHighlight", e.target.value)}
                        placeholder="Documents are not uploaded on this page."
                      />
                      <FieldInput
                        fieldKey="detailsDriveAlertBody"
                        label="Amber Banner — Middle Text"
                        value={formData.detailsDriveAlertBody}
                        onChange={(e) => handleChange("detailsDriveAlertBody", e.target.value)}
                        placeholder="Add them to your Google Drive folder, then"
                      />
                      <FieldInput
                        fieldKey="detailsDriveAlertBold"
                        label="Amber Banner — Bold Ending Text"
                        value={formData.detailsDriveAlertBold}
                        onChange={(e) => handleChange("detailsDriveAlertBold", e.target.value)}
                        placeholder="upload the folder link in Step 2 below."
                      />
                      <FieldInput
                        fieldKey="detailsDriveGoToStep2Text"
                        label="Amber Banner — Scroll Button Text"
                        value={formData.detailsDriveGoToStep2Text}
                        onChange={(e) => handleChange("detailsDriveGoToStep2Text", e.target.value)}
                        placeholder="Go to step 2"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Non-Drive Mode (When Google Drive Upload Toggle is OFF)
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsChecklistTitle"
                        label="Section Heading (Drive Disabled)"
                        value={formData.detailsChecklistTitle}
                        onChange={(e) => handleChange("detailsChecklistTitle", e.target.value)}
                        placeholder="Documents Checklist"
                      />
                      <FieldInput
                        fieldKey="detailsChecklistSubtitle"
                        label="Section Subtitle (Drive Disabled)"
                        value={formData.detailsChecklistSubtitle}
                        onChange={(e) => handleChange("detailsChecklistSubtitle", e.target.value)}
                        placeholder="Required & optional documents for all travelers"
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Step 1 — Add Documents to Drive Folder
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsDriveStep1Title"
                        label="Step 1 Heading"
                        value={formData.detailsDriveStep1Title}
                        onChange={(e) => handleChange("detailsDriveStep1Title", e.target.value)}
                        placeholder="Add these documents to your Drive folder"
                      />
                      <FieldInput
                        fieldKey="detailsDriveSameFolderNote"
                        label="Caption Below Document Panels"
                        value={formData.detailsDriveSameFolderNote}
                        onChange={(e) => handleChange("detailsDriveSameFolderNote", e.target.value)}
                        placeholder="Required and optional documents go in the same Drive folder."
                      />
                      <FieldInput
                        fieldKey="detailsDriveStep1Subtitle"
                        className="sm:col-span-2"
                        label="Step 1 Subtitle"
                        value={formData.detailsDriveStep1Subtitle}
                        onChange={(e) => handleChange("detailsDriveStep1Subtitle", e.target.value)}
                        placeholder="Create one folder in your Google Drive and add these files in it for every traveler. Name files like Aarav_BirthCertificate.pdf."
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Step 2 — Upload &amp; Share Google Drive Link
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsDriveStep2Title"
                        label="Step 2 Heading"
                        value={formData.detailsDriveStep2Title}
                        onChange={(e) => handleChange("detailsDriveStep2Title", e.target.value)}
                        placeholder="Upload your Drive folder link here"
                      />
                      <FieldInput
                        fieldKey="detailsDriveStep2Subtitle"
                        label="Step 2 Subtitle"
                        value={formData.detailsDriveStep2Subtitle}
                        onChange={(e) => handleChange("detailsDriveStep2Subtitle", e.target.value)}
                        placeholder="Paste the link of your Drive folder in the box below. First make sure the folder is shared with this setting:"
                      />
                      <FieldInput
                        fieldKey="detailsDriveSetSharingLabel"
                        label="Sharing Prefix Label"
                        value={formData.detailsDriveSetSharingLabel}
                        onChange={(e) => handleChange("detailsDriveSetSharingLabel", e.target.value)}
                        placeholder="Set sharing to"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <FieldInput
                          fieldKey="detailsDriveSharingAccessBadge"
                          label="Access Pill"
                          value={formData.detailsDriveSharingAccessBadge}
                          onChange={(e) => handleChange("detailsDriveSharingAccessBadge", e.target.value)}
                          placeholder="Anyone with the link"
                        />
                        <FieldInput
                          fieldKey="detailsDriveSharingRoleBadge"
                          label="Role Pill"
                          value={formData.detailsDriveSharingRoleBadge}
                          onChange={(e) => handleChange("detailsDriveSharingRoleBadge", e.target.value)}
                          placeholder="Viewer"
                        />
                      </div>
                      <FieldInput
                        fieldKey="detailsDriveSavedConfirmText"
                        label="Saved Confirmation Banner Title"
                        value={formData.detailsDriveSavedConfirmText}
                        onChange={(e) => handleChange("detailsDriveSavedConfirmText", e.target.value)}
                        placeholder="Google Drive link saved"
                      />
                      <FieldInput
                        fieldKey="detailsDriveInputPlaceholder"
                        label="Drive URL Input Placeholder"
                        value={formData.detailsDriveInputPlaceholder}
                        onChange={(e) => handleChange("detailsDriveInputPlaceholder", e.target.value)}
                        placeholder="https://drive.google.com/drive/folders/…"
                      />
                      <FieldInput
                        fieldKey="detailsPasteButtonText"
                        label="Paste Button"
                        value={formData.detailsPasteButtonText}
                        onChange={(e) => handleChange("detailsPasteButtonText", e.target.value)}
                        placeholder="Paste"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <FieldInput
                          fieldKey="detailsSaveLinkButtonText"
                          label="Save Link Button"
                          value={formData.detailsSaveLinkButtonText}
                          onChange={(e) => handleChange("detailsSaveLinkButtonText", e.target.value)}
                          placeholder="Save link"
                        />
                        <FieldInput
                          fieldKey="detailsUpdateLinkButtonText"
                          label="Update Link Button"
                          value={formData.detailsUpdateLinkButtonText}
                          onChange={(e) => handleChange("detailsUpdateLinkButtonText", e.target.value)}
                          placeholder="Update link"
                        />
                      </div>
                      <FieldInput
                        fieldKey="detailsDriveDashboardLaterNote"
                        className="sm:col-span-2"
                        label="Dashboard Later Note (Below Input)"
                        value={formData.detailsDriveDashboardLaterNote}
                        onChange={(e) => handleChange("detailsDriveDashboardLaterNote", e.target.value)}
                        placeholder="You can also add this link later from your application dashboard."
                      />
                    </div>
                  </Card>

                  <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-text-primary">
                        Share Guide Popover (&ldquo;ⓘ&rdquo; Tooltip)
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        fieldKey="detailsDriveGuideTitle"
                        label="Popover Heading"
                        value={formData.detailsDriveGuideTitle}
                        onChange={(e) => handleChange("detailsDriveGuideTitle", e.target.value)}
                        placeholder="How to share your documents"
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideFooterNote"
                        label="Popover Footer Note"
                        value={formData.detailsDriveGuideFooterNote}
                        onChange={(e) => handleChange("detailsDriveGuideFooterNote", e.target.value)}
                        placeholder="Use the link of the folder, not of a single file."
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideStep1"
                        label="Guide Step 1"
                        value={formData.detailsDriveGuideStep1}
                        onChange={(e) => handleChange("detailsDriveGuideStep1", e.target.value)}
                        placeholder="Create one folder in your Google Drive."
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideStep2"
                        label="Guide Step 2"
                        value={formData.detailsDriveGuideStep2}
                        onChange={(e) => handleChange("detailsDriveGuideStep2", e.target.value)}
                        placeholder="Upload every document listed in step 1 for each traveler..."
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideStep3"
                        label="Guide Step 3"
                        value={formData.detailsDriveGuideStep3}
                        onChange={(e) => handleChange("detailsDriveGuideStep3", e.target.value)}
                        placeholder="Right-click the folder, choose Share, and select Anyone with the link."
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideStep4"
                        label="Guide Step 4"
                        value={formData.detailsDriveGuideStep4}
                        onChange={(e) => handleChange("detailsDriveGuideStep4", e.target.value)}
                        placeholder="Set the role to Viewer, click Copy link and paste it in step 2."
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideGeneralAccessLabel"
                        label="General Access Label"
                        value={formData.detailsDriveGuideGeneralAccessLabel}
                        onChange={(e) => handleChange("detailsDriveGuideGeneralAccessLabel", e.target.value)}
                        placeholder="General access"
                      />
                      <FieldInput
                        fieldKey="detailsDriveGuideRestrictedLabel"
                        label="Restricted Pill Label"
                        value={formData.detailsDriveGuideRestrictedLabel}
                        onChange={(e) => handleChange("detailsDriveGuideRestrictedLabel", e.target.value)}
                        placeholder="Restricted"
                      />
                    </div>
                  </Card>
                </div>
              )}

              {/* 6. Further Information Card */}
              {activeDetailsSubTab === "further" && (
                <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                  <div className="border-b border-border pb-3">
                    <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                      <MessageSquare size={15} className="text-cyan" />
                      6. Further Information Section
                    </h3>
                    <p className="text-xs text-text-muted mt-1">
                      Optional notes card at the very bottom of the Application Details page.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FieldInput
                      fieldKey="detailsFurtherInfoTitle"
                      label="Section Heading"
                      value={formData.detailsFurtherInfoTitle}
                      onChange={(e) => handleChange("detailsFurtherInfoTitle", e.target.value)}
                      placeholder="Further information"
                    />
                    <FieldInput
                      fieldKey="detailsMessageLabel"
                      label="Message Input Label"
                      value={formData.detailsMessageLabel}
                      onChange={(e) => handleChange("detailsMessageLabel", e.target.value)}
                      placeholder="Message for our team (optional)"
                    />
                    <FieldInput
                      fieldKey="detailsMessagePlaceholder"
                      className="sm:col-span-2"
                      label="Message Textarea Placeholder"
                      value={formData.detailsMessagePlaceholder}
                      onChange={(e) => handleChange("detailsMessagePlaceholder", e.target.value)}
                      placeholder="Special requests, travel context, document explanations"
                    />
                    <FieldInput
                      fieldKey="detailsSaveMessageButtonText"
                      label="Save Message Button"
                      value={formData.detailsSaveMessageButtonText}
                      onChange={(e) => handleChange("detailsSaveMessageButtonText", e.target.value)}
                      placeholder="Save message"
                    />
                    <FieldInput
                      fieldKey="detailsSavedMessageTitle"
                      label="Saved Message Card Heading"
                      value={formData.detailsSavedMessageTitle}
                      onChange={(e) => handleChange("detailsSavedMessageTitle", e.target.value)}
                      placeholder="Saved message for our team"
                    />
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Live Frontend Preview (Independent Scroll) */}
        <div className="xl:sticky xl:top-20">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm flex flex-col gap-3 xl:max-h-[calc(100vh-120px)]">
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                {activeSubTab === "details" ? "Live Details Page Preview" : "Live Website Preview"}
              </span>
              {activeSubTab === "details" ? (
                <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[10px] font-semibold">
                  {[
                    { id: "review", label: "Review" },
                    { id: "unpaid", label: "Unpaid" },
                    { id: "approved_single", label: "1 Approved" },
                    { id: "approved_multi", label: "Multi Approved" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPreviewDetailsMode(m.id)}
                      className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                        previewDetailsMode === m.id
                          ? "bg-cyan text-white"
                          : "text-text-muted hover:text-text-primary"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Banner toggle */}
                <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setPreviewBannerMode("urgent")}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      previewBannerMode === "urgent"
                        ? "bg-cyan text-white"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Urgent
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewBannerMode("clear")}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      previewBannerMode === "clear"
                        ? "bg-cyan text-white"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Caught Up
                  </button>
                </div>

                {/* Card mode toggle */}
                <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setPreviewCardMode("expired_unpaid")}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      previewCardMode === "expired_unpaid"
                        ? "bg-cyan text-white"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Unpaid
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewCardMode("review")}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      previewCardMode === "review"
                        ? "bg-cyan text-white"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Review
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewCardMode("empty")}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      previewCardMode === "empty"
                        ? "bg-cyan text-white"
                        : "text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Empty
                  </button>
                </div>
              </div>
              )}
            </div>

            {activeSubTab === "details" ? (
              /* Warm Cream Application Details Simulation */
              <div
                data-tone-preserve="true"
                style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                className="rounded-2xl border border-[#2D2B22]/15 p-3.5 space-y-3 shadow-inner xl:overflow-y-auto xl:flex-1 xl:min-h-0"
              >
                <div>
                  <PreviewClick
                    field="detailsBackToAppsText"
                    onJump={jumpToField}
                    style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold shadow-[2px_3px_6px_rgba(45,43,34,0.16),-2px_-2px_5px_rgba(255,255,255,0.45)]"
                  >
                    <ArrowLeft size={10} />
                    {formData.detailsBackToAppsText || "Back to applications"}
                  </PreviewClick>
                </div>

                {/* Left Green Summary Card Simulation */}
                <div
                  style={{ backgroundColor: "#5e7837", color: "#ffffff" }}
                  className={`rounded-2xl p-3.5 space-y-2.5 shadow-md transition-all ${
                    activeDetailsSubTab === "summary" ? "ring-2 ring-[#607938]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-base">
                        🇩🇿
                      </span>
                      <div>
                        <p className="text-[8.5px] uppercase tracking-wider opacity-80 font-bold">
                          <PreviewClick field="detailsEyebrowText" onJump={jumpToField}>
                            {formData.detailsEyebrowText || "Application Details"}
                          </PreviewClick>
                        </p>
                        <p className="text-sm font-extrabold leading-tight">Algeria</p>
                      </div>
                    </div>
                    <PreviewClick
                      field={
                        previewDetailsMode === "approved_single" || previewDetailsMode === "approved_multi"
                          ? "approvedLabel"
                          : previewDetailsMode === "unpaid"
                            ? "pendingPaymentChipText"
                            : "underReviewLabel"
                      }
                      override={["details", "summary"]}
                      onJump={jumpToField}
                      style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                      className="rounded-full px-2 py-0.5 text-[9.5px] font-bold"
                    >
                      {previewDetailsMode === "approved_single" || previewDetailsMode === "approved_multi"
                        ? formData.approvedLabel || "Approved"
                        : previewDetailsMode === "unpaid"
                          ? formData.pendingPaymentChipText || "Pending payment"
                          : formData.underReviewLabel || "Under Review"}
                    </PreviewClick>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[9.5px] border-t border-white/15 pt-2">
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsDestinationLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsDestinationLabel || "Destination"}
                      </PreviewClick>
                      <b>Algeria</b>
                    </div>
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsVisaTypeLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsVisaTypeLabel || "Visa Type"}
                      </PreviewClick>
                      <b>Sticker</b>
                    </div>
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsAppIdLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsAppIdLabel || "Application ID"}
                      </PreviewClick>
                      <b>1045603</b>
                    </div>
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsAppliedOnLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsAppliedOnLabel || "Applied On"}
                      </PreviewClick>
                      <b>19th Nov</b>
                    </div>
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsTravelDateLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsTravelDateLabel || "Travel Date"}
                      </PreviewClick>
                      <b>17th Dec</b>
                    </div>
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsReturnDateLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsReturnDateLabel || "Return Date"}
                      </PreviewClick>
                      <PreviewClick field="detailsNotSpecifiedText" onJump={jumpToField} className="font-bold">
                        {formData.detailsNotSpecifiedText || "Not specified"}
                      </PreviewClick>
                    </div>
                    {previewDetailsMode !== "unpaid" && (
                      <>
                        <div className="flex justify-between gap-1">
                          <PreviewClick field="detailsPaymentStatusLabel" onJump={jumpToField} className="opacity-75">
                            {formData.detailsPaymentStatusLabel || "Payment Status"}
                          </PreviewClick>
                          <PreviewClick field="detailsPaymentCompletedText" onJump={jumpToField} className="font-bold">
                            {formData.detailsPaymentCompletedText || "Completed"}
                          </PreviewClick>
                        </div>
                        <div className="flex justify-between gap-1">
                          <PreviewClick field="detailsPaymentMethodLabel" onJump={jumpToField} className="opacity-75">
                            {formData.detailsPaymentMethodLabel || "Payment Method"}
                          </PreviewClick>
                          <b>Razorpay</b>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between gap-1">
                      <PreviewClick field="detailsTravellersLabel" onJump={jumpToField} className="opacity-75">
                        {formData.detailsTravellersLabel || "Travellers"}
                      </PreviewClick>
                      <b>1</b>
                    </div>
                  </div>

                  <div className="border-t border-white/15 pt-2 flex items-center justify-between gap-2">
                    <div className="text-left">
                      <PreviewClick
                        field={previewDetailsMode === "unpaid" ? "detailsAmountDueLabel" : "detailsAmountPaidLabel"}
                        onJump={jumpToField}
                        className="block text-[9px] opacity-80"
                      >
                        {previewDetailsMode === "unpaid"
                          ? formData.detailsAmountDueLabel || "Amount due"
                          : formData.detailsAmountPaidLabel || "Amount paid"}
                      </PreviewClick>
                      <button
                        type="button"
                        onClick={() => setShowFeeBreakdown((p) => !p)}
                        className="text-base font-extrabold cursor-pointer underline decoration-dotted decoration-white/50 underline-offset-2"
                        title="Click to inspect Fee Tooltip breakdown"
                      >
                        ₹136
                      </button>
                    </div>
                    {previewDetailsMode === "unpaid" ? (
                      <PreviewClick
                        field="detailsProceedToPaymentText"
                        onJump={jumpToField}
                        style={{ backgroundColor: "#ffffff", color: "#4e632d" }}
                        className="rounded-lg px-2.5 py-1 text-[10px] font-bold shadow-xs"
                      >
                        {formData.detailsProceedToPaymentText || "Proceed to Payment"}
                      </PreviewClick>
                    ) : (
                      <PreviewClick
                        field="detailsDownloadReceiptText"
                        onJump={jumpToField}
                        style={{ backgroundColor: "#ffffff", color: "#4e632d" }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold shadow-xs"
                      >
                        <Download size={10} />
                        {formData.detailsDownloadReceiptText || "Download receipt"}
                      </PreviewClick>
                    )}
                  </div>

                  {previewDetailsMode === "unpaid" && (
                    <p className="text-[9px] text-white/90 leading-snug">
                      ☑{" "}
                      <PreviewClick field="detailsTermsPrefixText" onJump={jumpToField}>
                        {formData.detailsTermsPrefixText || "I agree to the"}
                      </PreviewClick>{" "}
                      <PreviewClick field="detailsTermsLinkText" onJump={jumpToField} className="underline font-semibold">
                        {formData.detailsTermsLinkText || "Terms & Conditions"}
                      </PreviewClick>{" "}
                      <PreviewClick field="detailsTermsSuffixText" onJump={jumpToField}>
                        {formData.detailsTermsSuffixText || "and understand that the amount above covers service charges only."}
                      </PreviewClick>
                    </p>
                  )}

                  {showFeeBreakdown && (
                    <div
                      style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                      className="rounded-xl p-2 text-[9.5px] space-y-0.5"
                    >
                      <div className="flex justify-between">
                        <PreviewClick field="govFeeLabel" override={["details", "summary"]} onJump={jumpToField}>
                          {formData.govFeeLabel || "Government Fee"}
                        </PreviewClick>
                        <b>₹100</b>
                      </div>
                      <div className="flex justify-between">
                        <PreviewClick field="serviceFeeLabel" override={["details", "summary"]} onJump={jumpToField}>
                          {formData.serviceFeeLabel || "Our Service Fee"}
                        </PreviewClick>
                        <b>₹30</b>
                      </div>
                      <div className="flex justify-between">
                        <PreviewClick field="gstLabel" override={["details", "summary"]} onJump={jumpToField}>
                          {formData.gstLabel || "GST"}
                        </PreviewClick>
                        <b>₹6</b>
                      </div>
                      <div className="flex justify-between border-t border-[#2D2B22]/15 pt-0.5 font-bold">
                        <PreviewClick field="totalAmountLabel" override={["details", "summary"]} onJump={jumpToField}>
                          {formData.totalAmountLabel || "Total Amount"}
                        </PreviewClick>
                        <span>₹136</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Approved Visa Banner (Single Traveler Top) */}
                {previewDetailsMode === "approved_single" && (
                  <div
                    className={`rounded-xl border border-[#607938]/35 bg-[#607938]/12 p-2.5 flex items-center justify-between gap-2 transition-all ${
                      activeDetailsSubTab === "visa_banner" ? "ring-2 ring-[#607938]" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[8.5px] uppercase font-bold text-[#4e632d]">
                        <PreviewClick field="detailsVisaBannerEyebrow" onJump={jumpToField}>
                          {formData.detailsVisaBannerEyebrow || "Visa Approved & Received"}
                        </PreviewClick>
                      </p>
                      <p className="text-[10.5px] font-bold text-[#2D2B22] truncate">
                        <PreviewClick field="detailsVisaBannerTitle" onJump={jumpToField}>
                          {formData.detailsVisaBannerTitle || "Your approved visa is ready"}
                        </PreviewClick>
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <PreviewClick
                        field="detailsPreviewButtonText"
                        onJump={jumpToField}
                        style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                        className="rounded-lg px-2 py-1 text-[9px] font-bold"
                      >
                        {formData.detailsPreviewButtonText || "Preview"}
                      </PreviewClick>
                      <PreviewClick
                        field="downloadVisaButtonText"
                        override={["details", "visa_banner"]}
                        onJump={jumpToField}
                        style={{ backgroundColor: "#607938", color: "#ffffff" }}
                        className="rounded-lg px-2 py-1 text-[9px] font-bold"
                      >
                        {formData.downloadVisaButtonText || "Download visa"}
                      </PreviewClick>
                    </div>
                  </div>
                )}

                {/* Expired Travel Date Banner (Unpaid Preview) */}
                {previewDetailsMode === "unpaid" && (
                  <div
                    className={`rounded-xl border border-[#C26B41]/35 bg-[#C26B41]/12 p-2.5 flex items-center justify-between gap-2 transition-all ${
                      activeDetailsSubTab === "visa_banner" ? "ring-2 ring-[#607938]" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-[#9c4c27] truncate">
                        <PreviewClick
                          field="travelDatePassedText"
                          override={["details", "visa_banner"]}
                          onJump={jumpToField}
                        >
                          {formData.travelDatePassedText || "Travel date passed"}
                        </PreviewClick>{" "}
                        (17th Dec 2026)
                      </p>
                      <p className="text-[9px] text-[#6E6A59] leading-tight">
                        <PreviewClick
                          field="expiredDateSubtitle"
                          override={["details", "visa_banner"]}
                          onJump={jumpToField}
                        >
                          {formData.expiredDateSubtitle || "Update your travel date before completing payment."}
                        </PreviewClick>
                      </p>
                    </div>
                    <PreviewClick
                      field="updateTravelDateButtonText"
                      override={["details", "visa_banner"]}
                      onJump={jumpToField}
                      style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[9.5px] font-bold shadow-2xs"
                    >
                      <Calendar size={9} />
                      {formData.updateTravelDateButtonText || "Update travel date"}
                    </PreviewClick>
                  </div>
                )}

                {/* Application Progress (linked steps) */}
                <div
                  className={`rounded-xl bg-[#EEDFC7] p-2.5 shadow-[3px_3px_9px_rgba(45,43,34,0.16),-2px_-2px_7px_rgba(255,255,255,0.4)] space-y-2 transition-all ${
                    activeDetailsSubTab === "progress" ? "ring-2 ring-[#607938]" : ""
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#2D2B22]">
                    <CheckCircle size={12} className="text-[#607938]" />
                    <PreviewClick field="detailsProgressTitle" onJump={jumpToField}>
                      {formData.detailsProgressTitle || "Application progress"}
                    </PreviewClick>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-[#2D2B22]">
                    {[
                      { key: "stepAppliedLabel", fallback: "Applied", state: "done" },
                      {
                        key: "stepPaymentLabel",
                        fallback: "Payment",
                        state: previewDetailsMode === "unpaid" ? "now" : "done",
                      },
                      {
                        key: "stepDocumentsLabel",
                        fallback: "Documents",
                        state: previewDetailsMode === "unpaid" ? "pending" : "done",
                      },
                      {
                        key: "stepReviewLabel",
                        fallback: "Review",
                        state:
                          previewDetailsMode === "review"
                            ? "now"
                            : previewDetailsMode === "approved_single" || previewDetailsMode === "approved_multi"
                              ? "done"
                              : "pending",
                      },
                      {
                        key: "stepVisaLabel",
                        fallback: "Visa",
                        state:
                          previewDetailsMode === "approved_single" || previewDetailsMode === "approved_multi"
                            ? "done"
                            : "pending",
                      },
                    ].map((st, idx) => (
                      <div key={st.key} className="flex items-center gap-1 flex-1 last:flex-none min-w-0">
                        <span
                          className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                            st.state === "done"
                              ? "bg-[#607938]"
                              : st.state === "now"
                                ? "bg-[#C26B41]"
                                : "bg-[#2D2B22]/25"
                          }`}
                        />
                        <PreviewClick
                          field={st.key}
                          override={["details", "progress"]}
                          onJump={jumpToField}
                          className="truncate"
                        >
                          {formData[st.key] || st.fallback}
                        </PreviewClick>
                        {idx < 4 && (
                          <div className={`h-0.5 flex-1 ${st.state === "done" ? "bg-[#607938]" : "bg-[#2D2B22]/15"}`} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Traveler Details */}
                <div
                  className={`rounded-xl bg-[#EEDFC7] p-2.5 shadow-[3px_3px_9px_rgba(45,43,34,0.16),-2px_-2px_7px_rgba(255,255,255,0.4)] space-y-2 transition-all ${
                    activeDetailsSubTab === "travelers" ? "ring-2 ring-[#607938]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#2D2B22]">
                      <Users size={12} className="text-[#607938]" />
                      <PreviewClick field="detailsTravelerTitle" onJump={jumpToField}>
                        {formData.detailsTravelerTitle || "Traveler Details"}
                      </PreviewClick>
                    </div>
                    <PreviewClick
                      field="detailsPassportsUploadedSuffix"
                      onJump={jumpToField}
                      className="rounded-full bg-[#C26B41]/15 px-2 py-0.5 text-[8.5px] font-bold text-[#9c4c27]"
                    >
                      {previewDetailsMode === "approved_multi" ? "2 of 2" : "0 of 1"}{" "}
                      {formData.detailsPassportsUploadedSuffix || "passports uploaded"}
                    </PreviewClick>
                  </div>
                  {previewDetailsMode === "approved_multi" ? (
                    <div className="space-y-1.5">
                      {["Yash", "Raj"].map((tName, tIdx) => (
                        <div key={tName} className="flex items-center justify-between gap-2 rounded-xl bg-[#dfd2bc]/80 px-2.5 py-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EEDFC7] text-[10px] font-bold">
                              {tIdx + 1}
                            </span>
                            <b className="text-[10.5px] truncate">{tName}</b>
                          </div>
                          <PreviewClick
                            field="detailsTravelerVisaApprovedText"
                            onJump={jumpToField}
                            className="rounded-full bg-[#607938]/15 px-2 py-0.5 text-[8.5px] font-bold text-[#4e632d] truncate"
                          >
                            {formData.detailsTravelerVisaApprovedText || "Visa Approved"}
                          </PreviewClick>
                          <PreviewClick
                            field="downloadVisaButtonText"
                            override={["details", "travelers"]}
                            onJump={jumpToField}
                            style={{ backgroundColor: "#607938", color: "#ffffff" }}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold shrink-0"
                          >
                            <Download size={9} />
                            {formData.downloadVisaButtonText || "Download visa"}
                          </PreviewClick>
                        </div>
                      ))}
                    </div>
                  ) : previewDetailsMode === "approved_single" ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#dfd2bc]/80 px-2.5 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EEDFC7] text-[10px] font-bold">
                          1
                        </span>
                        <b className="text-[10.5px] truncate">yash</b>
                      </div>
                      <PreviewClick
                        field="detailsTravelerVisaApprovedText"
                        onJump={jumpToField}
                        className="rounded-full bg-[#607938]/15 px-2 py-0.5 text-[8.5px] font-bold text-[#4e632d] truncate"
                      >
                        {formData.detailsTravelerVisaApprovedText || "Visa Approved"}
                      </PreviewClick>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#dfd2bc]/80 px-2.5 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EEDFC7] text-[10px] font-bold">
                          1
                        </span>
                        <b className="text-[10.5px] truncate">yash</b>
                      </div>
                      <PreviewClick
                        field="detailsPendingUploadDocText"
                        onJump={jumpToField}
                        className="rounded-full bg-[#C26B41]/15 px-2 py-0.5 text-[8.5px] font-bold text-[#9c4c27] truncate"
                      >
                        {formData.detailsPendingUploadDocText || "Pending Upload Doc"}
                      </PreviewClick>
                      <PreviewClick
                        field="detailsUploadPassportText"
                        onJump={jumpToField}
                        style={{ backgroundColor: "#607938", color: "#ffffff" }}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] font-bold shrink-0"
                      >
                        <Upload size={9} />
                        {formData.detailsUploadPassportText || "Upload passport"}
                      </PreviewClick>
                    </div>
                  )}
                </div>

                {/* Documents & Google Drive */}
                <div
                  className={`rounded-xl bg-[#EEDFC7] p-2.5 shadow-[3px_3px_9px_rgba(45,43,34,0.16),-2px_-2px_7px_rgba(255,255,255,0.4)] space-y-2 transition-all ${
                    activeDetailsSubTab === "drive" ? "ring-2 ring-[#607938]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-[#2D2B22] truncate">
                        <PreviewClick field="detailsDriveTitle" onJump={jumpToField}>
                          {formData.detailsDriveTitle || "Documents & Google Drive"}
                        </PreviewClick>
                      </p>
                      <p className="text-[9px] text-[#6E6A59] truncate">
                        <PreviewClick field="detailsDriveSubtitlePrefix" onJump={jumpToField}>
                          {formData.detailsDriveSubtitlePrefix || "One shared Drive folder for all"}
                        </PreviewClick>{" "}
                        1 traveler.
                      </p>
                    </div>
                    <PreviewClick
                      field="detailsDriveLinkSavedChip"
                      onJump={jumpToField}
                      className="rounded-full bg-[#607938]/15 px-2 py-0.5 text-[8.5px] font-bold text-[#4e632d] shrink-0"
                    >
                      {formData.detailsDriveLinkSavedChip || "Link saved"}
                    </PreviewClick>
                  </div>

                  <div className="text-[9px] text-[#2D2B22]">
                    <p className="font-bold">
                      1.{" "}
                      <PreviewClick field="detailsDriveStep1Title" onJump={jumpToField}>
                        {formData.detailsDriveStep1Title || "Add these documents to your Drive folder"}
                      </PreviewClick>
                    </p>
                    <p className="text-[#6E6A59]">
                      <PreviewClick field="detailsDriveStep1Subtitle" onJump={jumpToField}>
                        {formData.detailsDriveStep1Subtitle || "Upload the files below for each traveler."}
                      </PreviewClick>
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#607938]/10 border border-[#607938]/20 px-2 py-1 text-[8.5px] text-[#4e632d]">
                    <PreviewClick field="detailsDriveTipText" onJump={jumpToField}>
                      {formData.detailsDriveTipText || "Tip: name files with the traveler name..."}
                    </PreviewClick>
                  </div>

                  <div className="rounded-lg bg-[#dfd2bc]/70 p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold text-[#2D2B22]">
                      <PreviewClick field="detailsDriveStep2Title" onJump={jumpToField} className="truncate">
                        2. {formData.detailsDriveStep2Title || "Paste your Google Drive link here"}
                      </PreviewClick>
                      <PreviewClick
                        field="detailsSavedLabel"
                        onJump={jumpToField}
                        className="rounded-full bg-[#607938]/15 px-1.5 py-0.5 text-[8px] text-[#4e632d] shrink-0"
                      >
                        {formData.detailsSavedLabel || "Saved"}
                      </PreviewClick>
                    </div>
                    <p className="text-[8.5px] text-[#4e632d] font-semibold">
                      ✓{" "}
                      <PreviewClick field="detailsDriveSavedConfirmText" onJump={jumpToField}>
                        {formData.detailsDriveSavedConfirmText || "Google Drive link saved"}
                      </PreviewClick>
                    </p>
                    <div className="flex items-center gap-1">
                      <PreviewClick
                        field="detailsDriveInputPlaceholder"
                        onJump={jumpToField}
                        className="flex-1 rounded bg-[#EEDFC7] px-2 py-1 text-[8.5px] text-[#6E6A59] truncate shadow-inner"
                      >
                        {formData.detailsDriveInputPlaceholder || "https://drive.google.com/..."}
                      </PreviewClick>
                      <PreviewClick
                        field="detailsPasteButtonText"
                        onJump={jumpToField}
                        className="inline-flex items-center gap-0.5 rounded bg-[#EEDFC7] px-1.5 py-1 text-[8.5px] font-bold"
                      >
                        <Clipboard size={8} />
                        {formData.detailsPasteButtonText || "Paste"}
                      </PreviewClick>
                      <PreviewClick
                        field="detailsSaveLinkButtonText"
                        onJump={jumpToField}
                        style={{ backgroundColor: "#607938", color: "#ffffff" }}
                        className="rounded px-2 py-1 text-[8.5px] font-bold"
                      >
                        {formData.detailsSaveLinkButtonText || "Save link"}
                      </PreviewClick>
                    </div>
                  </div>
                </div>

                {/* Further Information */}
                <div
                  className={`rounded-xl bg-[#EEDFC7] p-2.5 shadow-[3px_3px_9px_rgba(45,43,34,0.16),-2px_-2px_7px_rgba(255,255,255,0.4)] space-y-1.5 transition-all ${
                    activeDetailsSubTab === "further" ? "ring-2 ring-[#607938]" : ""
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#2D2B22]">
                    <MessageSquare size={12} className="text-[#607938]" />
                    <PreviewClick field="detailsFurtherInfoTitle" onJump={jumpToField}>
                      {formData.detailsFurtherInfoTitle || "Further information"}
                    </PreviewClick>
                  </div>
                  <p className="text-[9px] text-[#6E6A59]">
                    <PreviewClick field="detailsMessageLabel" onJump={jumpToField}>
                      {formData.detailsMessageLabel || "Message for our team (optional)"}
                    </PreviewClick>
                  </p>
                  <PreviewClick
                    field="detailsMessagePlaceholder"
                    onJump={jumpToField}
                    className="block rounded-lg bg-[#dfd2bc]/75 px-2 py-1.5 text-[8.5px] text-[#6E6A59] truncate"
                  >
                    {formData.detailsMessagePlaceholder || "Special requests, travel context..."}
                  </PreviewClick>
                  <div className="flex justify-end">
                    <PreviewClick
                      field="detailsSaveMessageButtonText"
                      onJump={jumpToField}
                      className="rounded-lg bg-[#dfd2bc] px-2 py-0.5 text-[9px] font-bold text-[#2D2B22]"
                    >
                      {formData.detailsSaveMessageButtonText || "Save message"}
                    </PreviewClick>
                  </div>
                </div>

                <p className="text-[10px] text-[#6E6A59] text-center">
                  Click any text in the preview to jump straight to its input box.
                </p>
              </div>
            ) : (
            /* Warm Cream Client UI Simulation (preserved cleanly in dark & light admin mode) */
            <div
              data-tone-preserve="true"
              style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
              className="rounded-2xl border border-[#2D2B22]/15 p-3.5 space-y-3 shadow-inner xl:overflow-y-auto xl:flex-1 xl:min-h-0"
            >
              {/* 1. Header & Actions */}
              <div
                className={`rounded-xl p-2 transition-all space-y-2 ${
                  activeSubTab === "header" ? "ring-2 ring-[#607938] bg-[#EEDFC7]" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <PreviewClick
                    field="backToHomepageText"
                    onJump={jumpToField}
                    style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold shadow-[2px_3px_6px_rgba(45,43,34,0.16),-2px_-2px_5px_rgba(255,255,255,0.45)]"
                  >
                    <ArrowLeft size={10} />
                    {formData.backToHomepageText || "Back to Homepage"}
                  </PreviewClick>
                  <PreviewClick
                    field="signOutButtonText"
                    onJump={jumpToField}
                    style={{ backgroundColor: "#EEDFC7", color: "#b91c1c" }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold shadow-[2px_2px_5px_rgba(45,43,34,0.16),-2px_-2px_4px_rgba(255,255,255,0.45)]"
                  >
                    <LogOut size={9} />
                    {formData.signOutButtonText || "Sign Out"}
                  </PreviewClick>
                </div>

                <div className="flex flex-col gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-[#2D2B22] leading-tight">
                      <PreviewClick field="heroHeading" onJump={jumpToField}>
                        {formData.heroHeading || "Your visa applications"}
                      </PreviewClick>
                    </h4>
                    <p className="text-[10px] text-[#6E6A59] mt-0.5">
                      <PreviewClick field="overviewSubtitle" onJump={jumpToField}>
                        {formData.overviewSubtitle || "Here's an overview of your visa applications."}
                      </PreviewClick>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <PreviewClick
                      field="myProfileButtonText"
                      onJump={jumpToField}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EEDFC7] px-2.5 py-1 text-[10px] font-bold text-[#2D2B22] shadow-[2px_3px_6px_rgba(45,43,34,0.16),-2px_-2px_5px_rgba(255,255,255,0.45)]"
                    >
                      <User size={10} />
                      {formData.myProfileButtonText || "My Profile"}
                    </PreviewClick>
                    <PreviewClick
                      field="newApplicationButtonText"
                      onJump={jumpToField}
                      style={{ backgroundColor: "#607938", color: "#ffffff" }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold shadow-xs"
                    >
                      <PlusCircle size={10} />
                      {formData.newApplicationButtonText || "New Application"}
                    </PreviewClick>
                  </div>
                </div>
              </div>

              {/* 2. Segmented Status Tabs */}
              <div
                className={`flex justify-center rounded-xl p-1 transition-all ${
                  activeSubTab === "tabs" ? "ring-2 ring-[#607938]" : ""
                }`}
              >
                <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full bg-[#dfd2bc]/90 px-2.5 py-1.5 text-[10px] font-semibold text-[#5b5748] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.14)]">
                  <PreviewClick field="pendingActionLabel" onJump={jumpToField}>
                    {formData.pendingActionLabel || "Pending Action"} <b className="text-[#2D2B22]">3</b>
                  </PreviewClick>
                  <span className="text-[#2D2B22]/25">|</span>
                  <PreviewClick field="underReviewLabel" onJump={jumpToField}>
                    {formData.underReviewLabel || "Under Review"} <b className="text-[#2D2B22]">4</b>
                  </PreviewClick>
                  <span className="text-[#2D2B22]/25">|</span>
                  <PreviewClick field="approvedLabel" onJump={jumpToField}>
                    {formData.approvedLabel || "Approved"} <b className="text-[#2D2B22]">1</b>
                  </PreviewClick>
                  <span className="text-[#2D2B22]/25">|</span>
                  <PreviewClick field="rejectedFilterLabel" onJump={jumpToField}>
                    {formData.rejectedFilterLabel || "Rejected"} <b className="text-[#2D2B22]">0</b>
                  </PreviewClick>
                </div>
              </div>

              {/* 3. Action Banner */}
              <div
                className={`rounded-xl p-2.5 transition-all ${
                  activeSubTab === "banner" ? "ring-2 ring-[#607938]" : ""
                } ${
                  previewBannerMode === "urgent"
                    ? "border border-[#C26B41]/35 bg-[#C26B41]/12"
                    : "border border-[#607938]/35 bg-[#607938]/12"
                }`}
              >
                {previewBannerMode === "urgent" ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C26B41]/20 text-[#9c4c27]">
                        <AlertTriangle size={12} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#2D2B22] leading-snug">
                          3{" "}
                          <PreviewClick field="urgentNeedActionPluralText" onJump={jumpToField}>
                            {formData.urgentNeedActionPluralText || "applications need your action"}
                          </PreviewClick>
                        </p>
                        <p className="text-[9.5px] text-[#6E6A59] truncate">
                          <PreviewClick field="urgentMostUrgentPrefix" onJump={jumpToField}>
                            {formData.urgentMostUrgentPrefix || "Most urgent:"}
                          </PreviewClick>{" "}
                          Algeria,{" "}
                          <PreviewClick field="urgentTravelPrefix" onJump={jumpToField}>
                            {formData.urgentTravelPrefix || "travel"}
                          </PreviewClick>{" "}
                          8th Dec 2026.
                        </p>
                      </div>
                    </div>
                    <PreviewClick
                      field="urgentPayButtonPrefix"
                      onJump={jumpToField}
                      style={{ backgroundColor: "#607938", color: "#ffffff" }}
                      className="shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold"
                    >
                      {formData.urgentPayButtonPrefix || "Pay"} ₹136
                    </PreviewClick>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#607938]/20 text-[#4e632d]">
                      <CheckCircle size={12} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#2D2B22]">
                        <PreviewClick field="allCaughtUpTitle" onJump={jumpToField}>
                          {formData.allCaughtUpTitle || "You are all caught up"}
                        </PreviewClick>
                      </p>
                      <p className="text-[9.5px] text-[#6E6A59]">
                        <PreviewClick field="allCaughtUpSubtitle" onJump={jumpToField}>
                          {formData.allCaughtUpSubtitle || "No pending payments or missing documents right now."}
                        </PreviewClick>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. My Applications Header & Toolbar */}
              <div
                className={`rounded-xl p-2 transition-all space-y-2 ${
                  activeSubTab === "applications" ? "ring-2 ring-[#607938] bg-[#EEDFC7]" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <PreviewClick field="myApplicationsTitle" onJump={jumpToField} className="text-xs font-extrabold text-[#2D2B22]">
                    {formData.myApplicationsTitle || "My Applications"}
                  </PreviewClick>
                  <div className="flex flex-wrap items-center gap-1">
                    <PreviewClick
                      field="searchCountryPlaceholder"
                      onJump={jumpToField}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#dfd2bc]/80 px-2 py-1 text-[9.5px] text-[#6E6A59] shadow-[inset_1px_1px_3px_rgba(45,43,34,0.14)]"
                    >
                      <Search size={9} />
                      <span className="max-w-[78px] truncate">
                        {formData.searchCountryPlaceholder || "Search country..."}
                      </span>
                    </PreviewClick>
                    <PreviewClick
                      field="travelDateRangePlaceholder"
                      onJump={jumpToField}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#dfd2bc]/80 px-2 py-1 text-[9.5px] text-[#2D2B22] shadow-[inset_1px_1px_3px_rgba(45,43,34,0.14)]"
                    >
                      <Calendar size={9} />
                      <span className="max-w-[82px] truncate">
                        {formData.travelDateRangePlaceholder || "Travel date range"}
                      </span>
                    </PreviewClick>
                    <PreviewClick
                      field="sortTravelDateLabel"
                      onJump={jumpToField}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#dfd2bc]/80 px-2 py-1 text-[9.5px] text-[#2D2B22] shadow-[inset_1px_1px_3px_rgba(45,43,34,0.14)]"
                    >
                      <ArrowUpDown size={9} />
                      <span>{formData.sortTravelDateLabel || "Travel date"}</span>
                    </PreviewClick>
                  </div>
                </div>

                {previewCardMode === "empty" && (
                  <div className="rounded-xl bg-[#EEDFC7] p-4 text-center shadow-[3px_3px_9px_rgba(45,43,34,0.16),-2px_-2px_7px_rgba(255,255,255,0.4)] space-y-2">
                    <Globe size={22} className="mx-auto text-[#6E6A59]" />
                    <p className="text-[11px] font-semibold text-[#5b5748]">
                      <PreviewClick field="noApplicationsFoundText" onJump={jumpToField}>
                        {formData.noApplicationsFoundText || "No applications found."}
                      </PreviewClick>
                    </p>
                    <PreviewClick
                      field="startNewApplicationButtonText"
                      onJump={jumpToField}
                      style={{ backgroundColor: "#607938", color: "#ffffff" }}
                      className="inline-flex items-center rounded-lg px-3 py-1 text-[10px] font-bold"
                    >
                      {formData.startNewApplicationButtonText || "Start New Application"}
                    </PreviewClick>
                  </div>
                )}
              </div>

              {/* 5. Application Boarding-Pass Card */}
              {previewCardMode !== "empty" && (
                <div
                  style={{ backgroundColor: "#EEDFC7" }}
                  className={`rounded-2xl p-3 shadow-[4px_4px_12px_rgba(45,43,34,0.18),-3px_-3px_10px_rgba(255,255,255,0.4)] space-y-2.5 transition-all ${
                    activeSubTab === "card" ? "ring-2 ring-[#607938]" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    {/* Left: Flag + Country + Status */}
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base leading-none">🇦🇺</span>
                        <span className="text-xs font-extrabold text-[#2D2B22]">Australia</span>
                      </div>
                      <PreviewClick
                        field={previewCardMode === "expired_unpaid" ? "pendingPaymentChipText" : "underReviewLabel"}
                        onJump={jumpToField}
                        className={`inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                          previewCardMode === "expired_unpaid"
                            ? "border border-[#C26B41]/35 bg-[#C26B41]/15 text-[#9c4c27]"
                            : "border border-[#607938]/35 bg-[#607938]/15 text-[#4e632d]"
                        }`}
                      >
                        {previewCardMode === "expired_unpaid"
                          ? formData.pendingPaymentChipText || "Pending payment"
                          : formData.underReviewLabel || "Under Review"}
                      </PreviewClick>

                      <div className="pt-1 space-y-0.5 text-[9.5px] text-[#5b5748]">
                        <p className="font-mono">
                          <PreviewClick field="appIdLabel" onJump={jumpToField}>
                            {formData.appIdLabel || "App ID:"}
                          </PreviewClick>{" "}
                          1045605
                        </p>
                        <p className="flex items-center gap-1">
                          <Calendar size={9} />
                          <span>
                            <PreviewClick field="appliedLabel" onJump={jumpToField}>
                              {formData.appliedLabel || "Applied:"}
                            </PreviewClick>{" "}
                            26th Nov
                          </span>
                        </p>
                        <p className="flex items-center gap-1">
                          <Plane size={9} />
                          <span>
                            <PreviewClick field="travelLabel" onJump={jumpToField}>
                              {formData.travelLabel || "Travel:"}
                            </PreviewClick>{" "}
                            27th Nov
                          </span>
                        </p>
                        <p className="flex items-center gap-1 text-[#9c4c27]">
                          <Upload size={9} />
                          <PreviewClick
                            field={previewCardMode === "expired_unpaid" ? "noDocumentsText" : "documentsUploadedText"}
                            onJump={jumpToField}
                          >
                            {previewCardMode === "expired_unpaid"
                              ? formData.noDocumentsText || "No documents"
                              : formData.documentsUploadedText || "Documents uploaded"}
                          </PreviewClick>
                        </p>
                        <p className="flex items-center gap-1 text-[#4e632d]">
                          <ExternalLink size={9} />
                          <PreviewClick
                            field={previewCardMode === "expired_unpaid" ? "noDriveLinkText" : "driveLinkAddedText"}
                            onJump={jumpToField}
                          >
                            {previewCardMode === "expired_unpaid"
                              ? formData.noDriveLinkText || "No drive link"
                              : formData.driveLinkAddedText || "Drive link added"}
                          </PreviewClick>
                        </p>
                      </div>
                    </div>

                    {/* Right: Price, Fee Tooltip Toggle & CTAs */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowFeeBreakdown((prev) => !prev)}
                        className="text-right cursor-pointer group"
                        title="Click to toggle fee breakdown preview"
                      >
                        <span className="text-sm font-extrabold text-[#2D2B22] underline decoration-dotted decoration-[#6E6A59]/50 underline-offset-2">
                          ₹520
                        </span>
                        <span className="block text-[8.5px] text-[#6E6A59]">
                          {showFeeBreakdown ? "Hide fees" : "Fee info"}
                        </span>
                      </button>

                      {previewCardMode === "expired_unpaid" && (
                        <PreviewClick
                          field="travelDatePassedText"
                          onJump={jumpToField}
                          className="rounded-full bg-[#C26B41]/15 px-2 py-0.5 text-[9px] font-bold text-[#9c4c27]"
                        >
                          {formData.travelDatePassedText || "Travel date passed"}
                        </PreviewClick>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-1 pt-0.5">
                        {previewCardMode === "expired_unpaid" ? (
                          <PreviewClick
                            field="urgentPayButtonPrefix"
                            onJump={jumpToField}
                            style={{ backgroundColor: "#607938", color: "#ffffff" }}
                            className="rounded-lg px-2 py-1 text-[9.5px] font-bold"
                          >
                            {formData.urgentPayButtonPrefix || "Pay"} ₹520
                          </PreviewClick>
                        ) : (
                          <PreviewClick
                            field="uploadDocumentsButtonText"
                            onJump={jumpToField}
                            style={{ backgroundColor: "#607938", color: "#ffffff" }}
                            className="rounded-lg px-2 py-1 text-[9.5px] font-bold"
                          >
                            {formData.uploadDocumentsButtonText || "Upload documents"}
                          </PreviewClick>
                        )}
                        <PreviewClick
                          field="viewButtonText"
                          onJump={jumpToField}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#dfd2bc] px-2 py-1 text-[9.5px] font-bold text-[#2D2B22]"
                        >
                          <Eye size={9} />
                          {formData.viewButtonText || "View"}
                        </PreviewClick>
                      </div>
                    </div>
                  </div>

                  {/* Fee Breakdown Tooltip Simulation */}
                  {showFeeBreakdown && (
                    <div className="rounded-xl border border-[#2D2B22]/15 bg-[#dfd2bc]/80 p-2 text-[9.5px] space-y-1">
                      <div className="flex justify-between text-[#5b5748]">
                        <PreviewClick field="govFeeLabel" onJump={jumpToField}>
                          {formData.govFeeLabel || "Government Fee"}
                        </PreviewClick>
                        <b className="text-[#2D2B22]">₹300</b>
                      </div>
                      <div className="flex justify-between text-[#5b5748]">
                        <PreviewClick field="serviceFeeLabel" onJump={jumpToField}>
                          {formData.serviceFeeLabel || "Our Service Fee"}
                        </PreviewClick>
                        <b className="text-[#2D2B22]">₹186</b>
                      </div>
                      <div className="flex justify-between text-[#5b5748]">
                        <PreviewClick field="gstLabel" onJump={jumpToField}>
                          {formData.gstLabel || "GST"}
                        </PreviewClick>
                        <b className="text-[#2D2B22]">₹34</b>
                      </div>
                      <div className="flex justify-between border-t border-[#2D2B22]/15 pt-1 font-bold text-[#2D2B22]">
                        <PreviewClick field="totalAmountLabel" onJump={jumpToField}>
                          {formData.totalAmountLabel || "Total Amount"}
                        </PreviewClick>
                        <span className="text-[#607938]">₹520</span>
                      </div>
                    </div>
                  )}

                  {/* Expired Travel Banner inside Card */}
                  {previewCardMode === "expired_unpaid" && (
                    <div className="rounded-xl border border-[#C26B41]/35 bg-[#C26B41]/12 p-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-[#9c4c27] truncate">
                          <PreviewClick field="travelDatePassedText" onJump={jumpToField}>
                            {formData.travelDatePassedText || "Travel date passed"}
                          </PreviewClick>{" "}
                          (27th Nov 2026)
                        </p>
                        <p className="text-[9px] text-[#6E6A59] leading-tight">
                          <PreviewClick field="expiredDateSubtitle" onJump={jumpToField}>
                            {formData.expiredDateSubtitle || "Update your travel date before completing payment."}
                          </PreviewClick>
                        </p>
                      </div>
                      <PreviewClick
                        field="updateTravelDateButtonText"
                        onJump={jumpToField}
                        style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[9.5px] font-bold shadow-2xs"
                      >
                        <Calendar size={9} />
                        {formData.updateTravelDateButtonText || "Update travel date"}
                      </PreviewClick>
                    </div>
                  )}

                  {/* 5-Step Progress Stepper */}
                  <div className="border-t border-dashed border-[#2D2B22]/20 pt-2">
                    <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-[#2D2B22]">
                      {[
                        { key: "stepAppliedLabel", fallback: "Applied", state: "done" },
                        {
                          key: "stepPaymentLabel",
                          fallback: "Payment",
                          state: previewCardMode === "expired_unpaid" ? "now" : "done",
                        },
                        {
                          key: "stepDocumentsLabel",
                          fallback: "Documents",
                          state: previewCardMode === "expired_unpaid" ? "pending" : "done",
                        },
                        {
                          key: "stepReviewLabel",
                          fallback: "Review",
                          state: previewCardMode === "review" ? "now" : "pending",
                        },
                        { key: "stepVisaLabel", fallback: "Visa", state: "pending" },
                      ].map((st, idx) => (
                        <div key={st.key} className="flex items-center gap-1 flex-1 last:flex-none min-w-0">
                          <span
                            className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                              st.state === "done"
                                ? "bg-[#607938]"
                                : st.state === "now"
                                  ? "bg-[#C26B41]"
                                  : "bg-[#2D2B22]/25"
                            }`}
                          />
                          <PreviewClick field={st.key} onJump={jumpToField} className="truncate">
                            {formData[st.key] || st.fallback}
                          </PreviewClick>
                          {idx < 4 && (
                            <div
                              className={`h-0.5 flex-1 ${
                                st.state === "done" ? "bg-[#607938]" : "bg-[#2D2B22]/15"
                              }`}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[10px] text-[#6E6A59] text-center">
                Click any text in the preview to jump straight to its input box.
              </p>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </FieldEditorContext.Provider>
  );
}
