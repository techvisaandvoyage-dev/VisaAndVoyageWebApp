import React, { useEffect, useState, useRef, createContext, useContext } from "react";
import {
  User,
  Save,
  RotateCcw,
  Sparkles,
  Shield,
  BadgeCheck,
  Phone,
  Mail,
  CalendarDays,
  ArrowLeft,
  AlertTriangle,
  Camera,
  KeyRound,
  Check,
} from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import Input from "../common/Input";
import { api } from "../../store/authStore";

const DEFAULT_PROFILE_COPY = {
  // Profile Card & Actions
  backToDashboardText: "Back to Dashboard",
  profileActiveBadgeText: "Profile Active",
  profileOverviewTabText: "Profile & Overview",
  securityPrivacyTabText: "Security & Privacy",
  editProfileButtonText: "Edit Profile",
  saveChangesButtonText: "Save Changes",
  cancelButtonText: "Cancel",
  noEmailText: "No email added",
  notAddedPhoneText: "Not added",

  // Personal Information Section
  personalInfoTitle: "Personal Information",
  fullNameLabel: "Full Name",
  fullNamePlaceholder: "Enter your full name",
  emailAddressLabel: "Email Address",
  emailPlaceholder: "Enter email address",
  emailHelperText: "Email cannot be changed",
  mobileNumberLabel: "Mobile Number",
  phonePlaceholder: "Enter phone number",
  phoneHelperText: "Use OTP verification to add or change your mobile number.",
  phoneOtpSelectHelperText: "Choose a country code and enter a 10-digit mobile number.",
  phoneOtpEnterHelperText: "Enter the OTP sent to this mobile number.",
  phoneOtpConfirmPrompt: "Send an OTP to confirm this mobile number.",
  phoneCountrySearchPlaceholder: "Search country",
  ageLabel: "Age",
  agePlaceholder: "Enter your age",
  genderLabel: "Gender",
  genderOptionMale: "Male",
  genderOptionFemale: "Female",
  genderOptionOther: "Other",
  addPhoneButtonText: "Add mobile no.",
  changePhoneButtonText: "Change mobile no.",
  sendOtpButtonText: "Send OTP",
  phoneResendOtpText: "Resend OTP",
  phoneVerifySaveButtonText: "Verify & Save",

  // Account Overview Section
  accountOverviewTitle: "Account Overview",
  memberSinceLabel: "Member Since",
  accountEmailLabel: "Email Address",
  accountPhoneLabel: "Phone Number",
  accountStatusLabel: "Account Status",
  accountStatusValue: "Active",
  badgeAddedText: "Added",
  badgeEmailAddedText: "Added",
  badgePhoneAddedText: "Added",
  badgeAddEmailText: "Add email",
  badgeAddPhoneText: "Add phone",

  // Security Section
  securityTitle: "Security",
  securityDescription: "Keep your account secure with a strong password.",
  createPasswordDescription:
    "Create a password so this account can also sign in with email and password.",
  changePasswordButtonText: "Change Password",
  createPasswordButtonText: "Create Password",
  currentPasswordFieldLabel: "Current Password",
  createPasswordFieldLabel: "Create Password",
  newPasswordFieldLabel: "New Password",
  reenterPasswordFieldLabel: "Re-enter Password",
  confirmNewPasswordFieldLabel: "Confirm New Password",
  passwordRulesHelperText: "Min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char",
  securityCancelButtonText: "Cancel",
  createPasswordSubmitText: "Create Password",
  updatePasswordSubmitText: "Update Password",

  // Account Deletion Section
  deletionTitle: "Account Deletion",
  deletionDescription:
    "Permanently delete your account and all associated profile data.",
  deleteAccountButtonText: "Delete Account",
  deleteModalTitle: "Verify Your Identity",
  deleteModalSubtitle:
    "For your security, please verify your identity before permanently deleting your account.",
  deleteConfirmTitle: "Are you sure?",
  deleteConfirmSubtitle:
    "This action cannot be undone. All your profile data, applications, and history will be permanently deleted.",
};

const PROFILE_SECTIONS = [
  { id: "header", label: "Profile Card", icon: BadgeCheck, previewMode: "profile" },
  { id: "personal", label: "Personal Information", icon: User, previewMode: "profile" },
  { id: "account", label: "Account Overview", icon: CalendarDays, previewMode: "profile" },
  { id: "security", label: "Security", icon: Shield, previewMode: "security" },
  { id: "deletion", label: "Account Deletion", icon: AlertTriangle, previewMode: "security" },
];

const PROFILE_FIELD_TAB_MAP = {
  // 1. Profile Card
  profileActiveBadgeText: { tab: "header", preview: "profile" },
  profileOverviewTabText: { tab: "header", preview: "profile" },
  securityPrivacyTabText: { tab: "header", preview: "profile" },
  // 2. Personal Information
  personalInfoTitle: { tab: "personal", preview: "profile" },
  fullNameLabel: { tab: "personal", preview: "profile" },
  fullNamePlaceholder: { tab: "personal", preview: "profile" },
  emailAddressLabel: { tab: "personal", preview: "profile" },
  emailPlaceholder: { tab: "personal", preview: "profile" },
  emailHelperText: { tab: "personal", preview: "profile" },
  mobileNumberLabel: { tab: "personal", preview: "profile" },
  phonePlaceholder: { tab: "personal", preview: "profile" },
  phoneCountrySearchPlaceholder: { tab: "personal", preview: "profile" },
  phoneOtpSelectHelperText: { tab: "personal", preview: "profile" },
  phoneOtpConfirmPrompt: { tab: "personal", preview: "profile" },
  sendOtpButtonText: { tab: "personal", preview: "profile" },
  phoneOtpEnterHelperText: { tab: "personal", preview: "profile" },
  phoneResendOtpText: { tab: "personal", preview: "profile" },
  phoneVerifySaveButtonText: { tab: "personal", preview: "profile" },
  ageLabel: { tab: "personal", preview: "profile" },
  agePlaceholder: { tab: "personal", preview: "profile" },
  genderLabel: { tab: "personal", preview: "profile" },
  genderOptionMale: { tab: "personal", preview: "profile" },
  genderOptionFemale: { tab: "personal", preview: "profile" },
  genderOptionOther: { tab: "personal", preview: "profile" },
  // 3. Account Overview
  accountOverviewTitle: { tab: "account", preview: "profile" },
  memberSinceLabel: { tab: "account", preview: "profile" },
  accountEmailLabel: { tab: "account", preview: "profile" },
  badgeEmailAddedText: { tab: "account", preview: "profile" },
  badgeAddEmailText: { tab: "account", preview: "profile" },
  accountPhoneLabel: { tab: "account", preview: "profile" },
  badgePhoneAddedText: { tab: "account", preview: "profile" },
  badgeAddPhoneText: { tab: "account", preview: "profile" },
  accountStatusLabel: { tab: "account", preview: "profile" },
  accountStatusValue: { tab: "account", preview: "profile" },
  // 4. Security
  securityTitle: { tab: "security", preview: "security" },
  createPasswordButtonText: { tab: "security", preview: "security" },
  createPasswordDescription: { tab: "security", preview: "security" },
  createPasswordFieldLabel: { tab: "security", preview: "security" },
  reenterPasswordFieldLabel: { tab: "security", preview: "security" },
  createPasswordSubmitText: { tab: "security", preview: "security" },
  changePasswordButtonText: { tab: "security", preview: "security" },
  securityDescription: { tab: "security", preview: "security" },
  currentPasswordFieldLabel: { tab: "security", preview: "security" },
  newPasswordFieldLabel: { tab: "security", preview: "security" },
  confirmNewPasswordFieldLabel: { tab: "security", preview: "security" },
  updatePasswordSubmitText: { tab: "security", preview: "security" },
  passwordRulesHelperText: { tab: "security", preview: "security" },
  securityCancelButtonText: { tab: "security", preview: "security" },
  // 5. Account Deletion
  deletionTitle: { tab: "deletion", preview: "security" },
  deleteAccountButtonText: { tab: "deletion", preview: "security" },
  deletionDescription: { tab: "deletion", preview: "security" },
};

const FieldEditorContext = createContext({ highlightedKey: "" });

const PreviewClick = ({ field, onJump, className = "", style, children }) => (
  <span
    role="button"
    tabIndex={0}
    title="Click to jump & edit this text"
    onClick={(e) => {
      e.stopPropagation();
      onJump?.(field);
    }}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        onJump?.(field);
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

export default function UserProfileEditor({ showToast }) {
  const [formData, setFormData] = useState(DEFAULT_PROFILE_COPY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState("header");
  const [previewTab, setPreviewTab] = useState("profile");
  const [previewHasPassword, setPreviewHasPassword] = useState(false);
  const [previewOverviewFlipped, setPreviewOverviewFlipped] = useState(false);
  const [previewSecurityExpanded, setPreviewSecurityExpanded] = useState(true);
  const [highlightedFieldKey, setHighlightedFieldKey] = useState("");
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const jumpToField = (fieldKey) => {
    const target = PROFILE_FIELD_TAB_MAP[fieldKey];
    if (target) {
      setActiveSubTab(target.tab);
      if (target.preview) {
        setPreviewTab(target.preview);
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

  const notify = (msg, type = "success") => {
    if (showToast) showToast(msg, type);
    else alert(msg);
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/admin/settings");
      if (data?.success && data.settings?.userProfilePageCopy) {
        setFormData({
          ...DEFAULT_PROFILE_COPY,
          ...data.settings.userProfilePageCopy,
        });
      }
    } catch (err) {
      console.warn("Could not load user profile copy:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSelectSection = (tab) => {
    setActiveSubTab(tab.id);
    setPreviewTab(tab.previewMode);
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      const { data } = await api.put("/admin/settings", {
        userProfilePageCopy: formData,
      });
      if (data?.success) {
        notify("User profile page copy saved successfully!", "success");
        if (data.settings?.userProfilePageCopy) {
          setFormData({
            ...DEFAULT_PROFILE_COPY,
            ...data.settings.userProfilePageCopy,
          });
        }
      } else {
        notify(data?.message || "Failed to save settings.", "error");
      }
    } catch (err) {
      notify(err.response?.data?.message || "Failed to save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (window.confirm("Reset all profile page text back to system defaults?")) {
      setFormData(DEFAULT_PROFILE_COPY);
    }
  };

  if (loading) {
    return (
      <Card className="p-8 text-center text-text-muted">
        <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-cyan border-t-transparent" />
        <p className="mt-3 text-sm">Loading Profile Page Copy...</p>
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
              <User size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-text-primary">
                  User Profile Page Settings
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-cyan">
                  <Sparkles size={11} /> Live Client Sync
                </span>
              </div>
              <p className="mt-1 text-xs text-text-muted max-w-2xl">
                Sections are arranged in the exact order shown on the live Profile page. Edit any text on the left and verify it live in the frontend preview on the right.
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
              Save Profile Copy
            </Button>
          </div>
        </div>
      </Card>

      {/* ── Ordered Tab Bar matching Login/Signup Settings Style ── */}
      <div className="rounded-2xl border border-border bg-surface p-2">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Profile settings sections"
        >
          {PROFILE_SECTIONS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectSection(tab)}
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
          {/* 1. Profile Card & Actions */}
          {activeSubTab === "header" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <BadgeCheck size={16} className="text-cyan" />
                  1. Profile Sidebar Card
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  Exact texts shown inside the Profile sidebar card: status pill and the two navigation tabs.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <FieldInput
                  fieldKey="profileActiveBadgeText"
                  label="Profile Active Status Badge"
                  helper="Green pill displayed below the user's name on the sidebar card."
                  value={formData.profileActiveBadgeText}
                  onChange={(e) => handleChange("profileActiveBadgeText", e.target.value)}
                  placeholder="Profile Active"
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="profileOverviewTabText"
                    label="Tab 1 Name"
                    helper="First navigation tab inside the Profile sidebar card."
                    value={formData.profileOverviewTabText}
                    onChange={(e) => handleChange("profileOverviewTabText", e.target.value)}
                    placeholder="Profile & Overview"
                  />
                  <FieldInput
                    fieldKey="securityPrivacyTabText"
                    label="Tab 2 Name"
                    helper="Second navigation tab inside the Profile sidebar card."
                    value={formData.securityPrivacyTabText}
                    onChange={(e) => handleChange("securityPrivacyTabText", e.target.value)}
                    placeholder="Security & Privacy"
                  />
                </div>
              </div>
            </Card>
          )}

          {/* 2. Personal Information */}
          {activeSubTab === "personal" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <User size={16} className="text-cyan" />
                  2. Personal Information Card
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  Middle card under <strong>Profile &amp; Overview</strong> — fields ordered top-to-bottom exactly as displayed to users.
                </p>
              </div>

              <FieldInput
                fieldKey="personalInfoTitle"
                label="Card Heading"
                value={formData.personalInfoTitle}
                onChange={(e) => handleChange("personalInfoTitle", e.target.value)}
                placeholder="Personal Information"
              />

              {/* Sub-group A: Full Name & Email */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-4">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    A
                  </span>
                  Row 1 — Full Name &amp; Email Address
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="fullNameLabel"
                    label="Full Name Label"
                    value={formData.fullNameLabel}
                    onChange={(e) => handleChange("fullNameLabel", e.target.value)}
                    placeholder="Full Name"
                  />
                  <FieldInput
                    fieldKey="fullNamePlaceholder"
                    label="Full Name Placeholder"
                    value={formData.fullNamePlaceholder}
                    onChange={(e) => handleChange("fullNamePlaceholder", e.target.value)}
                    placeholder="Enter your full name"
                  />
                  <FieldInput
                    fieldKey="emailAddressLabel"
                    label="Email Address Label"
                    value={formData.emailAddressLabel}
                    onChange={(e) => handleChange("emailAddressLabel", e.target.value)}
                    placeholder="Email Address"
                  />
                  <FieldInput
                    fieldKey="emailPlaceholder"
                    label="Email Input Placeholder"
                    value={formData.emailPlaceholder}
                    onChange={(e) => handleChange("emailPlaceholder", e.target.value)}
                    placeholder="Enter email address"
                  />
                  <FieldInput
                    fieldKey="emailHelperText"
                    className="sm:col-span-2"
                    label="Email Restriction Helper Note"
                    value={formData.emailHelperText}
                    onChange={(e) => handleChange("emailHelperText", e.target.value)}
                    placeholder="Email cannot be changed"
                  />
                </div>
              </div>

              {/* Sub-group B: Mobile Number & OTP */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-4">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    B
                  </span>
                  Row 2 — Mobile Number &amp; OTP Verification
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="mobileNumberLabel"
                    label="Mobile Number Label"
                    value={formData.mobileNumberLabel}
                    onChange={(e) => handleChange("mobileNumberLabel", e.target.value)}
                    placeholder="Mobile Number"
                  />
                  <FieldInput
                    fieldKey="phonePlaceholder"
                    label="Phone Input Placeholder"
                    value={formData.phonePlaceholder}
                    onChange={(e) => handleChange("phonePlaceholder", e.target.value)}
                    placeholder="Enter phone number"
                  />
                  <FieldInput
                    fieldKey="phoneCountrySearchPlaceholder"
                    className="sm:col-span-2"
                    label="Country Code Search Placeholder"
                    value={formData.phoneCountrySearchPlaceholder}
                    onChange={(e) => handleChange("phoneCountrySearchPlaceholder", e.target.value)}
                    placeholder="Search country"
                  />
                  <FieldInput
                    fieldKey="phoneOtpSelectHelperText"
                    className="sm:col-span-2"
                    label="Editing Helper Note (Country Code + 10-Digit Line)"
                    value={formData.phoneOtpSelectHelperText}
                    onChange={(e) => handleChange("phoneOtpSelectHelperText", e.target.value)}
                    placeholder="Choose a country code and enter a 10-digit mobile number."
                  />
                  <FieldInput
                    fieldKey="phoneOtpConfirmPrompt"
                    className="sm:col-span-2"
                    label="Confirm Box Prompt Text"
                    value={formData.phoneOtpConfirmPrompt}
                    onChange={(e) => handleChange("phoneOtpConfirmPrompt", e.target.value)}
                    placeholder="Send an OTP to confirm this mobile number."
                  />
                  <FieldInput
                    fieldKey="sendOtpButtonText"
                    label='"Send OTP" Button Text'
                    value={formData.sendOtpButtonText}
                    onChange={(e) => handleChange("sendOtpButtonText", e.target.value)}
                    placeholder="Send OTP"
                  />
                  <FieldInput
                    fieldKey="phoneOtpEnterHelperText"
                    label="OTP Sent Helper Note"
                    value={formData.phoneOtpEnterHelperText}
                    onChange={(e) => handleChange("phoneOtpEnterHelperText", e.target.value)}
                    placeholder="Enter the OTP sent to this mobile number."
                  />
                  <FieldInput
                    fieldKey="phoneResendOtpText"
                    label='"Resend OTP" Link Text'
                    value={formData.phoneResendOtpText}
                    onChange={(e) => handleChange("phoneResendOtpText", e.target.value)}
                    placeholder="Resend OTP"
                  />
                  <FieldInput
                    fieldKey="phoneVerifySaveButtonText"
                    label='"Verify & Save" Button Text'
                    value={formData.phoneVerifySaveButtonText}
                    onChange={(e) => handleChange("phoneVerifySaveButtonText", e.target.value)}
                    placeholder="Verify & Save"
                  />
                </div>
              </div>

              {/* Sub-group C: Age & Gender */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-4">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    C
                  </span>
                  Row 3 — Age &amp; Gender
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="ageLabel"
                    label="Age Label"
                    value={formData.ageLabel}
                    onChange={(e) => handleChange("ageLabel", e.target.value)}
                    placeholder="Age"
                  />
                  <FieldInput
                    fieldKey="agePlaceholder"
                    label="Age Placeholder"
                    value={formData.agePlaceholder}
                    onChange={(e) => handleChange("agePlaceholder", e.target.value)}
                    placeholder="Enter your age"
                  />
                  <FieldInput
                    fieldKey="genderLabel"
                    label="Gender Label"
                    value={formData.genderLabel}
                    onChange={(e) => handleChange("genderLabel", e.target.value)}
                    placeholder="Gender"
                  />
                  <FieldInput
                    fieldKey="genderOptionMale"
                    label="Option 1: Male"
                    value={formData.genderOptionMale}
                    onChange={(e) => handleChange("genderOptionMale", e.target.value)}
                    placeholder="Male"
                  />
                  <FieldInput
                    fieldKey="genderOptionFemale"
                    label="Option 2: Female"
                    value={formData.genderOptionFemale}
                    onChange={(e) => handleChange("genderOptionFemale", e.target.value)}
                    placeholder="Female"
                  />
                  <FieldInput
                    fieldKey="genderOptionOther"
                    label="Option 3: Other"
                    value={formData.genderOptionOther}
                    onChange={(e) => handleChange("genderOptionOther", e.target.value)}
                    placeholder="Other"
                  />
                </div>
              </div>
            </Card>
          )}

          {/* 3. Account Overview */}
          {activeSubTab === "account" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <CalendarDays size={16} className="text-cyan" />
                  3. Account Overview Card
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  Right-side card under <strong>Profile &amp; Overview</strong> — 4 status rows ordered top-to-bottom.
                </p>
              </div>

              <FieldInput
                fieldKey="accountOverviewTitle"
                label="Card Heading"
                value={formData.accountOverviewTitle}
                onChange={(e) => handleChange("accountOverviewTitle", e.target.value)}
                placeholder="Account Overview"
              />

              {/* Row 1: Member Since */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-3">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    1
                  </span>
                  Row 1 — Member Since
                </p>
                <FieldInput
                  fieldKey="memberSinceLabel"
                  label="Row Label"
                  helper="Shows the user's join date pill on the right (e.g. 21st Oct 2026)."
                  value={formData.memberSinceLabel}
                  onChange={(e) => handleChange("memberSinceLabel", e.target.value)}
                  placeholder="Member Since"
                />
              </div>

              {/* Row 2: Email Address */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-3">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    2
                  </span>
                  Row 2 — Email Address (Added &amp; Not Added States)
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FieldInput
                    fieldKey="accountEmailLabel"
                    label="Row Label"
                    value={formData.accountEmailLabel}
                    onChange={(e) => handleChange("accountEmailLabel", e.target.value)}
                    placeholder="Email Address"
                  />
                  <FieldInput
                    fieldKey="badgeEmailAddedText"
                    label="When Added (Green Pill)"
                    value={formData.badgeEmailAddedText}
                    onChange={(e) => handleChange("badgeEmailAddedText", e.target.value)}
                    placeholder="Added"
                  />
                  <FieldInput
                    fieldKey="badgeAddEmailText"
                    label="When Not Added (Amber Pill)"
                    value={formData.badgeAddEmailText}
                    onChange={(e) => handleChange("badgeAddEmailText", e.target.value)}
                    placeholder="Add email"
                  />
                </div>
              </div>

              {/* Row 3: Phone Number */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-3">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    3
                  </span>
                  Row 3 — Phone Number (Added &amp; Not Added States)
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FieldInput
                    fieldKey="accountPhoneLabel"
                    label="Row Label"
                    value={formData.accountPhoneLabel}
                    onChange={(e) => handleChange("accountPhoneLabel", e.target.value)}
                    placeholder="Phone Number"
                  />
                  <FieldInput
                    fieldKey="badgePhoneAddedText"
                    label="When Added (Green Pill)"
                    value={formData.badgePhoneAddedText}
                    onChange={(e) => handleChange("badgePhoneAddedText", e.target.value)}
                    placeholder="Added"
                  />
                  <FieldInput
                    fieldKey="badgeAddPhoneText"
                    label="When Not Added (Amber Pill)"
                    value={formData.badgeAddPhoneText}
                    onChange={(e) => handleChange("badgeAddPhoneText", e.target.value)}
                    placeholder="Add phone"
                  />
                </div>
              </div>

              {/* Row 4: Account Status */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-3">
                <p className="text-xs font-bold text-text-primary flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan/15 text-cyan text-[11px]">
                    4
                  </span>
                  Row 4 — Account Status
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="accountStatusLabel"
                    label="Row Label"
                    value={formData.accountStatusLabel}
                    onChange={(e) => handleChange("accountStatusLabel", e.target.value)}
                    placeholder="Account Status"
                  />
                  <FieldInput
                    fieldKey="accountStatusValue"
                    label="Status Pill Text (Green)"
                    value={formData.accountStatusValue}
                    onChange={(e) => handleChange("accountStatusValue", e.target.value)}
                    placeholder="Active"
                  />
                </div>
              </div>
            </Card>
          )}

          {/* 4. Security */}
          {activeSubTab === "security" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                  <Shield size={16} className="text-cyan" />
                  4. Security Card (Security &amp; Privacy Tab)
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  First card shown when the user selects <strong>Security &amp; Privacy</strong> in their Profile sidebar.
                </p>
              </div>

              <FieldInput
                fieldKey="securityTitle"
                label="Card Heading"
                value={formData.securityTitle}
                onChange={(e) => handleChange("securityTitle", e.target.value)}
                placeholder="Security"
              />

              {/* State A: Create Password (Button + Expanded Form) */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-text-primary">
                    State A: Create Password (Button + Expanded Form)
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewHasPassword(false);
                      setPreviewSecurityExpanded(true);
                    }}
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border transition-colors ${
                      !previewHasPassword
                        ? "border-cyan bg-cyan text-white"
                        : "border-border text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Preview Create
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="createPasswordButtonText"
                    label="Trigger Button Text"
                    value={formData.createPasswordButtonText}
                    onChange={(e) => handleChange("createPasswordButtonText", e.target.value)}
                    placeholder="Create Password"
                  />
                  <FieldInput
                    fieldKey="createPasswordDescription"
                    label="Helper Description"
                    value={formData.createPasswordDescription}
                    onChange={(e) => handleChange("createPasswordDescription", e.target.value)}
                    placeholder="Create a password so this account can also sign in with email and password."
                  />
                  <FieldInput
                    fieldKey="createPasswordFieldLabel"
                    label="Password Input Label"
                    value={formData.createPasswordFieldLabel}
                    onChange={(e) => handleChange("createPasswordFieldLabel", e.target.value)}
                    placeholder="Create Password"
                  />
                  <FieldInput
                    fieldKey="reenterPasswordFieldLabel"
                    label="Re-enter Input Label"
                    value={formData.reenterPasswordFieldLabel}
                    onChange={(e) => handleChange("reenterPasswordFieldLabel", e.target.value)}
                    placeholder="Re-enter Password"
                  />
                  <FieldInput
                    fieldKey="createPasswordSubmitText"
                    className="sm:col-span-2"
                    label="Submit Button Text (Inside Form)"
                    value={formData.createPasswordSubmitText}
                    onChange={(e) => handleChange("createPasswordSubmitText", e.target.value)}
                    placeholder="Create Password"
                  />
                </div>
              </div>

              {/* State B: Change Password (Button + Expanded Form) */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-text-primary">
                    State B: Change Password (Button + Expanded Form)
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewHasPassword(true);
                      setPreviewSecurityExpanded(true);
                    }}
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border transition-colors ${
                      previewHasPassword
                        ? "border-cyan bg-cyan text-white"
                        : "border-border text-text-muted hover:text-text-primary"
                    }`}
                  >
                    Preview Change
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="changePasswordButtonText"
                    label="Trigger Button Text"
                    value={formData.changePasswordButtonText}
                    onChange={(e) => handleChange("changePasswordButtonText", e.target.value)}
                    placeholder="Change Password"
                  />
                  <FieldInput
                    fieldKey="securityDescription"
                    label="Helper Description"
                    value={formData.securityDescription}
                    onChange={(e) => handleChange("securityDescription", e.target.value)}
                    placeholder="Keep your account secure with a strong password."
                  />
                  <FieldInput
                    fieldKey="currentPasswordFieldLabel"
                    label="Current Password Label"
                    value={formData.currentPasswordFieldLabel}
                    onChange={(e) => handleChange("currentPasswordFieldLabel", e.target.value)}
                    placeholder="Current Password"
                  />
                  <FieldInput
                    fieldKey="newPasswordFieldLabel"
                    label="New Password Label"
                    value={formData.newPasswordFieldLabel}
                    onChange={(e) => handleChange("newPasswordFieldLabel", e.target.value)}
                    placeholder="New Password"
                  />
                  <FieldInput
                    fieldKey="confirmNewPasswordFieldLabel"
                    label="Confirm New Password Label"
                    value={formData.confirmNewPasswordFieldLabel}
                    onChange={(e) => handleChange("confirmNewPasswordFieldLabel", e.target.value)}
                    placeholder="Confirm New Password"
                  />
                  <FieldInput
                    fieldKey="updatePasswordSubmitText"
                    label="Submit Button Text (Inside Form)"
                    value={formData.updatePasswordSubmitText}
                    onChange={(e) => handleChange("updatePasswordSubmitText", e.target.value)}
                    placeholder="Update Password"
                  />
                </div>
              </div>

              {/* Shared Security Form Texts */}
              <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-4">
                <p className="text-xs font-bold text-text-primary">
                  Shared Form Texts (Rules Helper &amp; Cancel Button)
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldInput
                    fieldKey="passwordRulesHelperText"
                    label="Password Rules Helper Line"
                    value={formData.passwordRulesHelperText}
                    onChange={(e) => handleChange("passwordRulesHelperText", e.target.value)}
                    placeholder="Min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char"
                  />
                  <FieldInput
                    fieldKey="securityCancelButtonText"
                    label="Cancel Button Text"
                    value={formData.securityCancelButtonText}
                    onChange={(e) => handleChange("securityCancelButtonText", e.target.value)}
                    placeholder="Cancel"
                  />
                </div>
              </div>
            </Card>
          )}

          {/* 5. Account Deletion */}
          {activeSubTab === "deletion" && (
            <Card className="border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-sm font-bold text-red-500 flex items-center gap-2">
                  <AlertTriangle size={16} className="text-red-500" />
                  5. Account Deletion Card &amp; Confirmation Modal
                </h3>
                <p className="text-xs text-text-muted mt-1">
                  Second card shown under <strong>Security &amp; Privacy</strong>, plus the two-step confirmation popup texts.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldInput
                  fieldKey="deletionTitle"
                  label="Card Heading"
                  value={formData.deletionTitle}
                  onChange={(e) => handleChange("deletionTitle", e.target.value)}
                  placeholder="Account Deletion"
                />
                <FieldInput
                  fieldKey="deleteAccountButtonText"
                  label="Delete Button Text"
                  value={formData.deleteAccountButtonText}
                  onChange={(e) => handleChange("deleteAccountButtonText", e.target.value)}
                  placeholder="Delete Account"
                />
                <FieldInput
                  fieldKey="deletionDescription"
                  className="sm:col-span-2"
                  label="Warning Description"
                  value={formData.deletionDescription}
                  onChange={(e) => handleChange("deletionDescription", e.target.value)}
                  placeholder="Permanently delete your account and all associated profile data."
                />
                <FieldInput
                  fieldKey="deleteModalTitle"
                  label="Verification Modal Title (Step 1)"
                  value={formData.deleteModalTitle}
                  onChange={(e) => handleChange("deleteModalTitle", e.target.value)}
                  placeholder="Verify Your Identity"
                />
                <FieldInput
                  fieldKey="deleteModalSubtitle"
                  label="Verification Modal Subtitle (Step 1)"
                  value={formData.deleteModalSubtitle}
                  onChange={(e) => handleChange("deleteModalSubtitle", e.target.value)}
                  placeholder="For your security, please verify your identity..."
                />
                <FieldInput
                  fieldKey="deleteConfirmTitle"
                  label="Final Confirmation Title (Step 2)"
                  value={formData.deleteConfirmTitle}
                  onChange={(e) => handleChange("deleteConfirmTitle", e.target.value)}
                  placeholder="Are you sure?"
                />
                <FieldInput
                  fieldKey="deleteConfirmSubtitle"
                  label="Final Confirmation Subtitle (Step 2)"
                  value={formData.deleteConfirmSubtitle}
                  onChange={(e) => handleChange("deleteConfirmSubtitle", e.target.value)}
                  placeholder="This action cannot be undone..."
                />
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Live Frontend Preview (Independent Scroll) */}
        <div className="xl:sticky xl:top-20">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm flex flex-col gap-3 xl:max-h-[calc(100vh-120px)]">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Live Website Preview
              </span>
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPreviewTab("profile")}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    previewTab === "profile"
                      ? "bg-cyan text-white"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  {formData.profileOverviewTabText || "Profile & Overview"}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("security")}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    previewTab === "security"
                      ? "bg-cyan text-white"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  {formData.securityPrivacyTabText || "Security & Privacy"}
                </button>
              </div>
            </div>

            {/* Warm Cream Client UI Simulation (preserved cleanly in dark & light admin mode) */}
            <div
              data-tone-preserve="true"
              style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
              className="rounded-2xl border border-[#2D2B22]/15 p-3.5 space-y-3 shadow-inner xl:overflow-y-auto xl:flex-1 xl:min-h-0"
            >
              {/* Back button bar */}
              <div>
                <span
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold shadow-[2px_3px_6px_rgba(45,43,34,0.18),-2px_-2px_5px_rgba(255,255,255,0.45)]"
                >
                  <ArrowLeft size={11} />
                  Back
                </span>
              </div>

              {/* Simulated Left Sidebar Card */}
              <div
                style={{ backgroundColor: "#EEDFC7" }}
                className={`rounded-2xl p-3.5 shadow-[4px_4px_12px_rgba(45,43,34,0.18),-3px_-3px_10px_rgba(255,255,255,0.4)] transition-all ${
                  activeSubTab === "header" ? "ring-2 ring-[#607938]" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#EEDFC7] bg-[#dfd2bc] text-[#607938]">
                    <User size={20} />
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#607938] text-white">
                      <Camera size={9} />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[#2D2B22] truncate">
                        yash raj singh
                      </span>
                      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#607938] text-white">
                        <Check size={8} />
                      </span>
                    </div>
                    <PreviewClick
                      field="profileActiveBadgeText"
                      onJump={jumpToField}
                      className="mt-1 inline-block rounded-full border border-[#607938]/30 bg-[#607938]/15 px-2 py-0.5 text-[10px] font-bold text-[#4e632d]"
                    >
                      {formData.profileActiveBadgeText || "Profile Active"}
                    </PreviewClick>
                  </div>
                </div>

                {/* Mini sidebar nav tabs */}
                <div className="mt-3 pt-2.5 border-t border-[#2D2B22]/10 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTab("profile");
                      jumpToField("profileOverviewTabText");
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold transition-all cursor-pointer ${
                      previewTab === "profile"
                        ? "bg-[#EEDFC7] text-[#607938] shadow-[inset_2px_2px_4px_rgba(45,43,34,0.2)]"
                        : "text-[#6E6A59]"
                    }`}
                  >
                    <User size={11} /> {formData.profileOverviewTabText || "Profile & Overview"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTab("security");
                      jumpToField("securityPrivacyTabText");
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold transition-all cursor-pointer ${
                      previewTab === "security"
                        ? "bg-[#EEDFC7] text-[#607938] shadow-[inset_2px_2px_4px_rgba(45,43,34,0.2)]"
                        : "text-[#6E6A59]"
                    }`}
                  >
                    <Shield size={11} /> {formData.securityPrivacyTabText || "Security & Privacy"}
                  </button>
                </div>
              </div>

              {/* VIEW A: Profile & Overview (Personal Info + Account Overview) */}
              {previewTab === "profile" ? (
                <div className="space-y-3">
                  {/* Card 1: Personal Information */}
                  <div
                    style={{ backgroundColor: "#EEDFC7" }}
                    className={`rounded-2xl p-3.5 shadow-[4px_4px_12px_rgba(45,43,34,0.18),-3px_-3px_10px_rgba(255,255,255,0.4)] space-y-2.5 transition-all ${
                      activeSubTab === "personal" ? "ring-2 ring-[#607938]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2 border-b border-[#2D2B22]/10 pb-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#dfd2bc] text-[#607938]">
                        <User size={12} />
                      </span>
                      <PreviewClick field="personalInfoTitle" onJump={jumpToField} className="text-xs font-extrabold text-[#2D2B22]">
                        {formData.personalInfoTitle || "Personal Information"}
                      </PreviewClick>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <PreviewClick field="fullNameLabel" onJump={jumpToField} className="font-semibold text-[#6E6A59] block mb-0.5">
                          {formData.fullNameLabel || "Full Name"}
                        </PreviewClick>
                        <PreviewClick
                          field="fullNamePlaceholder"
                          onJump={jumpToField}
                          className="block rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#2D2B22] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] truncate"
                        >
                          {formData.fullNamePlaceholder || "Enter your full name"}
                        </PreviewClick>
                      </div>
                      <div>
                        <PreviewClick field="emailAddressLabel" onJump={jumpToField} className="font-semibold text-[#6E6A59] block mb-0.5">
                          {formData.emailAddressLabel || "Email Address"}
                        </PreviewClick>
                        <PreviewClick
                          field="emailPlaceholder"
                          onJump={jumpToField}
                          className="block rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#6E6A59] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] truncate"
                        >
                          {formData.emailPlaceholder || "Enter email address"}
                        </PreviewClick>
                        <PreviewClick field="emailHelperText" onJump={jumpToField} className="mt-0.5 block text-[9px] text-[#6E6A59] truncate">
                          {formData.emailHelperText || "Email cannot be changed"}
                        </PreviewClick>
                      </div>
                      <div className="col-span-2">
                        <PreviewClick field="mobileNumberLabel" onJump={jumpToField} className="font-semibold text-[#6E6A59] block mb-0.5">
                          {formData.mobileNumberLabel || "Mobile Number"}
                        </PreviewClick>
                        <div className="flex gap-1.5">
                          <PreviewClick
                            field="phoneCountrySearchPlaceholder"
                            onJump={jumpToField}
                            className="rounded-lg bg-[#dfd2bc]/75 px-2 py-1.5 text-[#2D2B22] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] font-semibold"
                          >
                            🇮🇳 +91
                          </PreviewClick>
                          <PreviewClick
                            field="phonePlaceholder"
                            onJump={jumpToField}
                            className="flex-1 rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#6E6A59] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] truncate"
                          >
                            {formData.phonePlaceholder || "Enter phone number"}
                          </PreviewClick>
                        </div>
                        <PreviewClick field="phoneOtpSelectHelperText" onJump={jumpToField} className="mt-0.5 block text-[9px] text-[#6E6A59]">
                          {formData.phoneOtpSelectHelperText ||
                            "Choose a country code and enter a 10-digit mobile number."}
                        </PreviewClick>
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-[#2D2B22]/12 bg-[#dfd2bc]/45 px-2.5 py-1.5 shadow-[inset_1px_1px_3px_rgba(45,43,34,0.12)]">
                          <PreviewClick field="phoneOtpConfirmPrompt" onJump={jumpToField} className="text-[9px] font-medium text-[#2D2B22] leading-tight">
                            {formData.phoneOtpConfirmPrompt ||
                              "Send an OTP to confirm this mobile number."}
                          </PreviewClick>
                          <PreviewClick
                            field="sendOtpButtonText"
                            onJump={jumpToField}
                            style={{ backgroundColor: "#607938", color: "#ffffff" }}
                            className="shrink-0 rounded-md px-2 py-1 text-[9px] font-bold"
                          >
                            {formData.sendOtpButtonText || "Send OTP"}
                          </PreviewClick>
                        </div>
                      </div>
                      <div>
                        <PreviewClick field="ageLabel" onJump={jumpToField} className="font-semibold text-[#6E6A59] block mb-0.5">
                          {formData.ageLabel || "Age"}
                        </PreviewClick>
                        <PreviewClick
                          field="agePlaceholder"
                          onJump={jumpToField}
                          className="block rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#6E6A59] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] truncate"
                        >
                          {formData.agePlaceholder || "Enter your age"}
                        </PreviewClick>
                      </div>
                      <div>
                        <PreviewClick field="genderLabel" onJump={jumpToField} className="font-semibold text-[#6E6A59] block mb-0.5">
                          {formData.genderLabel || "Gender"}
                        </PreviewClick>
                        <PreviewClick
                          field="genderOptionMale"
                          onJump={jumpToField}
                          className="block rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#2D2B22] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] truncate"
                        >
                          {formData.genderOptionMale || "Male"}
                        </PreviewClick>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Account Overview */}
                  <div
                    style={{ backgroundColor: "#EEDFC7" }}
                    className={`rounded-2xl p-3.5 shadow-[4px_4px_12px_rgba(45,43,34,0.18),-3px_-3px_10px_rgba(255,255,255,0.4)] space-y-2 transition-all ${
                      activeSubTab === "account" ? "ring-2 ring-[#607938]" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#2D2B22]/10 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#dfd2bc] text-[#607938]">
                          <BadgeCheck size={12} />
                        </span>
                        <PreviewClick field="accountOverviewTitle" onJump={jumpToField} className="text-xs font-extrabold text-[#2D2B22]">
                          {formData.accountOverviewTitle || "Account Overview"}
                        </PreviewClick>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewOverviewFlipped((v) => !v)}
                        className="rounded-full border border-[#2D2B22]/15 bg-[#dfd2bc] px-2 py-0.5 text-[9px] font-bold text-[#2D2B22] hover:bg-[#d5c6ad] transition-colors cursor-pointer"
                        title="Toggle Added / Not Added states in preview"
                      >
                        {previewOverviewFlipped ? "Show Missing Phone" : "Show Missing Email"}
                      </button>
                    </div>

                    <div className="divide-y divide-[#2D2B22]/10 text-[10px]">
                      <div className="flex items-center justify-between py-1.5">
                        <PreviewClick field="memberSinceLabel" onJump={jumpToField} className="flex items-center gap-1.5 font-semibold text-[#6E6A59]">
                          <CalendarDays size={11} /> {formData.memberSinceLabel || "Member Since"}
                        </PreviewClick>
                        <span className="rounded-full border border-[#2D2B22]/15 bg-[#dfd2bc] px-2 py-0.5 font-bold text-[#2D2B22]">
                          21st Oct 2026
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1.5">
                        <PreviewClick field="accountEmailLabel" onJump={jumpToField} className="flex items-center gap-1.5 font-semibold text-[#6E6A59]">
                          <Mail size={11} /> {formData.accountEmailLabel || "Email Address"}
                        </PreviewClick>
                        {previewOverviewFlipped ? (
                          <PreviewClick
                            field="badgeAddEmailText"
                            onJump={jumpToField}
                            className="rounded-full border border-[#b45309]/30 bg-[#b45309]/15 px-2 py-0.5 font-bold text-[#92400e]"
                          >
                            {formData.badgeAddEmailText || "Add email"}
                          </PreviewClick>
                        ) : (
                          <PreviewClick
                            field="badgeEmailAddedText"
                            onJump={jumpToField}
                            className="rounded-full border border-[#607938]/30 bg-[#607938]/15 px-2 py-0.5 font-bold text-[#4e632d]"
                          >
                            {formData.badgeEmailAddedText || formData.badgeAddedText || "Added"}
                          </PreviewClick>
                        )}
                      </div>
                      <div className="flex items-center justify-between py-1.5">
                        <PreviewClick field="accountPhoneLabel" onJump={jumpToField} className="flex items-center gap-1.5 font-semibold text-[#6E6A59]">
                          <Phone size={11} /> {formData.accountPhoneLabel || "Phone Number"}
                        </PreviewClick>
                        {previewOverviewFlipped ? (
                          <PreviewClick
                            field="badgePhoneAddedText"
                            onJump={jumpToField}
                            className="rounded-full border border-[#607938]/30 bg-[#607938]/15 px-2 py-0.5 font-bold text-[#4e632d]"
                          >
                            {formData.badgePhoneAddedText || formData.badgeAddedText || "Added"}
                          </PreviewClick>
                        ) : (
                          <PreviewClick
                            field="badgeAddPhoneText"
                            onJump={jumpToField}
                            className="rounded-full border border-[#b45309]/30 bg-[#b45309]/15 px-2 py-0.5 font-bold text-[#92400e]"
                          >
                            {formData.badgeAddPhoneText || "Add phone"}
                          </PreviewClick>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-1.5">
                        <PreviewClick field="accountStatusLabel" onJump={jumpToField} className="flex items-center gap-1.5 font-semibold text-[#6E6A59]">
                          <Shield size={11} /> {formData.accountStatusLabel || "Account Status"}
                        </PreviewClick>
                        <PreviewClick
                          field="accountStatusValue"
                          onJump={jumpToField}
                          className="rounded-full border border-[#607938]/30 bg-[#607938]/15 px-2 py-0.5 font-bold text-[#4e632d]"
                        >
                          {formData.accountStatusValue || "Active"}
                        </PreviewClick>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* VIEW B: Security & Privacy (Security + Account Deletion) */
                <div className="space-y-3">
                  {/* Card 3: Security */}
                  <div
                    style={{ backgroundColor: "#EEDFC7" }}
                    className={`rounded-2xl p-3.5 shadow-[4px_4px_12px_rgba(45,43,34,0.18),-3px_-3px_10px_rgba(255,255,255,0.4)] space-y-2.5 transition-all ${
                      activeSubTab === "security" ? "ring-2 ring-[#607938]" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#2D2B22]/10 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#dfd2bc] text-[#607938]">
                          <Shield size={12} />
                        </span>
                        <PreviewClick field="securityTitle" onJump={jumpToField} className="text-xs font-extrabold text-[#2D2B22]">
                          {formData.securityTitle || "Security"}
                        </PreviewClick>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewSecurityExpanded((v) => !v)}
                        className="rounded-full border border-[#2D2B22]/15 bg-[#dfd2bc] px-2 py-0.5 text-[9px] font-bold text-[#2D2B22] hover:bg-[#d5c6ad] transition-colors cursor-pointer"
                      >
                        {previewSecurityExpanded ? "Collapse Form" : "Open Form"}
                      </button>
                    </div>
                    <p className="text-[10px] leading-relaxed text-[#6E6A59]">
                      <PreviewClick
                        field={previewHasPassword ? "securityDescription" : "createPasswordDescription"}
                        onJump={jumpToField}
                      >
                        {previewHasPassword
                          ? formData.securityDescription ||
                            "Keep your account secure with a strong password."
                          : formData.createPasswordDescription ||
                            "Create a password so this account can also sign in with email and password."}
                      </PreviewClick>
                    </p>
                    {!previewSecurityExpanded ? (
                      <div className="w-full rounded-xl bg-[#dfd2bc] py-2 text-center text-[11px] font-bold text-[#607938] shadow-[2px_3px_6px_rgba(45,43,34,0.18)] flex items-center justify-center gap-1.5">
                        <KeyRound size={12} />
                        <PreviewClick
                          field={previewHasPassword ? "changePasswordButtonText" : "createPasswordButtonText"}
                          onJump={jumpToField}
                        >
                          {previewHasPassword
                            ? formData.changePasswordButtonText || "Change Password"
                            : formData.createPasswordButtonText || "Create Password"}
                        </PreviewClick>
                      </div>
                    ) : (
                      <div className="space-y-2 text-[10px]">
                        {previewHasPassword && (
                          <div>
                            <PreviewClick field="currentPasswordFieldLabel" onJump={jumpToField} className="font-semibold text-[#6E6A59] block mb-0.5">
                              {formData.currentPasswordFieldLabel || "Current Password"}
                            </PreviewClick>
                            <div className="rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#6E6A59] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)]">
                              ........
                            </div>
                          </div>
                        )}
                        <div>
                          <PreviewClick
                            field={previewHasPassword ? "newPasswordFieldLabel" : "createPasswordFieldLabel"}
                            onJump={jumpToField}
                            className="font-semibold text-[#6E6A59] block mb-0.5"
                          >
                            {previewHasPassword
                              ? formData.newPasswordFieldLabel || "New Password"
                              : formData.createPasswordFieldLabel || "Create Password"}
                          </PreviewClick>
                          <div className="rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#6E6A59] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)]">
                            ........
                          </div>
                          <PreviewClick field="passwordRulesHelperText" onJump={jumpToField} className="mt-0.5 block text-[9px] text-[#6E6A59]">
                            {formData.passwordRulesHelperText ||
                              "Min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char"}
                          </PreviewClick>
                        </div>
                        <div>
                          <PreviewClick
                            field={previewHasPassword ? "confirmNewPasswordFieldLabel" : "reenterPasswordFieldLabel"}
                            onJump={jumpToField}
                            className="font-semibold text-[#6E6A59] block mb-0.5"
                          >
                            {previewHasPassword
                              ? formData.confirmNewPasswordFieldLabel || "Confirm New Password"
                              : formData.reenterPasswordFieldLabel || "Re-enter Password"}
                          </PreviewClick>
                          <div className="rounded-lg bg-[#dfd2bc]/75 px-2.5 py-1.5 text-[#6E6A59] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)]">
                            ........
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <PreviewClick
                            field="securityCancelButtonText"
                            onJump={jumpToField}
                            className="rounded-lg bg-[#dfd2bc] py-1.5 text-center text-[10px] font-bold text-[#2D2B22] shadow-[2px_2px_5px_rgba(45,43,34,0.16)]"
                          >
                            {formData.securityCancelButtonText || "Cancel"}
                          </PreviewClick>
                          <PreviewClick
                            field={previewHasPassword ? "updatePasswordSubmitText" : "createPasswordSubmitText"}
                            onJump={jumpToField}
                            style={{ backgroundColor: "#607938", color: "#ffffff" }}
                            className="rounded-lg py-1.5 text-center text-[10px] font-bold shadow-[2px_2px_5px_rgba(45,43,34,0.2)] flex items-center justify-center gap-1"
                          >
                            <KeyRound size={10} />
                            <span>
                              {previewHasPassword
                                ? formData.updatePasswordSubmitText || "Update Password"
                                : formData.createPasswordSubmitText || "Create Password"}
                            </span>
                          </PreviewClick>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 4: Account Deletion */}
                  <div
                    style={{ backgroundColor: "#EEDFC7" }}
                    className={`rounded-2xl p-3.5 shadow-[4px_4px_12px_rgba(45,43,34,0.18),-3px_-3px_10px_rgba(255,255,255,0.4)] space-y-2.5 transition-all ${
                      activeSubTab === "deletion" ? "ring-2 ring-red-500" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2 border-b border-[#2D2B22]/10 pb-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#dfd2bc] text-[#607938]">
                        <AlertTriangle size={12} />
                      </span>
                      <PreviewClick field="deletionTitle" onJump={jumpToField} className="text-xs font-extrabold text-[#2D2B22]">
                        {formData.deletionTitle || "Account Deletion"}
                      </PreviewClick>
                    </div>
                    <p className="text-[10px] leading-relaxed text-[#6E6A59]">
                      <PreviewClick field="deletionDescription" onJump={jumpToField}>
                        {formData.deletionDescription ||
                          "Permanently delete your account and all associated profile data."}
                      </PreviewClick>
                    </p>
                    <PreviewClick
                      field="deleteAccountButtonText"
                      onJump={jumpToField}
                      className="rounded-xl bg-[#e3cfc1] py-2 text-center text-[11px] font-bold text-[#c2410c] shadow-[2px_3px_6px_rgba(45,43,34,0.18)] flex items-center justify-center gap-1.5"
                    >
                      <AlertTriangle size={12} />
                      <span>{formData.deleteAccountButtonText || "Delete Account"}</span>
                    </PreviewClick>
                  </div>
                </div>
              )}
            </div>

            <p className="text-[11px] text-text-muted text-center shrink-0">
              Click any text in the preview to jump straight to its input box.
            </p>
          </div>
        </div>
      </div>
    </div>
    </FieldEditorContext.Provider>
  );
}
