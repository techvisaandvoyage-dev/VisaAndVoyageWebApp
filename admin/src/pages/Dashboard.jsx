// ============================================================
//  Admin Dashboard Page
//  Sections:
//  1. Analytics overview (4 stat cards + Recharts line chart)
//  2. Applications management table (search, filter, status update)
//  3. Country Manager (add/edit countries via modal)
// ============================================================
import { useState, useRef, useEffect, useMemo, Fragment, lazy, Suspense } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  BarChart2, TrendingUp, DollarSign, Clock, CheckCircle, CheckCheck, Smile, Send, MoreVertical,
  Search, Filter, ChevronDown, ChevronLeft, Plus, Edit3,
  MapPin, Globe, Users, FileText, X, Save, AlertCircle, UploadCloud, Image as ImageIcon, Settings, CreditCard, IndianRupee, Sliders, HelpCircle, BookOpen,
  ExternalLink, GalleryVertical, BadgeCheck, ShieldCheck, ListChecks, ScrollText, CalendarDays, MessageSquare, RotateCcw,
  Briefcase, Banknote, GraduationCap, Stethoscope, Stamp, Receipt, Home, Car, HeartHandshake, Plane, Building2, Zap, Lock,
  Mail, Youtube, Linkedin, Link as LinkIcon, MessageCircle, Trash2, Loader2, ChevronRight, PanelBottom, LayoutTemplate,
  Info, ArrowLeft, ArrowUp, ArrowDown, Type, Eye, Tag, Bell, User, Check,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar, Legend,
} from "recharts";
import { AnimatePresence, motion } from "framer-motion";
import { StatusBadge, StatusDropdown } from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Modal from "../components/ui/Modal";
import Input, { Select, Textarea } from "../components/ui/Input";
const StaticPagesManager = lazy(() => import("../components/cms/StaticPagesManager"));
const BlogAdminPanel = lazy(() => import("../components/blog/BlogAdminPanel"));
const HeaderTypographyStudio = lazy(() => import("../components/admin/HeaderTypographyStudio"));
import {
  HeaderTypographySectionWrappers,
  BodyTypographySectionWrapper,
} from "../components/admin/HeaderTypographySectionWrappers";
const StartApplicationAndPaymentSections = lazy(() => import("../components/controls/StartApplicationAndPaymentSections"));
const BodyUploadAndRazorpaySections = lazy(() => import("../components/controls/BodyHeroAndUploadSections").then((m) => ({ default: m.BodyUploadAndRazorpaySections })));
const BodyHeroLandingSections = lazy(() => import("../components/controls/BodyHeroAndUploadSections").then((m) => ({ default: m.BodyHeroLandingSections })));
const LegacyPricingFeeSections = lazy(() => import("../components/controls/LegacyDocsAndPricingSections").then((m) => ({ default: m.LegacyPricingFeeSections })));
const LegacyGlobalDocsSections = lazy(() => import("../components/controls/LegacyDocsAndPricingSections").then((m) => ({ default: m.LegacyGlobalDocsSections })));
const CountryEditModal = lazy(() => import("../components/controls/CountryEditModal"));
const SeoManagerPanel = lazy(() => import("../components/admin/SeoManagerPanel"));
const AuthorizedAdminsManager = lazy(() => import("../components/admin/AuthorizedAdminsManager"));
const DatabaseBackupManager = lazy(() => import("../components/admin/DatabaseBackupManager"));
const AdminThemePanel = lazy(() => import("../components/admin/AdminThemePanel"));
const UserProfileEditor = lazy(() => import("../components/admin/UserProfileEditor"));
const UserDashboardEditor = lazy(() => import("../components/admin/UserDashboardEditor"));
import ApplicationsTable from "../components/application/ApplicationsTable";
import ThemeSelect from "../components/ui/ThemeSelect";
import ProfileAvatar from "../components/ui/ProfileAvatar";
import { getApplicationStatusOverview } from "../components/application/ApplicationStatusCell";
const ApplicationDetailsDrawer = lazy(() => import("../components/application/ApplicationDetailsDrawer"));
const AnalyticsPage = lazy(() => import("./admin/AnalyticsPage"));
const VisitorAnalyticsPage = lazy(() => import("./admin/VisitorAnalyticsPage"));
const RegisteredUsersPage = lazy(() => import("./admin/RegisteredUsersPage"));
const AuditLogsPage = lazy(() => import("./admin/AuditLogsPage"));
const PaymentsPage = lazy(() => import("./admin/PaymentsPage"));
const VisaTypesManager = lazy(() => import("../components/controls/VisaTypesManager"));
import CountryVisibilitySelector from "../components/controls/CountryVisibilitySelector";
const VisaInformationPageSections = lazy(() => import("../components/controls/VisaInformationPageSections"));
const FooterAdminSections = lazy(() => import("../components/controls/FooterAdminSections"));
const SupportChatWorkspace = lazy(() => import("../components/chat/SupportChatWorkspace"));
const CustomerSupportWidgetSettings = lazy(() => import("../components/chat/CustomerSupportWidgetSettings"));
const SiteMaintenanceSettings = lazy(() => import("../components/admin/SiteMaintenanceSettings"));
const WebsiteThemeSettings = lazy(() => import("../components/admin/WebsiteThemeSettings"));
import {
  DEFAULT_FRONTEND_TYPOGRAPHY,
  sanitizeFrontendTypographyState,
} from "../constants/typographyConfig";
const FeeUpdateManager = lazy(() => import("../components/controls/FeeUpdateManager"));
const VisaDetailsTable = lazy(() => import("../components/controls/VisaDetailsTable"));
import FeeScopeConfigSection from "../components/controls/FeeScopeConfigSection";
import VisaTypeScopeConfigSection from "../components/controls/VisaTypeScopeConfigSection";
import AdminLayout from "../layouts/AdminLayout";
import { ADMIN_DASHBOARD_TABS } from "../constants/adminMenu";
import { useUIStore } from "../store/uiStore";
import { useDataStore } from "../store/dataStore";
import { useAuthStore, api, SERVER_URL } from "../store/authStore";
import {
  hasAdminPermission,
  hasAnyAdminPermission,
  canAccessSection,
  filterControlGroupsByUser,
} from "../utils/adminPermissions";
import {
  ADMIN_COLLAB_EVENT,
  ADMIN_ACTIVITY_SIGNAL_EVENT,
  ADMIN_UNSEEN_SYNC_EVENT,
  emitCollabEvent,
  getLiveUnseenState,
  findUnreadPeerAppUpdate,
  findUnreadPeerSectionUpdate,
  countUnreadSectionKeysInNode,
  markSectionUpdatesRead,
  markAppUpdateRead,
  isAppNewlyCreated,
} from "../utils/adminCollabClient";
import SectionAuditStrip from "../components/admin/SectionAuditStrip";
import { ANALYTICS, MONTHLY_REVENUE } from "../data/bookings";
import { getCountrySearchHint, matchesCountrySearch } from "../utils/countrySearch";
import { getApplicationProgress, getEffectiveTravellerCount, resolveApplicationStatus } from "../utils/applicationProgress";
import { fmtDate } from "../utils/formatDate";

/**
 * Icon mapping for every built-in document key (mirrors `DOCUMENT_META` on the
 * client). Any custom doc the admin adds falls back to a generic FileText icon
 * since custom labels can't ship icons. Used by both the universal Required
 * Documents control card and the per-country edit modal's checklist.
 */
const DOCUMENT_ICON_MAP = {
  passport: FileText,
  oldPassport: FileText,
  photo: ImageIcon,
  idCard: CreditCard,
  panCard: CreditCard,
  drivingLicense: Car,
  birthCertificate: FileText,
  dobCertificate: FileText,
  marriageCertificate: HeartHandshake,
  educationCertificate: GraduationCap,
  employmentLetter: Briefcase,
  offerLetter: Briefcase,
  salarySlip: Receipt,
  form16: Receipt,
  taxReturn: Receipt,
  bankStatement: Banknote,
  bankCertificate: Banknote,
  propertyDocuments: Home,
  travelInsurance: ShieldCheck,
  healthInsurance: ShieldCheck,
  flightTicket: Plane,
  hotelBooking: Building2,
  itinerary: MapPin,
  coverLetter: FileText,
  invitationLetter: FileText,
  sponsorLetter: FileText,
  policeClearance: ScrollText,
  noObjectionCertificate: ScrollText,
  yellowFever: Stethoscope,
  covidVaccination: Stethoscope,
  visaApplicationForm: Stamp,
  businessLicense: Briefcase,
  companyRegistration: Briefcase,
};
const getDocumentIcon = (key) => DOCUMENT_ICON_MAP[key] || FileText;

const REMIX_ICON_SUGGESTIONS = [
  "ri-file-list-3-line",
  "ri-passport-line",
  "ri-camera-lens-line",
  "ri-id-card-line",
  "ri-file-edit-line",
  "ri-route-line",
  "ri-flight-takeoff-line",
  "ri-hotel-line",
  "ri-shield-check-line",
  "ri-bank-card-line",
  "ri-award-line",
  "ri-briefcase-4-line",
  "ri-mail-open-line",
  "ri-ticket-2-line",
];

const REMIX_ICON_PICKER_OPTIONS = Array.from(
  new Set([
    ...REMIX_ICON_SUGGESTIONS,
    "ri-article-line",
    "ri-bank-line",
    "ri-bookmark-3-line",
    "ri-book-open-line",
    "ri-building-2-line",
    "ri-calendar-check-line",
    "ri-calendar-event-line",
    "ri-checkbox-circle-line",
    "ri-clipboard-line",
    "ri-copper-diamond-line",
    "ri-customer-service-2-line",
    "ri-edit-box-line",
    "ri-file-3-line",
    "ri-file-chart-line",
    "ri-file-copy-2-line",
    "ri-file-download-line",
    "ri-file-info-line",
    "ri-file-paper-2-line",
    "ri-files-line",
    "ri-folders-line",
    "ri-global-line",
    "ri-government-line",
    "ri-health-book-line",
    "ri-heart-pulse-line",
    "ri-home-4-line",
    "ri-image-2-line",
    "ri-mail-send-line",
    "ri-map-pin-2-line",
    "ri-medal-line",
    "ri-money-rupee-circle-line",
    "ri-pages-line",
    "ri-phone-line",
    "ri-plane-line",
    "ri-road-map-line",
    "ri-safe-2-line",
    "ri-scales-3-line",
    "ri-search-eye-line",
    "ri-secure-payment-line",
    "ri-shield-star-line",
    "ri-suitcase-3-line",
    "ri-team-line",
    "ri-time-line",
    "ri-todo-line",
    "ri-truck-line",
    "ri-user-heart-line",
    "ri-visa-line",
  ])
);

const sanitizeRemixIconClass = (value) => {
  const icon = String(value ?? "").trim();
  if (!icon) return "";
  return /^ri-[a-z0-9-]+$/.test(icon) ? icon : "";
};

const IconPickerPreviewButton = ({
  icon,
  onClick,
  fallbackIcon: FallbackIcon = FileText,
  title = "Choose icon",
  className = "",
}) => {
  const sanitized = sanitizeRemixIconClass(icon);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-[46px] min-w-[56px] items-center justify-center rounded-xl border border-border bg-background text-cyan transition hover:border-cyan/40 hover:bg-surface-2 ${className}`}
      title={title}
      aria-label={title}
    >
      {sanitized ? <i className={`${sanitized} text-xl`} /> : <FallbackIcon size={18} className="text-text-muted" />}
    </button>
  );
};

// -- Recharts custom tooltip --------------------------------
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border border-border rounded-xl px-4 py-3 shadow-modal">
      <p className="text-xs font-semibold text-text-primary mb-2">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="text-xs" style={{ color: p.color }}>
          {p.name}: {p.dataKey === "revenue" ? `₹${p.value}` : p.value}
        </p>
      ))}
    </div>
  );
};

const formatPriceINR = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Not set yet";
  return `₹${amount.toLocaleString("en-IN")}`;
};

const formatVisitCount = (value) => {
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? count.toLocaleString("en-IN") : "0";
};

const normalizeScopeFeeValues = (value, fallback = null) => ({
  all:
    Number.isFinite(Number(value?.all))
      ? Number(value.all)
      : Number.isFinite(Number(fallback))
        ? Number(fallback)
        : null,
  single: Number.isFinite(Number(value?.single)) ? Number(value.single) : null,
  some: Number.isFinite(Number(value?.some)) ? Number(value.some) : null,
});

const normalizeFeeScopeTargets = (value, availableCountryIds = []) => {
  const availableIds = new Set((availableCountryIds || []).map((id) => String(id ?? "").trim()).filter(Boolean));
  const singleCountryId = String(value?.singleCountryId ?? "").trim();
  const someCountryIds = normalizeCountrySelectorIds(value?.someCountryIds).filter((id) => availableIds.has(id));
  return {
    singleCountryId: availableIds.has(singleCountryId) ? singleCountryId : "",
    someCountryIds,
  };
};

const buildFeeSaveAllDraft = (scopeValues, scopeTargets, fallbackAll = null) => ({
  allCountries: {
    amount:
      Number.isFinite(Number(scopeValues?.all))
        ? String(Number(scopeValues.all))
        : Number.isFinite(Number(fallbackAll))
          ? String(Number(fallbackAll))
          : "",
  },
  singleCountry: {
    countryId: String(scopeTargets?.singleCountryId ?? "").trim(),
    amount: Number.isFinite(Number(scopeValues?.single)) ? String(Number(scopeValues.single)) : "",
  },
  someCountries: {
    countryIds: normalizeCountrySelectorIds(scopeTargets?.someCountryIds),
    amount: Number.isFinite(Number(scopeValues?.some)) ? String(Number(scopeValues.some)) : "",
  },
});

const buildPickerCustomDraft = (value, suggestions = []) => {
  const normalizedValue = String(value ?? "").trim();
  if (normalizedValue && suggestions.includes(normalizedValue)) {
    return { picker: normalizedValue, custom: "" };
  }
  return { picker: "", custom: normalizedValue };
};

const resolvePickerOrCustomValue = (picker, custom) => {
  const trimmedCustom = String(custom ?? "").trim();
  if (trimmedCustom) return trimmedCustom;
  return String(picker ?? "").trim();
};

const buildVisaTypeSaveAllDraft = (scopeValues, scopeTargets) => ({
  allCountries: {
    ...buildPickerCustomDraft(scopeValues?.all, VISA_TYPE_SUGGESTIONS),
  },
  singleCountry: {
    countryId: "",
    ...buildPickerCustomDraft("", VISA_TYPE_SUGGESTIONS),
  },
  singleCountryOverrides: Array.isArray(scopeTargets?.singleCountryOverrides)
    ? scopeTargets.singleCountryOverrides
        .map((item) => ({
          countryId: String(item?.countryId ?? "").trim(),
          ...buildPickerCustomDraft(item?.visaType, VISA_TYPE_SUGGESTIONS),
        }))
        .filter((item) => item.countryId && resolvePickerOrCustomValue(item.picker, item.custom))
    : (() => {
        const legacyCountryId = String(scopeTargets?.singleCountryId ?? "").trim();
        const legacyVisaType = String(scopeValues?.single ?? "").trim();
        if (!legacyCountryId || !legacyVisaType) return [];
        return [
          {
            countryId: legacyCountryId,
            ...buildPickerCustomDraft(legacyVisaType, VISA_TYPE_SUGGESTIONS),
          },
        ];
      })(),
  singleCountryDraft: {
    countryId: "",
    ...buildPickerCustomDraft("", VISA_TYPE_SUGGESTIONS),
  },
  someCountries: {
    countryIds: normalizeCountrySelectorIds(scopeTargets?.someCountryIds),
    ...buildPickerCustomDraft(scopeValues?.some, VISA_TYPE_SUGGESTIONS),
  },
});

const buildLengthOfStaySaveAllDraft = (scopeValues, scopeTargets) => ({
  allCountries: {
    ...buildPickerCustomDraft(scopeValues?.all, LENGTH_OF_STAY_SUGGESTIONS),
  },
  singleCountry: {
    countryId: "",
    ...buildPickerCustomDraft("", LENGTH_OF_STAY_SUGGESTIONS),
  },
  singleCountryOverrides: Array.isArray(scopeTargets?.singleCountryOverrides)
    ? scopeTargets.singleCountryOverrides
        .map((item) => ({
          countryId: String(item?.countryId ?? "").trim(),
          ...buildPickerCustomDraft(item?.lengthOfStay, LENGTH_OF_STAY_SUGGESTIONS),
        }))
        .filter((item) => item.countryId && resolvePickerOrCustomValue(item.picker, item.custom))
    : (() => {
        const legacyCountryId = String(scopeTargets?.singleCountryId ?? "").trim();
        const legacyLengthOfStay = String(scopeValues?.single ?? "").trim();
        if (!legacyCountryId || !legacyLengthOfStay) return [];
        return [
          {
            countryId: legacyCountryId,
            ...buildPickerCustomDraft(legacyLengthOfStay, LENGTH_OF_STAY_SUGGESTIONS),
          },
        ];
      })(),
  singleCountryDraft: {
    countryId: "",
    ...buildPickerCustomDraft("", LENGTH_OF_STAY_SUGGESTIONS),
  },
  someCountries: {
    countryIds: normalizeCountrySelectorIds(scopeTargets?.someCountryIds),
    ...buildPickerCustomDraft(scopeValues?.some, LENGTH_OF_STAY_SUGGESTIONS),
  },
});

const buildEntryTypeSaveAllDraft = (scopeValues, scopeTargets) => ({
  allCountries: {
    ...buildPickerCustomDraft(scopeValues?.all, ENTRY_TYPE_SUGGESTIONS),
  },
  singleCountry: {
    countryId: "",
    ...buildPickerCustomDraft("", ENTRY_TYPE_SUGGESTIONS),
  },
  singleCountryOverrides: Array.isArray(scopeTargets?.singleCountryOverrides)
    ? scopeTargets.singleCountryOverrides
        .map((item) => ({
          countryId: String(item?.countryId ?? "").trim(),
          ...buildPickerCustomDraft(item?.entryType, ENTRY_TYPE_SUGGESTIONS),
        }))
        .filter((item) => item.countryId && resolvePickerOrCustomValue(item.picker, item.custom))
    : (() => {
        const legacyCountryId = String(scopeTargets?.singleCountryId ?? "").trim();
        const legacyEntryType = String(scopeValues?.single ?? "").trim();
        if (!legacyCountryId || !legacyEntryType) return [];
        return [
          {
            countryId: legacyCountryId,
            ...buildPickerCustomDraft(legacyEntryType, ENTRY_TYPE_SUGGESTIONS),
          },
        ];
      })(),
  singleCountryDraft: {
    countryId: "",
    ...buildPickerCustomDraft("", ENTRY_TYPE_SUGGESTIONS),
  },
  someCountries: {
    countryIds: normalizeCountrySelectorIds(scopeTargets?.someCountryIds),
    ...buildPickerCustomDraft(scopeValues?.some, ENTRY_TYPE_SUGGESTIONS),
  },
});

const buildValiditySaveAllDraft = (scopeValues, scopeTargets) => ({
  allCountries: {
    ...buildPickerCustomDraft(scopeValues?.all, VALIDITY_SUGGESTIONS),
  },
  singleCountry: {
    countryId: "",
    ...buildPickerCustomDraft("", VALIDITY_SUGGESTIONS),
  },
  singleCountryOverrides: Array.isArray(scopeTargets?.singleCountryOverrides)
    ? scopeTargets.singleCountryOverrides
        .map((item) => ({
          countryId: String(item?.countryId ?? "").trim(),
          ...buildPickerCustomDraft(item?.validity, VALIDITY_SUGGESTIONS),
        }))
        .filter((item) => item.countryId && resolvePickerOrCustomValue(item.picker, item.custom))
    : (() => {
        const legacyCountryId = String(scopeTargets?.singleCountryId ?? "").trim();
        const legacyValidity = String(scopeValues?.single ?? "").trim();
        if (!legacyCountryId || !legacyValidity) return [];
        return [
          {
            countryId: legacyCountryId,
            ...buildPickerCustomDraft(legacyValidity, VALIDITY_SUGGESTIONS),
          },
        ];
      })(),
  singleCountryDraft: {
    countryId: "",
    ...buildPickerCustomDraft("", VALIDITY_SUGGESTIONS),
  },
  someCountries: {
    countryIds: normalizeCountrySelectorIds(scopeTargets?.someCountryIds),
    ...buildPickerCustomDraft(scopeValues?.some, VALIDITY_SUGGESTIONS),
  },
});

const buildProcessingDaysSaveAllDraft = (scopeValues, scopeTargets) => ({
  allCountries: {
    ...buildPickerCustomDraft(scopeValues?.all, PROCESSING_DAYS_SUGGESTIONS),
  },
  singleCountry: {
    countryId: "",
    ...buildPickerCustomDraft("", PROCESSING_DAYS_SUGGESTIONS),
  },
  singleCountryOverrides: Array.isArray(scopeTargets?.singleCountryOverrides)
    ? scopeTargets.singleCountryOverrides
        .map((item) => ({
          countryId: String(item?.countryId ?? "").trim(),
          ...buildPickerCustomDraft(item?.processingDays, PROCESSING_DAYS_SUGGESTIONS),
        }))
        .filter((item) => item.countryId && resolvePickerOrCustomValue(item.picker, item.custom))
    : (() => {
        const legacyCountryId = String(scopeTargets?.singleCountryId ?? "").trim();
        const legacyProcessingDays = String(scopeValues?.single ?? "").trim();
        if (!legacyCountryId || !legacyProcessingDays) return [];
        return [
          {
            countryId: legacyCountryId,
            ...buildPickerCustomDraft(legacyProcessingDays, PROCESSING_DAYS_SUGGESTIONS),
          },
        ];
      })(),
  singleCountryDraft: {
    countryId: "",
    ...buildPickerCustomDraft("", PROCESSING_DAYS_SUGGESTIONS),
  },
  someCountries: {
    countryIds: normalizeCountrySelectorIds(scopeTargets?.someCountryIds),
    ...buildPickerCustomDraft(scopeValues?.some, PROCESSING_DAYS_SUGGESTIONS),
  },
});

const normalizeServiceFeeOverrideRows = (rows) =>
  Array.isArray(rows)
    ? rows
        .map((row) => ({
          countryId: String(row?.countryId ?? "").trim(),
          countryName: String(row?.countryName ?? "").trim(),
          amount: Number(row?.amount),
          updatedAt: row?.updatedAt || null,
        }))
        .filter((row) => row.countryId && row.countryName && Number.isFinite(row.amount) && row.amount > 0)
        .sort((a, b) => a.countryName.localeCompare(b.countryName))
    : [];

const serializeFeeSaveAllDraft = (draft) =>
  JSON.stringify({
    allCountries: {
      amount: String(draft?.allCountries?.amount ?? "").trim(),
    },
    singleCountry: {
      countryId: String(draft?.singleCountry?.countryId ?? "").trim(),
      amount: String(draft?.singleCountry?.amount ?? "").trim(),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      amount: String(draft?.someCountries?.amount ?? "").trim(),
    },
  });

const serializeVisaTypeSaveAllDraft = (draft) =>
  JSON.stringify({
    allCountries: {
      visaType: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        visaType: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.visaType)
      .sort((a, b) => a.countryId.localeCompare(b.countryId)),
    singleCountryDraft: {
      countryId: String(draft?.singleCountryDraft?.countryId ?? "").trim(),
      visaType: resolvePickerOrCustomValue(draft?.singleCountryDraft?.picker, draft?.singleCountryDraft?.custom),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      visaType: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

const serializeLengthOfStaySaveAllDraft = (draft) =>
  JSON.stringify({
    allCountries: {
      lengthOfStay: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        lengthOfStay: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.lengthOfStay)
      .sort((a, b) => a.countryId.localeCompare(b.countryId)),
    singleCountryDraft: {
      countryId: String(draft?.singleCountryDraft?.countryId ?? "").trim(),
      lengthOfStay: resolvePickerOrCustomValue(draft?.singleCountryDraft?.picker, draft?.singleCountryDraft?.custom),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      lengthOfStay: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

const serializeEntryTypeSaveAllDraft = (draft) =>
  JSON.stringify({
    allCountries: {
      entryType: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        entryType: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.entryType)
      .sort((a, b) => a.countryId.localeCompare(b.countryId)),
    singleCountryDraft: {
      countryId: String(draft?.singleCountryDraft?.countryId ?? "").trim(),
      entryType: resolvePickerOrCustomValue(draft?.singleCountryDraft?.picker, draft?.singleCountryDraft?.custom),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      entryType: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

const serializeValiditySaveAllDraft = (draft) =>
  JSON.stringify({
    allCountries: {
      validity: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        validity: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.validity)
      .sort((a, b) => a.countryId.localeCompare(b.countryId)),
    singleCountryDraft: {
      countryId: String(draft?.singleCountryDraft?.countryId ?? "").trim(),
      validity: resolvePickerOrCustomValue(draft?.singleCountryDraft?.picker, draft?.singleCountryDraft?.custom),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      validity: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

const serializeProcessingDaysSaveAllDraft = (draft) =>
  JSON.stringify({
    allCountries: {
      processingDays: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        processingDays: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.processingDays)
      .sort((a, b) => a.countryId.localeCompare(b.countryId)),
    singleCountryDraft: {
      countryId: String(draft?.singleCountryDraft?.countryId ?? "").trim(),
      processingDays: resolvePickerOrCustomValue(draft?.singleCountryDraft?.picker, draft?.singleCountryDraft?.custom),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      processingDays: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

/** Resolve `Country.imageUrl` for `<img src>` (https vs relative upload path). */
const resolveCountryBannerSrc = (imageUrl) => {
  const u = String(imageUrl || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const base = SERVER_URL.replace(/\/+$/, "");
  return `${base}${u.startsWith("/") ? u : `/${u}`}`;
};

const bannerSourceLabel = (imageUrl) => {
  const u = String(imageUrl || "");
  if (/unsplash\.com/i.test(u)) return "Unsplash";
  if (u.startsWith("/uploads/") || /\/uploads\//i.test(u)) return "Upload";
  return "Other URL";
};

const FooterInstagramIcon = ({ size = 18, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const FooterFacebookIcon = ({ size = 18, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M13.5 21v-7h2.4l.36-2.76H13.5V9.48c0-.8.22-1.35 1.37-1.35h1.47V5.66c-.25-.03-1.11-.11-2.11-.11-2.09 0-3.52 1.27-3.52 3.61v2.08H8.34V14h2.37v7h2.79Z" />
  </svg>
);

const FooterTwitterIcon = ({ size = 18, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M18.9 3H22l-6.77 7.74L23 21h-6.08l-4.76-6.22L6.72 21H3.6l7.24-8.28L1 3h6.23l4.3 5.68L18.9 3Zm-1.07 16.18h1.69L6.31 4.73H4.5l13.33 14.45Z" />
  </svg>
);

const FOOTER_SOCIAL_ICON_TYPE_OPTIONS = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "twitter", label: "Twitter / X" },
  { value: "youtube", label: "YouTube" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "telegram", label: "Telegram" },
  { value: "email", label: "Email" },
  { value: "website", label: "Website" },
  { value: "custom", label: "Custom Link" },
];

const FOOTER_SOCIAL_ICON_TYPE_LABELS = Object.fromEntries(
  FOOTER_SOCIAL_ICON_TYPE_OPTIONS.map((option) => [option.value, option.label])
);

const FOOTER_SOCIAL_ICON_COMPONENTS = {
  instagram: FooterInstagramIcon,
  facebook: FooterFacebookIcon,
  twitter: FooterTwitterIcon,
  youtube: Youtube,
  linkedin: Linkedin,
  whatsapp: MessageCircle,
  telegram: Send,
  email: Mail,
  website: Globe,
  custom: LinkIcon,
};

const DEFAULT_FOOTER_SOCIAL_ICON_FORM = {
  label: "",
  type: "instagram",
  url: "",
  isActive: true,
};

const normalizeFooterSocialIconType = (value) => String(value ?? "").trim().toLowerCase();
const normalizeFooterEmailValue = (value) => String(value ?? "").trim().replace(/^mailto:/i, "");
const buildFooterEmailUrl = (value) => {
  const str = String(value || "").trim();
  if (!str) return "";
  if (/^https?:\/\//i.test(str)) return str;
  if (/^mailto:/i.test(str)) return str;
  if (str.includes("@")) return `mailto:${str}`;
  return str;
};
const isValidFooterHttpsUrl = (value) => /^https:\/\/.+/i.test(String(value || "").trim());
const isValidFooterMailto = (value) => /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(String(value || "").trim());
const isValidFooterEmailAddress = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(normalizeFooterEmailValue(value));
const isValidFooterGmailCompose = (value) => /^https:\/\/mail\.google\.com\/.+/i.test(String(value || "").trim());
const isValidFooterWhatsapp = (value) => /^https:\/\/wa\.me\/[0-9]{6,20}(?:\?.*)?$/i.test(String(value || "").trim());

const validateFooterSocialIconFormValues = (values) => {
  const nextErrors = {};
  const label = String(values?.label ?? "").trim();
  const type = normalizeFooterSocialIconType(values?.type);
  const url = String(values?.url ?? "").trim();

  if (!label) nextErrors.label = "Icon name is required.";
  if (!type || !FOOTER_SOCIAL_ICON_TYPE_LABELS[type]) {
    nextErrors.type = "Please choose a valid icon type.";
  }
  if (!url) {
    nextErrors.url = "Icon URL is required.";
  } else if (type === "email" && !isValidFooterMailto(url) && !isValidFooterEmailAddress(url) && !isValidFooterGmailCompose(url)) {
    nextErrors.url = "Use a valid email address, mailto: link, or Gmail compose URL.";
  } else if (type === "whatsapp" && !isValidFooterWhatsapp(url)) {
    nextErrors.url = "Use a valid https://wa.me/ link.";
  } else if (type !== "email" && type !== "whatsapp" && !isValidFooterHttpsUrl(url)) {
    nextErrors.url = "Use a valid https:// URL.";
  }

  return nextErrors;
};

const getFooterSocialIconTypeHelper = (type) => {
  switch (normalizeFooterSocialIconType(type)) {
    case "email":
      return "Example: support@visavoyage.com";
    case "whatsapp":
      return "Example: https://wa.me/919999999999";
    default:
      return "Example: https://example.com/profile";
  }
};

/** One integration block: title, hints, fields, and its own Save button. */
const SettingsSectionCard = ({
  title,
  description,
  whereToFind,
  children,
  saveLabel,
  onSave,
  isSaving,
  saveButtonId,
  statusSlot,
}) => (
  <Card>
    <div className="mb-5 space-y-3">
      <div>
        <h2 className="font-semibold text-text-primary text-base">{title}</h2>
        {description ? (
          <p className="text-sm text-text-muted mt-1.5 leading-relaxed">{description}</p>
        ) : null}
      </div>
      {whereToFind ? (
        <div className="rounded-lg border border-border bg-surface-2/60 px-3 py-2.5 text-xs text-text-muted leading-relaxed">
          <span className="text-text-primary font-semibold">Where to get these values: </span>
          {whereToFind}
        </div>
      ) : null}
      {statusSlot}
    </div>
    <div className="space-y-4">{children}</div>
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-6 pt-4 border-t border-border">
      <p className="text-[11px] text-text-muted order-2 sm:order-1">
        Only this section is saved - other sections are unchanged.
      </p>
      <Button
        variant="primary"
        size="sm"
        className="order-1 sm:order-2 shrink-0"
        leftIcon={<Save size={15} />}
        loading={isSaving}
        onClick={onSave}
        id={saveButtonId}
      >
        {saveLabel}
      </Button>
    </div>
  </Card>
);

const ExpandableAdminControlCard = ({
  children,
}) => {
  return (
    <Card className="min-w-0 max-w-full overflow-hidden">
      <div className="min-w-0">{children}</div>
    </Card>
  );
};

/** Defaults match client destination page - used until admin saves custom copy. */
const DESTINATION_PAGE_DEFAULT_WHY_BOOK_NOW = [
  "Fast document pre-check by visa specialists",
  "Transparent pricing and status updates",
  "Dedicated support throughout your application",
];

const DESTINATION_PAGE_DEFAULT_INCLUDED = [
  {
    title: "Application Form Guidance",
    description: "Step-by-step guidance to fill your visa application form accurately and confidently.",
    icon: "ri-file-edit-line",
    color: "blue",
  },
  {
    title: "Document Checklist & Validation",
    description: "We provide a complete checklist and verify your documents to ensure everything is in order.",
    icon: "ri-file-list-3-line",
    color: "green",
  },
  {
    title: "End-to-end Support till Submission",
    description: "Our experts assist you at every step until your application is successfully submitted.",
    icon: "ri-customer-service-2-line",
    color: "purple",
  },
];

const DESTINATION_PAGE_DEFAULT_FAQS = [
  {
    question: "How long does processing take?",
    answer:
      "Typical processing varies by destination - each country page lists estimated timelines based on current embassy guidance.",
  },
  {
    question: "Can I track my application?",
    answer: "Yes, you can track status updates from your user dashboard after applying.",
  },
  {
    question: "Is this fee refundable?",
    answer: "Government and service fees depend on visa policy and review stage.",
  },
];

const DESTINATION_PAGE_DEFAULT_HOW_IT_WORKS = [
  { title: "Apply with VisaAndVoyage", description: "Upload your documents on VisaAndVoyage or share over WhatsApp with our visa expert." },
  { title: "Experts review the documents", description: "Our visa experts will verify your documents." },
  { title: "Prepare the application", description: "Our visa expert will help you create the application for document submission." },
  { title: "Visit the Visa Application Center", description: "Traveller visits their nearest Visa Application Center for document submission." },
  { title: "Get your visa", description: "Traveller will collect their passport from VAC or via courier with a stamped visa." },
  { title: "Enjoy your vacation", description: "Thanks for choosing VisaAndVoyage and we wish you an amazing journey." },
];

/** Suggestions shown in the Visa Type combo-box on the country edit modal - admins can pick or type their own. */
const VISA_TYPE_SUGGESTIONS = [
  "Tourist Visa",
  "Business Visa",
  "Student Visa",
  "Work Visa",
  "Transit Visa",
  "Schengen Visa",
  "eVisa",
  "Visa on Arrival",
  "e-Tourist Visa",
  "Sticker Visa",
  "Visa Free",
  "Medical Visa",
  "Type C Schengen",
  "Standard Visitor",
  "B1/B2 Tourist",
  "Temporary Visitor",
  "Temporary Resident",
  "Social Visit Pass",
  "Tourist Visa (600)",
];

/** Suggestions shown in the universal Validity control + country edit modal. */
const VALIDITY_SUGGESTIONS = [
  "7 Days",
  "15 Days",
  "30 Days",
  "60 Days",
  "90 Days",
  "180 Days",
  "1 Year",
  "5 Years",
];

const LENGTH_OF_STAY_SUGGESTIONS = [
  "7 Days",
  "15 Days",
  "30 Days",
  "60 Days",
  "90 Days",
  "180 Days",
];

const ENTRY_TYPE_SUGGESTIONS = [
  "Single Entry",
  "Double Entry",
  "Multiple Entry",
];

const DEFAULT_VISA_INFORMATION_ITEMS = Object.freeze([
  {
    id: "lengthOfStay",
    label: "Length of Stay",
    description: "You can stay up to the approved duration in the country.",
    icon: "calendar",
    color: "blue",
  },
  {
    id: "validity",
    label: "Validity",
    description: "Your visa remains valid for the approved duration after issue.",
    icon: "clock3",
    color: "green",
  },
  {
    id: "entry",
    label: "Entry",
    description: "This visa determines how many times you can enter the country.",
    icon: "door-open",
    color: "purple",
  },
]);

const createVisaInformationState = (source = {}) => {
  const data = source?.visaInformation && typeof source.visaInformation === "object"
    ? source.visaInformation
    : source && typeof source === "object"
      ? source
      : {};
  const getResolvedVisaInfoValue = (itemId) => {
    if (itemId === "lengthOfStay") {
      return String(source?.lengthOfStay ?? "").trim();
    }
    if (itemId === "validity") {
      return String(source?.validity ?? "").trim();
    }
    if (itemId === "entry") {
      return String(source?.entryType ?? "").trim();
    }
    return "";
  };
  const itemsById = new Map(
    (Array.isArray(data.items) ? data.items : [])
      .map((item) => ({
        id: String(item?.id ?? "").trim(),
        enabled: item?.enabled !== false,
        label: String(item?.label ?? "").trim(),
        value: String(item?.value ?? "").trim(),
        description: String(item?.description ?? "").trim(),
        icon: String(item?.icon ?? "").trim(),
        color: String(item?.color ?? "").trim(),
      }))
      .filter((item) => item.id)
      .map((item) => [item.id, item])
  );

  return {
    enabled: data.enabled !== false,
    badgeText: String(data.badgeText ?? "").trim() || "100% Online Process",
    title: String(data.title ?? "").trim() || "Visa Information",
    subtitle:
      String(data.subtitle ?? "").trim() ||
      "A 100% online visa application process that is simple, secure and hassle-free.",
    note:
      String(data.note ?? "").trim() ||
      "Visa rules and conditions may change. Please check the latest requirements before applying.",
    items: DEFAULT_VISA_INFORMATION_ITEMS.map((item) => {
      const next = itemsById.get(item.id);
      const fallbackValue = getResolvedVisaInfoValue(item.id) || (item.id === "entry" ? "Single" : "On request");
      return {
        ...item,
        enabled: next?.enabled !== false,
        label: next?.label || item.label,
        value: getResolvedVisaInfoValue(item.id) || next?.value || fallbackValue,
        description: next?.description || item.description,
        icon: next?.icon || item.icon,
        color: next?.color || item.color,
      };
    }),
  };
};

const sanitizeVisaInformationPayload = (visaInformation, fallback = {}) => {
  const state = createVisaInformationState({
    ...fallback,
    visaInformation,
  });
  return {
    enabled: state.enabled !== false,
    badgeText: String(state.badgeText ?? "").trim() || "100% Online Process",
    title: String(state.title ?? "").trim() || "Visa Information",
    subtitle:
      String(state.subtitle ?? "").trim() ||
      "A 100% online visa application process that is simple, secure and hassle-free.",
    note:
      String(state.note ?? "").trim() ||
      "Visa rules and conditions may change. Please check the latest requirements before applying.",
    items: state.items.map((item) => ({
      id: String(item?.id ?? "").trim(),
      enabled: item?.enabled !== false,
      label: String(item?.label ?? "").trim(),
      value: String(item?.value ?? "").trim(),
      description: String(item?.description ?? "").trim(),
      icon: String(item?.icon ?? "").trim(),
      color: String(item?.color ?? "").trim() || "blue",
    })),
  };
};

/** Suggestions shown in the universal Processing Days control + country edit modal. */
const PROCESSING_DAYS_SUGGESTIONS = [
  "1-3 days",
  "3-5 days",
  "5-7 days",
  "5-10 days",
  "7-10 days",
  "10-15 days",
  "15-30 days",
  "2-3 weeks",
  "Per visa policy",
];

const DESTINATION_PAGE_DEFAULT_VISA_REQUIREMENTS = [
  "Original passport valid for at least 6 months with two blank pages",
  "Recent passport-size photograph on white background",
  "Confirmed return flight tickets",
  "Hotel booking or proof of accommodation for the entire stay",
  "Bank statements showing sufficient funds for the trip",
];

const LANDING_HERO_HIGHLIGHTS_DEFAULT = [
  {
    title: "Fast Processing",
    body: "Quick application flow and updates",
  },
  {
    title: "Trusted Guidance",
    body: "Accurate help for every step",
  },
  {
    title: "All-in-One Platform",
    body: "Search, apply, track, and upload",
  },
  {
    title: "Secure & Private",
    body: "Your documents stay protected",
  },
];

const LANDING_HIGHLIGHT_ICONS = ["Zap", "ShieldCheck", "FileText", "Lock"];
const AVAILABLE_ICONS = {
  Zap, ShieldCheck, FileText, Lock, CheckCircle, Clock,
  Globe, Users, CreditCard, MapPin, Plane, HeartHandshake, Smile, Search
};

const HighlightIconSelect = ({ id, label = "Icon", value, onChange, dropUp = false }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activeName = AVAILABLE_ICONS[value] ? value : "Zap";
  const ActiveIcon = AVAILABLE_ICONS[activeName];

  return (
    <div ref={rootRef} className="relative space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-text-secondary">
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2.5 rounded-xl border bg-surface px-3 py-2.5 text-sm text-text-primary transition-colors cursor-pointer ${
          open ? "border-cyan ring-2 ring-cyan/20" : "border-border hover:border-cyan/50"
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan/15 text-cyan">
            <ActiveIcon size={14} />
          </span>
          <span className="truncate font-medium">{activeName}</span>
        </span>
        <ChevronDown
          size={15}
          className={`text-text-muted shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 z-50 rounded-xl border border-border bg-surface shadow-xl p-1.5 max-h-56 overflow-y-auto space-y-0.5 ${
            dropUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {Object.entries(AVAILABLE_ICONS).map(([iconKey, IconComp]) => {
            const isSelected = iconKey === activeName;
            return (
              <button
                key={iconKey}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.(iconKey);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-cyan/15 text-cyan"
                    : "text-text-primary hover:bg-surface-2"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                      isSelected ? "bg-cyan text-white" : "bg-surface-2 text-text-secondary"
                    }`}
                  >
                    <IconComp size={14} />
                  </span>
                  <span className="truncate">{iconKey}</span>
                </span>
                {isSelected && <Check size={14} className="shrink-0 text-cyan" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const normalizeCountrySelectorIds = (list) =>
  Array.isArray(list)
    ? list.map((item) => String(item ?? "").trim()).filter(Boolean)
    : [];

const withCountryApplyMeta = (item, activeCountryIds = []) => ({
  ...item,
  applyToAllActiveCountries: (() => {
    const selected = normalizeCountrySelectorIds(item?.selectedCountries);
    const hasExplicitSubset = selected.length > 0 && selected.length < activeCountryIds.length;
    return hasExplicitSubset ? false : item?.applyToAllActiveCountries !== false;
  })(),
  selectedCountries: (() => {
    const selected = normalizeCountrySelectorIds(item?.selectedCountries);
    const hasExplicitSubset = selected.length > 0 && selected.length < activeCountryIds.length;
    const applyToAll = hasExplicitSubset ? false : item?.applyToAllActiveCountries !== false;
    return applyToAll ? [...activeCountryIds] : selected;
  })(),
});

const toFeeApplyScope = (item) => {
  const selectedCountries = normalizeCountrySelectorIds(item?.selectedCountries);
  if (item?.applyToAllActiveCountries !== false) {
    return { scope: "all", countryIds: [] };
  }
  if (selectedCountries.length === 1) {
    return { scope: "single", countryIds: selectedCountries };
  }
  return { scope: "some", countryIds: selectedCountries };
};

const countFeeApplyScopeCountries = (scopeState, allCountryIds = []) => {
  if (scopeState?.scope === "all") return allCountryIds.length;
  return normalizeCountrySelectorIds(scopeState?.countryIds).length;
};

const withCountryVisibilityMeta = (item, activeCountryIds = []) => {
  const selected = normalizeCountrySelectorIds(item?.selectedCountries);
  const hasExplicitSubset = selected.length > 0 && selected.length < activeCountryIds.length;
  const showInAllActiveCountries = hasExplicitSubset
    ? false
    : item?.showInAllActiveCountries !== false;

  return {
    ...item,
    showInAllActiveCountries,
    selectedCountries: showInAllActiveCountries ? [...activeCountryIds] : selected,
  };
};

const normalizeVisibleTextItems = (items, fallbackItems = [], activeCountryIds = []) => {
  const source = Array.isArray(items) && items.length
    ? items
    : fallbackItems.map((text) => ({ text }));
  return source
    .map((item) => {
      if (typeof item === "string") {
        const text = String(item).trim();
        return text
          ? withCountryVisibilityMeta({ text }, activeCountryIds)
          : null;
      }
      const text = String(item?.text ?? item ?? "").trim();
      return text
        ? withCountryVisibilityMeta({ ...item, text }, activeCountryIds)
        : null;
    })
    .filter(Boolean);
};

const normalizeVisibleIncludedItems = (items, fallbackItems = [], activeCountryIds = []) => {
  const source = Array.isArray(items) && items.length ? items : fallbackItems;
  return source
    .map((item) =>
      withCountryVisibilityMeta(
        {
          ...item,
          title: String(item?.title ?? "").trim(),
          description: String(item?.description ?? "").trim(),
          icon: String(item?.icon ?? "").trim(),
          color: String(item?.color ?? "blue").trim() || "blue",
        },
        activeCountryIds
      )
    )
    .filter((item) => item.title);
};

const normalizeVisibleFaqItems = (items, fallbackItems = [], activeCountryIds = []) => {
  const source = Array.isArray(items) && items.length ? items : fallbackItems;
  return source
    .map((item) =>
      withCountryVisibilityMeta(
        {
          ...item,
          question: String(item?.question ?? "").trim(),
          answer: String(item?.answer ?? "").trim(),
        },
        activeCountryIds
      )
    )
    .filter((item) => item.question && item.answer);
};

const normalizeVisibleHowItWorksItems = (items, fallbackItems = [], activeCountryIds = []) => {
  const source = Array.isArray(items) && items.length ? items : fallbackItems;
  return source
    .map((item) =>
      withCountryVisibilityMeta(
        {
          ...item,
          title: String(item?.title ?? "").trim(),
          description: String(item?.description ?? "").trim(),
        },
        activeCountryIds
      )
    )
    .filter((item) => item.title && item.description);
};

const normalizeGlobalRequiredDocumentEntriesFromApi = (items, fallbackKeys = [], activeCountryIds = []) => {
  const source = Array.isArray(items) && items.length
    ? items
    : fallbackKeys.map((key) => ({ key }));
  return source
    .map((item) => {
      const key = String(typeof item === "string" ? item : item?.key ?? "").trim();
      return key
        ? withCountryVisibilityMeta({ ...(typeof item === "string" ? {} : item), key }, activeCountryIds)
        : null;
    })
    .filter(Boolean);
};

const normalizeGlobalOptionalDocumentEntriesFromApi = normalizeGlobalRequiredDocumentEntriesFromApi;

const mapDestinationWhyBookNowFromApi = (s) => {
  const a = s?.destinationWhyBookNow;
  return Array.isArray(a) && a.length
    ? a.map((x) => String(x?.text ?? x ?? "").trim()).filter(Boolean)
    : [...DESTINATION_PAGE_DEFAULT_WHY_BOOK_NOW];
};

const safeMapIncludedItems = (items) => {
  if (!Array.isArray(items)) return [];
  return items.map((x) => {
    if (typeof x === "string") {
      return { title: x.trim(), description: "", icon: "", color: "blue" };
    }
    return {
      title: String(x?.title ?? "").trim(),
      description: String(x?.description ?? "").trim(),
      icon: String(x?.icon ?? "").trim(),
      color: String(x?.color ?? "blue").trim(),
    };
  });
};

const mapDestinationIncludedFromApi = (s) => {
  const a = s?.destinationIncludedItems;
  if (Array.isArray(a) && a.length) {
    return safeMapIncludedItems(a);
  }
  return DESTINATION_PAGE_DEFAULT_INCLUDED.map((f) => ({ ...f }));
};

const mapDestinationFaqsFromApi = (s) => {
  const a = s?.destinationFaqs;
  if (Array.isArray(a) && a.length) {
    return a.map((f) => ({
      question: String(f?.question ?? "").trim(),
      answer: String(f?.answer ?? "").trim(),
    }));
  }
  return DESTINATION_PAGE_DEFAULT_FAQS.map((f) => ({ ...f }));
};

const mapDestinationHowItWorksFromApi = (s) => {
  const a = s?.destinationHowItWorks;
  if (Array.isArray(a) && a.length) {
    return a.map((x) => ({
      title: String(x?.title ?? "").trim(),
      description: String(x?.description ?? "").trim(),
    }));
  }
  return DESTINATION_PAGE_DEFAULT_HOW_IT_WORKS.map((x) => ({ ...x }));
};

const mapDestinationVisaRequirementsFromApi = (s) => {
  const a = s?.destinationVisaRequirements;
  return Array.isArray(a) && a.length
    ? a.map((x) => String(x?.text ?? x ?? "").trim()).filter(Boolean)
    : [...DESTINATION_PAGE_DEFAULT_VISA_REQUIREMENTS];
};

const mapDestinationWhyBookNowItemsFromApi = (s, activeCountryIds = []) =>
  normalizeVisibleTextItems(s?.destinationWhyBookNow, DESTINATION_PAGE_DEFAULT_WHY_BOOK_NOW, activeCountryIds);

const mapDestinationIncludedItemsFromApi = (s, activeCountryIds = []) =>
  normalizeVisibleIncludedItems(s?.destinationIncludedItems, DESTINATION_PAGE_DEFAULT_INCLUDED, activeCountryIds);

const mapDestinationFaqItemsFromApi = (s, activeCountryIds = []) =>
  normalizeVisibleFaqItems(s?.destinationFaqs, DESTINATION_PAGE_DEFAULT_FAQS, activeCountryIds);

const mapDestinationHowItWorksItemsFromApi = (s, activeCountryIds = []) =>
  normalizeVisibleHowItWorksItems(s?.destinationHowItWorks, DESTINATION_PAGE_DEFAULT_HOW_IT_WORKS, activeCountryIds);

const mapDestinationVisaRequirementItemsFromApi = (s, activeCountryIds = []) =>
  normalizeVisibleTextItems(s?.destinationVisaRequirements, DESTINATION_PAGE_DEFAULT_VISA_REQUIREMENTS, activeCountryIds);

const mapLandingHeroHighlightsFromApi = (s) => {
  const a = s?.landingHeroHighlights;
  const sanitized = Array.isArray(a)
    ? a
        .map((item) => ({
          icon: String(item?.icon ?? "").trim(),
          title: String(item?.title ?? "").trim(),
          body: String(item?.body ?? "").trim(),
        }))
        .filter((item) => item.icon || item.title || item.body)
    : [];

  return LANDING_HERO_HIGHLIGHTS_DEFAULT.map((fallback, index) => ({
    icon: sanitized[index]?.icon || LANDING_HIGHLIGHT_ICONS[index] || "Zap",
    title: sanitized[index]?.title || fallback.title,
    body: sanitized[index]?.body || fallback.body,
  }));
};

/** Lowercase trim key for matching global destination bullets / FAQ questions. */
const normDestKey = (s) => String(s ?? "").trim().toLowerCase();

const DEFAULT_START_APPLICATION_PAGE_COPY = {
  // Calendar Manager
  calendarHeading: "Select Travel Date",
  departureLabel: "DEPARTURE",
  departurePlaceholder: "Select start date",
  returnLabel: "RETURN",
  returnPlaceholder: "Select end date",
  dateWarningText: "Select both travel dates to continue.",

  // Traveler Form Manager
  backButtonText: "Back",
  badgeText: "TRAVEL DETAILS",
  title: "Start your application",
  subtitle: "Fill travel details below to continue with your {country} visa process.",
  visaTypeCardTitle: "Type of Visa",
  visaTypeLabel: "Type of Visa",
  travelerSectionHeading: "Who is travelling?",
  stepperHeading: "How many people are applying?",
  travelerPrefix: "Traveler",
  nameOnlyTag: "Name only",
  fullNameLabel: "Full name (as on passport)",
  fullNamePlaceholder: "Enter name",
  nameRequiredError: "Traveler name is required.",
  addTravelerButtonText: "Add traveler",
  proceedButtonText: "Proceed to Summary",
  applyForTitle: "Apply for {country}",
  travelSummaryBadge: "Travel Summary",
  travellerDetailsSubtitle: "TRAVELLER DETAILS",
  travellersCountLabel: "TRAVELLERS",
  amountToPayLabel: "AMOUNT TO BE PAID NOW",
  summaryVisaTypeLabel: "VISA TYPE",
  summaryTravelDatesLabel: "TRAVEL DATES",
  summaryTravelerNamesLabel: "TRAVELER NAMES",
  summaryAddedInFormBadge: "Added in form",
  summaryGovFeeLabel: "Government Fee",
  summaryServiceFeeLabel: "Our Service Fee",
  summaryTotalToPayLabel: "Total to pay",
  summarySecurityNote: "Your payment is safe and fully encrypted.",
  summaryDocNoticeTitle: "No worries Ã¢â‚¬â€ you can upload your documents anytime later.",
  summaryDocNoticeDescription: "After payment, your application will remain available in My Dashboard Ã¢â€ â€™ Open Your Application Ã¢â€ â€™ Upload Documents, where you can upload documents for each traveler whenever itÃ¢â‚¬â„¢s convenient for you.",

  // Document Uploads
  driveCardTitle: "Document Drive Link (for all travelers)",
  driveCardBadge: "Optional",
  driveCardTooltip: "You can continue to payment now and share the Google Drive link later from your application dashboard.",
  driveCardDescription: "Upload all required and optional documents to Google Drive and share the folder link here. This link will be applicable for all travelers.",
  driveInputLabel: "Google Drive Link",
  driveInputPlaceholder: "https://drive.google.com/your-folder-link",
  driveGuideTitle: "How to Share Folder Link",
  driveGuideStep1: "Upload all required documents to your Google Drive folder.",
  driveGuideStep2: "Right-click the folder and select Share > Share.",
  driveGuideStep3: "Under General access, change Restricted to Anyone with the link.",
  driveGuideStep4: "Make sure the role is set to Viewer.",
  driveGuideStep5: "Click Copy link and paste it in the field below.",

  // Documents
  showRequiredDocs: true,
  requiredDocsHeading: "Documents Required",
  requiredDocsDescription: "These are the country documents required for this application.",
  showPassportUpload: true,
  passportUploadLabel: "Passport Upload",
  uploadButtonText: "Upload",
  previewButtonText: "Preview",
  replaceButtonText: "Replace File",
  removeButtonText: "Remove",
  showOptionalDocs: true,
  optionalDocsHeading: "Optional Documents",
  optionalDocsDescription: "You can also attach other documents in the same Drive link.",
  showGDriveUpload: true,
};

/** Map `/admin/settings` API document to the dashboard settings form (GET + PUT). */
const mapApiSettingsToFormState = (s, activeCountryIds = []) => ({
  razorpayKeyId: s.razorpayKeyId || "",
  razorpayKeySecret: s.razorpayKeySecret || "",
  gstEnabled: s.gstEnabled !== false,
  gstRate: Number.isFinite(Number(s.gstRate)) ? String(Number(s.gstRate)) : "18",
  firebaseApiKey: s.firebaseApiKey || "",
  firebaseAuthDomain: s.firebaseAuthDomain || "",
  firebaseProjectId: s.firebaseProjectId || "",
  googleClientId: s.googleClientId || "",
  googleClientSecret: s.googleClientSecret || "",
  firebaseStorageBucket: s.firebaseStorageBucket || "",
  firebaseMessagingSenderId: s.firebaseMessagingSenderId || "",
  firebaseAppId: s.firebaseAppId || "",
  firebaseAdminFromEnv: Boolean(s.firebaseAdminFromEnv),
  sms91AuthKey: s.sms91AuthKey || "",
  sms91TemplateId: s.sms91TemplateId || "",
  sms91OtpLength: s.sms91OtpLength || "6",
  smtpEmailUser: s.smtpEmailUser || "",
  smtpEmailPass: s.smtpEmailPass || "",
  smtpFromEmail: s.smtpFromEmail || "",
  smtpEmailService: s.smtpEmailService?.trim() || "gmail",
  enableGDriveUpload: s.enableGDriveUpload !== false,
  enableFileUpload: s.enableFileUpload !== false,
  showTravelerDetails: s.showTravelerDetails !== false,
  allowedFileFormats: Array.isArray(s.allowedFileFormats) && s.allowedFileFormats.length > 0
    ? s.allowedFileFormats
    : ["pdf", "jpg", "jpeg", "png"],
  unsplashApplicationId: s.unsplashApplicationId || "",
  unsplashAccessKey: s.unsplashAccessKey || "",
  unsplashSecretKey: s.unsplashSecretKey || "",
  destinationVisaInfo: {
    badgeText: s?.destinationVisaInfo?.badgeText ?? "100% Online Process",
    title: s?.destinationVisaInfo?.title ?? "Visa Information",
    subtitle: s?.destinationVisaInfo?.subtitle ?? "A 100% online visa application process that is simple, secure and hassle-free.",
    cardOrder: Array.isArray(s?.destinationVisaInfo?.cardOrder) && s.destinationVisaInfo.cardOrder.length > 0
      ? s.destinationVisaInfo.cardOrder
      : ["lengthOfStay", "validity", "entry"],
  },
  destinationSectionHeadings: {
    howItWorksHeading: s?.destinationSectionHeadings?.howItWorksHeading ?? "How it works",
    whyBookNowHeading: s?.destinationSectionHeadings?.whyBookNowHeading ?? "Why book now",
    whyBookNowColWeProvides: s?.destinationSectionHeadings?.whyBookNowColWeProvides ?? "We Provides",
    whyBookNowColOthers: s?.destinationSectionHeadings?.whyBookNowColOthers ?? "Others",
    visaRequirementsHeading: s?.destinationSectionHeadings?.visaRequirementsHeading ?? "Visa Requirements",
    visaRequirementsSubtitle: s?.destinationSectionHeadings?.visaRequirementsSubtitle ?? "Please ensure you have the following documents ready for a smooth visa application process.",
    visaRequirementsNote: s?.destinationSectionHeadings?.visaRequirementsNote ?? "Visa rules and conditions may change. Please check the latest requirements before applying.",
    documentsBadge: s?.destinationSectionHeadings?.documentsBadge ?? "Verified & Secure",
    documentsHeading: s?.destinationSectionHeadings?.documentsHeading ?? "Documents Required",
    documentsSubtitle: s?.destinationSectionHeadings?.documentsSubtitle ?? "To proceed with the application immediately",
    whatsIncludedHeading: s?.destinationSectionHeadings?.whatsIncludedHeading ?? "What's Included",
    whatsIncludedSubtitle: s?.destinationSectionHeadings?.whatsIncludedSubtitle ?? "Everything you need for a smooth and hassle-free visa process.",
    faqsHeading: s?.destinationSectionHeadings?.faqsHeading ?? "Frequently Asked Questions",
  },
  startApplicationPageCopy: {
    ...DEFAULT_START_APPLICATION_PAGE_COPY,
    ...(s?.startApplicationPageCopy || {}),
    showGDriveUpload: s?.startApplicationPageCopy?.showGDriveUpload !== undefined
      ? s.startApplicationPageCopy.showGDriveUpload
      : (s.enableGDriveUpload !== false),
  },
  paymentSummaryPageConfig: {
    couponsEnabled: s?.paymentSummaryPageConfig?.couponsEnabled !== false,
    couponSectionLabel: s?.paymentSummaryPageConfig?.couponSectionLabel || "Have a coupon code?",
    couponPlaceholder: s?.paymentSummaryPageConfig?.couponPlaceholder || "Enter coupon code",
    couponApplyButtonText: s?.paymentSummaryPageConfig?.couponApplyButtonText || "Apply",
    coupons: Array.isArray(s?.paymentSummaryPageConfig?.coupons)
      ? s.paymentSummaryPageConfig.coupons
      : [],
  },
  destinationWhyBookNow: mapDestinationWhyBookNowItemsFromApi(s, activeCountryIds),
  destinationIncludedItems: mapDestinationIncludedItemsFromApi(s, activeCountryIds),
  destinationFaqs: mapDestinationFaqItemsFromApi(s, activeCountryIds),
  destinationHowItWorks: mapDestinationHowItWorksItemsFromApi(s, activeCountryIds),
  destinationVisaRequirements: mapDestinationVisaRequirementItemsFromApi(s, activeCountryIds),
  landingHeroHighlights: mapLandingHeroHighlightsFromApi(s),
  heroSearchPlaceholder: String(s?.heroSearchPlaceholder || "").trim() || "Search country",
  navbarSearchPlaceholder: String(s?.navbarSearchPlaceholder || "").trim() || "Search country",
  customerChatEnabled: s.customerChatEnabled !== false,
  customerChatMode: s.customerChatMode || "external_link",
  customerChatLink: s.customerChatLink || "",
  customerChatTitle: s.customerChatTitle || "Continue with Chat",
  customerChatDescription: s.customerChatDescription || "Get instant support from our visa team",
  customerChatHeaderTitle: s.customerChatHeaderTitle || "Chat with us",
  customerChatHeaderSubtitle: s.customerChatHeaderSubtitle || "We typically reply in a few minutes",
  customerChatQuickTabs:
    Array.isArray(s.customerChatQuickTabs) && s.customerChatQuickTabs.length > 0
      ? s.customerChatQuickTabs.map((t) => ({
          label: t?.label || "",
          actionType: t?.actionType || "custom_reply",
          replyText: t?.replyText || "",
        }))
      : [
          { label: "Application Status", actionType: "application_status", replyText: "" },
          { label: "Require Document Needed", actionType: "required_documents", replyText: "" },
          { label: "Refund Related", actionType: "refund_policy", replyText: "" },
          { label: "Talk to Human", actionType: "human_support", replyText: "" },
        ],
  frontendTheme: {
    preset: s.frontendTheme?.preset || "deep-press",
    bg: s.frontendTheme?.bg || "#EEDFC7",
    surfaceBg: s.frontendTheme?.surfaceBg || "#D9CCB4",
    ink: s.frontendTheme?.ink || "#2D2B22",
    muted: s.frontendTheme?.muted || "#6E6A59",
    accent: s.frontendTheme?.accent || "#607938",
    buttonText: s.frontendTheme?.buttonText || "#FFFFFF",
    innerShadow: {
      intensity: Number.isFinite(Number(s.frontendTheme?.innerShadow?.intensity)) ? Number(s.frontendTheme.innerShadow.intensity) : 100,
      feather: Number.isFinite(Number(s.frontendTheme?.innerShadow?.feather)) ? Number(s.frontendTheme.innerShadow.feather) : 7,
      distance: Number.isFinite(Number(s.frontendTheme?.innerShadow?.distance)) ? Number(s.frontendTheme.innerShadow.distance) : 3,
      spread: Number.isFinite(Number(s.frontendTheme?.innerShadow?.spread)) ? Number(s.frontendTheme.innerShadow.spread) : 0,
    },
    outerShadow: {
      intensity: Number.isFinite(Number(s.frontendTheme?.outerShadow?.intensity)) ? Number(s.frontendTheme.outerShadow.intensity) : 100,
      feather: Number.isFinite(Number(s.frontendTheme?.outerShadow?.feather)) ? Number(s.frontendTheme.outerShadow.feather) : 12,
      distance: Number.isFinite(Number(s.frontendTheme?.outerShadow?.distance)) ? Number(s.frontendTheme.outerShadow.distance) : 4,
      spread: Number.isFinite(Number(s.frontendTheme?.outerShadow?.spread)) ? Number(s.frontendTheme.outerShadow.spread) : 0,
    },
  },
  frontendThemePresets: Array.isArray(s.frontendThemePresets)
    ? s.frontendThemePresets.map((item) => ({
        preset: item?.preset || "",
        name: item?.name || "",
        bg: item?.bg || "#EEDFC7",
        surfaceBg: item?.surfaceBg || "#D9CCB4",
        ink: item?.ink || "#2D2B22",
        muted: item?.muted || "#6E6A59",
        accent: item?.accent || "#607938",
        buttonText: item?.buttonText || "#FFFFFF",
        innerShadow: {
          intensity: Number.isFinite(Number(item?.innerShadow?.intensity)) ? Number(item.innerShadow.intensity) : 100,
          feather: Number.isFinite(Number(item?.innerShadow?.feather)) ? Number(item.innerShadow.feather) : 7,
          distance: Number.isFinite(Number(item?.innerShadow?.distance)) ? Number(item.innerShadow.distance) : 3,
          spread: Number.isFinite(Number(item?.innerShadow?.spread)) ? Number(item.innerShadow.spread) : 0,
        },
        outerShadow: {
          intensity: Number.isFinite(Number(item?.outerShadow?.intensity)) ? Number(item.outerShadow.intensity) : 100,
          feather: Number.isFinite(Number(item?.outerShadow?.feather)) ? Number(item.outerShadow.feather) : 12,
          distance: Number.isFinite(Number(item?.outerShadow?.distance)) ? Number(item.outerShadow.distance) : 4,
          spread: Number.isFinite(Number(item?.outerShadow?.spread)) ? Number(item.outerShadow.spread) : 0,
        },
      }))
    : [],
  frontendTypography: sanitizeFrontendTypographyState(s.frontendTypography),
  navbarLogo: s.navbarLogo || "",
  navbarLogoHeight: Number.isFinite(Number(s.navbarLogoHeight)) ? Number(s.navbarLogoHeight) : 48,
  navbarLogoOffsetX: Number.isFinite(Number(s.navbarLogoOffsetX)) ? Number(s.navbarLogoOffsetX) : 0,
  footerLogo: s.footerLogo || "",
  footerLogoHeight: Number.isFinite(Number(s.footerLogoHeight)) ? Number(s.footerLogoHeight) : 52,
  footerLogoOffsetX: Number.isFinite(Number(s.footerLogoOffsetX)) ? Number(s.footerLogoOffsetX) : 0,
  footerDescription: s.footerDescription || "",
  footerShowSupportedBy: s.footerShowSupportedBy !== false,
  footerSupportedByText: s.footerSupportedByText ?? "",
  footerSupportedByLink: s.footerSupportedByLink ?? "",
  footerCopyrightText: s.footerCopyrightText ?? "© 2026 Visa & Voyage. All Rights Reserved.",
  seoWebsiteTitle: s.seoWebsiteTitle || "Visa & Voyage",
  seoMetaDescription: s.seoMetaDescription || "",
  seoMetaKeywords: s.seoMetaKeywords || "",
  seoCanonicalUrl: s.seoCanonicalUrl || "https://visavo.in",
  seoFaviconUrl: s.seoFaviconUrl || "",
  seoFavicon32Url: s.seoFavicon32Url || "",
  seoFavicon192Url: s.seoFavicon192Url || "",
  seoAppleTouchIconUrl: s.seoAppleTouchIconUrl || "",
  whatsappTemplate: s.whatsappTemplate || "",
  hideWhatsAppSection: s.hideWhatsAppSection === true,
});

const integrationFlagsFromSettings = (s) => {
  const hasFirebasePublicConfig = Boolean(
    s.firebaseApiKey?.trim() &&
      s.firebaseAuthDomain?.trim() &&
      s.firebaseProjectId?.trim() &&
      s.firebaseAppId?.trim(),
  );
  return {
    isRazorpayConfigured: Boolean(s.razorpayKeyId?.trim() && s.razorpayKeySecret?.trim()),
    isFirebaseConfigured: hasFirebasePublicConfig && Boolean(s.firebaseAdminFromEnv),
    isSmtpConfigured: Boolean(s.smtpEmailUser?.trim() && s.smtpEmailPass?.trim()),
    isSms91Configured: Boolean(s.sms91AuthKey?.trim() && s.sms91TemplateId?.trim()),
    isUnsplashConfigured: Boolean(s.unsplashAccessKey?.trim()),
  };
};

const DEFAULT_OTP_SETTINGS = {
  sms: { enabled: false, provider: "MSG91", authKey: "", templateId: "", otpLength: "6" },
  whatsapp: { enabled: false, provider: "MSG91 WhatsApp", authKey: "", templateId: "", businessNumber: "", otpLength: "6" },
  email: { enabled: true, provider: "Custom SMTP", apiKey: "", senderEmail: "", senderName: "", templateId: "", otpLength: "6" },
  priority: { primary: "whatsapp", fallback1: "sms", fallback2: "email" },
  testing: { enabled: false, autofillEnabled: true },
  authControls: {
    passwordEnabled: true,
    googleEnabled: true,
    facebookEnabled: false,
    phoneOtpEnabled: true,
    smsOtpEnabled: false,
    emailOtpEnabled: true,
  },
};

const mapApiOtpSettingsToFormState = (settings = {}) => ({
  sms: { ...DEFAULT_OTP_SETTINGS.sms, ...(settings.sms || {}) },
  whatsapp: { ...DEFAULT_OTP_SETTINGS.whatsapp, ...(settings.whatsapp || {}) },
  email: { ...DEFAULT_OTP_SETTINGS.email, ...(settings.email || {}) },
  priority: { ...DEFAULT_OTP_SETTINGS.priority, ...(settings.priority || {}) },
  testing: { ...DEFAULT_OTP_SETTINGS.testing, ...(settings.testing || {}) },
  authControls: { ...DEFAULT_OTP_SETTINGS.authControls, ...(settings.authControls || {}) },
});

/**
 * Compact "switch" used inside each universal control card header. Renders as a
 * pill with an animated knob - green when the field is visible on the public
 * client, neutral when hidden. While the API call is in flight the button is
 * disabled so users can't double-click it.
 */
const DisplayToggle = ({ active, busy, onClick, labelOn = "Visible on client", labelOff = "Hidden on client" }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
        active
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/60"
          : "border-border bg-surface-3 text-text-muted hover:border-cyan/30"
      } ${busy ? "opacity-60 cursor-wait" : "cursor-pointer"}`}
      aria-pressed={active}
    >
      <span
        className={`relative inline-flex h-3.5 w-7 rounded-full transition-colors ${
          active ? "bg-emerald-500" : "bg-surface-2 border border-border"
        }`}
      >
        <span
          className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white shadow-sm transition-transform ${
            active ? "translate-x-3.5" : "translate-x-0.5"
          }`}
        />
      </span>
      {active ? labelOn : labelOff}
    </button>
  );
};

const AuthControlToggle = ({ title, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background px-4 py-4">
    <div>
      <p className="text-sm font-semibold text-text-primary">{title}</p>
      <p className="mt-1 text-xs text-text-secondary">{description}</p>
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
        checked ? "border-emerald-500 bg-emerald-500" : "border-border bg-surface-2"
      }`}
      aria-pressed={checked}
      aria-label={title}
    >
      <span
        data-tone-preserve="true"
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  </div>
);

const CountryCardActiveToggle = ({ active, busy, onClick, countryName }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`inline-flex items-center rounded-full border p-1 transition-colors ${
        active
          ? "border-cyan/40 bg-cyan/10 text-cyan hover:border-cyan/70"
          : "border-border bg-surface-3 text-text-muted hover:border-cyan/30"
      } ${busy ? "cursor-wait opacity-60" : "cursor-pointer"}`}
      aria-label={`${active ? "Disable" : "Enable"} ${countryName}`}
      aria-pressed={active}
      title={active ? "Visible on public site" : "Hidden on public site"}
    >
      <span
        className={`relative inline-flex h-4 w-8 rounded-full transition-colors ${
          active ? "bg-cyan" : "bg-surface-2 border border-border"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
            active ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
};

// -------------------------------------------------------------
//  COMPONENT
// -- Live Support Chat Mock Conversations & Workspace --------
const INITIAL_CONVERSATIONS = [
  {
    id: "1",
    name: "Rohit Sharma",
    email: "rohit.sharma@email.com",
    phone: "+91 98765 43210",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=faces",
    active: true,
    unread: 2,
    messages: [
      { id: "m1", sender: "user", text: "Hi, I need help with my Dubai visa application.", time: "10:30 AM" },
      { id: "m2", sender: "user", text: "What documents are required for a tourist visa?", time: "10:31 AM" },
      { id: "m3", sender: "admin", text: "Hello Rohit! Hi\n\nI'll be happy to help you with your Dubai visa.", time: "10:32 AM" },
      { id: "m4", sender: "admin", text: "For Dubai tourist visa, you need:\n- Passport (valid 6+ months)\n- Passport size photo\n- Confirmed return ticket\n- Hotel booking\n- Bank statement (last 3 months)\n\nAnything else I can help you with?", time: "10:33 AM" },
      { id: "m5", sender: "user", text: "Thank you! How long does it take to process?", time: "10:34 AM" },
      { id: "m6", sender: "admin", text: "It usually takes 3-4 working days. Let me know if you have any other questions.", time: "10:35 AM" }
    ]
  },
  {
    id: "2",
    name: "Priya Patel",
    email: "priya.patel@email.com",
    phone: "+91 87654 32109",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=faces",
    active: true,
    unread: 1,
    messages: [
      { id: "m2_1", sender: "user", text: "Can you tell me the document list for Singapore tourist eVisa?", time: "10:15 AM" }
    ]
  },
  {
    id: "3",
    name: "Amit Verma",
    email: "amit.verma@email.com",
    phone: "+91 76543 21098",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop&crop=faces",
    active: true,
    unread: 0,
    messages: [
      { id: "m3_1", sender: "user", text: "What is the processing time for Thailand eVisa on arrival?", time: "09:58 AM" }
    ]
  },
  {
    id: "4",
    name: "Neha Singh",
    email: "neha.singh@email.com",
    phone: "+91 65432 10987",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces",
    active: true,
    unread: 3,
    messages: [
      { id: "m4_1", sender: "user", text: "My payment is failed, but amount got deducted from my UPI. Can you check my status?", time: "09:40 AM" }
    ]
  },
  {
    id: "5",
    name: "Vikram Joshi",
    email: "vikram.joshi@email.com",
    phone: "+91 54321 09876",
    avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=100&h=100&fit=crop&crop=faces",
    active: false,
    unread: 0,
    messages: [
      { id: "m5_1", sender: "user", text: "Do you provide insurance also for Europe Schengen visas?", time: "Yesterday" }
    ]
  },
  {
    id: "6",
    name: "Anjali Mehta",
    email: "anjali.mehta@email.com",
    phone: "+91 43210 98765",
    avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop&crop=faces",
    active: false,
    unread: 0,
    messages: [
      { id: "m6_1", sender: "user", text: "How can I track my application? I applied 2 days ago.", time: "Yesterday" }
    ]
  },
  {
    id: "7",
    name: "Sandeep Yadav",
    email: "sandeep.yadav@email.com",
    phone: "+91 32109 87654",
    avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&h=100&fit=crop&crop=faces",
    active: false,
    unread: 0,
    messages: [
      { id: "m7_1", sender: "user", text: "I want to change my travel date from June 10 to June 15.", time: "2 Days Ago" }
    ]
  },
  {
    id: "8",
    name: "Kavita Kumari",
    email: "kavita.kumari@email.com",
    phone: "+91 21098 76543",
    avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=100&h=100&fit=crop&crop=faces",
    active: false,
    unread: 0,
    messages: [
      { id: "m8_1", sender: "user", text: "Please help me with invitation letter guidelines for tourist visa.", time: "2 Days Ago" }
    ]
  }
];

// -------------------------------------------------------------
const Dashboard = () => {
  const {
    showToast,
    countryModalOpen,
    selectedCountry,
    openCountryModal,
    closeCountryModal,
    setSelectedCountry,
  } = useUIStore();

  // -- Route & State Navigation ------------------------------
  const currentAdminUser = useAuthStore((state) => state.user);
  const canViewAnalytics = hasAdminPermission(currentAdminUser, "analytics.view");
  const canManageApps = hasAdminPermission(currentAdminUser, "applications.manage");
  const canRefundApps = hasAdminPermission(currentAdminUser, "applications.refund");
  const canManageAuthControls = hasAdminPermission(currentAdminUser, "auth_controls.manage");
  const canEditFrontendBranding = hasAdminPermission(currentAdminUser, "frontend.branding");
  const canReadAppsOrTx = hasAnyAdminPermission(currentAdminUser, [
    "applications.view",
    "applications.manage",
    "applications.refund",
    "analytics.view",
    "users.view",
  ]);
  const canReadCountries = hasAnyAdminPermission(currentAdminUser, [
    "countries.view",
    "countries.manage",
    "fees.view",
    "fees.manage",
    "visa_info.edit",
    "applications.view",
    "frontend.branding",
    "seo.manage",
  ]);
  const canReadPages = hasAnyAdminPermission(currentAdminUser, ["frontend.pages", "frontend.branding"]);
  const canReadFooter = hasAnyAdminPermission(currentAdminUser, ["frontend.branding", "frontend.pages"]);
  const navigate       = useNavigate();
  const { activeTab: tabParam } = useParams();
  const activeTab      = tabParam || "activity";
  const [searchParams] = useSearchParams();
  const isControlsTab = ["controls", "header", "body", "footer", "settings", "activity", "chat"].includes(activeTab);
  const [selectedAppId, setSelectedAppIdState] = useState(() => {
    try {
      return localStorage.getItem("admin_selected_app_id") || null;
    } catch {
      return null;
    }
  });
  const setSelectedAppId = (nextId) => {
    const resolvedId = nextId || null;
    setSelectedAppIdState(resolvedId);
    try {
      if (resolvedId) {
        localStorage.setItem("admin_selected_app_id", String(resolvedId));
      } else {
        localStorage.removeItem("admin_selected_app_id");
      }
    } catch {}
  };
  const [expandedRows, setExpandedRows] = useState({});

  const toggleRow = (id, e) => {
    // If the click is on a button or select, don't toggle
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT' || e.target.closest('button') || e.target.closest('select')) {
      return;
    }
    setExpandedRows((prev) => ({
      [id]: !prev[id],
    }));
  };

  const syncApplicationInStore = async (updatedApp) => {
    if (updatedApp) {
      const storeState = useDataStore.getState();
      const nextBookings = (storeState.bookings || []).map((b) => {
        const matchId =
          (b._id && updatedApp._id && String(b._id) === String(updatedApp._id)) ||
          (b.applicationId && updatedApp.applicationId && String(b.applicationId) === String(updatedApp.applicationId));
        if (!matchId) return b;
        return {
          ...b,
          ...updatedApp,
          user:
            updatedApp.user && typeof updatedApp.user === "object"
              ? updatedApp.user
              : b.user,
        };
      });
      storeState.setBookings(nextBookings);
    }
    if (typeof fetchAllApplications === "function") {
      await fetchAllApplications();
    } else {
      await useDataStore.getState().fetchAllApplications();
    }
  };

  const handleUpdateTravelerStatus = async (appId, travelerNo, newStatus) => {
    try {
      const { data } = await api.put(`/admin/applications/${appId}/travelers/${travelerNo}/status`, { status: newStatus });
      if (data.success) {
        await syncApplicationInStore(data.application);
        showToast("Traveler status updated", "success");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to update traveler status", "error");
    }
  };
  const validAdminTabIds = useMemo(() => new Set(ADMIN_DASHBOARD_TABS.map((tab) => tab.id)), []);

  useEffect(() => {
    if (!tabParam) return;
    if (validAdminTabIds.has(tabParam)) return;
    navigate("/", { replace: true });
  }, [navigate, tabParam, validAdminTabIds]);

  // -- Global Data Store --------------------------------------
  const { bookings, countries, fetchAllApplications, fetchCountries, fetchPages, updateCountry } = useDataStore();
  const activeCountryOptions = useMemo(
    () =>
      (Array.isArray(countries) ? countries : [])
        .filter((country) => country?.isActive !== false)
        .map((country) => ({
          ...country,
          slug: country?.slug || country?.id,
        })),
    [countries]
  );
  const activeCountryIds = useMemo(
    () =>
      activeCountryOptions
        .map((country) => String(country?._id || country?.slug || country?.id || "").trim())
        .filter(Boolean),
    [activeCountryOptions]
  );
  const allCountryOptions = useMemo(
    () =>
      [...activeCountryOptions].sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || ""))),
    [activeCountryOptions]
  );
  const allCountryIds = useMemo(() => [...activeCountryIds], [activeCountryIds]);

  // -- Local state ------------------------------------------
  const [searchQuery, setSearchQuery]        = useState("");
  const [visitorOverview, setVisitorOverview] = useState({ visitors: 0, registrations: 0 });

  useEffect(() => {
    const fetchOverview = async () => {
      try {
        const { data } = await api.get('/analytics/admin/overview?period=All%20Time');
        if (data?.success) {
          setVisitorOverview({
            visitors: data.data.totalVisitors || 0,
            registrations: data.data.totalRegistrations || 0,
          });
        }
      } catch (err) {
        console.error("Failed to fetch analytics overview:", err);
      }
    };
    fetchOverview();
  }, []);

  const refreshDashboardOverview = async () => {
    try {
      const [overviewRes, txRes] = await Promise.all([
        api.get('/analytics/admin/overview?period=All%20Time').catch(() => null),
        api.get('/admin/transactions').catch(() => null),
        fetchAllApplications().catch(() => null),
      ]);
      if (overviewRes?.data?.success) {
        setVisitorOverview({
          visitors: overviewRes.data.data.totalVisitors || 0,
          registrations: overviewRes.data.data.totalRegistrations || 0,
        });
      }
      if (txRes?.data?.success) {
        setTransactions(Array.isArray(txRes.data.transactions) ? txRes.data.transactions : []);
      }
      showToast?.("Stats refreshed", "success");
    } catch (err) {
      console.error("Failed to refresh stats:", err);
    }
  };

  
  const [selectedApplicationIds, setSelectedApplicationIds] = useState([]);
  const [columnFilters, setColumnFilters] = useState({
    id: "",
    applicant: "",
    travelers: "",
    destination: "",
    travelDate: "",
    fee: "",
    payment: "",
    documents: "",
    status: ""
  });

  const [countrySearchQuery, setCountrySearchQuery] = useState("");
  const [travelerFormPreviewTab, setTravelerFormPreviewTab] = useState("both");
  const [calendarPreviewMode, setCalendarPreviewMode] = useState("default");
  const [statusFilter, setStatusFilter]      = useState("all");
  const [applicationStageFilter, setApplicationStageFilter] = useState("all");
  const [activeChart, setActiveChart]        = useState("revenue"); // "revenue"|"bookings"
  const [transactions, setTransactions]      = useState([]);
  const [settingsForm, setSettingsForm]      = useState({
    razorpayKeyId: "",
    razorpayKeySecret: "",
    gstEnabled: true,
    gstRate: "18",
    firebaseApiKey: "",
    firebaseAuthDomain: "",
    firebaseProjectId: "",
    googleClientId: "",
    googleClientSecret: "",
    firebaseStorageBucket: "",
    firebaseMessagingSenderId: "",
    firebaseAppId: "",
    firebaseAdminFromEnv: false,
    sms91AuthKey: "",
    sms91TemplateId: "",
    sms91OtpLength: "6",
    smtpEmailUser: "",
    smtpEmailPass: "",
    smtpFromEmail: "",
    smtpEmailService: "gmail",
    enableGDriveUpload: false,
    enableFileUpload: false,
    showTravelerDetails: true,
    allowedFileFormats: ["pdf", "jpg", "jpeg", "png"],
    unsplashApplicationId: "",
    unsplashAccessKey: "",
    unsplashSecretKey: "",
    destinationVisaInfo: {
      badgeText: "100% Online Process",
      title: "Visa Information",
      subtitle: "A 100% online visa application process that is simple, secure and hassle-free.",
      cardOrder: ["lengthOfStay", "validity", "entry"],
    },
    destinationSectionHeadings: {
      howItWorksHeading: "How it works",
      whyBookNowHeading: "Why book now",
      whyBookNowColWeProvides: "We Provides",
      whyBookNowColOthers: "Others",
      visaRequirementsHeading: "Visa Requirements",
      visaRequirementsSubtitle: "Please ensure you have the following documents ready for a smooth visa application process.",
      visaRequirementsNote: "Visa rules and conditions may change. Please check the latest requirements before applying.",
      documentsBadge: "Verified & Secure",
      documentsHeading: "Documents Required",
      documentsSubtitle: "To proceed with the application immediately",
      whatsIncludedHeading: "What's Included",
      whatsIncludedSubtitle: "Everything you need for a smooth and hassle-free visa process.",
      faqsHeading: "Frequently Asked Questions",
    },
    startApplicationPageCopy: { ...DEFAULT_START_APPLICATION_PAGE_COPY },
    paymentSummaryPageConfig: {
      couponsEnabled: true,
      couponSectionLabel: "Have a coupon code?",
      couponPlaceholder: "Enter coupon code",
      couponApplyButtonText: "Apply",
      coupons: [],
    },
    destinationWhyBookNow: normalizeVisibleTextItems([], DESTINATION_PAGE_DEFAULT_WHY_BOOK_NOW, []),
    destinationIncludedItems: normalizeVisibleIncludedItems([], DESTINATION_PAGE_DEFAULT_INCLUDED, []),
    destinationFaqs: normalizeVisibleFaqItems([], DESTINATION_PAGE_DEFAULT_FAQS, []),
    destinationHowItWorks: normalizeVisibleHowItWorksItems([], DESTINATION_PAGE_DEFAULT_HOW_IT_WORKS, []),
    destinationVisaRequirements: normalizeVisibleTextItems([], DESTINATION_PAGE_DEFAULT_VISA_REQUIREMENTS, []),
    landingHeroHighlights: LANDING_HERO_HIGHLIGHTS_DEFAULT.map((item) => ({ ...item })),
    heroSearchPlaceholder: "Search country",
    navbarSearchPlaceholder: "Search country",
    customerChatEnabled: true,
    customerChatMode: "external_link",
    customerChatLink: "",
    customerChatTitle: "Continue with Chat",
    customerChatDescription: "Get instant support from our visa team",
    customerChatHeaderTitle: "Chat with us",
    customerChatHeaderSubtitle: "We typically reply in a few minutes",
    customerChatQuickTabs: [
      { label: "Application Status", actionType: "application_status", replyText: "" },
      { label: "Require Document Needed", actionType: "required_documents", replyText: "" },
      { label: "Refund Related", actionType: "refund_policy", replyText: "" },
      { label: "Talk to Human", actionType: "human_support", replyText: "" },
    ],
    frontendTheme: {
      preset: "deep-press",
      bg: "#EEDFC7",
      surfaceBg: "#D9CCB4",
      ink: "#2D2B22",
      muted: "#6E6A59",
      accent: "#607938",
      buttonText: "#FFFFFF",
      innerShadow: { intensity: 100, feather: 7, distance: 3, spread: 0 },
      outerShadow: { intensity: 100, feather: 12, distance: 4, spread: 0 },
    },
    frontendThemePresets: [],
    frontendTypography: { ...DEFAULT_FRONTEND_TYPOGRAPHY },
    navbarLogo: "",
    navbarLogoHeight: 48,
    navbarLogoOffsetX: 0,
    footerLogo: "",
    footerLogoHeight: 52,
    footerLogoOffsetX: 0,
    footerDescription: "",
    footerShowSupportedBy: true,
    footerSupportedByText: "Supported by Krishna Agarwal & Associates",
    footerSupportedByLink: "https://krishnaagarwalassociates.co.in/",
    footerCopyrightText: "© 2026 Visa & Voyage. All Rights Reserved.",
    seoWebsiteTitle: "Visa & Voyage",
    seoMetaDescription: "",
    seoMetaKeywords: "",
    seoCanonicalUrl: "https://visavo.in",
    seoFaviconUrl: "",
    seoFavicon32Url: "",
    seoFavicon192Url: "",
    seoAppleTouchIconUrl: "",
    whatsappTemplate: "",
    hideWhatsAppSection: false,
  });
  const [otpSettingsForm, setOtpSettingsForm] = useState(DEFAULT_OTP_SETTINGS);
  const [savingSettingsKey, setSavingSettingsKey] = useState(null);
  const [siteLogoMeta, setSiteLogoMeta] = useState(null);
  const [footerLogoMeta, setFooterLogoMeta] = useState(null);
  const [activeAuthSettingTab, setActiveAuthSettingTab] = useState("auth-controls");

  useEffect(() => {
    if (!canManageAuthControls && canEditFrontendBranding && activeAuthSettingTab !== "font-preview") {
      setActiveAuthSettingTab("font-preview");
    } else if (canManageAuthControls && !canEditFrontendBranding && activeAuthSettingTab === "font-preview") {
      setActiveAuthSettingTab("auth-controls");
    }
  }, [canManageAuthControls, canEditFrontendBranding, activeAuthSettingTab]);
  const [activeNotifSectionTab, setActiveNotifSectionTab] = useState("manage");
  const [activeProfileSectionTab, setActiveProfileSectionTab] = useState("manage");
  const [activeDashboardSectionTab, setActiveDashboardSectionTab] = useState("manage");
  const [activeBlogSectionTab, setActiveBlogSectionTab] = useState("manage");
  const [lastBodySectionByKey, setLastBodySectionByKey] = useState({});
  const [newThemePresetName, setNewThemePresetName] = useState("");
  const [instantToggleBusyKey, setInstantToggleBusyKey] = useState(null);
  const [newCouponDraft, setNewCouponDraft] = useState({
    editingId: null,
    code: "",
    discountType: "percentage",
    discountValue: "",
    description: "",
  });

  /*
   * Universal control system - admin sets a single global Visa Type / Validity that
   * applies to every country card and detail page unless an individual country edit
   * carries a per-country override. `defaults` mirrors the server state, while the
   * `*Picker`/`*Custom` pair drives the dropdown + free-text controls.
   */
  const [globalDefaults, setGlobalDefaults] = useState({
    globalBasePrice: null,
    globalBasePriceVisibility: { applyToAllActiveCountries: true, selectedCountries: [] },
    serviceFeeScopeValues: { all: null, single: null, some: null },
    serviceFeeScopeTargets: { singleCountryId: "", someCountryIds: [] },
    globalGovernmentFee: null,
    globalGovernmentFeeVisibility: { applyToAllActiveCountries: true, selectedCountries: [] },
    governmentFeeScopeValues: { all: null, single: null, some: null },
    governmentFeeScopeTargets: { singleCountryId: "", someCountryIds: [] },
    globalVisaType: "",
    visaTypeScopeValues: { all: "", single: "", some: "" },
    visaTypeScopeTargets: { singleCountryId: "", someCountryIds: [], singleCountryOverrides: [] },
    globalValidity: "",
    validityScopeValues: { all: "", single: "", some: "" },
    validityScopeTargets: { singleCountryId: "", someCountryIds: [], singleCountryOverrides: [] },
    globalLengthOfStay: "",
    lengthOfStayScopeValues: { all: "", single: "", some: "" },
    lengthOfStayScopeTargets: { singleCountryId: "", someCountryIds: [], singleCountryOverrides: [] },
    globalEntryType: "",
    entryTypeScopeValues: { all: "", single: "", some: "" },
    entryTypeScopeTargets: { singleCountryId: "", someCountryIds: [], singleCountryOverrides: [] },
    globalEntryTypeVisibility: { applyToAllActiveCountries: true, selectedCountries: [] },
    globalProcessingDays: "",
    processingDaysScopeValues: { all: "", single: "", some: "" },
    processingDaysScopeTargets: { singleCountryId: "", someCountryIds: [], singleCountryOverrides: [] },
    globalProcessingDaysVisibility: { applyToAllActiveCountries: true, selectedCountries: [] },
    globalRequiredDocuments: [],
    globalRequiredDocumentEntries: [],
    globalOptionalDocuments: [],
    globalOptionalDocumentEntries: [],
    documentSectionCopy: {
      requiredHeading: "Documents Required",
      requiredDescription: "These are the country documents required for this application.",
      optionalHeading: "Optional Documents",
      optionalDescription: "You can also attach other documents in the same Drive link.",
    },
  });
  const [globalDefaultStats, setGlobalDefaultStats] = useState({
    totalCountries: 0,
    usingGlobalBasePrice: 0,
    usingGlobalGovernmentFee: 0,
    usingGlobalVisaType: 0,
    usingGlobalValidity: 0,
    usingGlobalLengthOfStay: 0,
    usingGlobalEntryType: 0,
    usingGlobalProcessingDays: 0,
    usingGlobalRequiredDocuments: 0,
    overridingBasePrice: 0,
    overridingGovernmentFee: 0,
    overridingVisaType: 0,
    overridingValidity: 0,
    overridingLengthOfStay: 0,
    overridingEntryType: 0,
    overridingProcessingDays: 0,
    overridingRequiredDocuments: 0,
  });
  /** Mirrors `Settings.show*` - when false, the public client hides that tile/section. */
  const [displayToggles, setDisplayToggles] = useState({
    showVisaType: true,
    showValidity: true,
    showLengthOfStay: true,
    showEntryType: true,
    showProcessingDays: true,
    showRequiredDocuments: true,
    showVisaRequirements: false,
    showHowItWorks: true,
    showWhyBookNow: true,
    showDestinationDocuments: true,
    showDestinationRequiredDocs: true,
    showDestinationOptionalDocs: true,
    showWhatsIncluded: true,
    showFaqs: true,
    maintenanceModeEnabled: false,
  });
  const getFirstControlLeaf = (sections = []) => {
    for (const section of sections) {
      if (Array.isArray(section.children) && section.children.length > 0) {
        const childLeaf = getFirstControlLeaf(section.children);
        if (childLeaf) return childLeaf;
      } else {
        return section;
      }
    }
    return null;
  };

  const flattenControlSections = (sections = [], path = []) =>
    sections.flatMap((section) => {
      const nextPath = [...path, section.label];
      if (Array.isArray(section.children) && section.children.length > 0) {
        return flattenControlSections(section.children, nextPath);
      }
      return [{ ...section, path: nextPath }];
    });

  const findControlNodePath = (sections = [], key, path = []) => {
    for (const section of sections) {
      const nextPath = [...path, section];
      if (section.key === key) return nextPath;
      if (Array.isArray(section.children) && section.children.length > 0) {
        const childPath = findControlNodePath(section.children, key, nextPath);
        if (childPath) return childPath;
      }
    }
    return null;
  };

  const hasControlNodeInPath = (sections = [], key) => Boolean(findControlNodePath(sections, key));

  const allControlGroups = [
    {
      key: "activity",
      label: "Activity Center",
      icon: BarChart2,
      description: "Analytics, visitors, applications, and users",
      sections: [
        { key: "analytics", label: "Analytics" },
        { key: "applications", label: "Applications" },
        { key: "registered-users", label: "Registered Users" },
        { key: "visitor-analytics", label: "Visitor Analytics" },
        { key: "audit-logs", label: "Audit Trail" },
      ],
    },

    {
      key: "header",
      label: "Header",
      icon: Home,
      description: "Branding, blog and authentication controls",
      sections: [
        {
          key: "navbar",
          label: "Navbar",
          children: [
            { key: "navbar-font-size", label: "Navbar Font Size" },
            { key: "site-logo", label: "Logo" },
            { key: "blog-manager", label: "Blogs" },
            { key: "register-page", label: "Login/Signup" },
            { key: "user-notification-setting", label: "User Notification setting" },
            { key: "profile-manager", label: "Profile" },
            { key: "dashboard-manager", label: "Dashboard" },
          ],
        },
      ],
    },
    {
      key: "body",
      label: "Body",
      icon: CreditCard,
      description: "Visa details, fees and documents",
      sections: [
        {
          key: "hero",
          label: "Hero",
          icon: LayoutTemplate,
          children: [
            { key: "searchbar", label: "Searchbar", icon: Search },
            { key: "filter", label: "Filter", icon: Sliders },
            { key: "landing-highlights", label: "Landing Highlights", icon: FileText },
            { key: "hero-font-size", label: "Hero (Font & Preview)", icon: Type },
          ],
        },
        {
          key: "section-cards",
          label: "Cards",
          icon: FileText,
          children: [
            {
              key: "visa-details-and-fee-manager",
              label: "Visa Details and Fee Update",
              children: [
                { key: "visa-details-table", label: "Visa details" },
                { key: "fee-update-manager", label: "Fee update" },
                {
                  key: "country-thumbnails-razorpay",
                  label: "Country thumbnails/ Razor Pay",
                  children: [
                    { key: "country-images", label: "Country images - Unsplash" },
                    { key: "payments-razorpay", label: "Payments - Razorpay" },
                  ],
                },
                { key: "cards-font-size", label: "Cards (Font & Preview)" },
              ],
            },
            {
              key: "card-content-details",
              label: "Visa Information Page",
              children: [
                { key: "info-section", label: "Info" },
                { key: "how-it-works", label: "How it works" },
                { key: "why-book-now", label: "Why book now?" },
                { key: "documents", label: "Documents Required" },
                { key: "whats-included", label: "What's included" },
                { key: "faqs", label: "FAQs" },
                { key: "info-page-font-size", label: "Info Page (Font & Preview)" },
              ],
            },
            {
              key: "travel-details",
              label: "Start Application Page",
              icon: MapPin,
              children: [
                { key: "calendar-manager", label: "Calender" },
                { key: "traveler-form-manager", label: "Traveler Form" },
                { key: "upload-methods", label: "Document Uploads" },
                { key: "application-documents", label: "Documents" },
                { key: "start-app-font-size", label: "Start Application (Font & Preview)" },
              ],
            },
            {
              key: "payment-summary-page",
              label: "Payment Summary Page",
              icon: CreditCard,
              children: [
                { key: "payment-summary-coupons", label: "Coupon Codes" },
                { key: "payment-summary-font-size", label: "Payment Summary (Font & Preview)" },
              ],
            },
          ],
        },
        {
          key: "testimonials",
          label: "Testimonials",
          icon: MessageSquare,
        },
      ],
    },
    {
      key: "footer",
      label: "Footer",
      icon: PanelBottom,
      description: "Static pages and footer social icons",
      sections: [
        {
          key: "footer-left-side-group",
          label: "left side",
          children: [
            { key: "footer-description", label: "Description" },
            { key: "footer-social-icons", label: "Social" },
          ],
        },
        { key: "static-pages", label: "Static Pages" },
        { key: "dynamic-page", label: "Dynamic Page" },
        { key: "footer-legal", label: "Legal" },
        { key: "footer-font-size", label: "Font Size" },
      ],
    },
    {
      key: "chat",
      label: "Chat",
      icon: MessageSquare,
      description: "Manage customer support widget and live chat",
      sections: [
        { key: "customer-support", label: "Support Widget" },
        { key: "chat-support", label: "Support Inbox" },
      ],
    },
    {
      key: "settings",
      label: "Settings",
      icon: Settings,
      description: "Maintenance and configuration",
      sections: [
        { key: "admin-access", label: "Admin Access" },
        {
          key: "system-display",
          label: "Site & Display",
          children: [
            { key: "maintenance-mode", label: "Maintenance Mode" },
            { key: "theme-settings", label: "Website Theme" },
            { key: "admin-theme-settings", label: "Admin Workspace" },
          ],
        },
        { key: "seo-manager", label: "SEO Manager" },
        { key: "database-backup", label: "Database Backup" },
      ],
    },
  ];

  const controlGroups = filterControlGroupsByUser(allControlGroups, currentAdminUser);

  const controlSections = controlGroups.flatMap((group) =>
    flattenControlSections(group.sections).map((section) => ({ ...section, groupKey: group.key, groupLabel: group.label }))
  );
  
  const [activeControlSection, setActiveControlSection] = useState(() => {
    const saved = localStorage.getItem("admin_active_section");
    const candidate = saved === "hero" ? "searchbar" : saved;
    if (candidate && candidate !== "transactions" && controlSections.some((s) => s.key === candidate)) {
      return candidate;
    }
    return controlSections[0]?.key || "analytics";
  });
  const [activeControlNavKey, setActiveControlNavKey] = useState(() => {
    return localStorage.getItem("admin_active_nav_key") || null;
  });
  const [expandedControlTabKeys, setExpandedControlTabKeys] = useState({});
  const [activeControlGroupKey, setActiveControlGroupKey] = useState(() => {
    const savedGroup = localStorage.getItem("admin_active_group_key");
    if (savedGroup && controlGroups.some((g) => g.key === savedGroup)) {
      return savedGroup;
    }
    return controlGroups[0]?.key || "activity";
  });
  const [logoPreviewDark, setLogoPreviewDark] = useState(false);

  useEffect(() => {
    if (controlSections.length === 0) return;
    if (!controlGroups.some((g) => g.key === activeControlGroupKey)) {
      const firstGroup = controlGroups[0];
      if (firstGroup) {
        setActiveControlGroupKey(firstGroup.key);
        const firstLeaf = getFirstControlLeaf(firstGroup.sections);
        if (firstLeaf) {
          setActiveControlSection(firstLeaf.key);
          setActiveControlNavKey(firstLeaf.key);
        }
        if (activeTab !== firstGroup.key) {
          navigate(`/${firstGroup.key}`, { replace: true });
        }
      }
      return;
    }
    if (!controlSections.some((s) => s.key === activeControlSection)) {
      const fallbackSec =
        getFirstControlLeaf((controlGroups.find((g) => g.key === activeControlGroupKey) || controlGroups[0])?.sections) ||
        controlSections[0];
      if (fallbackSec) {
        setActiveControlSection(fallbackSec.key);
        setActiveControlNavKey(fallbackSec.key);
      }
    }
  }, [currentAdminUser?.adminRole, currentAdminUser?.permissions, activeControlGroupKey, activeControlSection, controlGroups.length]);

  useEffect(() => {
    localStorage.setItem("admin_active_section", activeControlSection);
    localStorage.setItem("admin_active_group_key", activeControlGroupKey);
    if (activeControlNavKey) {
      localStorage.setItem("admin_active_nav_key", activeControlNavKey);
    } else {
      localStorage.removeItem("admin_active_nav_key");
    }
  }, [activeControlSection, activeControlGroupKey, activeControlNavKey]);

  // Derive active group purely from state Ã¢â‚¬â€ no URL dependency
  const activeControlGroup = controlGroups.find((group) => group.key === activeControlGroupKey) || controlGroups[0] || { key: "restricted", label: "Admin", description: "", sections: [] };
  const activeControlGroupSections = activeControlGroup.sections || [];
  const activeControlSectionMeta = controlSections.find((s) => s.key === activeControlSection) || controlSections[0] || { key: "restricted", label: "Restricted Access" };
  const activeControlPageTitle = activeControlSectionMeta.label;
  const activeControlNavPath = activeControlNavKey ? findControlNodePath(activeControlGroupSections, activeControlNavKey) : null;
  const activeControlBreadcrumb = [
    activeControlGroup.label,
    ...((activeControlNavPath || []).map((item) => item.label)),
  ].filter(Boolean);
  const visibleControlSectionKeys = new Set([activeControlSection]);
  const isControlSectionVisible = (sectionKey) =>
    canAccessSection(currentAdminUser, sectionKey) && visibleControlSectionKeys.has(sectionKey);
  const [expandedControlCards, setExpandedControlCards] = useState({});
  const selectControlSection = (nextKey) => {
    setActiveControlSection(nextKey);
  };
  // Selecting a parent group: update URL to trigger useEffect sync
  const selectControlGroup = (groupKey) => {
    navigate(groupKey === "controls" ? "/controls" : `/${groupKey}`);
  };
  // Sync group + section whenever the URL tab changes
  useEffect(() => {
    if (!isControlsTab) return;
    const rawSectionParam = searchParams.get("section");
    const sectionParam = rawSectionParam === "hero" ? "searchbar" : rawSectionParam;
    if (sectionParam) {
      // Sidebar flyout clicked with a ?section= param Ã¢â‚¬â€ set exact group + section
      const section = controlSections.find((s) => s.key === sectionParam);
      if (section) {
        const group = controlGroups.find((g) => g.key === section.groupKey);
        const sectionPath = group ? findControlNodePath(group.sections, section.key) : null;
        setActiveControlGroupKey(section.groupKey);
        setActiveControlNavKey(section.key);
        setExpandedControlTabKeys(
          Object.fromEntries((sectionPath || []).slice(0, -1).map((item) => [item.key, true]))
        );
        selectControlSection(section.key);
        return;
      }
    }
    // No section param Ã¢â‚¬â€ sync group from URL tab (e.g. /cards Ã¢â€ â€™ "cards")
    const matchedGroup = controlGroups.find((g) => g.key === activeTab);
    if (matchedGroup) {
      setActiveControlGroupKey(matchedGroup.key);
      
      const currentStoredSection = localStorage.getItem("admin_active_section");
      const currentStoredNavKey = localStorage.getItem("admin_active_nav_key");
      const isCurrentInGroup = currentStoredSection && hasControlNodeInPath(matchedGroup.sections, currentStoredSection);

      if (isCurrentInGroup) {
        setActiveControlNavKey(currentStoredNavKey || null);
        selectControlSection(currentStoredSection);
      } else {
        setActiveControlNavKey(null);
        const firstSectionKey = getFirstControlLeaf(matchedGroup.sections)?.key;
        if (firstSectionKey) selectControlSection(firstSectionKey);
      }
    }
  }, [activeTab, searchParams]);
  const selectControlNavNode = (section) => {
    const hasChildren = Array.isArray(section.children) && section.children.length > 0;
    setActiveControlNavKey(section.key);
    if (hasChildren) {
      setExpandedControlTabKeys((prev) => {
        if (prev[section.key]) {
          const next = { ...prev };
          delete next[section.key];
          return next;
        }
        return { [section.key]: true };
      });
      const firstLeaf = getFirstControlLeaf(section.children);
      if (firstLeaf) selectControlSection(firstLeaf.key);
      return;
    }
    selectControlSection(section.key);
  };

  const renderControlSectionTabs = (sections = [], depth = 0) => (
    <div className={depth === 0 ? "flex w-max gap-2" : "mt-2 flex w-max gap-2"}>
      {sections.map((section) => {
        const hasChildren = Array.isArray(section.children) && section.children.length > 0;
        const expanded = Boolean(expandedControlTabKeys[section.key]);
        const active =
          activeControlNavKey === section.key ||
          activeControlSection === section.key ||
          (hasChildren && hasControlNodeInPath(section.children, activeControlNavKey || activeControlSection));

        return (
          <div key={section.key} className="flex flex-col">
            <button
              type="button"
              onClick={() => selectControlNavNode(section)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-medium transition ${
                active
                  ? "border-cyan bg-cyan text-white shadow-cyan-glow"
                  : "border-border bg-surface-2 text-text-secondary hover:border-cyan/40 hover:text-text-primary"
              }`}
            >
              {hasChildren && (
                <ChevronDown size={14} className={`transition-transform ${expanded ? "rotate-0" : "-rotate-90"}`} />
              )}
              <span>{section.label}</span>
            </button>
            {hasChildren && (
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="overflow-hidden pl-3"
                  >
                    {renderControlSectionTabs(section.children, depth + 1)}
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        );
      })}
    </div>
  );
  const getControlCardExpansionProps = (key) => ({
    expanded: Boolean(expandedControlCards[key]),
    onExpandedChange: (nextValue) =>
      setExpandedControlCards((prev) => ({ ...prev, [key]: Boolean(nextValue) })),
  });
  const [footerSocialIcons, setFooterSocialIcons] = useState([]);
  const [footerSocialIconsLoading, setFooterSocialIconsLoading] = useState(false);
  const [footerSocialIconModalOpen, setFooterSocialIconModalOpen] = useState(false);
  const [footerSocialIconForm, setFooterSocialIconForm] = useState(DEFAULT_FOOTER_SOCIAL_ICON_FORM);
  const [footerSocialIconErrors, setFooterSocialIconErrors] = useState({});
  const [footerSocialIconEditingId, setFooterSocialIconEditingId] = useState("");
  const [savingFooterSocialIcon, setSavingFooterSocialIcon] = useState(false);
  const [footerSocialIconActionId, setFooterSocialIconActionId] = useState("");


  const resetFooterSocialIconForm = () => {
    setFooterSocialIconForm(DEFAULT_FOOTER_SOCIAL_ICON_FORM);
    setFooterSocialIconErrors({});
    setFooterSocialIconEditingId("");
  };

  const closeFooterSocialIconModal = () => {
    setFooterSocialIconModalOpen(false);
    resetFooterSocialIconForm();
  };

  const openCreateFooterSocialIconModal = () => {
    resetFooterSocialIconForm();
    setFooterSocialIconModalOpen(true);
  };

  const openEditFooterSocialIconModal = (icon) => {
    const type = normalizeFooterSocialIconType(icon?.type) || "instagram";
    setFooterSocialIconEditingId(String(icon?._id || ""));
    setFooterSocialIconForm({
      label: String(icon?.label || ""),
      type,
      url: type === "email" ? normalizeFooterEmailValue(icon?.url) : String(icon?.url || ""),
      isActive: icon?.isActive !== false,
    });
    setFooterSocialIconErrors({});
    setFooterSocialIconModalOpen(true);
  };

  const fetchFooterSocialIcons = async ({ silent = false } = {}) => {
    try {
      if (!silent) setFooterSocialIconsLoading(true);
      const { data } = await api.get("/admin/footer-social-icons");
      if (data?.success) {
        setFooterSocialIcons(Array.isArray(data.icons) ? data.icons : []);
      } else {
        setFooterSocialIcons([]);
        if (!silent) showToast(data?.message || "Failed to load footer social icons.", "error");
      }
    } catch (error) {
      setFooterSocialIcons([]);
      if (!silent) {
        showToast(error?.response?.data?.message || "Failed to load footer social icons.", "error");
      }
    } finally {
      if (!silent) setFooterSocialIconsLoading(false);
    }
  };

  const submitFooterSocialIcon = async () => {
    const type = normalizeFooterSocialIconType(footerSocialIconForm.type);
    const payload = {
      label: String(footerSocialIconForm.label || "").trim(),
      type,
      url:
        type === "email"
          ? buildFooterEmailUrl(footerSocialIconForm.url)
          : String(footerSocialIconForm.url || "").trim(),
      isActive: footerSocialIconForm.isActive !== false,
    };
    const nextErrors = validateFooterSocialIconFormValues(payload);
    setFooterSocialIconErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      showToast("Please fix the footer icon form errors.", "error");
      return;
    }

    try {
      setSavingFooterSocialIcon(true);
      const request = footerSocialIconEditingId
        ? api.put(`/admin/footer-social-icons/${footerSocialIconEditingId}`, payload)
        : api.post("/admin/footer-social-icons", payload);
      const { data } = await request;
      if (data?.success) {
        showToast(
          data.message || (footerSocialIconEditingId ? "Footer icon updated." : "Footer icon created."),
          "success"
        );
        closeFooterSocialIconModal();
        await fetchFooterSocialIcons({ silent: true });
      } else {
        showToast(data?.message || "Failed to save footer social icon.", "error");
      }
    } catch (error) {
      showToast(error?.response?.data?.message || "Failed to save footer social icon.", "error");
    } finally {
      setSavingFooterSocialIcon(false);
    }
  };

  const handleFooterSocialIconStatusToggle = async (icon) => {
    const iconId = String(icon?._id || "");
    if (!iconId) return;

    try {
      setFooterSocialIconActionId(iconId);
      const payload = {
        label: String(icon?.label || ""),
        type: normalizeFooterSocialIconType(icon?.type),
        url: String(icon?.url || ""),
        isActive: icon?.isActive === false,
        order: Number.isFinite(Number(icon?.order)) ? Number(icon.order) : 0,
      };
      const { data } = await api.put(`/admin/footer-social-icons/${iconId}`, payload);
      if (data?.success) {
        showToast(
          data.message || `"${payload.label}" ${payload.isActive ? "enabled" : "disabled"}.`,
          "success"
        );
        await fetchFooterSocialIcons({ silent: true });
      } else {
        showToast(data?.message || "Failed to update footer social icon.", "error");
      }
    } catch (error) {
      showToast(error?.response?.data?.message || "Failed to update footer social icon.", "error");
    } finally {
      setFooterSocialIconActionId("");
    }
  };

  const deleteFooterSocialIconItem = async (icon) => {
    const iconId = String(icon?._id || "");
    const label = String(icon?.label || "this icon").trim();
    if (!iconId) return;
    if (!window.confirm(`Delete "${label}" from the footer social icons?`)) return;

    try {
      setFooterSocialIconActionId(iconId);
      const { data } = await api.delete(`/admin/footer-social-icons/${iconId}`);
      if (data?.success) {
        showToast(data.message || `"${label}" deleted successfully.`, "success");
        await fetchFooterSocialIcons({ silent: true });
      } else {
        showToast(data?.message || "Failed to delete footer social icon.", "error");
      }
    } catch (error) {
      showToast(error?.response?.data?.message || "Failed to delete footer social icon.", "error");
    } finally {
      setFooterSocialIconActionId("");
    }
  };

  const [basePriceCustom, setBasePriceCustom] = useState("");
  const [governmentFeeCustom, setGovernmentFeeCustom] = useState("");
  const [basePriceApplyScope, setBasePriceApplyScope] = useState({ scope: "all", countryIds: [] });
  const [governmentFeeApplyScope, setGovernmentFeeApplyScope] = useState({ scope: "all", countryIds: [] });
  const [serviceFeeSaveAllDraft, setServiceFeeSaveAllDraft] = useState(() =>
    buildFeeSaveAllDraft({ all: null, single: null, some: null }, { singleCountryId: "", someCountryIds: [] })
  );
  const [serviceFeeSavedDraft, setServiceFeeSavedDraft] = useState(() =>
    buildFeeSaveAllDraft({ all: null, single: null, some: null }, { singleCountryId: "", someCountryIds: [] })
  );
  const [singleServiceFeeDraft, setSingleServiceFeeDraft] = useState({ countryId: "", amount: "" });
  const [serviceFeeCountryOverrides, setServiceFeeCountryOverrides] = useState([]);
  const [serviceFeeOverridesLoading, setServiceFeeOverridesLoading] = useState(false);
  const [serviceFeeOverrideBusyId, setServiceFeeOverrideBusyId] = useState("");
  const [governmentFeeSaveAllDraft, setGovernmentFeeSaveAllDraft] = useState(() =>
    buildFeeSaveAllDraft({ all: null, single: null, some: null }, { singleCountryId: "", someCountryIds: [] })
  );
  const [governmentFeeSavedDraft, setGovernmentFeeSavedDraft] = useState(() =>
    buildFeeSaveAllDraft({ all: null, single: null, some: null }, { singleCountryId: "", someCountryIds: [] })
  );
  const [singleGovernmentFeeDraft, setSingleGovernmentFeeDraft] = useState({ countryId: "", amount: "" });
  const [governmentFeeCountryOverrides, setGovernmentFeeCountryOverrides] = useState([]);
  const [governmentFeeOverridesLoading, setGovernmentFeeOverridesLoading] = useState(false);
  const [governmentFeeOverrideBusyId, setGovernmentFeeOverrideBusyId] = useState("");
  const [feeSaveModalState, setFeeSaveModalState] = useState({ open: false, feeType: "" });
  const [visaTypeSaveAllDraft, setVisaTypeSaveAllDraft] = useState(() =>
    buildVisaTypeSaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [visaTypeSavedDraft, setVisaTypeSavedDraft] = useState(() =>
    buildVisaTypeSaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [lengthOfStaySaveAllDraft, setLengthOfStaySaveAllDraft] = useState(() =>
    buildLengthOfStaySaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [lengthOfStaySavedDraft, setLengthOfStaySavedDraft] = useState(() =>
    buildLengthOfStaySaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [entryTypeSaveAllDraft, setEntryTypeSaveAllDraft] = useState(() =>
    buildEntryTypeSaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [entryTypeSavedDraft, setEntryTypeSavedDraft] = useState(() =>
    buildEntryTypeSaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [validitySaveAllDraft, setValiditySaveAllDraft] = useState(() =>
    buildValiditySaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [validitySavedDraft, setValiditySavedDraft] = useState(() =>
    buildValiditySaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [processingDaysSaveAllDraft, setProcessingDaysSaveAllDraft] = useState(() =>
    buildProcessingDaysSaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [processingDaysSavedDraft, setProcessingDaysSavedDraft] = useState(() =>
    buildProcessingDaysSaveAllDraft({ all: "", single: "", some: "" }, { singleCountryId: "", someCountryIds: [] })
  );
  const [processingDaysPicker, setProcessingDaysPicker] = useState("");
  const [processingDaysCustom, setProcessingDaysCustom] = useState("");
  /** Merged built-in + admin's custom documents, populated from /admin/control/country-defaults. */
  const [documentCatalog, setDocumentCatalog] = useState([]);
  /** Current selection in the Required Documents universal-control checkbox grid. */
  const [requiredDocsDraft, setRequiredDocsDraft] = useState([]);
  /** Current selection in the Optional Documents universal-control checkbox grid. */
  const [optionalDocsDraft, setOptionalDocsDraft] = useState([]);
  /** Free-text field used to add a brand-new custom document type. */
  const [newCustomDocLabel, setNewCustomDocLabel] = useState("");
  const [newCustomDocDescription, setNewCustomDocDescription] = useState("");
  const [newCustomDocIcon, setNewCustomDocIcon] = useState("");
  const [savingCustomDoc, setSavingCustomDoc] = useState(false);
  const [savingDocumentMetaKey, setSavingDocumentMetaKey] = useState("");
  const [editingDocKey, setEditingDocKey] = useState(null);
  const [editingCatalogDocKey, setEditingCatalogDocKey] = useState(null);
  const [selectedCatalogDocs, setSelectedCatalogDocs] = useState([]);
  const [showCustomDocCreator, setShowCustomDocCreator] = useState(true);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconPickerSearch, setIconPickerSearch] = useState("");
  const [iconPickerTarget, setIconPickerTarget] = useState(null);
  const [savingControlKey, setSavingControlKey] = useState(null);
  const [togglingDisplayKey, setTogglingDisplayKey] = useState(null);
  const [unsplashFetchRunning, setUnsplashFetchRunning] = useState(false);
  const customDocCreatorRef = useRef(null);

  const filteredRemixIcons = useMemo(() => {
    const query = iconPickerSearch.trim().toLowerCase();
    if (!query) return REMIX_ICON_PICKER_OPTIONS;
    return REMIX_ICON_PICKER_OPTIONS.filter((icon) => icon.toLowerCase().includes(query));
  }, [iconPickerSearch]);

  const closeIconPicker = () => {
    setIconPickerOpen(false);
    setIconPickerSearch("");
    setIconPickerTarget(null);
  };

  const openIconPicker = (target) => {
    setIconPickerTarget(target);
    setIconPickerSearch("");
    setIconPickerOpen(true);
  };

  const applyPickedIcon = (nextIcon) => {
    if (!iconPickerTarget) return;

    switch (iconPickerTarget.type) {
      case "document-catalog":
        setDocumentCatalog((prev) =>
          prev.map((doc) =>
            doc.key === iconPickerTarget.key ? { ...doc, icon: nextIcon } : doc
          )
        );
        break;
      case "new-custom-document":
        setNewCustomDocIcon(nextIcon);
        break;
      case "destination-included-item":
        setSettingsForm((prev) => {
          const next = [...(prev.destinationIncludedItems || [])];
          if (!next[iconPickerTarget.index]) return prev;
          next[iconPickerTarget.index] = {
            ...next[iconPickerTarget.index],
            icon: nextIcon,
          };
          return { ...prev, destinationIncludedItems: next };
        });
        break;
      case "country-included-item":
        setCountryForm((prev) => {
          const next = [...(prev.includedItems || [])];
          if (!next[iconPickerTarget.index]) return prev;
          next[iconPickerTarget.index] = {
            ...next[iconPickerTarget.index],
            icon: nextIcon,
          };
          return { ...prev, includedItems: next };
        });
        break;
      default:
        break;
    }

    closeIconPicker();
  };

  const getCurrentPickedIcon = () => {
    if (!iconPickerTarget) return "";
    switch (iconPickerTarget.type) {
      case "document-catalog":
        return documentCatalog.find((doc) => doc.key === iconPickerTarget.key)?.icon || "";
      case "new-custom-document":
        return newCustomDocIcon;
      case "destination-included-item":
        return settingsForm.destinationIncludedItems?.[iconPickerTarget.index]?.icon || "";
      case "country-included-item":
        return countryForm.includedItems?.[iconPickerTarget.index]?.icon || "";
      default:
        return "";
    }
  };

  const validateCountryVisibilitySelection = (items, label, readSelectedCountries = (item) => item?.selectedCountries) => {
    for (const item of items || []) {
      if (item?.showInAllActiveCountries !== false) continue;
      const selected = normalizeCountrySelectorIds(readSelectedCountries(item));
      if (selected.length > 0) continue;
      showToast(`${label} must be assigned to at least one active country, or turn on "Show in all active countries".`, "error");
      return false;
    }
    return true;
  };

  const validateCountryApplySelection = (item) => {
    if (item?.applyToAllActiveCountries !== false) return true;
    if (normalizeCountrySelectorIds(item?.selectedCountries).length > 0) return true;
    showToast("Please select at least one country.", "error");
    return false;
  };

  const validateFeeApplyScope = (scopeState) => {
    const selected = normalizeCountrySelectorIds(scopeState?.countryIds);
    if (scopeState?.scope === "all") return true;
    if (scopeState?.scope === "single" && selected.length === 1) return true;
    if (scopeState?.scope === "some" && selected.length > 0) return true;
    showToast("Please select the required country scope.", "error");
    return false;
  };

  const confirmFeeScopeUpdate = (label, scopeState) => {
    const count = countFeeApplyScopeCountries(scopeState, allCountryIds);
    return window.confirm(`You are about to update ${label} for ${count} countr${count === 1 ? "y" : "ies"}. Continue?`);
  };

  const getFeeScopeHeading = (scope) => {
    if (scope === "single") return "For Single Country";
    if (scope === "some") return "For Some Countries";
    return "For All Countries";
  };

  const getScopeFeeInputValue = (scopeValues, scope, fallback = "") => {
    const nextValue = scopeValues?.[scope];
    if (Number.isFinite(Number(nextValue))) return String(Number(nextValue));
    if (scope === "all" && Number.isFinite(Number(fallback))) return String(Number(fallback));
    return "";
  };

  const buildGlobalRequiredDocumentEntriesPayload = () =>
    (Array.isArray(requiredDocsDraft) ? requiredDocsDraft.filter(Boolean) : []).map((key) => {
      const existing = (globalDefaults.globalRequiredDocumentEntries || []).find((item) => item.key === key);
      return {
        key,
        showInAllActiveCountries: existing?.showInAllActiveCountries !== false,
        selectedCountries:
          existing?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(existing?.selectedCountries),
      };
    });

  const buildGlobalOptionalDocumentEntriesPayload = () =>
    (Array.isArray(optionalDocsDraft) ? optionalDocsDraft.filter(Boolean) : []).map((key) => {
      const existing = (globalDefaults.globalOptionalDocumentEntries || []).find((item) => item.key === key);
      return {
        key,
        showInAllActiveCountries: existing?.showInAllActiveCountries !== false,
        selectedCountries:
          existing?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(existing?.selectedCountries),
      };
    });

  const buildDestinationWhyBookNowPayload = (overrideItems) =>
    (overrideItems ?? settingsForm.destinationWhyBookNow ?? [])
      .map((s) => ({
        text: String(s?.text ?? "").trim(),
        showInAllActiveCountries: s?.showInAllActiveCountries !== false,
        selectedCountries:
          s?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(s?.selectedCountries),
      }))
      .filter((s) => s.text);

  const buildDestinationIncludedPayload = (overrideItems) =>
    (overrideItems ?? settingsForm.destinationIncludedItems ?? [])
      .map((x) => ({
        title: String(x?.title ?? "").trim(),
        description: String(x?.description ?? "").trim(),
        icon: String(x?.icon ?? "").trim(),
        color: String(x?.color ?? "blue").trim(),
        showInAllActiveCountries: x?.showInAllActiveCountries !== false,
        selectedCountries:
          x?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(x?.selectedCountries),
      }))
      .filter((x) => x.title);

  const buildDestinationFaqsPayload = (overrideItems) =>
    (overrideItems ?? settingsForm.destinationFaqs ?? [])
      .map((f) => ({
        question: String(f?.question ?? "").trim(),
        answer: String(f?.answer ?? "").trim(),
        showInAllActiveCountries: f?.showInAllActiveCountries !== false,
        selectedCountries:
          f?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(f?.selectedCountries),
      }))
      .filter((f) => f.question && f.answer);

  const buildDestinationHowItWorksPayload = (overrideItems) =>
    (overrideItems ?? settingsForm.destinationHowItWorks ?? [])
      .map((s) => ({
        title: String(s?.title ?? "").trim(),
        description: String(s?.description ?? "").trim(),
        showInAllActiveCountries: s?.showInAllActiveCountries !== false,
        selectedCountries:
          s?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(s?.selectedCountries),
      }))
      .filter((s) => s.title && s.description);

  const buildDestinationVisaRequirementsPayload = (overrideItems) =>
    (overrideItems ?? settingsForm.destinationVisaRequirements ?? [])
      .map((s) => ({
        text: String(s?.text ?? "").trim(),
        showInAllActiveCountries: s?.showInAllActiveCountries !== false,
        selectedCountries:
          s?.showInAllActiveCountries !== false
            ? [...activeCountryIds]
            : normalizeCountrySelectorIds(s?.selectedCountries),
      }))
      .filter((s) => s.text);

  const saveDestinationContentSection = ({ sectionKey, validationLabel, payloadBuilder, payloadKey, successMessage, extraPayload, overrideItems }) => {
    let payloadItems;
    if (payloadBuilder) {
      payloadItems = payloadBuilder(overrideItems);
      if (!validateCountryVisibilitySelection(payloadItems, validationLabel, (item) => item?.selectedCountries)) {
        return;
      }
    }
    const update = {
      destinationSectionHeadings: settingsForm.destinationSectionHeadings,
      ...(payloadKey && payloadItems !== undefined ? { [payloadKey]: payloadItems } : {}),
      ...(extraPayload || {}),
    };
    saveSettingsPartial(
      "destination-content",
      update,
      successMessage || "Destination content saved."
    );
  };
            // Fetch settings once on mount for accurate progress calculation across all tabs
  useEffect(() => {
    const initSettings = async () => {
      try {
        await fetchCountries();
        const latestCountries = useDataStore.getState().countries || [];
        const activeOpts = latestCountries
          .filter((c) => c?.isActive !== false)
          .map((c) => ({ ...c, slug: c?.slug || c?.id }));
        const latestActiveCountryIds = activeOpts
          .map((c) => String(c?._id || c?.slug || c?.id || "").trim())
          .filter(Boolean);

        const { data } = await api.get("/admin/settings");
        if (data.success && data.settings) {
          const s = data.settings;
          const flags = integrationFlagsFromSettings(s);
          setIsRazorpayConfigured(flags.isRazorpayConfigured);
          setIsFirebaseConfigured(flags.isFirebaseConfigured);
          setIsSmtpConfigured(flags.isSmtpConfigured);
          setIsSms91Configured(flags.isSms91Configured);
          setIsUnsplashConfigured(flags.isUnsplashConfigured);
          setSettingsForm(mapApiSettingsToFormState(s, latestActiveCountryIds));
        }
        const otpRes = await api.get("/admin/auth-settings");
        if (otpRes.data?.success && otpRes.data?.settings) {
          setOtpSettingsForm(mapApiOtpSettingsToFormState(otpRes.data.settings));
        }
      } catch (error) {
        console.error("Error initializing settings:", error);
      }
    };
    initSettings();
  }, []);

  useEffect(() => {
    if (!showCustomDocCreator) return undefined;
    const handlePointerDown = (event) => {
      const node = customDocCreatorRef.current;
      if (!node) return;
      if (node.contains(event.target)) return;
      setShowCustomDocCreator(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [showCustomDocCreator]);
  /** Shown under the Unsplash fetch buttons while batches run. */
  const [unsplashFetchProgress, setUnsplashFetchProgress] = useState("");
  const [fetchedCountriesModalOpen, setFetchedCountriesModalOpen] = useState(false);
  const [fetchedCountriesLoading, setFetchedCountriesLoading] = useState(false);
  const [fetchedCountriesSearch, setFetchedCountriesSearch] = useState("");
  const [isRazorpayConfigured, setIsRazorpayConfigured] = useState(false);
  const [isFirebaseConfigured, setIsFirebaseConfigured] = useState(false);
  const [isSmtpConfigured, setIsSmtpConfigured] = useState(false);
  const [isSms91Configured, setIsSms91Configured] = useState(false);
  const [isUnsplashConfigured, setIsUnsplashConfigured] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", reEnterPassword: "" });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const { changeAdminPassword, logout } = useAuthStore();

  const handleUnauthorized = () => {
    logout();
    showToast("Session expired. Please login again.", "error");
    navigate("/login", { replace: true });
  };

  const countriesWithBanner = useMemo(() => {
    return [...countries]
      .filter((c) => String(c.imageUrl || "").trim())
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [countries]);

  const filteredFetchedCountries = useMemo(() => {
    const q = fetchedCountriesSearch.trim().toLowerCase();
    if (!q) return countriesWithBanner;
    return countriesWithBanner.filter(
      (c) =>
        String(c.name || "").toLowerCase().includes(q) ||
        String(c.slug || "").toLowerCase().includes(q),
    );
  }, [countriesWithBanner, fetchedCountriesSearch]);

  const closeFetchedCountriesModal = () => {
    setFetchedCountriesModalOpen(false);
    setFetchedCountriesSearch("");
  };

  const openFetchedCountriesModal = async () => {
    setFetchedCountriesLoading(true);
    try {
      const result = await fetchCountries();
      if (!result?.success) {
        showToast(result?.message || "Could not load countries.", "error");
        return;
      }
      setFetchedCountriesModalOpen(true);
    } finally {
      setFetchedCountriesLoading(false);
    }
  };

  // Fetch Data when tabs change
  useEffect(() => {
    const fetchData = async () => {
      if (activeTab === "activity" || activeTab === "analytics" || activeTab === "applications" || activeTab === "transactions") {
        if (canReadAppsOrTx) {
          try {
            await fetchAllApplications();
          } catch (error) {
            console.error("Error fetching applications:", error);
            if (activeTab === "applications") {
              showToast(error?.response?.data?.message || "Failed to load applications.", "error");
            }
            if (error?.response?.status === 401) {
              handleUnauthorized();
              return;
            }
          }
        }
      }

      try {
        if (activeTab === "countries" && canReadCountries) {
          await Promise.all([fetchCountries(), loadGlobalCountryDefaults()]);
        } else if (activeTab === "pages" && canReadPages) {
          await fetchPages({ page: 1, limit: 8 });
        } else if (activeTab === "transactions" && canReadAppsOrTx) {
          const { data } = await api.get("/admin/transactions");
          if (data.success) setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        } else if (activeTab === "seo") {
          if (canReadCountries) await fetchCountries();
          const latestCountries = useDataStore.getState().countries || [];
          const activeOpts = latestCountries
            .filter((c) => c?.isActive !== false)
            .map((c) => ({ ...c, slug: c?.slug || c?.id }));
          const latestActiveCountryIds = activeOpts
            .map((c) => String(c?._id || c?.slug || c?.id || "").trim())
            .filter(Boolean);

          const { data } = await api.get("/admin/settings");
          if (data.success && data.settings) {
            const flags = integrationFlagsFromSettings(data.settings);
            setIsRazorpayConfigured(flags.isRazorpayConfigured);
            setIsFirebaseConfigured(flags.isFirebaseConfigured);
            setIsSmtpConfigured(flags.isSmtpConfigured);
            setIsSms91Configured(flags.isSms91Configured);
            setIsUnsplashConfigured(flags.isUnsplashConfigured);
            setSettingsForm(mapApiSettingsToFormState(data.settings, latestActiveCountryIds));
          }
        } else if (isControlsTab) {
          if (activeTab === "activity" && canReadAppsOrTx) {
            const txRes = await api.get("/admin/transactions");
            if (txRes.data?.success) {
              setTransactions(Array.isArray(txRes.data.transactions) ? txRes.data.transactions : []);
            }
          }
          if (canReadCountries) await fetchCountries();
          const latestCountries = useDataStore.getState().countries || [];
          const activeOpts = latestCountries
            .filter((c) => c?.isActive !== false)
            .map((c) => ({ ...c, slug: c?.slug || c?.id }));
          const latestActiveCountryIds = activeOpts
            .map((c) => String(c?._id || c?.slug || c?.id || "").trim())
            .filter(Boolean);

          const { data } = await api.get("/admin/settings");
          if (data.success && data.settings) {
            const s = data.settings;
            const flags = integrationFlagsFromSettings(s);
            setIsRazorpayConfigured(flags.isRazorpayConfigured);
            setIsFirebaseConfigured(flags.isFirebaseConfigured);
            setIsSmtpConfigured(flags.isSmtpConfigured);
            setIsSms91Configured(flags.isSms91Configured);
            setIsUnsplashConfigured(flags.isUnsplashConfigured);
            setSettingsForm(mapApiSettingsToFormState(s, latestActiveCountryIds));
          }
          if (canReadFooter) await fetchFooterSocialIcons();
          if (canReadCountries) await loadGlobalCountryDefaults();
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        if (activeTab === "transactions") {
          setTransactions([]);
          showToast(error?.response?.data?.message || "Failed to load transactions.", "error");
        } else if (activeTab === "countries") {
          showToast(error?.response?.data?.message || "Failed to load countries.", "error");
        } else if (activeTab === "pages") {
          showToast(error?.response?.data?.message || "Failed to load pages.", "error");
        }
        if (error?.response?.status === 401) {
          handleUnauthorized();
        }
      }
    };
    fetchData();
  }, [activeTab, fetchAllApplications, fetchCountries]);

  // -- Drag & Drop state ------------------------------------
  const [isDragging, setIsDragging]          = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef                         = useRef(null);

  // Fallback document catalog used before the API returns the live list. The
  // canonical source is `Settings.customDocuments` + the server's built-in
  // catalog (see `server/controllers/countryController.js`). Keep this in
  // sync with that file so the admin sees the same set on first paint.
  const DOC_OPTIONS = [
    { key: "passport", label: "Passport" },
    { key: "oldPassport", label: "Old / Previous Passport" },
    { key: "photo", label: "Passport Photo" },
    { key: "idCard", label: "Aadhaar / ID Card" },
    { key: "panCard", label: "PAN Card" },
    { key: "drivingLicense", label: "Driving License" },
    { key: "birthCertificate", label: "Birth Certificate" },
    { key: "dobCertificate", label: "DOB Certificate" },
    { key: "marriageCertificate", label: "Marriage Certificate" },
    { key: "educationCertificate", label: "Education / Academic Records" },
    { key: "employmentLetter", label: "Employment Letter" },
    { key: "offerLetter", label: "Offer Letter" },
    { key: "salarySlip", label: "Salary Slip / Pay Stub" },
    { key: "form16", label: "Form 16" },
    { key: "taxReturn", label: "ITR / Tax Return" },
    { key: "bankStatement", label: "Bank Statement" },
    { key: "bankCertificate", label: "Bank Solvency Certificate" },
    { key: "propertyDocuments", label: "Property Documents" },
    { key: "travelInsurance", label: "Travel Insurance" },
    { key: "healthInsurance", label: "Health Insurance" },
    { key: "flightTicket", label: "Flight Ticket" },
    { key: "hotelBooking", label: "Hotel Booking" },
    { key: "itinerary", label: "Travel Itinerary" },
    { key: "coverLetter", label: "Cover Letter" },
    { key: "invitationLetter", label: "Invitation Letter" },
    { key: "sponsorLetter", label: "Sponsor / Affidavit Letter" },
    { key: "policeClearance", label: "Police Clearance Certificate" },
    { key: "noObjectionCertificate", label: "No Objection Certificate (NOC)" },
    { key: "yellowFever", label: "Yellow Fever Certificate" },
    { key: "covidVaccination", label: "COVID Vaccination Certificate" },
    { key: "visaApplicationForm", label: "Visa Application Form" },
    { key: "businessLicense", label: "Business License" },
    { key: "companyRegistration", label: "Company Registration Certificate" },
  ];
  const countryDocLabelByKey = new Map(DOC_OPTIONS.map((doc) => [doc.key, doc.label]));
  const formatCountryDocLabel = (key) => countryDocLabelByKey.get(key) || key;
  const getCountryDocumentLabels = (country) =>
    (Array.isArray(country?.requiredDocuments) ? country.requiredDocuments : [])
      .map((doc) => formatCountryDocLabel(doc))
      .filter(Boolean);
  const countryMatchesManagerSearch = (country, rawTerm) => {
    const term = String(rawTerm || "").trim().toLowerCase();
    if (!term) return true;
    if (matchesCountrySearch(country, rawTerm)) return true;
    const searchableValues = [
      country?.city,
      country?.region,
      country?.subtitle,
      country?.governmentFee,
      country?.basePrice,
      country?.processingDays,
      country?.successRate,
      ...getCountryDocumentLabels(country),
      ...(Array.isArray(country?.cities) ? country.cities : []),
    ];
    return searchableValues.some((value) =>
      String(value ?? "").toLowerCase().includes(term)
    );
  };

  // Country form state
  const [countryForm, setCountryForm] = useState({
    name: "", flagEmoji: "??", basePrice: "", governmentFee: "", processingDays: "", difficulty: "moderate",
    visaType: "", validity: "", lengthOfStay: "", entryType: "", continent: "", description: "", requirements: [""], imageUrl: "",
    requiredDocuments: ["passport"], successRate: "80", isActive: true,
    visaInformation: createVisaInformationState({}),
    whyBookNow: [], includedItems: [], faqs: [], howItWorks: [],
    useGlobalGst: true,
    gstEnabled: true,
    gstRate: 18,
    useGlobalWhyBookNow: true,
    useGlobalIncludedItems: true,
    useGlobalFaqs: true,
    useGlobalHowItWorks: true,
    useGlobalVisaRequirements: true,
    excludeDestinationWhyBookNow: [],
    excludeDestinationIncludedItems: [],
    excludeDestinationFaqQuestions: [],
    excludeDestinationHowItWorksTitles: [],
    excludeDestinationVisaRequirements: [],
  });

  /** Snapshot of Settings Ã¢â€ â€™ Destinations (for merging in the country edit modal). */
  const [countryModalGlobalDest, setCountryModalGlobalDest] = useState({
    whyBookNow: [],
    includedItems: [],
    faqs: [],
    howItWorks: [],
    visaRequirements: [],
  });

  const isBookingPaymentCompleted = (app) =>
    app?.paymentStatus === "paid" ||
    app?.paymentStatus === "success" ||
    app?.paymentStatus === "completed" ||
    app?.paymentStatus === "partial_refund" ||
    app?.isPaid === true ||
    app?.payment?.status === "paid" ||
    app?.payment?.status === "success";

  const isBookingRefunded = (app) =>
    ["refunded", "partial_refund", "refund_pending"].includes(
      String(app?.paymentStatus || "").trim().toLowerCase()
    ) ||
    String(app?.status || "").trim().toLowerCase() === "refunded" ||
    Number(app?.refundAmount || 0) > 0 ||
    (Array.isArray(app?.travellerDocuments) &&
      app.travellerDocuments.some(
        (t) =>
          String(t?.status || "").trim().toLowerCase() === "refunded" ||
          Number(t?.refundAmount || 0) > 0
      ));

  const bookingHasUploadedDocs = (app) => {
    const docsList = Array.isArray(app?.travellerDocuments) ? app.travellerDocuments : [];
    const hasDocsMapValues = (docsObj) => {
      if (!docsObj || typeof docsObj !== "object") return false;
      const vals = typeof docsObj.values === "function"
        ? Array.from(docsObj.values())
        : Object.values(docsObj);
      return vals.some(Boolean);
    };
    return (
      app?.documentsUploaded === true ||
      app?.requiredDocumentsUploaded === true ||
      app?.uploadedDocuments?.length > 0 ||
      app?.documents?.length > 0 ||
      Boolean(String(app?.gdriveLink || "").trim()) ||
      Boolean(app?.passportFile) ||
      Boolean(app?.passportUrl) ||
      app?.travelers?.some((traveler) =>
        Boolean(traveler?.passportFile) ||
        Boolean(traveler?.passportUrl) ||
        traveler?.documents?.length > 0 ||
        traveler?.uploadedDocuments?.length > 0
      ) ||
      docsList.some((traveler) =>
        Boolean(traveler?.passportFile) ||
        Boolean(traveler?.passportUrl) ||
        Boolean(String(traveler?.gdriveLink || "").trim()) ||
        hasDocsMapValues(traveler?.documents) ||
        traveler?.uploadedDocuments?.length > 0
      )
    );
  };

  // -- Filter applications -----------------------------------
  const filteredBookings = useMemo(() => bookings.filter((b) => {
    const q = searchQuery.toLowerCase();
    const idStr = String(b.applicationId || b._id || b.id || "").toLowerCase();
    const txnStr = String(b.transactionId || "").toLowerCase();
    const phoneDigits = String(b.user?.phone || b.user?.deletedPhone || "").replace(/\D/g, "");
    const qDigits = q.replace(/\D/g, "");
    const deletedAccountText = b.user?.isDeleted ? "deleted user account" : "";
    const matchSearch =
      (b.countryName || "").toLowerCase().includes(q) ||
      (b.userName || "").toLowerCase().includes(q) ||
      (b.firstName && `${b.firstName} ${b.lastName || ""}`.toLowerCase().includes(q)) ||
      (b.email || b.userEmail || b.user?.deletedEmail || "").toLowerCase().includes(q) ||
      (b.user?.phone || b.user?.deletedPhone || "").toLowerCase().includes(q) ||
      (qDigits.length >= 3 && phoneDigits.includes(qDigits)) ||
      deletedAccountText.includes(q) ||
      idStr.includes(q) ||
      txnStr.includes(q);
    const progress = getApplicationProgress(b, settingsForm);
    const resolvedStatus = resolveApplicationStatus(b, progress);
    const travelerStatuses = (Array.isArray(b.travellerDocuments) ? b.travellerDocuments : [])
      .map((t) => {
        const st = String(t?.status || "").trim().toLowerCase().replace(/\s+/g, "_");
        return st === "under_review" ? "review" : st;
      })
      .filter(Boolean);
    const matchStatus =
      statusFilter === "all" ||
      resolvedStatus === statusFilter ||
      travelerStatuses.includes(statusFilter) ||
      (statusFilter === "refunded" && isBookingRefunded(b)) ||
      (statusFilter === "pending_payment" && (resolvedStatus === "pending" || resolvedStatus === "drive_link_pending"));

    const isPaid = isBookingPaymentCompleted(b);
    const hasDocs = bookingHasUploadedDocs(b);
    const matchStage =
      applicationStageFilter === "all" ||
      (applicationStageFilter === "paid" && isPaid) ||
      (applicationStageFilter === "pending_payment" && !isPaid) ||
      (applicationStageFilter === "docs_uploaded" &&
        isPaid &&
        (hasDocs || ["review", "submitted", "approved"].includes(resolvedStatus))) ||
      (applicationStageFilter === "lifetime_review" &&
        isPaid &&
        (["review", "submitted", "approved", "rejected"].includes(resolvedStatus) ||
          travelerStatuses.some((s) => ["review", "submitted", "approved", "rejected"].includes(s)))) ||
      (applicationStageFilter === "lifetime_submitted" &&
        isPaid &&
        (["submitted", "approved", "rejected"].includes(resolvedStatus) ||
          travelerStatuses.some((s) => ["submitted", "approved", "rejected"].includes(s))));
    
    const accountIdVal = String(b.user?.accountId || b.user?._id || b.user?.id || b.userId || b.user || "-").toLowerCase();
    const idVal = String(b.applicationId || b._id || b.id || "").toLowerCase();
    const applicantVal = `${b.firstName || ""} ${b.lastName || ""} ${b.email || b.userEmail || b.user?.deletedEmail || ""} ${b.user?.phone || b.user?.deletedPhone || ""} ${b.user?.isDeleted ? "deleted account" : ""}`.toLowerCase();
    const travelersCountVal = String(getEffectiveTravellerCount(b));
    const destinationVal = String(b.countryName || "").toLowerCase();
    const dateVal = String(b.travelDate || "").toLowerCase();
    const feeVal = String(b.fee || "").toLowerCase();
    const paymentVal = String(b.paymentStatus || "").toLowerCase();
    const statusOverview = getApplicationStatusOverview(b, resolvedStatus, progress);
    const statusVal = statusOverview.searchableText;

    const matchCols = 
      (columnFilters.accountId === "" || columnFilters.accountId === undefined || accountIdVal.includes(columnFilters.accountId.toLowerCase())) &&
      (columnFilters.id === "" || columnFilters.id === undefined || idVal.includes(columnFilters.id.toLowerCase())) &&
      (columnFilters.applicant === "" || columnFilters.applicant === undefined || applicantVal.includes(columnFilters.applicant.toLowerCase())) &&
      (columnFilters.travelers === "" || columnFilters.travelers === undefined || travelersCountVal.includes(columnFilters.travelers.trim())) &&
      (columnFilters.destination === "" || columnFilters.destination === undefined || destinationVal.includes(columnFilters.destination.toLowerCase())) &&
      (columnFilters.travelDate === "" || columnFilters.travelDate === undefined || dateVal.includes(columnFilters.travelDate.toLowerCase())) &&
      (columnFilters.fee === "" || columnFilters.fee === undefined || feeVal.includes(columnFilters.fee.toLowerCase())) &&
      (columnFilters.payment === "" || columnFilters.payment === undefined || paymentVal.includes(columnFilters.payment.toLowerCase())) &&
      (columnFilters.status === "" || columnFilters.status === undefined || statusVal.includes(columnFilters.status.toLowerCase()));

    return matchSearch && matchStatus && matchStage && matchCols;
  }), [bookings, searchQuery, statusFilter, applicationStageFilter, columnFilters, settingsForm]);

  const APPS_PAGE_SIZE = 10;
  const [visibleAppsCount, setVisibleAppsCount] = useState(APPS_PAGE_SIZE);
  const [unseenAppsFeedState, setUnseenAppsFeedState] = useState(() => getLiveUnseenState());
  useEffect(() => {
    if (!currentAdminUser?.email || !activeControlSection) return;
    markSectionUpdatesRead(currentAdminUser.email, activeControlSection);
  }, [activeControlSection, currentAdminUser?.email]);

  useEffect(() => {
    if (!currentAdminUser?.email || !selectedAppId) return;
    markAppUpdateRead(currentAdminUser.email, selectedAppId);
  }, [selectedAppId, currentAdminUser?.email]);

  const appsLoadMoreRef = useRef(null);
  const visibleBookings = useMemo(
    () => filteredBookings.slice(0, visibleAppsCount),
    [filteredBookings, visibleAppsCount]
  );

  useEffect(() => {
    const syncUnseen = () => setUnseenAppsFeedState(getLiveUnseenState());
    const refreshLiveApplications = () => {
      if (!canReadAppsOrTx) return;
      fetchAllApplications?.().catch(() => {});
      api
        .get("/admin/transactions")
        .then(({ data }) => {
          if (data?.success) setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        })
        .catch(() => {});
    };
    const onSignal = (e) => {
      const kind = e?.detail?.kind;
      if (
        kind === "new_application" ||
        kind === "application_updated" ||
        kind === "payment_updated" ||
        kind === "user_updated"
      ) {
        refreshLiveApplications();
      }
    };
    const onCollabEvent = (e) => {
      const ev = e?.detail;
      if (!ev) return;
      const actor = String(ev.actorEmail || "").trim().toLowerCase();
      const me = String(currentAdminUser?.email || "").trim().toLowerCase();
      if (actor && me && actor === me) return;

      if ((ev.module === "applications" || ev.module === "refunds") && canReadAppsOrTx) {
        fetchAllApplications?.().catch(() => {});
      } else if ((ev.module === "countries" || ev.module === "fees") && canReadCountries) {
        fetchCountries?.().catch(() => {});
      }
    };
    let lastVisibleSync = 0;
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastVisibleSync < 5000) return;
      lastVisibleSync = now;
      refreshLiveApplications();
    };
    window.addEventListener(ADMIN_UNSEEN_SYNC_EVENT, syncUnseen);
    window.addEventListener(ADMIN_ACTIVITY_SIGNAL_EVENT, onSignal);
    window.addEventListener(ADMIN_COLLAB_EVENT, onCollabEvent);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener(ADMIN_UNSEEN_SYNC_EVENT, syncUnseen);
      window.removeEventListener(ADMIN_ACTIVITY_SIGNAL_EVENT, onSignal);
      window.removeEventListener(ADMIN_COLLAB_EVENT, onCollabEvent);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [currentAdminUser?.email, canReadAppsOrTx, canReadCountries, fetchAllApplications, fetchCountries]);

  useEffect(() => {
    setVisibleAppsCount(APPS_PAGE_SIZE);
  }, [searchQuery, statusFilter, applicationStageFilter, columnFilters]);

  useEffect(() => {
    const sentinel = appsLoadMoreRef.current;
    if (!sentinel || visibleBookings.length >= filteredBookings.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleAppsCount((prev) => Math.min(prev + APPS_PAGE_SIZE, filteredBookings.length));
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleBookings.length, filteredBookings.length]);

  const [geocodeCountryMatches, setGeocodeCountryMatches] = useState([]);
  const geocodeCountryReqSeq = useRef(0);

  useEffect(() => {
    const q = countrySearchQuery.trim();
    if (q.length < 3) {
      setGeocodeCountryMatches([]);
      return undefined;
    }
    const seq = ++geocodeCountryReqSeq.current;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/geocode/places", { params: { q } });
        if (seq !== geocodeCountryReqSeq.current) return;
        if (data?.success && Array.isArray(data.matches)) {
          setGeocodeCountryMatches(data.matches);
        } else {
          setGeocodeCountryMatches([]);
        }
      } catch {
        if (seq === geocodeCountryReqSeq.current) setGeocodeCountryMatches([]);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [countrySearchQuery]);

  const filteredCountries = useMemo(() => {
    const base = countries.filter((country) =>
      countryMatchesManagerSearch(country, countrySearchQuery)
    );
    const q = countrySearchQuery.trim();
    if (!q || q.length < 3) return base;
    const byKey = new Map();
    for (const c of base) {
      byKey.set(c.slug || c._id || c.id, c);
    }
    for (const g of geocodeCountryMatches) {
      const c = countries.find(
        (x) => x.slug === g.id || x.name === g.name || x.id === g.id
      );
      if (c) {
        const key = c.slug || c._id || c.id;
        if (!byKey.has(key)) byKey.set(key, c);
      }
    }
    return Array.from(byKey.values());
  }, [countries, countrySearchQuery, geocodeCountryMatches]);

  useEffect(() => {
    if (!countryModalOpen) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/admin/settings");
        if (cancelled || !data?.success || !data.settings) return;
        const s = data.settings;
        setCountryModalGlobalDest({
          whyBookNow: mapDestinationWhyBookNowFromApi(s),
          includedItems: mapDestinationIncludedFromApi(s),
          faqs: mapDestinationFaqsFromApi(s),
          howItWorks: mapDestinationHowItWorksFromApi(s),
          visaRequirements: mapDestinationVisaRequirementsFromApi(s),
        });
      } catch (err) {
        if (cancelled) return;
        if (err?.response?.status === 401) {
          handleUnauthorized();
          return;
        }
        setCountryModalGlobalDest({
          whyBookNow: [...DESTINATION_PAGE_DEFAULT_WHY_BOOK_NOW],
          includedItems: [...DESTINATION_PAGE_DEFAULT_INCLUDED],
          faqs: DESTINATION_PAGE_DEFAULT_FAQS.map((f) => ({ ...f })),
          howItWorks: DESTINATION_PAGE_DEFAULT_HOW_IT_WORKS.map((x) => ({ ...x })),
          visaRequirements: [...DESTINATION_PAGE_DEFAULT_VISA_REQUIREMENTS],
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [countryModalOpen]);

  // -- Country Manager handlers -------------------------------
  const [isSavingCountry, setIsSavingCountry] = useState(false);
  const [togglingCountryKey, setTogglingCountryKey] = useState(null);
  const [bulkCountryToggleBusy, setBulkCountryToggleBusy] = useState(false);
  const [resettingPopularityKey, setResettingPopularityKey] = useState(null);
  const [resettingAllPopularity, setResettingAllPopularity] = useState(false);
  const [showActiveCountriesFirst, setShowActiveCountriesFirst] = useState(false);
  const [countryStatusFilter, setCountryStatusFilter] = useState("all");
  const [countryVisaTypeFilter, setCountryVisaTypeFilter] = useState("all");
  const [countrySortMode, setCountrySortMode] = useState("default");
  const [countryPageSize, setCountryPageSize] = useState(25);
  const [countryPage, setCountryPage] = useState(1);
  const activeCountryCount = useMemo(
    () => countries.filter((country) => country?.isActive !== false).length,
    [countries]
  );
  const countryVisaTypes = useMemo(() => {
    const values = countries
      .map((country) => String(country?.visaType || "").trim())
      .filter(Boolean);
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
  }, [countries]);
  const countryManagerRows = useMemo(() => {
    let rows = filteredCountries.filter((country) => {
      const isActive = country?.isActive !== false;
      if (countryStatusFilter === "active" && !isActive) return false;
      if (countryStatusFilter === "inactive" && isActive) return false;
      if (
        countryVisaTypeFilter !== "all" &&
        String(country?.visaType || "").trim() !== countryVisaTypeFilter
      ) {
        return false;
      }
      return true;
    });
    rows = [...rows];
    if (showActiveCountriesFirst) {
      rows.sort((a, b) => {
        const aActive = a?.isActive !== false ? 1 : 0;
        const bActive = b?.isActive !== false ? 1 : 0;
        return bActive - aActive;
      });
    }
    if (countrySortMode === "mostVisited") {
      rows.sort((a, b) => Number(b?.visitCount || 0) - Number(a?.visitCount || 0));
    }
    if (countrySortMode === "recentlyVisited") {
      rows.sort((a, b) => {
        const aTime = a?.lastVisitedAt ? new Date(a.lastVisitedAt).getTime() : 0;
        const bTime = b?.lastVisitedAt ? new Date(b.lastVisitedAt).getTime() : 0;
        return bTime - aTime;
      });
    }
    return rows;
  }, [
    filteredCountries,
    showActiveCountriesFirst,
    countryStatusFilter,
    countryVisaTypeFilter,
    countrySortMode,
  ]);
  const countryPageCount = Math.max(1, Math.ceil(countryManagerRows.length / countryPageSize));
  const countryPageRows = useMemo(() => {
    const safePage = Math.min(countryPage, countryPageCount);
    const start = (safePage - 1) * countryPageSize;
    return countryManagerRows.slice(start, start + countryPageSize);
  }, [countryManagerRows, countryPage, countryPageCount, countryPageSize]);
  useEffect(() => {
    setCountryPage(1);
  }, [
    countrySearchQuery,
    countryStatusFilter,
    countryVisaTypeFilter,
    countrySortMode,
    countryPageSize,
  ]);
  useEffect(() => {
    if (countryPage > countryPageCount) setCountryPage(countryPageCount);
  }, [countryPage, countryPageCount]);
  const countryVisibleStart =
    countryManagerRows.length === 0 ? 0 : (Math.min(countryPage, countryPageCount) - 1) * countryPageSize + 1;
  const countryVisibleEnd = Math.min(
    Math.min(countryPage, countryPageCount) * countryPageSize,
    countryManagerRows.length
  );
  const renderCountryDocuments = (country) => {
    const docs = getCountryDocumentLabels(country);
    if (docs.length === 0) {
      return <span className="text-xs text-text-muted">Missing</span>;
    }
    const visibleDocs = docs.slice(0, 3);
    const hiddenCount = docs.length - visibleDocs.length;
    return (
      <div className="flex max-w-[18rem] flex-wrap gap-1" title={docs.join(", ")}>
        {visibleDocs.map((doc) => (
          <span
            key={doc}
            className="rounded-md border border-cyan/15 bg-cyan/10 px-2 py-0.5 text-[11px] font-medium text-cyan"
          >
            {doc}
          </span>
        ))}
        {hiddenCount > 0 && (
          <span className="rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-secondary">
            +{hiddenCount} more
          </span>
        )}
      </div>
    );
  };
  const syncVisaInfoCoreField = (field, value) => {
    setCountryForm((prev) => {
      const visaInformation = createVisaInformationState(prev);
      return {
        ...prev,
        [field]: value,
        visaInformation: {
          ...visaInformation,
          items: visaInformation.items.map((item) =>
            (field === "lengthOfStay" && item.id === "lengthOfStay") ||
            (field === "validity" && item.id === "validity") ||
            (field === "entryType" && item.id === "entry")
              ? { ...item, value }
              : item
          ),
        },
      };
    });
  };

  const updateVisaInformationField = (field, value) => {
    setCountryForm((prev) => ({
      ...prev,
      visaInformation: {
        ...createVisaInformationState(prev),
        [field]: value,
      },
    }));
  };

  const updateVisaInformationItem = (itemId, patch) => {
    setCountryForm((prev) => {
      const visaInformation = createVisaInformationState(prev);
      const items = visaInformation.items.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item
      );
      const next = {
        ...prev,
        visaInformation: {
          ...visaInformation,
          items,
        },
      };
      const changed = items.find((item) => item.id === itemId);
      if (!changed) return next;
      if (itemId === "lengthOfStay" && Object.prototype.hasOwnProperty.call(patch, "value")) {
        next.lengthOfStay = changed.value;
      }
      if (itemId === "validity" && Object.prototype.hasOwnProperty.call(patch, "value")) {
        next.validity = changed.value;
      }
      if (itemId === "entry" && Object.prototype.hasOwnProperty.call(patch, "value")) {
        next.entryType = changed.value;
      }
      return next;
    });
  };

  const openEditCountry = (country) => {
    setCountryForm({
      ...country,
      basePrice: String(country.basePrice),
      governmentFee: String(country.governmentFee ?? 0),
      successRate: String(country.successRate ?? 80),
      isActive: country.isActive !== false,
      validity: String(country.validity ?? ""),
      lengthOfStay: String(country.lengthOfStay ?? ""),
      entryType: String(country.entryType ?? ""),
      visaInformation: createVisaInformationState(country),
      requirements: country.requirements?.length ? country.requirements : [""],
      requiredDocuments: country.requiredDocuments || ["passport"],
      whyBookNow: Array.isArray(country.whyBookNow) ? [...country.whyBookNow] : [],
      includedItems: safeMapIncludedItems(country.includedItems),
      faqs: Array.isArray(country.faqs)
        ? country.faqs.map((f) => ({
            question: String(f?.question ?? ""),
            answer: String(f?.answer ?? ""),
          }))
        : [],
      howItWorks: Array.isArray(country.howItWorks)
        ? country.howItWorks.map((s) => ({
            title: String(s?.title ?? ""),
            description: String(s?.description ?? ""),
          }))
        : [],
      excludeDestinationWhyBookNow: Array.isArray(country.excludeDestinationWhyBookNow)
        ? [...country.excludeDestinationWhyBookNow]
        : [],
      excludeDestinationIncludedItems: Array.isArray(country.excludeDestinationIncludedItems)
        ? [...country.excludeDestinationIncludedItems]
        : [],
      excludeDestinationFaqQuestions: Array.isArray(country.excludeDestinationFaqQuestions)
        ? [...country.excludeDestinationFaqQuestions]
        : [],
      excludeDestinationHowItWorksTitles: Array.isArray(country.excludeDestinationHowItWorksTitles)
        ? [...country.excludeDestinationHowItWorksTitles]
        : [],
      excludeDestinationVisaRequirements: Array.isArray(country.excludeDestinationVisaRequirements)
        ? [...country.excludeDestinationVisaRequirements]
        : [],
      useGlobalGst: country.useGlobalGst !== false,
      gstEnabled: country.gstEnabled !== false,
      gstRate: Number.isFinite(Number(country.gstRate)) ? Number(country.gstRate) : 18,
      useGlobalWhyBookNow: country.useGlobalWhyBookNow !== false,
      useGlobalIncludedItems: country.useGlobalIncludedItems !== false,
      useGlobalFaqs: country.useGlobalFaqs !== false,
      useGlobalHowItWorks: country.useGlobalHowItWorks !== false,
      useGlobalVisaRequirements: country.useGlobalVisaRequirements !== false,
    });
    openCountryModal("edit", country);
  };

  const saveCountry = async () => {
    if (!countryForm.name.trim() || !countryForm.basePrice) {
      showToast("Country name and service fee are required.", "error");
      return;
    }
    setIsSavingCountry(true);
    const payload = {
      ...countryForm,
      basePrice: Number(countryForm.basePrice),
      governmentFee: Number(countryForm.governmentFee || 0),
      // Sent raw (no "5-10" fallback) so the server can auto-flip
      // `useGlobalProcessingDays = true` when the admin clears the field or
      // re-matches the global default. The DB-level default already supplies
      // "5-10" for brand-new countries created from `addCountry`.
      processingDays: String(countryForm.processingDays ?? "").trim(),
      validity: String(countryForm.validity ?? "").trim(),
      lengthOfStay: String(countryForm.lengthOfStay ?? "").trim(),
      entryType: String(countryForm.entryType ?? "").trim(),
      visaInformation: sanitizeVisaInformationPayload(countryForm.visaInformation, {
        validity: countryForm.validity,
        lengthOfStay: countryForm.lengthOfStay,
        entryType: countryForm.entryType,
      }),
      requirements: countryForm.requirements.filter(Boolean),
      requiredDocuments: countryForm.requiredDocuments,
      successRate: Number(countryForm.successRate) || 80,
      isActive: Boolean(countryForm.isActive),
      whyBookNow: (countryForm.whyBookNow || [])
        .map((s) => String(s ?? "").trim())
        .filter(Boolean),
      includedItems: (countryForm.includedItems || [])
        .map((x) => ({
          title: String(x?.title ?? "").trim(),
          description: String(x?.description ?? "").trim(),
          icon: String(x?.icon ?? "").trim(),
          color: String(x?.color ?? "blue").trim(),
        }))
        .filter((x) => x.title),
      faqs: (countryForm.faqs || [])
        .map((f) => ({
          question: String(f?.question ?? "").trim(),
          answer: String(f?.answer ?? "").trim(),
        }))
        .filter((f) => f.question && f.answer),
      howItWorks: (countryForm.howItWorks || [])
        .map((s) => ({
          title: String(s?.title ?? "").trim(),
          description: String(s?.description ?? "").trim(),
        }))
        .filter((s) => s.title && s.description),
      excludeDestinationWhyBookNow: (countryForm.excludeDestinationWhyBookNow || [])
        .map((s) => normDestKey(s))
        .filter(Boolean),
      excludeDestinationIncludedItems: (countryForm.excludeDestinationIncludedItems || [])
        .map((s) => normDestKey(s))
        .filter(Boolean),
      excludeDestinationFaqQuestions: (countryForm.excludeDestinationFaqQuestions || [])
        .map((s) => normDestKey(s))
        .filter(Boolean),
      excludeDestinationHowItWorksTitles: (countryForm.excludeDestinationHowItWorksTitles || [])
        .map((s) => normDestKey(s))
        .filter(Boolean),
      excludeDestinationVisaRequirements: (countryForm.excludeDestinationVisaRequirements || [])
        .map((s) => normDestKey(s))
        .filter(Boolean),
      useGlobalGst: Boolean(countryForm.useGlobalGst),
      gstEnabled: Boolean(countryForm.gstEnabled),
      gstRate: Number.isFinite(Number(countryForm.gstRate)) ? Number(countryForm.gstRate) : 0,
      useGlobalWhyBookNow: Boolean(countryForm.useGlobalWhyBookNow),
      useGlobalIncludedItems: Boolean(countryForm.useGlobalIncludedItems),
      useGlobalFaqs: Boolean(countryForm.useGlobalFaqs),
      useGlobalHowItWorks: Boolean(countryForm.useGlobalHowItWorks),
      useGlobalVisaRequirements: Boolean(countryForm.useGlobalVisaRequirements),
    };

    const id = selectedCountry?._id || selectedCountry?.id;
    const result = await updateCountry(id, payload);
    if (result?.success) {
      if (result.country) {
        setSelectedCountry(result.country);
      }
      showToast(`Country "${countryForm.name}" updated.`, "success");
    } else {
      showToast(result?.message || "Failed to update country.", "error");
    }
    setIsSavingCountry(false);
  };

  const toggleCountryActive = async (country) => {
    const id = country?._id || country?.id || country?.slug;
    if (!id) return;
    const next = country.isActive === false;
    setTogglingCountryKey(String(id));
    try {
      const result = await updateCountry(id, { isActive: next });
      if (result?.success) {
        showToast(`Country "${country.name}" ${next ? "enabled" : "disabled"}.`, "success");
      } else {
        showToast(result?.message || "Failed to update country status.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to update country status.", "error");
    } finally {
      setTogglingCountryKey(null);
    }
  };

  const bulkSetCountryActive = async (isActive) => {
    setBulkCountryToggleBusy(true);
    try {
      const { data } = await api.post("/admin/countries/visibility", { isActive });
      if (data?.success) {
        await fetchCountries();
        showToast(
          data.message ||
            (isActive
              ? "All countries are now visible on the public site."
              : "All countries are now hidden from the public site."),
          "success"
        );
      } else {
        showToast(data?.message || "Failed to update country visibility.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const shouldFallbackToPerCountry =
        status === 404 || status === 405 || status === 501;

      if (shouldFallbackToPerCountry) {
        try {
          const updates = await Promise.allSettled(
            countries.map((country) =>
              updateCountry(country._id || country.id || country.slug, { isActive })
            )
          );
          const failed = updates.filter(
            (result) => result.status === "rejected" || result.value?.success === false
          );
          if (failed.length === 0) {
            await fetchCountries();
            showToast(
              isActive
                ? "All countries are now visible on the public site."
                : "All countries are now hidden from the public site.",
              "success"
            );
            return;
          }
          showToast(
            `Updated ${updates.length - failed.length} of ${updates.length} countries. Please try again for the remaining ones.`,
            "error"
          );
          return;
        } catch (fallbackError) {
          showToast(
            fallbackError?.response?.data?.message || "Bulk visibility update failed.",
            "error"
          );
          return;
        }
      }

      showToast(
        error?.response?.data?.message ||
          (status ? `Failed to update country visibility. (HTTP ${status})` : "Failed to update country visibility."),
        "error"
      );
    } finally {
      setBulkCountryToggleBusy(false);
    }
  };

  const resetCountryPopularity = async (country) => {
    const id = country?._id || country?.id || country?.slug;
    if (!id) return;
    setResettingPopularityKey(String(id));
    try {
      const { data } = await api.post(`/admin/countries/${id}/reset-popularity`);
      if (data?.success) {
        await fetchCountries();
        showToast(data.message || `Popularity reset for ${country.name}.`, "success");
      } else {
        showToast(data?.message || "Failed to reset popularity.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to reset popularity.", "error");
    } finally {
      setResettingPopularityKey(null);
    }
  };

  const resetAllPopularity = async () => {
    setResettingAllPopularity(true);
    try {
      const { data } = await api.post("/admin/countries/reset-popularity");
      if (data?.success) {
        await fetchCountries();
        showToast(data.message || "Popularity reset for all countries.", "success");
      } else {
        showToast(data?.message || "Failed to reset popularity.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to reset popularity.", "error");
    } finally {
      setResettingAllPopularity(false);
    }
  };

  const toggleRequiredDoc = (key) => {
    setCountryForm((p) => ({
      ...p,
      requiredDocuments: p.requiredDocuments.includes(key)
        ? p.requiredDocuments.filter((d) => d !== key)
        : [...p.requiredDocuments, key],
    }));
  };

  // -- Image upload helpers ---------------------------------
  const uploadImageToServer = async (file) => {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", "error");
      return;
    }
    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const { data } = await api.post("/admin/countries/upload-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data.success) {
        const fullUrl = `${SERVER_URL}${data.url}`;
        setCountryForm((p) => ({ ...p, imageUrl: fullUrl }));
        showToast("Image uploaded successfully.", "success");
      }
    } catch (err) {
      showToast("Failed to upload image.", "error");
    } finally {
      setIsUploadingImage(false);
    }
  };

  // -- Drag & Drop handlers ---------------------------------
  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = (e) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    uploadImageToServer(e.dataTransfer.files[0]);
  };
  const handleFileSelect = (e) => {
    uploadImageToServer(e.target.files[0]);
    e.target.value = "";
  };

  const saveSettingsPartial = async (sectionKey, payload, successMessage) => {
    setSavingSettingsKey(sectionKey);
    try {
      const safePayload = Object.fromEntries(
        Object.entries(payload || {}).filter(([, value]) => value !== undefined)
      );
      if ("destinationIncludedItems" in safePayload) {
        safePayload.destinationIncludedItems = Array.isArray(safePayload.destinationIncludedItems)
          ? safePayload.destinationIncludedItems
              .map((item) => ({
                title: String(item?.title ?? "").trim(),
                description: String(item?.description ?? "").trim(),
                icon: String(item?.icon ?? "").trim(),
                color: String(item?.color ?? "blue").trim() || "blue",
                showInAllActiveCountries: item?.showInAllActiveCountries !== false,
                selectedCountries:
                  item?.showInAllActiveCountries !== false
                    ? [...activeCountryIds]
                    : normalizeCountrySelectorIds(item?.selectedCountries),
              }))
              .filter((item) => item.title)
          : [];
      }
      const { data } = await api.put("/admin/settings", safePayload);
      if (!data.success) {
        showToast(data.message || "Failed to save", "error");
        return;
      }
      if (data.settings) {
        const flags = integrationFlagsFromSettings(data.settings);
        setIsRazorpayConfigured(flags.isRazorpayConfigured);
        setIsFirebaseConfigured(flags.isFirebaseConfigured);
        setIsSmtpConfigured(flags.isSmtpConfigured);
        setIsSms91Configured(flags.isSms91Configured);
        setIsUnsplashConfigured(flags.isUnsplashConfigured);
        const serverMapped = mapApiSettingsToFormState(data.settings, activeCountryIds);
        if (safePayload.paymentSummaryPageConfig && !data.settings.paymentSummaryPageConfig) {
          showToast("Backend server restart required to save coupon settings.", "error");
          return;
        }
        setSettingsForm((prev) => {
          const nextForm = { ...prev };
          Object.keys(safePayload).forEach((key) => {
            if (key in serverMapped) {
              nextForm[key] = serverMapped[key];
            }
          });
          return nextForm;
        });
        if (sectionKey === "site-logo") {
          window.dispatchEvent(
            new CustomEvent("vv-site-logo-updated", { detail: { logo: serverMapped.footerLogo || "" } })
          );
        }
      } else {
        switch (sectionKey) {
          case "razorpay":
            setIsRazorpayConfigured(
              Boolean(payload.razorpayKeyId?.trim() && payload.razorpayKeySecret?.trim()),
            );
            break;
          case "unsplash":
            setIsUnsplashConfigured(Boolean(payload.unsplashAccessKey?.trim()));
            break;
          case "firebase": {
            const pub = Boolean(
              payload.firebaseApiKey?.trim() &&
                payload.firebaseAuthDomain?.trim() &&
                payload.firebaseProjectId?.trim() &&
                payload.firebaseAppId?.trim(),
            );
            setIsFirebaseConfigured(pub && Boolean(data.settings?.firebaseAdminFromEnv));
            break;
          }
          case "smtp":
            setIsSmtpConfigured(
              Boolean(payload.smtpEmailUser?.trim() && payload.smtpEmailPass?.trim()),
            );
            break;
          case "sms91":
            setIsSms91Configured(
              Boolean(payload.sms91AuthKey?.trim() && payload.sms91TemplateId?.trim()),
            );
            break;
          default:
            break;
        }
      }
      setTimeout(() => {
        emitCollabEvent({
          module: "branding",
          metadata: { sectionKey: activeControlSection },
        });
      }, 150);
      showToast(successMessage, "success");
    } catch (error) {
      console.error("Error saving settings:", error);
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error.response?.data?.message || "Failed to save settings", "error");
    } finally {
      setSavingSettingsKey(null);
    }
  };

  /**
   * Instantly toggle a setting without having to click the Save button.
   * Optimistically updates UI, calls API, and reverts with an error toast on failure.
   */
  const handleInstantSettingToggle = async ({
    key,
    nextValue,
    fieldKey = null,
    copyKey = null,
    syncWithField = null,
    syncWithCopy = null,
    label = "Setting",
  }) => {
    const prevFieldValue = fieldKey ? settingsForm[fieldKey] : undefined;
    const prevCopyValue = copyKey ? settingsForm.startApplicationPageCopy?.[copyKey] : undefined;
    const prevSyncFieldValue = syncWithField ? settingsForm[syncWithField] : undefined;
    const prevSyncCopyValue = syncWithCopy ? settingsForm.startApplicationPageCopy?.[syncWithCopy] : undefined;

    setSettingsForm((prev) => {
      const nextCopy = {
        ...(prev.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
      };
      if (copyKey) nextCopy[copyKey] = nextValue;
      if (syncWithCopy) nextCopy[syncWithCopy] = nextValue;

      const next = {
        ...prev,
        startApplicationPageCopy: nextCopy,
      };
      if (fieldKey) next[fieldKey] = nextValue;
      if (syncWithField) next[syncWithField] = nextValue;
      return next;
    });

    setInstantToggleBusyKey(key);

    try {
      const payload = {};
      if (fieldKey) payload[fieldKey] = nextValue;
      if (syncWithField) payload[syncWithField] = nextValue;

      const copyUpdates = {};
      if (copyKey) copyUpdates[copyKey] = nextValue;
      if (syncWithCopy) copyUpdates[syncWithCopy] = nextValue;

      if (Object.keys(copyUpdates).length > 0) {
        payload.startApplicationPageCopy = {
          ...(settingsForm.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
          ...copyUpdates,
        };
      }

      const { data } = await api.put("/admin/settings", payload);
      if (!data?.success) {
        throw new Error(data?.message || "Failed to update toggle");
      }

      showToast(`${label} ${nextValue ? "enabled" : "hidden"} successfully`, "success");
    } catch (err) {
      console.error("Instant toggle failed:", err);
      setSettingsForm((prev) => {
        const revertedCopy = {
          ...(prev.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
        };
        if (copyKey && prevCopyValue !== undefined) revertedCopy[copyKey] = prevCopyValue;
        if (syncWithCopy && prevSyncCopyValue !== undefined) revertedCopy[syncWithCopy] = prevSyncCopyValue;

        const reverted = {
          ...prev,
          startApplicationPageCopy: revertedCopy,
        };
        if (fieldKey && prevFieldValue !== undefined) reverted[fieldKey] = prevFieldValue;
        if (syncWithField && prevSyncFieldValue !== undefined) reverted[syncWithField] = prevSyncFieldValue;
        return reverted;
      });

      if (err?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(err?.response?.data?.message || err?.message || "Failed to save toggle change", "error");
    } finally {
      setInstantToggleBusyKey(null);
    }
  };

  /**
   * Fetch the universal Visa Type / Validity defaults plus override stats. Called
   * when the Controls tab mounts and after each successful global update.
   */
  const loadGlobalCountryDefaults = async () => {
    try {
      const { data } = await api.get("/admin/control/country-defaults");
      if (data?.success) {
        const next = {
          globalBasePrice:
            Number.isFinite(Number(data.defaults?.globalBasePrice)) && Number(data.defaults?.globalBasePrice) >= 0
              ? Number(data.defaults.globalBasePrice)
              : null,
          globalBasePriceVisibility: withCountryApplyMeta(
            data.defaults?.globalBasePriceVisibility || {},
            activeCountryIds
          ),
          serviceFeeScopeValues: normalizeScopeFeeValues(
            data.defaults?.serviceFeeScopeValues,
            data.defaults?.globalBasePrice
          ),
          serviceFeeScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.serviceFeeScopeTargets,
            activeCountryIds
          ),
          globalGovernmentFee:
            Number.isFinite(Number(data.defaults?.globalGovernmentFee)) && Number(data.defaults?.globalGovernmentFee) >= 0
              ? Number(data.defaults.globalGovernmentFee)
              : null,
          globalGovernmentFeeVisibility: withCountryApplyMeta(
            data.defaults?.globalGovernmentFeeVisibility || {},
            activeCountryIds
          ),
          governmentFeeScopeValues: normalizeScopeFeeValues(
            data.defaults?.governmentFeeScopeValues,
            data.defaults?.globalGovernmentFee
          ),
          governmentFeeScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.governmentFeeScopeTargets,
            activeCountryIds
          ),
          globalVisaType: String(data.defaults?.globalVisaType ?? "").trim(),
          visaTypeScopeValues: {
            all: String(data.defaults?.visaTypeScopeValues?.all ?? data.defaults?.globalVisaType ?? "").trim(),
            single: String(data.defaults?.visaTypeScopeValues?.single ?? "").trim(),
            some: String(data.defaults?.visaTypeScopeValues?.some ?? "").trim(),
          },
          visaTypeScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.visaTypeScopeTargets,
            activeCountryIds
          ),
          // merged just below so the draft builder can read everything from one target object
          globalValidity: String(data.defaults?.globalValidity ?? "").trim(),
          validityScopeValues: {
            all: String(data.defaults?.validityScopeValues?.all ?? data.defaults?.globalValidity ?? "").trim(),
            single: String(data.defaults?.validityScopeValues?.single ?? "").trim(),
            some: String(data.defaults?.validityScopeValues?.some ?? "").trim(),
          },
          validityScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.validityScopeTargets,
            activeCountryIds
          ),
          globalLengthOfStay: String(data.defaults?.globalLengthOfStay ?? "").trim(),
          lengthOfStayScopeValues: {
            all: String(data.defaults?.lengthOfStayScopeValues?.all ?? data.defaults?.globalLengthOfStay ?? "").trim(),
            single: String(data.defaults?.lengthOfStayScopeValues?.single ?? "").trim(),
            some: String(data.defaults?.lengthOfStayScopeValues?.some ?? "").trim(),
          },
          lengthOfStayScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.lengthOfStayScopeTargets,
            activeCountryIds
          ),
          globalEntryType: String(data.defaults?.globalEntryType ?? "").trim(),
          entryTypeScopeValues: {
            all: String(data.defaults?.entryTypeScopeValues?.all ?? data.defaults?.globalEntryType ?? "").trim(),
            single: String(data.defaults?.entryTypeScopeValues?.single ?? "").trim(),
            some: String(data.defaults?.entryTypeScopeValues?.some ?? "").trim(),
          },
          entryTypeScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.entryTypeScopeTargets,
            activeCountryIds
          ),
          globalEntryTypeVisibility: withCountryApplyMeta(
            data.defaults?.globalEntryTypeVisibility || {},
            activeCountryIds
          ),
          globalProcessingDays: String(data.defaults?.globalProcessingDays ?? "").trim(),
          processingDaysScopeValues: {
            all: String(data.defaults?.processingDaysScopeValues?.all ?? data.defaults?.globalProcessingDays ?? "").trim(),
            single: String(data.defaults?.processingDaysScopeValues?.single ?? "").trim(),
            some: String(data.defaults?.processingDaysScopeValues?.some ?? "").trim(),
          },
          processingDaysScopeTargets: normalizeFeeScopeTargets(
            data.defaults?.processingDaysScopeTargets,
            activeCountryIds
          ),
          globalProcessingDaysVisibility: withCountryApplyMeta(
            data.defaults?.globalProcessingDaysVisibility || {},
            activeCountryIds
          ),
          globalRequiredDocuments: Array.isArray(data.defaults?.globalRequiredDocuments)
            ? data.defaults.globalRequiredDocuments
                .map((k) => String(k ?? "").trim())
                .filter(Boolean)
            : [],
          globalRequiredDocumentEntries: normalizeGlobalRequiredDocumentEntriesFromApi(
            data.defaults?.globalRequiredDocumentEntries,
            data.defaults?.globalRequiredDocuments,
            activeCountryIds
          ),
          globalOptionalDocuments: Array.isArray(data.defaults?.globalOptionalDocuments)
            ? data.defaults.globalOptionalDocuments
                .map((k) => String(k ?? "").trim())
                .filter(Boolean)
            : [],
          globalOptionalDocumentEntries: normalizeGlobalOptionalDocumentEntriesFromApi(
            data.defaults?.globalOptionalDocumentEntries,
            data.defaults?.globalOptionalDocuments,
            activeCountryIds
          ),
          documentSectionCopy: {
            requiredHeading: String(data.defaults?.documentSectionCopy?.requiredHeading ?? "Documents Required").trim() || "Documents Required",
            requiredDescription:
              String(data.defaults?.documentSectionCopy?.requiredDescription ?? "These are the country documents required for this application.").trim() ||
              "These are the country documents required for this application.",
            optionalHeading: String(data.defaults?.documentSectionCopy?.optionalHeading ?? "Optional Documents").trim() || "Optional Documents",
            optionalDescription:
              String(data.defaults?.documentSectionCopy?.optionalDescription ?? "You can also attach other documents in the same Drive link.").trim() ||
              "You can also attach other documents in the same Drive link.",
          },
        };
        next.visaTypeScopeTargets = {
          ...next.visaTypeScopeTargets,
          singleCountryOverrides: Array.isArray(data.defaults?.visaTypeSingleCountryOverrides)
            ? data.defaults.visaTypeSingleCountryOverrides
                .map((item) => ({
                  countryId: String(item?.countryId ?? "").trim(),
                  visaType: String(item?.visaType ?? "").trim(),
                }))
                .filter((item) => item.countryId && item.visaType)
            : [],
        };
        next.validityScopeTargets = {
          ...next.validityScopeTargets,
          singleCountryOverrides: Array.isArray(data.defaults?.validitySingleCountryOverrides)
            ? data.defaults.validitySingleCountryOverrides
                .map((item) => ({
                  countryId: String(item?.countryId ?? "").trim(),
                  validity: String(item?.validity ?? "").trim(),
                }))
                .filter((item) => item.countryId && item.validity)
            : [],
        };
        next.lengthOfStayScopeTargets = {
          ...next.lengthOfStayScopeTargets,
          singleCountryOverrides: Array.isArray(data.defaults?.lengthOfStaySingleCountryOverrides)
            ? data.defaults.lengthOfStaySingleCountryOverrides
                .map((item) => ({
                  countryId: String(item?.countryId ?? "").trim(),
                  lengthOfStay: String(item?.lengthOfStay ?? "").trim(),
                }))
                .filter((item) => item.countryId && item.lengthOfStay)
            : [],
        };
        next.entryTypeScopeTargets = {
          ...next.entryTypeScopeTargets,
          singleCountryOverrides: Array.isArray(data.defaults?.entryTypeSingleCountryOverrides)
            ? data.defaults.entryTypeSingleCountryOverrides
                .map((item) => ({
                  countryId: String(item?.countryId ?? "").trim(),
                  entryType: String(item?.entryType ?? "").trim(),
                }))
                .filter((item) => item.countryId && item.entryType)
            : [],
        };
        next.processingDaysScopeTargets = {
          ...next.processingDaysScopeTargets,
          singleCountryOverrides: Array.isArray(data.defaults?.processingDaysSingleCountryOverrides)
            ? data.defaults.processingDaysSingleCountryOverrides
                .map((item) => ({
                  countryId: String(item?.countryId ?? "").trim(),
                  processingDays: String(item?.processingDays ?? "").trim(),
                }))
                .filter((item) => item.countryId && item.processingDays)
            : [],
        };
        setGlobalDefaults(next);
        setGlobalDefaultStats({
          totalCountries: data.stats?.totalCountries ?? 0,
          usingGlobalBasePrice: data.stats?.usingGlobalBasePrice ?? 0,
          usingGlobalGovernmentFee: data.stats?.usingGlobalGovernmentFee ?? 0,
          usingGlobalVisaType: data.stats?.usingGlobalVisaType ?? 0,
          usingGlobalValidity: data.stats?.usingGlobalValidity ?? 0,
          usingGlobalLengthOfStay: data.stats?.usingGlobalLengthOfStay ?? 0,
          usingGlobalEntryType: data.stats?.usingGlobalEntryType ?? 0,
          usingGlobalProcessingDays: data.stats?.usingGlobalProcessingDays ?? 0,
          usingGlobalRequiredDocuments: data.stats?.usingGlobalRequiredDocuments ?? 0,
          overridingBasePrice: data.stats?.overridingBasePrice ?? 0,
          overridingGovernmentFee: data.stats?.overridingGovernmentFee ?? 0,
          overridingVisaType: data.stats?.overridingVisaType ?? 0,
          overridingValidity: data.stats?.overridingValidity ?? 0,
          overridingLengthOfStay: data.stats?.overridingLengthOfStay ?? 0,
          overridingEntryType: data.stats?.overridingEntryType ?? 0,
          overridingProcessingDays: data.stats?.overridingProcessingDays ?? 0,
          overridingRequiredDocuments: data.stats?.overridingRequiredDocuments ?? 0,
        });
        if (data.display) {
          setDisplayToggles({
            showVisaType: data.display.showVisaType !== false,
            showValidity: data.display.showValidity !== false,
            showLengthOfStay: data.display.showLengthOfStay !== false,
            showEntryType: data.display.showEntryType !== false,
            showProcessingDays: data.display.showProcessingDays !== false,
            showRequiredDocuments: data.display.showRequiredDocuments !== false,
            showVisaRequirements: data.display.showVisaRequirements !== false,
            showHowItWorks: data.display.showHowItWorks !== false,
            showWhyBookNow: data.display.showWhyBookNow !== false,
            showDestinationDocuments: data.display.showDestinationDocuments !== false,
            showDestinationRequiredDocs: data.display.showDestinationRequiredDocs !== false,
            showDestinationOptionalDocs: data.display.showDestinationOptionalDocs !== false,
            showWhatsIncluded: data.display.showWhatsIncluded !== false,
            showFaqs: data.display.showFaqs !== false,
            maintenanceModeEnabled: data.display.maintenanceModeEnabled === true,
          });
        }
        if (Array.isArray(data.documentCatalog)) {
          const catalog = data.documentCatalog
            .map((d) => ({
              key: String(d?.key ?? "").trim(),
              label: String(d?.label ?? "").trim(),
              description: String(d?.description ?? "").trim(),
              icon: String(d?.icon ?? "").trim(),
              builtIn: d?.builtIn !== false,
              deleted: !!d?.deleted,
            }))
            .filter((d) => d.key && d.label);
          setDocumentCatalog(catalog);
          setSelectedCatalogDocs(catalog.filter((d) => !d.deleted).map((d) => d.key));
        }
        // Pre-populate the required-docs draft from the live global selection so
        // the admin sees exactly what's currently applied. Falls back to just
        // "passport" if no global has been set yet - matches the legacy default.
        setRequiredDocsDraft(
          next.globalRequiredDocuments.length ? [...next.globalRequiredDocuments] : ["passport"]
        );
        setOptionalDocsDraft(next.globalOptionalDocuments.length ? [...next.globalOptionalDocuments] : []);
        setBasePriceApplyScope(toFeeApplyScope(next.globalBasePriceVisibility));
        setGovernmentFeeApplyScope(toFeeApplyScope(next.globalGovernmentFeeVisibility));
        const nextServiceFeeDraft = buildFeeSaveAllDraft(
          next.serviceFeeScopeValues,
          next.serviceFeeScopeTargets,
          next.globalBasePrice
        );
        nextServiceFeeDraft.singleCountry = { countryId: "", amount: "" };
        const nextGovernmentFeeDraft = buildFeeSaveAllDraft(
          next.governmentFeeScopeValues,
          next.governmentFeeScopeTargets,
          next.globalGovernmentFee
        );
        nextGovernmentFeeDraft.singleCountry = { countryId: "", amount: "" };
        const nextVisaTypeDraft = buildVisaTypeSaveAllDraft(
          next.visaTypeScopeValues,
          next.visaTypeScopeTargets
        );
        const nextLengthOfStayDraft = buildLengthOfStaySaveAllDraft(
          next.lengthOfStayScopeValues,
          next.lengthOfStayScopeTargets
        );
        const nextEntryTypeDraft = buildEntryTypeSaveAllDraft(
          next.entryTypeScopeValues,
          next.entryTypeScopeTargets
        );
        const nextProcessingDaysDraft = buildProcessingDaysSaveAllDraft(
          next.processingDaysScopeValues,
          next.processingDaysScopeTargets
        );
        const nextValidityDraft = buildValiditySaveAllDraft(
          next.validityScopeValues,
          next.validityScopeTargets
        );
        setServiceFeeSaveAllDraft(nextServiceFeeDraft);
        setServiceFeeSavedDraft(nextServiceFeeDraft);
        setServiceFeeCountryOverrides(
          normalizeServiceFeeOverrideRows(data.defaults?.serviceFeeCountryOverrides)
        );
        setGovernmentFeeSaveAllDraft(nextGovernmentFeeDraft);
        setGovernmentFeeSavedDraft(nextGovernmentFeeDraft);
        setGovernmentFeeCountryOverrides(
          normalizeServiceFeeOverrideRows(data.defaults?.governmentFeeCountryOverrides)
        );
        setVisaTypeSaveAllDraft(nextVisaTypeDraft);
        setVisaTypeSavedDraft(nextVisaTypeDraft);
        setLengthOfStaySaveAllDraft(nextLengthOfStayDraft);
        setLengthOfStaySavedDraft(nextLengthOfStayDraft);
        setEntryTypeSaveAllDraft(nextEntryTypeDraft);
        setEntryTypeSavedDraft(nextEntryTypeDraft);
        setProcessingDaysSaveAllDraft(nextProcessingDaysDraft);
        setProcessingDaysSavedDraft(nextProcessingDaysDraft);
        setValiditySaveAllDraft(nextValidityDraft);
        setValiditySavedDraft(nextValidityDraft);
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
      }
      // Defaults stay at their initial empty values - the UI will show "Not set yet".
    }
  };

  const saveOtpSettingsCard = async (sectionKey, endpoint, payload, successMessage) => {
    setSavingSettingsKey(sectionKey);
    try {
      const { data } = await api.put(endpoint, payload);
      if (!data.success) {
        showToast(data.message || "Failed to save OTP settings", "error");
        return;
      }
      if (data.settings) {
        setOtpSettingsForm(mapApiOtpSettingsToFormState(data.settings));
      }
      showToast(successMessage, "success");
    } catch (error) {
      console.error("Error saving OTP settings:", error);
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error.response?.data?.message || "Failed to save OTP settings", "error");
    } finally {
      setSavingSettingsKey(null);
    }
  };

  const loadServiceFeeCountryOverrides = async ({ silent = false } = {}) => {
    if (!silent) setServiceFeeOverridesLoading(true);
    try {
      const { data } = await api.get("/admin/service-fee-overrides");
      if (data?.success) {
        setServiceFeeCountryOverrides(normalizeServiceFeeOverrideRows(data.overrides));
      } else if (!silent) {
        showToast(data?.message || "Failed to load single-country service fee overrides", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!silent) {
        showToast(
          error?.response?.data?.message || "Failed to load single-country service fee overrides",
          "error"
        );
      }
    } finally {
      if (!silent) setServiceFeeOverridesLoading(false);
    }
  };

  const saveSingleServiceFeeOverride = async () => {
    const countryId = String(singleServiceFeeDraft.countryId ?? "").trim();
    const amount = Number(singleServiceFeeDraft.amount);
    if (!countryId) {
      showToast("Select one country for the custom service fee.", "error");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid custom service fee.", "error");
      return;
    }

    setServiceFeeOverrideBusyId(countryId);
    try {
      const { data } = await api.put(`/admin/service-fee-overrides/${encodeURIComponent(countryId)}`, {
        amount,
      });
      if (!data?.success) {
        showToast(data?.message || "Failed to save custom service fee", "error");
        return;
      }
      setServiceFeeCountryOverrides(normalizeServiceFeeOverrideRows(data.overrides));
      showToast(data?.message || "Custom service fee saved successfully", "success");
      await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
      setSingleServiceFeeDraft({ countryId: "", amount: "" });
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to save custom service fee", "error");
    } finally {
      setServiceFeeOverrideBusyId("");
    }
  };

  const removeSingleServiceFeeOverride = async (countryId) => {
    const resolvedCountryId = String(countryId ?? "").trim();
    if (!resolvedCountryId) return;
    setServiceFeeOverrideBusyId(resolvedCountryId);
    try {
      const { data } = await api.delete(`/admin/service-fee-overrides/${encodeURIComponent(resolvedCountryId)}`);
      if (!data?.success) {
        showToast(data?.message || "Failed to remove custom service fee", "error");
        return;
      }
      setServiceFeeCountryOverrides(normalizeServiceFeeOverrideRows(data.overrides));
      showToast(data?.message || "Custom service fee removed successfully", "success");
      await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to remove custom service fee", "error");
    } finally {
      setServiceFeeOverrideBusyId("");
    }
  };

  const loadGovernmentFeeCountryOverrides = async ({ silent = false } = {}) => {
    if (!silent) setGovernmentFeeOverridesLoading(true);
    try {
      const { data } = await api.get("/admin/government-fee-overrides");
      if (data?.success) {
        setGovernmentFeeCountryOverrides(normalizeServiceFeeOverrideRows(data.overrides));
      } else if (!silent) {
        showToast(data?.message || "Failed to load single-country government fee overrides", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!silent) {
        showToast(
          error?.response?.data?.message || "Failed to load single-country government fee overrides",
          "error"
        );
      }
    } finally {
      if (!silent) setGovernmentFeeOverridesLoading(false);
    }
  };

  const saveSingleGovernmentFeeOverride = async () => {
    const countryId = String(singleGovernmentFeeDraft.countryId ?? "").trim();
    const amount = Number(singleGovernmentFeeDraft.amount);
    if (!countryId) {
      showToast("Select one country for the custom government fee.", "error");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid custom government fee.", "error");
      return;
    }

    setGovernmentFeeOverrideBusyId(countryId);
    try {
      const { data } = await api.put(`/admin/government-fee-overrides/${encodeURIComponent(countryId)}`, {
        amount,
      });
      if (!data?.success) {
        showToast(data?.message || "Failed to save custom government fee", "error");
        return;
      }
      setGovernmentFeeCountryOverrides(normalizeServiceFeeOverrideRows(data.overrides));
      showToast(data?.message || "Custom government fee saved successfully", "success");
      await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
      setSingleGovernmentFeeDraft({ countryId: "", amount: "" });
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to save custom government fee", "error");
    } finally {
      setGovernmentFeeOverrideBusyId("");
    }
  };

  const removeSingleGovernmentFeeOverride = async (countryId) => {
    const resolvedCountryId = String(countryId ?? "").trim();
    if (!resolvedCountryId) return;
    setGovernmentFeeOverrideBusyId(resolvedCountryId);
    try {
      const { data } = await api.delete(`/admin/government-fee-overrides/${encodeURIComponent(resolvedCountryId)}`);
      if (!data?.success) {
        showToast(data?.message || "Failed to remove custom government fee", "error");
        return;
      }
      setGovernmentFeeCountryOverrides(normalizeServiceFeeOverrideRows(data.overrides));
      showToast(data?.message || "Custom government fee removed successfully", "success");
      setSingleGovernmentFeeDraft((prev) =>
        String(prev.countryId || "").trim() === resolvedCountryId ? { countryId: "", amount: "" } : prev
      );
      await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || "Failed to remove custom government fee", "error");
    } finally {
      setGovernmentFeeOverrideBusyId("");
    }
  };

  useEffect(() => {
    if (!isControlSectionVisible("base-price")) return;
    loadServiceFeeCountryOverrides({ silent: serviceFeeCountryOverrides.length > 0 });
  }, [activeControlSection]);

  useEffect(() => {
    if (!isControlSectionVisible("government-fee")) return;
    loadGovernmentFeeCountryOverrides({ silent: governmentFeeCountryOverrides.length > 0 });
  }, [activeControlSection]);

  const serviceFeeHasUnsavedChanges =
    serializeFeeSaveAllDraft(serviceFeeSaveAllDraft) !== serializeFeeSaveAllDraft(serviceFeeSavedDraft);
  const governmentFeeHasUnsavedChanges =
    serializeFeeSaveAllDraft(governmentFeeSaveAllDraft) !== serializeFeeSaveAllDraft(governmentFeeSavedDraft);
  const visaTypeHasUnsavedChanges =
    serializeVisaTypeSaveAllDraft(visaTypeSaveAllDraft) !== serializeVisaTypeSaveAllDraft(visaTypeSavedDraft);
  const lengthOfStayHasUnsavedChanges =
    serializeLengthOfStaySaveAllDraft(lengthOfStaySaveAllDraft) !==
    serializeLengthOfStaySaveAllDraft(lengthOfStaySavedDraft);
  const entryTypeHasUnsavedChanges =
    serializeEntryTypeSaveAllDraft(entryTypeSaveAllDraft) !==
    serializeEntryTypeSaveAllDraft(entryTypeSavedDraft);
  const validityHasUnsavedChanges =
    serializeValiditySaveAllDraft(validitySaveAllDraft) !==
    serializeValiditySaveAllDraft(validitySavedDraft);
  const processingDaysHasUnsavedChanges =
    serializeProcessingDaysSaveAllDraft(processingDaysSaveAllDraft) !==
    serializeProcessingDaysSaveAllDraft(processingDaysSavedDraft);

  const validateFeeSaveAllDraft = (draft, label) => {
    const allAmount = Number(draft?.allCountries?.amount);
    if (!Number.isFinite(allAmount) || allAmount <= 0) {
      showToast(`Enter a valid ${label} for All Countries.`, "error");
      return false;
    }

    const singleCountryId = String(draft?.singleCountry?.countryId ?? "").trim();
    const singleAmountRaw = String(draft?.singleCountry?.amount ?? "").trim();
    const singleHasAnyValue = singleCountryId || singleAmountRaw;
    if (singleHasAnyValue) {
      if (!singleCountryId) {
        showToast(`Select one country for Single Country ${label}.`, "error");
        return false;
      }
      const singleAmount = Number(singleAmountRaw);
      if (!Number.isFinite(singleAmount) || singleAmount <= 0) {
        showToast(`Enter a valid Single Country ${label}.`, "error");
        return false;
      }
    }

    const someCountryIds = normalizeCountrySelectorIds(draft?.someCountries?.countryIds);
    const someAmountRaw = String(draft?.someCountries?.amount ?? "").trim();
    const someHasAnyValue = someCountryIds.length > 0 || someAmountRaw;
    if (someHasAnyValue) {
      if (someCountryIds.length === 0) {
        showToast(`Select at least one country for Some Countries ${label}.`, "error");
        return false;
      }
      const someAmount = Number(someAmountRaw);
      if (!Number.isFinite(someAmount) || someAmount <= 0) {
        showToast(`Enter a valid Some Countries ${label}.`, "error");
        return false;
      }
    }

    return true;
  };

  const buildFeeSaveAllPayload = (feeType, draft) => ({
    feeType,
    allCountries: {
      amount: Number(draft?.allCountries?.amount),
    },
    singleCountry: {
      countryId: String(draft?.singleCountry?.countryId ?? "").trim(),
      amount: String(draft?.singleCountry?.amount ?? "").trim(),
    },
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      amount: String(draft?.someCountries?.amount ?? "").trim(),
    },
  });

  const openFeeSaveModal = (feeType) => setFeeSaveModalState({ open: true, feeType });
  const closeFeeSaveModal = () => setFeeSaveModalState({ open: false, feeType: "" });

  /**
   * Resolve the value the admin actually wants to apply. Custom input wins over the
   * dropdown so an admin can override one without clearing the other manually.
   */
  const resolveControlValue = (picker, custom) => {
    const trimmedCustom = String(custom ?? "").trim();
    if (trimmedCustom) return trimmedCustom;
    return String(picker ?? "").trim();
  };

  const validateVisaTypeSaveAllDraft = (draft) => {
    const allVisaType = resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom);
    if (!allVisaType) {
      showToast("Pick or type a Visa Type for All Countries.", "error");
      return false;
    }

    const singleCountryDraftId = String(draft?.singleCountryDraft?.countryId ?? "").trim();
    const singleCountryDraftVisaType = resolvePickerOrCustomValue(
      draft?.singleCountryDraft?.picker,
      draft?.singleCountryDraft?.custom
    );
    if (singleCountryDraftId || singleCountryDraftVisaType) {
      showToast("Add the single-country visa type to the list, or clear the draft first.", "error");
      return false;
    }

    const singleCountryOverrides = Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [];
    for (const item of singleCountryOverrides) {
      const countryId = String(item?.countryId ?? "").trim();
      const visaType = resolvePickerOrCustomValue(item?.picker, item?.custom);
      if (!countryId || !visaType) {
        showToast("Each single-country visa type entry needs both country and visa type.", "error");
        return false;
      }
    }

    const someCountryIds = normalizeCountrySelectorIds(draft?.someCountries?.countryIds);
    const someVisaType = resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom);
    const someHasAnyValue = Boolean(someCountryIds.length > 0 || someVisaType);
    if (someHasAnyValue) {
      if (someCountryIds.length === 0) {
        showToast("Select at least one country for Some Countries Visa Type.", "error");
        return false;
      }
      if (!someVisaType) {
        showToast("Pick or type a Visa Type for Some Countries.", "error");
        return false;
      }
    }

    return true;
  };

  const buildVisaTypeSaveAllPayload = (draft) => ({
    singleCountry: (() => {
      const firstOverride = (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])[0];
      return {
        countryId: String(firstOverride?.countryId ?? "").trim(),
        visaType: resolvePickerOrCustomValue(firstOverride?.picker, firstOverride?.custom),
      };
    })(),
    allCountries: {
      visaType: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        visaType: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.visaType),
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      visaType: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

  const cloneVisaTypeDraftForSave = (draft) => ({
    allCountries: { ...(draft?.allCountries || {}) },
    singleCountry: { ...(draft?.singleCountry || {}) },
    singleCountryDraft: { ...(draft?.singleCountryDraft || {}) },
    singleCountryOverrides: Array.isArray(draft?.singleCountryOverrides)
      ? draft.singleCountryOverrides.map((item) => ({ ...item }))
      : [],
    someCountries: {
      ...(draft?.someCountries || {}),
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
    },
  });

  const keepSavedSingleCountryVisaTypeRows = (draftSnapshot) => {
    const preservedOverrides = Array.isArray(draftSnapshot?.singleCountryOverrides)
      ? draftSnapshot.singleCountryOverrides.map((item) => ({ ...item }))
      : [];
    const clearedDraft = {
      countryId: "",
      ...buildPickerCustomDraft("", VISA_TYPE_SUGGESTIONS),
    };

    setVisaTypeSaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
    setVisaTypeSavedDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
  };

  const cloneLengthOfStayDraftForSave = (draft) => ({
    allCountries: { ...(draft?.allCountries || {}) },
    singleCountry: { ...(draft?.singleCountry || {}) },
    singleCountryDraft: { ...(draft?.singleCountryDraft || {}) },
    singleCountryOverrides: Array.isArray(draft?.singleCountryOverrides)
      ? draft.singleCountryOverrides.map((item) => ({ ...item }))
      : [],
    someCountries: {
      ...(draft?.someCountries || {}),
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
    },
  });

  const keepSavedSingleCountryLengthOfStayRows = (draftSnapshot) => {
    const preservedOverrides = Array.isArray(draftSnapshot?.singleCountryOverrides)
      ? draftSnapshot.singleCountryOverrides.map((item) => ({ ...item }))
      : [];
    const clearedDraft = {
      countryId: "",
      ...buildPickerCustomDraft("", LENGTH_OF_STAY_SUGGESTIONS),
    };

    setLengthOfStaySaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
    setLengthOfStaySavedDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
  };

  const cloneEntryTypeDraftForSave = (draft) => ({
    allCountries: { ...(draft?.allCountries || {}) },
    singleCountry: { ...(draft?.singleCountry || {}) },
    singleCountryDraft: { ...(draft?.singleCountryDraft || {}) },
    singleCountryOverrides: Array.isArray(draft?.singleCountryOverrides)
      ? draft.singleCountryOverrides.map((item) => ({ ...item }))
      : [],
    someCountries: {
      ...(draft?.someCountries || {}),
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
    },
  });

  const keepSavedSingleCountryEntryTypeRows = (draftSnapshot) => {
    const preservedOverrides = Array.isArray(draftSnapshot?.singleCountryOverrides)
      ? draftSnapshot.singleCountryOverrides.map((item) => ({ ...item }))
      : [];
    const clearedDraft = {
      countryId: "",
      ...buildPickerCustomDraft("", ENTRY_TYPE_SUGGESTIONS),
    };

    setEntryTypeSaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
    setEntryTypeSavedDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
  };

  const cloneValidityDraftForSave = (draft) => ({
    allCountries: { ...(draft?.allCountries || {}) },
    singleCountry: { ...(draft?.singleCountry || {}) },
    singleCountryDraft: { ...(draft?.singleCountryDraft || {}) },
    singleCountryOverrides: Array.isArray(draft?.singleCountryOverrides)
      ? draft.singleCountryOverrides.map((item) => ({ ...item }))
      : [],
    someCountries: {
      ...(draft?.someCountries || {}),
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
    },
  });

  const keepSavedSingleCountryValidityRows = (draftSnapshot) => {
    const preservedOverrides = Array.isArray(draftSnapshot?.singleCountryOverrides)
      ? draftSnapshot.singleCountryOverrides.map((item) => ({ ...item }))
      : [];
    const clearedDraft = {
      countryId: "",
      ...buildPickerCustomDraft("", VALIDITY_SUGGESTIONS),
    };

    setValiditySaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
    setValiditySavedDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
  };

  const cloneProcessingDaysDraftForSave = (draft) => ({
    allCountries: { ...(draft?.allCountries || {}) },
    singleCountry: { ...(draft?.singleCountry || {}) },
    singleCountryDraft: { ...(draft?.singleCountryDraft || {}) },
    singleCountryOverrides: Array.isArray(draft?.singleCountryOverrides)
      ? draft.singleCountryOverrides.map((item) => ({ ...item }))
      : [],
    someCountries: {
      ...(draft?.someCountries || {}),
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
    },
  });

  const keepSavedSingleCountryProcessingDaysRows = (draftSnapshot) => {
    const preservedOverrides = Array.isArray(draftSnapshot?.singleCountryOverrides)
      ? draftSnapshot.singleCountryOverrides.map((item) => ({ ...item }))
      : [];
    const clearedDraft = {
      countryId: "",
      ...buildPickerCustomDraft("", PROCESSING_DAYS_SUGGESTIONS),
    };

    setProcessingDaysSaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
    setProcessingDaysSavedDraft((prev) => ({
      ...prev,
      singleCountryOverrides: preservedOverrides,
      singleCountryDraft: clearedDraft,
    }));
  };

  const addSingleCountryVisaTypeOverride = () => {
    const countryId = String(visaTypeSaveAllDraft?.singleCountryDraft?.countryId ?? "").trim();
    const visaType = resolvePickerOrCustomValue(
      visaTypeSaveAllDraft?.singleCountryDraft?.picker,
      visaTypeSaveAllDraft?.singleCountryDraft?.custom
    );
    if (!countryId) {
      showToast("Select one country before adding.", "error");
      return;
    }
    if (!visaType) {
      showToast("Pick or type a Visa Type before adding.", "error");
      return;
    }

    setVisaTypeSaveAllDraft((prev) => {
      const nextOverrides = Array.isArray(prev.singleCountryOverrides)
        ? prev.singleCountryOverrides.filter((item) => String(item?.countryId ?? "").trim() !== countryId)
        : [];
      nextOverrides.push({
        countryId,
        ...buildPickerCustomDraft(visaType, VISA_TYPE_SUGGESTIONS),
      });
      nextOverrides.sort((a, b) => String(a.countryId).localeCompare(String(b.countryId)));
      return {
        ...prev,
        singleCountryOverrides: nextOverrides,
        singleCountryDraft: {
          countryId: "",
          ...buildPickerCustomDraft("", VISA_TYPE_SUGGESTIONS),
        },
      };
    });
  };

  const removeSingleCountryVisaTypeOverride = (countryId) => {
    setVisaTypeSaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: (Array.isArray(prev.singleCountryOverrides) ? prev.singleCountryOverrides : []).filter(
        (item) => String(item?.countryId ?? "").trim() !== String(countryId ?? "").trim()
      ),
    }));
  };

  const runUpdateGlobalVisaType = async () => {
    if (!visaTypeHasUnsavedChanges) {
      showToast("No unsaved visa type changes.", "warning");
      return;
    }
    if (!validateVisaTypeSaveAllDraft(visaTypeSaveAllDraft)) {
      return;
    }
    const draftSnapshot = cloneVisaTypeDraftForSave(visaTypeSaveAllDraft);
    setSavingControlKey("visa-type");
    try {
      const { data } = await api.post("/admin/control/visa-type", buildVisaTypeSaveAllPayload(draftSnapshot));
      if (data?.success) {
        showToast(data.message || "Visa type changes saved successfully.", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        keepSavedSingleCountryVisaTypeRows(draftSnapshot);
      } else {
        showToast(data?.message || "Failed to save visa type changes.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to save visa type changes.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/control/visa-type is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      // eslint-disable-next-line no-console
      console.error("Save visa type changes failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };
  /** Same as `runUpdateGlobalVisaType` but for the universal Validity control. */
  const runUpdateGlobalValidity = async () => {
    if (!validityHasUnsavedChanges) {
      showToast("No unsaved validity changes.", "warning");
      return;
    }
    if (!validateValiditySaveAllDraft(validitySaveAllDraft)) {
      return;
    }
    const draftSnapshot = cloneValidityDraftForSave(validitySaveAllDraft);
    setSavingControlKey("validity");
    try {
      const { data } = await api.post("/admin/control/validity", buildValiditySaveAllPayload(draftSnapshot));
      if (data?.success) {
        showToast(data.message || "Validity changes saved successfully.", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        keepSavedSingleCountryValidityRows(draftSnapshot);
      } else {
        showToast(data?.message || "Failed to save validity changes.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to save validity changes.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/control/validity is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Save validity changes failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const validateLengthOfStaySaveAllDraft = (draft) => {
    const allLengthOfStay = resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom);
    if (!allLengthOfStay) {
      showToast("Please set Length of Stay for All Countries first.", "error");
      return false;
    }

    const singleCountryDraftId = String(draft?.singleCountryDraft?.countryId ?? "").trim();
    const singleCountryDraftLengthOfStay = resolvePickerOrCustomValue(
      draft?.singleCountryDraft?.picker,
      draft?.singleCountryDraft?.custom
    );
    if (singleCountryDraftId || singleCountryDraftLengthOfStay) {
      showToast("Add the single-country length of stay to the list, or clear the draft first.", "error");
      return false;
    }

    const singleCountryOverrides = Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [];
    for (const item of singleCountryOverrides) {
      const countryId = String(item?.countryId ?? "").trim();
      const lengthOfStay = resolvePickerOrCustomValue(item?.picker, item?.custom);
      if (!countryId || !lengthOfStay) {
        showToast("Each single-country length of stay entry needs both country and value.", "error");
        return false;
      }
    }

    const someCountryIds = normalizeCountrySelectorIds(draft?.someCountries?.countryIds);
    const someLengthOfStay = resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom);
    const someHasAnyValue = Boolean(someCountryIds.length > 0 || someLengthOfStay);
    if (someHasAnyValue) {
      if (someCountryIds.length === 0) {
        showToast("Select at least one country for Some Countries Length of Stay.", "error");
        return false;
      }
      if (!someLengthOfStay) {
        showToast("Pick or type a Length of Stay for Some Countries.", "error");
        return false;
      }
    }

    return true;
  };

  const buildLengthOfStaySaveAllPayload = (draft) => ({
    singleCountry: (() => {
      const firstOverride = (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])[0];
      return {
        countryId: String(firstOverride?.countryId ?? "").trim(),
        lengthOfStay: resolvePickerOrCustomValue(firstOverride?.picker, firstOverride?.custom),
      };
    })(),
    allCountries: {
      lengthOfStay: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        lengthOfStay: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.lengthOfStay),
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      lengthOfStay: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

  const addSingleCountryLengthOfStayOverride = () => {
    const countryId = String(lengthOfStaySaveAllDraft?.singleCountryDraft?.countryId ?? "").trim();
    const lengthOfStay = resolvePickerOrCustomValue(
      lengthOfStaySaveAllDraft?.singleCountryDraft?.picker,
      lengthOfStaySaveAllDraft?.singleCountryDraft?.custom
    );
    if (!countryId) {
      showToast("Select one country before adding.", "error");
      return;
    }
    if (!lengthOfStay) {
      showToast("Pick or type a Length of Stay before adding.", "error");
      return;
    }

    setLengthOfStaySaveAllDraft((prev) => {
      const nextOverrides = Array.isArray(prev.singleCountryOverrides)
        ? prev.singleCountryOverrides.filter((item) => String(item?.countryId ?? "").trim() !== countryId)
        : [];
      nextOverrides.push({
        countryId,
        ...buildPickerCustomDraft(lengthOfStay, LENGTH_OF_STAY_SUGGESTIONS),
      });
      nextOverrides.sort((a, b) => String(a.countryId).localeCompare(String(b.countryId)));
      return {
        ...prev,
        singleCountryOverrides: nextOverrides,
        singleCountryDraft: {
          countryId: "",
          ...buildPickerCustomDraft("", LENGTH_OF_STAY_SUGGESTIONS),
        },
      };
    });
  };

  const removeSingleCountryLengthOfStayOverride = (countryId) => {
    setLengthOfStaySaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: (Array.isArray(prev.singleCountryOverrides) ? prev.singleCountryOverrides : []).filter(
        (item) => String(item?.countryId ?? "").trim() !== String(countryId ?? "").trim()
      ),
    }));
  };

  const validateEntryTypeSaveAllDraft = (draft) => {
    const allEntryType = resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom);
    if (!allEntryType) {
      showToast("Please set Entry for All Countries first.", "error");
      return false;
    }

    const singleCountryDraftId = String(draft?.singleCountryDraft?.countryId ?? "").trim();
    const singleCountryDraftEntryType = resolvePickerOrCustomValue(
      draft?.singleCountryDraft?.picker,
      draft?.singleCountryDraft?.custom
    );
    if (singleCountryDraftId || singleCountryDraftEntryType) {
      showToast("Add the single-country entry to the list, or clear the draft first.", "error");
      return false;
    }

    const singleCountryOverrides = Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [];
    for (const item of singleCountryOverrides) {
      const countryId = String(item?.countryId ?? "").trim();
      const entryType = resolvePickerOrCustomValue(item?.picker, item?.custom);
      if (!countryId || !entryType) {
        showToast("Each single-country entry needs both country and value.", "error");
        return false;
      }
    }

    const someCountryIds = normalizeCountrySelectorIds(draft?.someCountries?.countryIds);
    const someEntryType = resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom);
    const someHasAnyValue = Boolean(someCountryIds.length > 0 || someEntryType);
    if (someHasAnyValue) {
      if (someCountryIds.length === 0) {
        showToast("Select at least one country for Some Countries Entry.", "error");
        return false;
      }
      if (!someEntryType) {
        showToast("Pick or type an Entry for Some Countries.", "error");
        return false;
      }
    }

    return true;
  };

  const buildEntryTypeSaveAllPayload = (draft) => ({
    singleCountry: (() => {
      const firstOverride = (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])[0];
      return {
        countryId: String(firstOverride?.countryId ?? "").trim(),
        entryType: resolvePickerOrCustomValue(firstOverride?.picker, firstOverride?.custom),
      };
    })(),
    allCountries: {
      entryType: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        entryType: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.entryType),
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      entryType: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

  const addSingleCountryEntryTypeOverride = () => {
    const countryId = String(entryTypeSaveAllDraft?.singleCountryDraft?.countryId ?? "").trim();
    const entryType = resolvePickerOrCustomValue(
      entryTypeSaveAllDraft?.singleCountryDraft?.picker,
      entryTypeSaveAllDraft?.singleCountryDraft?.custom
    );
    if (!countryId) {
      showToast("Select one country before adding.", "error");
      return;
    }
    if (!entryType) {
      showToast("Pick or type an Entry before adding.", "error");
      return;
    }

    setEntryTypeSaveAllDraft((prev) => {
      const nextOverrides = Array.isArray(prev.singleCountryOverrides)
        ? prev.singleCountryOverrides.filter((item) => String(item?.countryId ?? "").trim() !== countryId)
        : [];
      nextOverrides.push({
        countryId,
        ...buildPickerCustomDraft(entryType, ENTRY_TYPE_SUGGESTIONS),
      });
      nextOverrides.sort((a, b) => String(a.countryId).localeCompare(String(b.countryId)));
      return {
        ...prev,
        singleCountryOverrides: nextOverrides,
        singleCountryDraft: {
          countryId: "",
          ...buildPickerCustomDraft("", ENTRY_TYPE_SUGGESTIONS),
        },
      };
    });
  };

  const removeSingleCountryEntryTypeOverride = (countryId) => {
    setEntryTypeSaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: (Array.isArray(prev.singleCountryOverrides) ? prev.singleCountryOverrides : []).filter(
        (item) => String(item?.countryId ?? "").trim() !== String(countryId ?? "").trim()
      ),
    }));
  };

  const validateValiditySaveAllDraft = (draft) => {
    const allValidity = resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom);
    if (!allValidity) {
      showToast("Please set Validity for All Countries first.", "error");
      return false;
    }

    const singleCountryDraftId = String(draft?.singleCountryDraft?.countryId ?? "").trim();
    const singleCountryDraftValidity = resolvePickerOrCustomValue(
      draft?.singleCountryDraft?.picker,
      draft?.singleCountryDraft?.custom
    );
    if (singleCountryDraftId || singleCountryDraftValidity) {
      showToast("Add the single-country validity to the list, or clear the draft first.", "error");
      return false;
    }

    const singleCountryOverrides = Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [];
    for (const item of singleCountryOverrides) {
      const countryId = String(item?.countryId ?? "").trim();
      const validity = resolvePickerOrCustomValue(item?.picker, item?.custom);
      if (!countryId || !validity) {
        showToast("Each single-country validity entry needs both country and value.", "error");
        return false;
      }
    }

    const someCountryIds = normalizeCountrySelectorIds(draft?.someCountries?.countryIds);
    const someValidity = resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom);
    const someHasAnyValue = Boolean(someCountryIds.length > 0 || someValidity);
    if (someHasAnyValue) {
      if (someCountryIds.length === 0) {
        showToast("Select at least one country for Some Countries Validity.", "error");
        return false;
      }
      if (!someValidity) {
        showToast("Pick or type a Validity for Some Countries.", "error");
        return false;
      }
    }

    return true;
  };

  const buildValiditySaveAllPayload = (draft) => ({
    singleCountry: (() => {
      const firstOverride = (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])[0];
      return {
        countryId: String(firstOverride?.countryId ?? "").trim(),
        validity: resolvePickerOrCustomValue(firstOverride?.picker, firstOverride?.custom),
      };
    })(),
    allCountries: {
      validity: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        validity: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.validity),
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      validity: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

  const addSingleCountryValidityOverride = () => {
    const countryId = String(validitySaveAllDraft?.singleCountryDraft?.countryId ?? "").trim();
    const validity = resolvePickerOrCustomValue(
      validitySaveAllDraft?.singleCountryDraft?.picker,
      validitySaveAllDraft?.singleCountryDraft?.custom
    );
    if (!countryId) {
      showToast("Select one country before adding.", "error");
      return;
    }
    if (!validity) {
      showToast("Pick or type a Validity before adding.", "error");
      return;
    }

    setValiditySaveAllDraft((prev) => {
      const nextOverrides = Array.isArray(prev.singleCountryOverrides)
        ? prev.singleCountryOverrides.filter((item) => String(item?.countryId ?? "").trim() !== countryId)
        : [];
      nextOverrides.push({
        countryId,
        ...buildPickerCustomDraft(validity, VALIDITY_SUGGESTIONS),
      });
      nextOverrides.sort((a, b) => String(a.countryId).localeCompare(String(b.countryId)));
      return {
        ...prev,
        singleCountryOverrides: nextOverrides,
        singleCountryDraft: {
          countryId: "",
          ...buildPickerCustomDraft("", VALIDITY_SUGGESTIONS),
        },
      };
    });
  };

  const removeSingleCountryValidityOverride = (countryId) => {
    setValiditySaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: (Array.isArray(prev.singleCountryOverrides) ? prev.singleCountryOverrides : []).filter(
        (item) => String(item?.countryId ?? "").trim() !== String(countryId ?? "").trim()
      ),
    }));
  };

  const validateProcessingDaysSaveAllDraft = (draft) => {
    const allProcessingDays = resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom);
    if (!allProcessingDays) {
      showToast("Please set Processing Days for All Countries first.", "error");
      return false;
    }

    const singleCountryDraftId = String(draft?.singleCountryDraft?.countryId ?? "").trim();
    const singleCountryDraftProcessingDays = resolvePickerOrCustomValue(
      draft?.singleCountryDraft?.picker,
      draft?.singleCountryDraft?.custom
    );
    if (singleCountryDraftId || singleCountryDraftProcessingDays) {
      showToast("Add the single-country processing days to the list, or clear the draft first.", "error");
      return false;
    }

    const singleCountryOverrides = Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [];
    for (const item of singleCountryOverrides) {
      const countryId = String(item?.countryId ?? "").trim();
      const processingDays = resolvePickerOrCustomValue(item?.picker, item?.custom);
      if (!countryId || !processingDays) {
        showToast("Each single-country processing days entry needs both country and value.", "error");
        return false;
      }
    }

    const someCountryIds = normalizeCountrySelectorIds(draft?.someCountries?.countryIds);
    const someProcessingDays = resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom);
    const someHasAnyValue = Boolean(someCountryIds.length > 0 || someProcessingDays);
    if (someHasAnyValue) {
      if (someCountryIds.length === 0) {
        showToast("Select at least one country for Some Countries Processing Days.", "error");
        return false;
      }
      if (!someProcessingDays) {
        showToast("Pick or type Processing Days for Some Countries.", "error");
        return false;
      }
    }

    return true;
  };

  const buildProcessingDaysSaveAllPayload = (draft) => ({
    singleCountry: (() => {
      const firstOverride = (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])[0];
      return {
        countryId: String(firstOverride?.countryId ?? "").trim(),
        processingDays: resolvePickerOrCustomValue(firstOverride?.picker, firstOverride?.custom),
      };
    })(),
    allCountries: {
      processingDays: resolvePickerOrCustomValue(draft?.allCountries?.picker, draft?.allCountries?.custom),
    },
    singleCountryOverrides: (Array.isArray(draft?.singleCountryOverrides) ? draft.singleCountryOverrides : [])
      .map((item) => ({
        countryId: String(item?.countryId ?? "").trim(),
        processingDays: resolvePickerOrCustomValue(item?.picker, item?.custom),
      }))
      .filter((item) => item.countryId && item.processingDays),
    someCountries: {
      countryIds: normalizeCountrySelectorIds(draft?.someCountries?.countryIds),
      processingDays: resolvePickerOrCustomValue(draft?.someCountries?.picker, draft?.someCountries?.custom),
    },
  });

  const addSingleCountryProcessingDaysOverride = () => {
    const countryId = String(processingDaysSaveAllDraft?.singleCountryDraft?.countryId ?? "").trim();
    const processingDays = resolvePickerOrCustomValue(
      processingDaysSaveAllDraft?.singleCountryDraft?.picker,
      processingDaysSaveAllDraft?.singleCountryDraft?.custom
    );
    if (!countryId) {
      showToast("Select one country before adding.", "error");
      return;
    }
    if (!processingDays) {
      showToast("Pick or type Processing Days before adding.", "error");
      return;
    }

    setProcessingDaysSaveAllDraft((prev) => {
      const nextOverrides = Array.isArray(prev.singleCountryOverrides)
        ? prev.singleCountryOverrides.filter((item) => String(item?.countryId ?? "").trim() !== countryId)
        : [];
      nextOverrides.push({
        countryId,
        ...buildPickerCustomDraft(processingDays, PROCESSING_DAYS_SUGGESTIONS),
      });
      nextOverrides.sort((a, b) => String(a.countryId).localeCompare(String(b.countryId)));
      return {
        ...prev,
        singleCountryOverrides: nextOverrides,
        singleCountryDraft: {
          countryId: "",
          ...buildPickerCustomDraft("", PROCESSING_DAYS_SUGGESTIONS),
        },
      };
    });
  };

  const removeSingleCountryProcessingDaysOverride = (countryId) => {
    setProcessingDaysSaveAllDraft((prev) => ({
      ...prev,
      singleCountryOverrides: (Array.isArray(prev.singleCountryOverrides) ? prev.singleCountryOverrides : []).filter(
        (item) => String(item?.countryId ?? "").trim() !== String(countryId ?? "").trim()
      ),
    }));
  };

  const runUpdateGlobalLengthOfStay = async () => {
    if (!lengthOfStayHasUnsavedChanges) {
      showToast("No unsaved length of stay changes.", "warning");
      return;
    }
    if (!validateLengthOfStaySaveAllDraft(lengthOfStaySaveAllDraft)) {
      return;
    }
    const draftSnapshot = cloneLengthOfStayDraftForSave(lengthOfStaySaveAllDraft);
    setSavingControlKey("length-of-stay");
    try {
      const { data } = await api.post("/admin/control/length-of-stay", buildLengthOfStaySaveAllPayload(draftSnapshot));
      if (data?.success) {
        showToast(data.message || "Length of stay changes saved successfully.", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        keepSavedSingleCountryLengthOfStayRows(draftSnapshot);
      } else {
        showToast(data?.message || "Failed to save length of stay changes.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to save length of stay changes.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/control/length-of-stay is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Save global length of stay failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runUpdateGlobalEntryType = async () => {
    if (!entryTypeHasUnsavedChanges) {
      showToast("No unsaved entry changes.", "warning");
      return;
    }
    if (!validateEntryTypeSaveAllDraft(entryTypeSaveAllDraft)) {
      return;
    }
    const draftSnapshot = cloneEntryTypeDraftForSave(entryTypeSaveAllDraft);
    setSavingControlKey("entry-type");
    try {
      const { data } = await api.post("/admin/control/entry-type", buildEntryTypeSaveAllPayload(draftSnapshot));
      if (data?.success) {
        showToast(data.message || "Entry changes saved successfully.", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        keepSavedSingleCountryEntryTypeRows(draftSnapshot);
      } else {
        showToast(data?.message || "Failed to save entry changes.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to save entry changes.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/control/entry-type is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Save entry type changes failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  /** Same as the other two but for the universal Processing Days control. */
  const runUpdateGlobalProcessingDays = async () => {
    if (!processingDaysHasUnsavedChanges) {
      showToast("No unsaved processing days changes.", "warning");
      return;
    }
    if (!validateProcessingDaysSaveAllDraft(processingDaysSaveAllDraft)) {
      return;
    }
    const draftSnapshot = cloneProcessingDaysDraftForSave(processingDaysSaveAllDraft);
    setSavingControlKey("processing-days");
    try {
      const { data } = await api.post("/admin/control/processing-days", buildProcessingDaysSaveAllPayload(draftSnapshot));
      if (data?.success) {
        showToast(data.message || "Processing days changes saved successfully.", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        keepSavedSingleCountryProcessingDaysRows(draftSnapshot);
      } else {
        showToast(data?.message || "Failed to save processing days changes.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to save processing days changes.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/control/processing-days is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Save processing days changes failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runUpdateGlobalBasePrice = async () => {
    const parsedBasePrice = Number(basePriceCustom);
    if (!Number.isFinite(parsedBasePrice) || parsedBasePrice <= 0) {
      showToast("Enter a valid global service fee.", "error");
      return;
    }
    if (!validateFeeApplyScope(basePriceApplyScope)) {
      return;
    }
    if (!confirmFeeScopeUpdate("service fee", basePriceApplyScope)) {
      return;
    }
    setSavingControlKey("base-price");
    try {
      const { data } = await api.put("/admin/fees/bulk-update", {
        feeType: "serviceFee",
        scope: basePriceApplyScope.scope,
        countryIds: normalizeCountrySelectorIds(basePriceApplyScope.countryIds),
        amount: parsedBasePrice,
      });
      if (data?.success) {
        showToast(data?.message || "Service fee updated successfully", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
      } else {
        showToast(data?.message || "Failed to update fee", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update fee";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/fees/bulk-update is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Update service fee failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runUpdateGlobalGovernmentFee = async () => {
    const parsedGovernmentFee = Number(governmentFeeCustom);
    if (!Number.isFinite(parsedGovernmentFee) || parsedGovernmentFee <= 0) {
      showToast("Enter a valid global government fee.", "error");
      return;
    }
    if (!validateFeeApplyScope(governmentFeeApplyScope)) {
      return;
    }
    if (!confirmFeeScopeUpdate("government fee", governmentFeeApplyScope)) {
      return;
    }
    setSavingControlKey("government-fee");
    try {
      const { data } = await api.put("/admin/fees/bulk-update", {
        feeType: "governmentFee",
        scope: governmentFeeApplyScope.scope,
        countryIds: normalizeCountrySelectorIds(governmentFeeApplyScope.countryIds),
        amount: parsedGovernmentFee,
      });
      if (data?.success) {
        showToast(data?.message || "Government fee updated successfully", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
      } else {
        showToast(data?.message || "Failed to update fee", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update fee";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/fees/bulk-update is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Update government fee failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runSaveAllServiceFeeChanges = async () => {
    if (!serviceFeeHasUnsavedChanges) {
      showToast("No unsaved service fee changes.", "warning");
      return;
    }
    if (!validateFeeSaveAllDraft(serviceFeeSaveAllDraft, "service fee")) {
      return;
    }
    setSavingControlKey("base-price");
    try {
      const { data } = await api.put(
        "/admin/fees/save-all",
        buildFeeSaveAllPayload("serviceFee", serviceFeeSaveAllDraft)
      );
      if (data?.success) {
        showToast(data?.message || "All fee changes saved successfully", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        closeFeeSaveModal();
      } else {
        showToast(data?.message || "Failed to update fee", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update fee";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/fees/save-all is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Save all service fee changes failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runSaveAllGovernmentFeeChanges = async () => {
    if (!governmentFeeHasUnsavedChanges) {
      showToast("No unsaved government fee changes.", "warning");
      return;
    }
    if (!validateFeeSaveAllDraft(governmentFeeSaveAllDraft, "government fee")) {
      return;
    }
    setSavingControlKey("government-fee");
    try {
      const { data } = await api.put(
        "/admin/fees/save-all",
        buildFeeSaveAllPayload("governmentFee", governmentFeeSaveAllDraft)
      );
      if (data?.success) {
        showToast(data?.message || "All fee changes saved successfully", "success");
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        closeFeeSaveModal();
      } else {
        showToast(data?.message || "Failed to update fee", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update fee";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API locally or redeploy the server so /api/admin/fees/save-all is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Save all government fee changes failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  /**
   * Apply the current Required Documents draft as the new universal default.
   * On success the server flips `useGlobalRequiredDocuments=true` on every
   * country so this list shows up immediately on the public site.
   */
  const runUpdateGlobalRequiredDocuments = async () => {
    const docs = Array.isArray(requiredDocsDraft) ? requiredDocsDraft.filter(Boolean) : [];
    const entries = buildGlobalRequiredDocumentEntriesPayload();
    if (!validateCountryVisibilitySelection(entries, "Each global document", (item) => item?.selectedCountries)) {
      return;
    }
    setSavingControlKey("required-documents");
    try {
      const { data } = await api.post("/admin/control/required-documents", {
        requiredDocuments: entries,
      });
      if (data?.success) {
        showToast(
          data.message || `Required Documents set on all countries (${docs.length} item${docs.length === 1 ? "" : "s"}).`,
          "success"
        );
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
      } else {
        showToast(data?.message || "Failed to update required documents.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update required documents.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API so /api/admin/control/required-documents is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      // eslint-disable-next-line no-console
      console.error("Update global required documents failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const compressLogoToWebp = (file, maxBytes = 50 * 1024) =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const origW = img.naturalWidth || 480;
          const origH = img.naturalHeight || 160;
          const ratio = origW / origH;

          // Target clean recommended dimensions (<= 600 wide & <= 200 tall for wide logos, else <= 360 max dim)
          let targetW = origW;
          let targetH = origH;
          if (ratio >= 1.4) {
            const scale = Math.min(1, 600 / origW, 200 / origH);
            targetW = Math.max(120, Math.round(origW * scale));
            targetH = Math.max(40, Math.round(origH * scale));
          } else {
            const scale = Math.min(1, 360 / Math.max(origW, origH));
            targetW = Math.max(80, Math.round(origW * scale));
            targetH = Math.max(80, Math.round(origH * scale));
          }

          const estimateBytes = (url) => {
            const commaIdx = url.indexOf(",");
            const b64Len = commaIdx >= 0 ? url.length - commaIdx - 1 : url.length;
            return Math.ceil((b64Len * 3) / 4);
          };

          const renderAt = (w, h, q) => {
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.clearRect(0, 0, w, h);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, w, h);
            return canvas.toDataURL("image/webp", q);
          };

          const qualities = [0.9, 0.82, 0.74, 0.65, 0.55, 0.45, 0.35];
          let bestUrl = "";
          let bestW = targetW;
          let bestH = targetH;
          let bestBytes = Infinity;

          for (let scaleStep = 0; scaleStep < 4; scaleStep++) {
            for (const q of qualities) {
              const candidate = renderAt(targetW, targetH, q);
              const bytes = estimateBytes(candidate);
              if (bytes < bestBytes) {
                bestUrl = candidate;
                bestW = targetW;
                bestH = targetH;
                bestBytes = bytes;
              }
              if (bytes <= maxBytes && candidate.startsWith("data:image/webp")) {
                URL.revokeObjectURL(objectUrl);
                resolve({ dataUrl: candidate, width: targetW, height: targetH, bytes });
                return;
              }
            }
            if (targetW <= 200) break;
            targetW = Math.max(160, Math.round(targetW * 0.8));
            targetH = Math.max(50, Math.round(targetH * 0.8));
          }

          URL.revokeObjectURL(objectUrl);
          if (bestUrl && bestBytes <= maxBytes && bestUrl.startsWith("data:image/webp")) {
            resolve({ dataUrl: bestUrl, width: bestW, height: bestH, bytes: bestBytes });
          } else {
            reject(new Error("Could not compress logo under 50 KB."));
          }
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Invalid or corrupted WEBP image."));
      };
      img.src = objectUrl;
    });

  const handleSiteLogoFileChange = async (file, targetField = "navbarLogo") => {
    const isFooter = targetField === "footerLogo";
    const setMeta = isFooter ? setFooterLogoMeta : setSiteLogoMeta;
    const saveLabel = isFooter ? "Save Footer Settings" : "Save Navbar Logo";
    if (!file) return false;
    const isWebp = file.type === "image/webp" || /\.webp$/i.test(file.name || "");
    const isSupportedImage =
      isWebp ||
      ["image/png", "image/jpeg", "image/jpg", "image/svg+xml"].includes(file.type) ||
      /\.(png|jpe?g|svg)$/i.test(file.name || "");
    if (!isSupportedImage) {
      showToast("Only WEBP, PNG, JPG, or SVG logo files are allowed.", "error");
      return false;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast("Logo file is too large (max 10 MB).", "error");
      return false;
    }

    const originalSizeKb = (file.size / 1024).toFixed(1);

    // Auto-convert non-WEBP (PNG/JPG/SVG) or compress WEBP > 50 KB to crisp WEBP under 50 KB
    if (!isWebp || file.size > 50 * 1024) {
      try {
        const result = await compressLogoToWebp(file, 50 * 1024);
        const compressedKb = (result.bytes / 1024).toFixed(1);
        setMeta({
          width: result.width,
          height: result.height,
          sizeKb: compressedKb,
          originalSizeKb,
          compressed: true,
        });
        setSettingsForm((prev) => ({ ...prev, [targetField]: result.dataUrl }));
        showToast(
          !isWebp
            ? `Converted to WEBP (${compressedKb} KB). Click "${saveLabel}" to apply.`
            : `Logo compressed from ${originalSizeKb} KB to ${compressedKb} KB.`,
          "success"
        );
        return true;
      } catch (err) {
        showToast(err?.message || "Failed to process logo into WEBP under 50 KB.", "error");
        return false;
      }
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev?.target?.result || "");
      const probe = new Image();
      probe.onload = () => {
        setMeta({
          width: probe.naturalWidth || 0,
          height: probe.naturalHeight || 0,
          sizeKb: originalSizeKb,
          compressed: false,
        });
        setSettingsForm((prev) => ({ ...prev, [targetField]: dataUrl }));
      };
      probe.onerror = () => {
        showToast("Invalid or corrupted WEBP image.", "error");
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
    return true;
  };

  const runUpdateGlobalOptionalDocuments = async () => {
    const docs = Array.isArray(optionalDocsDraft) ? optionalDocsDraft.filter(Boolean) : [];
    const entries = buildGlobalOptionalDocumentEntriesPayload();
    if (!validateCountryVisibilitySelection(entries, "Each optional document", (item) => item?.selectedCountries)) {
      return;
    }
    setSavingControlKey("optional-documents");
    try {
      const { data } = await api.post("/admin/control/optional-documents", {
        optionalDocuments: entries,
      });
      if (data?.success) {
        showToast(
          data.message || `Optional Documents updated (${docs.length} item${docs.length === 1 ? "" : "s"}).`,
          "success"
        );
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
      } else {
        showToast(data?.message || "Failed to update optional documents.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update optional documents.";
      if (status === 404) {
        toastMsg =
          "Control endpoint not found - restart the API so /api/admin/control/optional-documents is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      console.error("Update global optional documents failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runUpdateDocumentSectionCopy = async () => {
    const copy = globalDefaults.documentSectionCopy || {};
    setSavingControlKey("document-section-copy");
    try {
      const { data } = await api.post("/admin/control/document-section-copy", {
        requiredDocumentsHeading: copy.requiredHeading,
        requiredDocumentsDescription: copy.requiredDescription,
        optionalDocumentsHeading: copy.optionalHeading,
        optionalDocumentsDescription: copy.optionalDescription,
      });
      if (data?.success) {
        const nextCopy = data.documentSectionCopy || {};
        setGlobalDefaults((prev) => ({
          ...prev,
          documentSectionCopy: {
            requiredHeading: String(nextCopy.requiredHeading ?? copy.requiredHeading ?? "Documents Required").trim() || "Documents Required",
            requiredDescription:
              String(nextCopy.requiredDescription ?? copy.requiredDescription ?? "These are the country documents required for this application.").trim() ||
              "These are the country documents required for this application.",
            optionalHeading: String(nextCopy.optionalHeading ?? copy.optionalHeading ?? "Optional Documents").trim() || "Optional Documents",
            optionalDescription:
              String(nextCopy.optionalDescription ?? copy.optionalDescription ?? "You can also attach other documents in the same Drive link.").trim() ||
              "You can also attach other documents in the same Drive link.",
          },
        }));
        showToast(data.message || "Document section copy updated.", "success");
        await fetchCountries();
      } else {
        showToast(data?.message || "Failed to update document section copy.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || error?.message || "Failed to update document section copy.", "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  const runUpdateCatalogVisibility = async () => {
    const activeKeys = Array.isArray(selectedCatalogDocs) ? selectedCatalogDocs.filter(Boolean) : [];
    setSavingControlKey("catalog-visibility");
    try {
      const { data } = await api.post("/admin/control/custom-documents", {
        action: "update-visibility",
        activeKeys,
      });
      if (data?.success) {
        showToast(
          data.message || `Catalog visibility updated successfully. Only ${activeKeys.length} selected document types will be active.`,
          "success"
        );
        // Update local catalog/selection from server response if provided so
        // we don't accidentally overwrite the admin's selection with a
        // derived default that marks everything visible.
        if (Array.isArray(data.documentCatalog)) {
          const catalog = data.documentCatalog
            .map((d) => ({
              key: String(d?.key ?? "").trim(),
              label: String(d?.label ?? "").trim(),
              description: String(d?.description ?? "").trim(),
              icon: String(d?.icon ?? "").trim(),
              builtIn: d?.builtIn !== false,
              deleted: !!d?.deleted,
            }))
            .filter((d) => d.key && d.label);
          setDocumentCatalog(catalog);
          setSelectedCatalogDocs(catalog.filter((d) => !d.deleted).map((d) => d.key));
        }
        await fetchCountries();
      } else {
        showToast(data?.message || "Failed to update catalog visibility.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      showToast(error?.response?.data?.message || error?.message || "Failed to update catalog visibility.", "error");
    } finally {
      setSavingControlKey(null);
    }
  };

  /** POST a new admin-defined document type to the catalog. */
  const runAddCustomDocument = async () => {
    const label = String(newCustomDocLabel ?? "").trim();
    const description = String(newCustomDocDescription ?? "").trim();
    const icon = sanitizeRemixIconClass(newCustomDocIcon);
    if (!label) {
      showToast("Type a document label first.", "error");
      return;
    }
    if (newCustomDocIcon.trim() && !icon) {
      showToast('Use a valid Remix Icon class like "ri-passport-line".', "error");
      return;
    }
    setSavingCustomDoc(true);
    try {
      const { data } = await api.post("/admin/control/custom-documents", {
        action: "add",
        label,
        description,
        icon,
      });
      if (data?.success) {
        showToast(data.message || `"${label}" added.`, "success");
        setNewCustomDocLabel("");
        setNewCustomDocDescription("");
        setNewCustomDocIcon("");
        // Immediately update catalog from the response so the new doc is visible
        if (Array.isArray(data.documentCatalog)) {
          setDocumentCatalog(
            data.documentCatalog
              .map((d) => ({
                key: String(d?.key ?? "").trim(),
                label: String(d?.label ?? "").trim(),
                description: String(d?.description ?? "").trim(),
                icon: String(d?.icon ?? "").trim(),
                builtIn: d?.builtIn !== false,
                deleted: !!d?.deleted,
              }))
              .filter((d) => d.key && d.label)
          );
        }
        await loadGlobalCountryDefaults();
      } else {
        showToast(data?.message || "Failed to add custom document.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to add custom document.";
      if (status === 404) {
        toastMsg =
          "Endpoint not found - restart the API so /api/admin/control/custom-documents is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      // eslint-disable-next-line no-console
      console.error("Add custom doc failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingCustomDoc(false);
    }
  };

  const runSaveDocumentCatalogEntry = async (doc) => {
    const key = String(doc?.key ?? "").trim();
    const label = String(doc?.label ?? "").trim();
    const description = String(doc?.description ?? "").trim();
    const icon = sanitizeRemixIconClass(doc?.icon);
    if (!key) return;
    if (!label) {
      showToast("Document name is required.", "error");
      return;
    }
    if (String(doc?.icon ?? "").trim() && !icon) {
      showToast('Use a valid Remix Icon class like "ri-passport-line".', "error");
      return;
    }
    const requiredDocEntries = buildGlobalRequiredDocumentEntriesPayload();
    const optionalDocEntries = buildGlobalOptionalDocumentEntriesPayload();
    if (
      requiredDocEntries.some((item) => item.key === key) &&
      !validateCountryVisibilitySelection(
        requiredDocEntries.filter((item) => item.key === key),
        "This global document",
        (item) => item?.selectedCountries
      )
    ) {
      return;
    }
    if (
      optionalDocEntries.some((item) => item.key === key) &&
      !validateCountryVisibilitySelection(
        optionalDocEntries.filter((item) => item.key === key),
        "This optional document",
        (item) => item?.selectedCountries
      )
    ) {
      return;
    }
    setSavingDocumentMetaKey(key);
    try {
      const { data } = await api.post("/admin/control/custom-documents", {
        action: "save",
        key,
        label,
        description,
        icon,
      });
      if (data?.success) {
        if (requiredDocEntries.length) {
          const visibilityRes = await api.post("/admin/control/required-documents", {
            requiredDocuments: requiredDocEntries,
          });
          if (!visibilityRes?.data?.success) {
            showToast(visibilityRes?.data?.message || "Failed to save document visibility.", "error");
            return;
          }
        }
        if (optionalDocEntries.length) {
          const visibilityRes = await api.post("/admin/control/optional-documents", {
            optionalDocuments: optionalDocEntries,
          });
          if (!visibilityRes?.data?.success) {
            showToast(visibilityRes?.data?.message || "Failed to save optional document visibility.", "error");
            return;
          }
        }
        showToast(data.message || `"${label}" saved.`, "success");
        if (Array.isArray(data.documentCatalog)) {
          setDocumentCatalog(
            data.documentCatalog
              .map((d) => ({
                key: String(d?.key ?? "").trim(),
                label: String(d?.label ?? "").trim(),
                description: String(d?.description ?? "").trim(),
                icon: String(d?.icon ?? "").trim(),
                builtIn: d?.builtIn !== false,
                deleted: !!d?.deleted,
              }))
              .filter((d) => d.key && d.label)
          );
        }
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        setEditingDocKey(key);
      } else {
        showToast(data?.message || "Failed to save document.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      const toastMsg = serverMsg || error?.message || "Failed to save document.";
      // eslint-disable-next-line no-console
      console.error("Save document catalog entry failed:", { status, serverMsg, error, key });
      showToast(toastMsg, "error");
    } finally {
      setSavingDocumentMetaKey("");
    }
  };

  /** Remove a custom document type from the catalog and every country. */
  const runRemoveCustomDocument = async (key, label) => {
    if (!key) return;
    if (!window.confirm(`Remove "${label}" from the document catalog and every country?`)) return;
    setSavingCustomDoc(true);
    try {
      const { data } = await api.post("/admin/control/custom-documents", {
        action: "remove",
        key,
      });
      if (data?.success) {
        showToast(data.message || "Custom document removed.", "success");
        if (Array.isArray(data.documentCatalog)) {
          setDocumentCatalog(
            data.documentCatalog
              .map((d) => ({
                key: String(d?.key ?? "").trim(),
                label: String(d?.label ?? "").trim(),
                description: String(d?.description ?? "").trim(),
                icon: String(d?.icon ?? "").trim(),
                builtIn: d?.builtIn !== false,
                deleted: !!d?.deleted,
              }))
              .filter((d) => d.key && d.label)
          );
        }
        await Promise.all([loadGlobalCountryDefaults(), fetchCountries()]);
        // Drop the removed key from the local draft so the "Apply" payload
        // doesn't try to re-introduce a doc that no longer exists.
        setRequiredDocsDraft((prev) => prev.filter((k) => k !== key));
        setOptionalDocsDraft((prev) => prev.filter((k) => k !== key));
      } else {
        showToast(data?.message || "Failed to remove custom document.", "error");
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      const toastMsg = serverMsg || error?.message || "Failed to remove custom document.";
      // eslint-disable-next-line no-console
      console.error("Remove custom doc failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setSavingCustomDoc(false);
    }
  };

  /**
   * Flip one of the universal "show on client" toggles. We update local state
   * optimistically, then call the API. On failure we revert and surface a toast so
   * the admin sees that the switch didn't actually persist.
   */
  const runToggleDisplay = async (key) => {
    const next = !displayToggles[key];
    setDisplayToggles((prev) => ({ ...prev, [key]: next }));
    setTogglingDisplayKey(key);
    try {
      const { data } = await api.post("/admin/control/display-toggles", { [key]: next });
      if (data?.success) {
        const live = data.display || {};
        setDisplayToggles({
          showVisaType: live.showVisaType !== false,
          showValidity: live.showValidity !== false,
          showLengthOfStay: live.showLengthOfStay !== false,
          showEntryType: live.showEntryType !== false,
          showProcessingDays: live.showProcessingDays !== false,
          showRequiredDocuments: live.showRequiredDocuments !== false,
          showVisaRequirements: live.showVisaRequirements !== false,
          showHowItWorks: live.showHowItWorks !== false,
          showWhyBookNow: live.showWhyBookNow !== false,
          showDestinationDocuments: live.showDestinationDocuments !== false,
          showDestinationRequiredDocs: live.showDestinationRequiredDocs !== false,
          showDestinationOptionalDocs: live.showDestinationOptionalDocs !== false,
          showWhatsIncluded: live.showWhatsIncluded !== false,
          showFaqs: live.showFaqs !== false,
          maintenanceModeEnabled: live.maintenanceModeEnabled === true,
        });
        const labels = {
          showVisaType: "Visa Type",
          showValidity: "Validity",
          showLengthOfStay: "Length of Stay",
          showEntryType: "Entry",
          showProcessingDays: "Processing Days",
          showRequiredDocuments: "Required Documents",
          showVisaRequirements: "Visa Requirements",
          showHowItWorks: "How it works",
          showWhyBookNow: "Why book now",
          showDestinationDocuments: "Documents Required",
          showDestinationRequiredDocs: "Documents Required",
          showDestinationOptionalDocs: "Optional Document",
          showWhatsIncluded: "What's included",
          showFaqs: "FAQs",
          maintenanceModeEnabled: "Maintenance Mode",
        };
        showToast(`${labels[key]} ${next ? "shown" : "hidden"} on the public site.`, "success");
        // Bump country fetch so admin tables re-pull resolved values right away.
        await fetchCountries();
      } else {
        // Revert optimistic update if the server reports failure.
        setDisplayToggles((prev) => ({ ...prev, [key]: !next }));
        showToast(data?.message || "Failed to update display toggle.", "error");
      }
    } catch (error) {
      setDisplayToggles((prev) => ({ ...prev, [key]: !next }));
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      let toastMsg = serverMsg || error?.message || "Failed to update display toggle.";
      if (status === 404) {
        toastMsg =
          "Toggle endpoint not found - restart the API so /api/admin/control/display-toggles is available.";
      } else if (status) {
        toastMsg = `${toastMsg} (HTTP ${status})`;
      }
      // eslint-disable-next-line no-console
      console.error("Toggle display failed:", { status, serverMsg, error });
      showToast(toastMsg, "error");
    } finally {
      setTogglingDisplayKey(null);
    }
  };

  /** Uses saved Mongo key, or the Access Key typed in the form (sent as override for this run). */
  const runUnsplashImageFetch = async ({ onlyMissing = false, onlyTrending = false, onlyActive = false }) => {
    const keyFromForm = settingsForm.unsplashAccessKey?.trim();
    if (!keyFromForm && !isUnsplashConfigured) {
      showToast("Paste your Unsplash Access Key below (and save if you want it stored).", "error");
      return;
    }

    setUnsplashFetchRunning(true);
    let scopeLabel = "All countries";
    if (onlyTrending) scopeLabel = "Trending countries only";
    else if (onlyActive) scopeLabel = "Active countries only";
    else if (onlyMissing) scopeLabel = "Missing images only";
    setUnsplashFetchProgress(`Starting ${scopeLabel.toLowerCase()} - first batch may take ~10-20s (Unsplash rate limits)...`);
    let totalUpdated = 0;
    let totalFailed = 0;
    try {
      let skip = 0;
      const limit = 10;
      const maxBatches = 250;
      for (let b = 0; b < maxBatches; b++) {
        const body = { onlyMissing, onlyTrending, onlyActive, skip, limit };
        if (keyFromForm) body.accessKey = keyFromForm;

        const { data } = await api.post("/admin/countries/refresh-unsplash-images", body, {
          timeout: 0,
        });
        if (!data.success) {
          showToast(data.message || "Unsplash fetch failed", "error");
          return;
        }
        totalUpdated += data.updated || 0;
        totalFailed += data.failed || 0;
        const done = data.nextSkip ?? skip + (data.processed || 0);
        const total = typeof data.totalMatching === "number" ? data.totalMatching : null;
        const pct = total && total > 0 ? Math.round((Math.min(done, total) / total) * 100) : null;
        const scope = data.onlyTrending ? "Featured: " : "";
        setUnsplashFetchProgress(
          `${scope}Batch ${b + 1}: +${data.updated || 0} image(s) saved, ${data.failed || 0} no match this batch. ` +
            `Running total: ${totalUpdated} saved, ${totalFailed} no match. ` +
            (total != null ? `Progress: ${Math.min(done, total)} / ${total} countries${pct != null ? ` (${pct}%)` : ""}.` : `Processed so far: ${done} countries.`),
        );
        if (!data.hasMore) break;
        skip = data.nextSkip;
      }
      const scopeDone = onlyTrending ? "Featured / trending: " : "";
      showToast(
        `${scopeDone}${totalUpdated} country image(s) updated in MongoDB. ${totalFailed} had no Unsplash match.`,
        "success",
      );
      await fetchCountries();
    } catch (error) {
      console.error("Unsplash fetch:", error);
      if (error?.response?.status === 401) {
        handleUnauthorized();
        return;
      }
      const apiMsg = error.response?.data?.message;
      const base = apiMsg || error.message || "Unsplash fetch request failed";
      const netHint =
        !apiMsg && (error.code === "ECONNABORTED" || error.message === "Network Error")
          ? " Restart admin `npm run dev` after vite proxy changes, or set VITE_API_URL=http://localhost:5000 to bypass the proxy."
          : "";
      showToast(base + netHint, "error");
    } finally {
      setUnsplashFetchRunning(false);
      setUnsplashFetchProgress("");
    }
  };

  const handleChangePassword = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.reEnterPassword) {
      return showToast("Please fill all password fields", "error");
    }
    if (passwordForm.newPassword !== passwordForm.reEnterPassword) {
      return showToast("New passwords do not match", "error");
    }
    if (passwordForm.newPassword.length < 8) {
      return showToast("New password must be at least 8 characters", "error");
    }
    setIsChangingPassword(true);
    const { success, message } = await changeAdminPassword(passwordForm.currentPassword, passwordForm.newPassword);
    if (success) {
      showToast("Password changed successfully", "success");
      setPasswordForm({ currentPassword: "", newPassword: "", reEnterPassword: "" });
    } else {
      showToast(message || "Failed to change password", "error");
    }
    setIsChangingPassword(false);
  };

  // -- Requirements field helpers -----------------------------
  const addRequirement = () =>
    setCountryForm((p) => ({ ...p, requirements: [...p.requirements, ""] }));
  const updateRequirement = (index, value) =>
    setCountryForm((p) => {
      const reqs = [...p.requirements];
      reqs[index] = value;
      return { ...p, requirements: reqs };
    });
  const removeRequirement = (index) =>
    setCountryForm((p) => ({ ...p, requirements: p.requirements.filter((_, i) => i !== index) }));

  // -- Recalculate live analytics from current applications --
  const liveAnalytics = useMemo(() => {
    const statusCounts = {
      pending: 0,
      doc_pending: 0,
      review: 0,
      submitted: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
      dash: 0,
      documents_uploaded: 0,
    };

    let totalTravelers = 0;

    for (const booking of bookings) {
      if (!isBookingPaymentCompleted(booking)) continue;

      const progress = getApplicationProgress(booking, settingsForm);
      const resolvedStatus = resolveApplicationStatus(booking, progress);
      const rawAppStatus = String(booking?.status || "").trim().toLowerCase().replace(/\s+/g, "_");
      const normalizedAppStatus = rawAppStatus === "under_review" ? "review" : rawAppStatus;

      const travelerDocs = booking.travellerDocuments || [];
      const numTravelers = getEffectiveTravellerCount(booking);
      totalTravelers += numTravelers;

      for (let i = 0; i < numTravelers; i++) {
        const travelerNo = i + 1;
        const traveler = travelerDocs.find(d => Number(d.travelerNo) === travelerNo) || travelerDocs[i] || {};
        let tStatus = traveler.status ? String(traveler.status).toLowerCase().replace(/\s+/g, '_') : resolvedStatus;
        if (tStatus === 'under_review') tStatus = 'review';
        if (
          tStatus === 'pending' &&
          ['submitted', 'approved', 'rejected'].includes(normalizedAppStatus)
        ) {
          tStatus = normalizedAppStatus;
        }

        if (!Object.prototype.hasOwnProperty.call(statusCounts, tStatus)) {
          tStatus = resolvedStatus; // fallback to application status if traveler status is invalid
        }

        if (Object.prototype.hasOwnProperty.call(statusCounts, tStatus)) {
          statusCounts[tStatus] += 1;
        }

        const docEntries = traveler.documents && typeof traveler.documents === "object"
          ? (typeof traveler.documents.values === "function"
              ? Array.from(traveler.documents.values())
              : Object.values(traveler.documents))
          : [];
        const hasDriveLink =
          Boolean(String(traveler.gdriveLink || "").trim()) ||
          (numTravelers === 1 && Boolean(String(booking.gdriveLink || "").trim()));
        const hasDocs =
          traveler.passportFile ||
          traveler.passportUrl ||
          docEntries.some(Boolean) ||
          hasDriveLink ||
          tStatus === 'review' ||
          tStatus === 'approved' ||
          tStatus === 'submitted';
        if (hasDocs) {
          statusCounts.documents_uploaded += 1;
        }
      }
    }

    const total = totalTravelers;
    const approved = statusCounts.approved;

    const pendingReviewCount = bookings
      .filter(app => isBookingPaymentCompleted(app) && !bookingHasUploadedDocs(app))
      .reduce((sum, app) => sum + getEffectiveTravellerCount(app), 0);

    const pendingPaymentCount = bookings
      .filter(app => !isBookingPaymentCompleted(app))
      .reduce((sum, app) => sum + getEffectiveTravellerCount(app), 0);

    return {
      total,
      revenue: bookings.reduce((sum, booking) => {
        return isBookingPaymentCompleted(booking) ? sum + Number(booking?.fee || 0) : sum;
      }, 0),
      pending: pendingPaymentCount, // Keep existing 'pending' for backwards compat
      pendingReview: pendingReviewCount,
      pendingPayment: pendingPaymentCount,
      statusCounts,
      lifetimeUnderReview: statusCounts.review + statusCounts.submitted + statusCounts.approved + statusCounts.rejected,
      lifetimeSubmitted: statusCounts.submitted + statusCounts.approved + statusCounts.rejected,
      approvalRate: (statusCounts.submitted + statusCounts.approved + statusCounts.rejected) > 0 ? Math.round((approved / (statusCounts.submitted + statusCounts.approved + statusCounts.rejected)) * 100) : 0,
      visitors: visitorOverview.visitors,
      registrations: visitorOverview.registrations,
    };
  }, [bookings, settingsForm, visitorOverview]);

  // Body 3-level hierarchy:
  // Top Primary Tabs (Hero | Cards) -> Sidebar items -> Top Sub-tabs (when nested)
  const rawBodyPrimaryTabs = [
    { id: "hero", label: "Hero", icon: LayoutTemplate, defaultSection: "searchbar" },
    { id: "cards", label: "Cards", icon: CreditCard, defaultSection: "visa-details-table" },
    { id: "testimonials", label: "Testimonials", icon: MessageSquare, defaultSection: "testimonials" },
  ];

  const RAW_BODY_SIDEBAR_CONFIG = {
    hero: [
      { key: "searchbar", label: "Searchbar", icon: Search, subTabs: [] },
      { key: "filter", label: "Filter", icon: Sliders, subTabs: [] },
      { key: "landing-highlights", label: "Landing Highlights", icon: FileText, subTabs: [] },
      { key: "hero-font-size", label: "Hero (Font & Preview)", icon: Type, subTabs: [] },
    ],
    cards: [
      {
        key: "visa-details-and-fee-manager",
        label: "Visa Details and Fee Update",
        icon: CreditCard,
        subTabs: [
          { key: "visa-details-table", label: "Visa details", icon: FileText },
          { key: "fee-update-manager", label: "Fee update", icon: IndianRupee },
          { key: "country-images", label: "Country images - Unsplash", icon: ImageIcon },
          { key: "payments-razorpay", label: "Payments - Razorpay", icon: CreditCard },
          { key: "cards-font-size", label: "Cards (Font & Preview)", icon: Type },
        ],
      },
      {
        key: "card-content-details",
        label: "Visa Information Page",
        icon: BookOpen,
        subTabs: [
          { key: "info-section", label: "Info", icon: Info },
          { key: "how-it-works", label: "How it works", icon: ListChecks },
          { key: "why-book-now", label: "Why book now?", icon: Zap },
          { key: "documents", label: "Documents Required", icon: FileText },
          { key: "whats-included", label: "What's included", icon: CheckCircle },
          { key: "faqs", label: "FAQs", icon: HelpCircle },
          { key: "info-page-font-size", label: "Info Page (Font & Preview)", icon: Type },
        ],
      },
      {
        key: "travel-details",
        label: "Start Application Page",
        icon: MapPin,
        subTabs: [
          { key: "calendar-manager", label: "Calender", icon: CalendarDays },
          { key: "traveler-form-manager", label: "Traveler Form", icon: Users },
          { key: "upload-methods", label: "Document Uploads", icon: UploadCloud },
          { key: "application-documents", label: "Documents", icon: FileText },
          { key: "start-app-font-size", label: "Start Application (Font & Preview)", icon: Type },
        ],
      },
      {
        key: "payment-summary-page",
        label: "Payment Summary Page",
        icon: Receipt,
        subTabs: [
          { key: "payment-summary-coupons", label: "Coupon Codes", icon: Tag },
          { key: "payment-summary-font-size", label: "Payment Summary (Font & Preview)", icon: Type },
        ],
      },
    ],
    testimonials: [
      { key: "testimonials", label: "Testimonials", icon: MessageSquare, subTabs: [] },
    ],
  };

  const BODY_SIDEBAR_CONFIG = {
    hero: RAW_BODY_SIDEBAR_CONFIG.hero.filter((item) => canAccessSection(currentAdminUser, item.key)),
    cards: RAW_BODY_SIDEBAR_CONFIG.cards
      .map((item) => ({
        ...item,
        subTabs: item.subTabs.filter((st) => canAccessSection(currentAdminUser, st.key)),
      }))
      .filter((item) => item.subTabs.length > 0),
    testimonials: RAW_BODY_SIDEBAR_CONFIG.testimonials.filter((item) =>
      canAccessSection(currentAdminUser, item.key)
    ),
  };

  const BODY_PRIMARY_TABS = rawBodyPrimaryTabs
    .filter((tab) => (BODY_SIDEBAR_CONFIG[tab.id] || []).length > 0)
    .map((tab) => {
      const firstItem = BODY_SIDEBAR_CONFIG[tab.id][0];
      const defaultKey = firstItem?.subTabs?.[0]?.key || firstItem?.key || tab.defaultSection;
      return { ...tab, defaultSection: defaultKey };
    });

  const resolveBodyNavigation = (sectionKey) => {
    for (const [primaryId, sidebarItems] of Object.entries(BODY_SIDEBAR_CONFIG)) {
      for (const item of sidebarItems) {
        if (item.key === sectionKey) {
          return { primaryId, sidebarItem: item };
        }
        if (item.subTabs.some((t) => t.key === sectionKey)) {
          return { primaryId, sidebarItem: item };
        }
      }
    }
    const fallbackPrimary = BODY_PRIMARY_TABS[0]?.id || "hero";
    const fallbackSidebar = (BODY_SIDEBAR_CONFIG[fallbackPrimary] || [])[0] || {
      key: "searchbar",
      label: "Searchbar",
      subTabs: [],
    };
    return {
      primaryId: fallbackPrimary,
      sidebarItem: fallbackSidebar,
    };
  };

  const resolvedBodyNav = resolveBodyNavigation(activeControlSection);
  const activeBodyPrimaryTab = resolvedBodyNav.primaryId;
  const activeBodySidebarItem = resolvedBodyNav.sidebarItem;
  const activeBodySubTabs = activeBodySidebarItem?.subTabs || [];

  const handleSelectBodyPrimaryTab = (primaryId) => {
    const fallbackSection = BODY_PRIMARY_TABS.find((t) => t.id === primaryId)?.defaultSection || "searchbar";
    const remembered = lastBodySectionByKey[primaryId];
    const targetSection =
      remembered && canAccessSection(currentAdminUser, remembered)
        ? remembered
        : fallbackSection;
    setLastBodySectionByKey((prev) => ({ ...prev, [activeBodyPrimaryTab]: activeControlSection }));
    setActiveControlNavKey(targetSection);
    selectControlSection(targetSection);
  };

  const layoutActiveGroup =
    activeControlGroupKey === "body"
      ? {
          ...activeControlGroup,
          sections: BODY_SIDEBAR_CONFIG[activeBodyPrimaryTab].map(({ key, label, icon, subTabs }) => ({
            key,
            label,
            icon,
            subTabs,
          })),
        }
      : activeControlGroup;

  const layoutActiveSectionKey =
    activeControlGroupKey === "body" ? activeBodySidebarItem.key : activeControlSection;

  const [analyticsReturnSection, setAnalyticsReturnSection] = useState(null);

  const handleLayoutSelectGroup = (groupKey) => {
    setAnalyticsReturnSection(null);
    selectControlGroup(groupKey);
  };

  const handleLayoutSelectSection = (sectionKey, { fromAnalytics = false } = {}) => {
    setAnalyticsReturnSection(fromAnalytics ? sectionKey : null);
    const matched = controlSections.find((sec) => sec.key === sectionKey);
    if (matched && (!isControlsTab || matched.groupKey !== activeControlGroupKey)) {
      navigate(`/${matched.groupKey}?section=${encodeURIComponent(matched.key)}`);
      return;
    }
    if (activeControlGroupKey === "body" && (!matched || matched.groupKey === "body")) {
      const cardGroupMatch = BODY_SIDEBAR_CONFIG.cards.find((item) => item.key === sectionKey);
      if (cardGroupMatch) {
        const rememberedCard = lastBodySectionByKey[cardGroupMatch.key];
        const targetSubKey =
          rememberedCard && canAccessSection(currentAdminUser, rememberedCard)
            ? rememberedCard
            : cardGroupMatch.subTabs[0]?.key;
        if (targetSubKey) {
          setLastBodySectionByKey((prev) => ({
            ...prev,
            cards: targetSubKey,
            [cardGroupMatch.key]: targetSubKey,
          }));
          setActiveControlNavKey(targetSubKey);
          selectControlSection(targetSubKey);
          return;
        }
      }
      const { primaryId, sidebarItem } = resolveBodyNavigation(sectionKey);
      setLastBodySectionByKey((prev) => ({
        ...prev,
        [primaryId]: sectionKey,
        ...(sidebarItem?.subTabs?.length ? { [sidebarItem.key]: sectionKey } : {}),
      }));
      setActiveControlNavKey(sectionKey);
      selectControlSection(sectionKey);
      return;
    }

    if (matched && matched.groupKey !== activeControlGroupKey) {
      setActiveControlGroupKey(matched.groupKey);
    }
    setActiveControlNavKey(sectionKey);
    selectControlSection(sectionKey);
  };

  const handleAnalyticsStageNavigate = ({ section = "applications", status = "all", stage = "all" } = {}) => {
    if (!canAccessSection(currentAdminUser, section)) {
      toast.error("Permission denied: You do not have access to this section.");
      return;
    }
    if (section === "applications") {
      setSearchQuery("");
      setColumnFilters({
        id: "",
        applicant: "",
        travelers: "",
        destination: "",
        travelDate: "",
        fee: "",
        payment: "",
        documents: "",
        status: "",
      });
      setStatusFilter(status);
      setApplicationStageFilter(stage);
    }
    handleLayoutSelectSection(section, { fromAnalytics: true });
  };

  const handleBackToAnalytics = () => {
    setAnalyticsReturnSection(null);
    handleLayoutSelectSection("analytics");
  };

  return (
    <AdminLayout
      controlGroups={controlGroups}
      activeGroup={layoutActiveGroup}
      activeSectionKey={layoutActiveSectionKey}
      activeLeafSectionKey={activeControlSection}
      onSelectGroup={handleLayoutSelectGroup}
      onSelectSection={handleLayoutSelectSection}
      onOpenApplication={(targetAppId) => {
        navigate("/activity?section=applications");
        setSelectedAppId(targetAppId);
      }}
    >

          {/* ======================================
              TAB 3: COUNTRY MANAGER
              ====================================== */}
          {activeTab === "countries" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Card>
                <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
                  <div>
                    <h2 className="font-semibold text-text-primary">Country Manager</h2>
                    <p className="text-xs text-text-muted">Edit pricing, visa type, documents, requirements, and display details for all 195 countries.</p>
                  </div>
                  <div className="flex w-full flex-col gap-3 sm:w-auto sm:min-w-[24rem]">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={resetAllPopularity}
                        disabled={resettingAllPopularity}
                        id="country-manager-reset-all-popularity"
                      >
                        {resettingAllPopularity ? "Resetting..." : "Reset All Popularity"}
                      </Button>
                      <Button
                        variant={showActiveCountriesFirst ? "primary" : "ghost"}
                        size="sm"
                        onClick={() => setShowActiveCountriesFirst((value) => !value)}
                        disabled={countries.length === 0}
                        id="country-manager-selected-countries"
                      >
                        {showActiveCountriesFirst
                          ? "Normal Order"
                          : `Selected Countries (${activeCountryCount})`}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => bulkSetCountryActive(true)}
                        disabled={bulkCountryToggleBusy}
                        id="country-manager-select-all"
                      >
                        {bulkCountryToggleBusy ? "Updating..." : "Select All"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => bulkSetCountryActive(false)}
                        disabled={bulkCountryToggleBusy}
                        id="country-manager-deselect-all"
                      >
                        {bulkCountryToggleBusy ? "Updating..." : "Deselect All"}
                      </Button>
                    </div>
                    <div className="relative w-full sm:w-80 sm:self-end">
                      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                      <input
                        value={countrySearchQuery}
                        onChange={(e) => setCountrySearchQuery(e.target.value)}
                        placeholder="Search country, city, visa type, document, fee..."
                        className="w-full bg-surface-2 border border-border text-text-primary text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted"
                        id="country-manager-search"
                      />
                    </div>
                    {showActiveCountriesFirst && (
                      <p className="text-right text-xs text-text-muted">
                        Showing countries with visibility on at the top.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="text-xs font-medium text-text-secondary">
                      Status
                      <select
                        value={countryStatusFilter}
                        onChange={(e) => setCountryStatusFilter(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-primary focus:border-cyan focus:outline-none focus:ring-2 focus:ring-cyan/20"
                      >
                        <option value="all">All countries</option>
                        <option value="active">Active only</option>
                        <option value="inactive">Inactive only</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-text-secondary">
                      Visa type
                      <select
                        value={countryVisaTypeFilter}
                        onChange={(e) => setCountryVisaTypeFilter(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-primary focus:border-cyan focus:outline-none focus:ring-2 focus:ring-cyan/20"
                      >
                        <option value="all">All visa types</option>
                        {countryVisaTypes.map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-text-secondary">
                      Sort
                      <select
                        value={countrySortMode}
                        onChange={(e) => setCountrySortMode(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-primary focus:border-cyan focus:outline-none focus:ring-2 focus:ring-cyan/20"
                      >
                        <option value="default">Default order</option>
                        <option value="mostVisited">Most visited</option>
                        <option value="recentlyVisited">Recently visited</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-text-muted lg:justify-end">
                    <span>Selected Countries: <span className="font-semibold text-text-primary">{activeCountryCount}</span></span>
                    <label className="flex items-center gap-2">
                      Rows
                      <select
                        value={countryPageSize}
                        onChange={(e) => setCountryPageSize(Number(e.target.value))}
                        className="rounded-md border border-border bg-background px-2 py-1 text-xs text-text-primary focus:border-cyan focus:outline-none"
                      >
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-white">
                  <div className="overflow-x-auto">
                    <table className="min-w-[1120px] w-full text-left text-sm">
                      <thead className="border-b border-border bg-surface-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                        <tr>
                          <th className="w-12 px-4 py-3">Select</th>
                          <th className="px-4 py-3">Country</th>
                          <th className="px-4 py-3">Visa Type</th>
                          <th className="px-4 py-3">Documents</th>
                          <th className="px-4 py-3">Govt Visa Fee</th>
                          <th className="px-4 py-3">Processing Time</th>
                          <th className="px-4 py-3">Success Rate</th>
                          <th className="px-4 py-3">Visits</th>
                          <th className="px-4 py-3">Last Visit</th>
                          <th className="px-4 py-3 text-center">Active</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border text-text-secondary">
                        {countries.length === 0 && (
                          <tr>
                            <td colSpan={11} className="px-4 py-14 text-center text-text-muted">
                              <p className="font-medium">No countries loaded yet.</p>
                              <p className="mt-1 text-xs">The manager uses the 195 countries already present in MongoDB.</p>
                            </td>
                          </tr>
                        )}
                        {countries.length > 0 && countryManagerRows.length === 0 && (
                          <tr>
                            <td colSpan={11} className="px-4 py-14 text-center text-text-muted">
                              <Search size={28} className="mx-auto mb-3 opacity-40" />
                              <p className="font-medium">No country matches your search or filters.</p>
                            </td>
                          </tr>
                        )}
                        {countryPageRows.map((c) => {
                          const rowKey = String(c._id || c.id || c.slug || c.name);
                          const active = c.isActive !== false;
                          return (
                            <tr key={rowKey} className="transition-colors hover:bg-cyan/5">
                              <td className="px-4 py-3 align-middle">
                                <input
                                  type="checkbox"
                                  checked={active}
                                  disabled={togglingCountryKey === rowKey}
                                  onChange={() => toggleCountryActive(c)}
                                  className="h-4 w-4 rounded border-border text-cyan focus:ring-cyan/30"
                                  aria-label={`${active ? "Deselect" : "Select"} ${c.name}`}
                                />
                              </td>
                              <td className="px-4 py-3 align-middle">
                                <div className="min-w-[12rem]">
                                  <p className="font-semibold text-text-primary">{c.name}</p>
                                  {(c.city || c.region || c.subtitle || getCountrySearchHint(c, countrySearchQuery)) && (
                                    <p className="mt-0.5 text-xs text-text-muted">
                                      {c.city || c.region || c.subtitle || getCountrySearchHint(c, countrySearchQuery)}
                                    </p>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 align-middle text-text-primary">{c.visaType || "Not set"}</td>
                              <td className="px-4 py-3 align-middle">{renderCountryDocuments(c)}</td>
                              <td className="px-4 py-3 align-middle whitespace-nowrap text-text-primary">
                                {formatPriceINR(c.governmentFee ?? c.basePrice)}
                              </td>
                              <td className="px-4 py-3 align-middle whitespace-nowrap">{c.processingDays || "Not set"}</td>
                              <td className="px-4 py-3 align-middle whitespace-nowrap">
                                <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-400">
                                  {Number.isFinite(Number(c.successRate)) ? `${c.successRate}%` : "Not set"}
                                </span>
                              </td>
                              <td className="px-4 py-3 align-middle whitespace-nowrap">{formatVisitCount(c.visitCount)}</td>
                              <td className="px-4 py-3 align-middle whitespace-nowrap text-xs">
                                {c.lastVisitedAt ? fmtDate(c.lastVisitedAt) : "No visits yet"}
                              </td>
                              <td className="px-4 py-3 align-middle">
                                <div className="flex justify-center">
                                  <CountryCardActiveToggle
                                    active={active}
                                    busy={togglingCountryKey === rowKey}
                                    onClick={() => toggleCountryActive(c)}
                                    countryName={c.name}
                                  />
                                </div>
                              </td>
                              <td className="px-4 py-3 align-middle">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    id={`edit-country-${c._id || c.id}`}
                                    onClick={() => openEditCountry(c)}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-cyan/10 hover:text-cyan"
                                    aria-label={`Edit ${c.name}`}
                                  >
                                    <Edit3 size={14} />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => resetCountryPopularity(c)}
                                    disabled={Boolean(resettingPopularityKey && resettingPopularityKey !== rowKey)}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-cyan/10 hover:text-cyan disabled:opacity-50"
                                    aria-label={`Reset popularity for ${c.name}`}
                                    title="Reset popularity"
                                  >
                                    <RotateCcw size={14} className={resettingPopularityKey === rowKey ? "animate-spin" : ""} />
                                    Reset
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-col gap-3 border-t border-border bg-surface-2 px-4 py-3 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      Showing {countryVisibleStart}-{countryVisibleEnd} of {countryManagerRows.length} countries
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCountryPage((page) => Math.max(1, page - 1))}
                        disabled={countryPage <= 1}
                        className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-text-secondary transition-colors hover:border-cyan/40 hover:text-cyan disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Prev
                      </button>
                      <span className="rounded-lg bg-white px-3 py-1.5 text-text-primary">
                        Page {Math.min(countryPage, countryPageCount)} of {countryPageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCountryPage((page) => Math.min(countryPageCount, page + 1))}
                        disabled={countryPage >= countryPageCount}
                        className="rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-text-secondary transition-colors hover:border-cyan/40 hover:text-cyan disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>              </Card>
            </motion.div>
          )}

          {/* ======================================
              TAB: SUPPORT CHAT
              ====================================== */}
          {activeTab === "support-chat" && <SupportChatWorkspace />}

          {/* ======================================
              TAB 4: CONTROLS
              ====================================== */}
          {isControlsTab && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  {activeControlGroupKey === "body" && (
                    <div className="space-y-3">
                      {/* Level 1 Top Bar: Hero | Cards */}
                      <div className="rounded-2xl border border-border bg-surface p-2">
                        <div
                          className="flex flex-wrap items-center gap-1.5"
                          role="tablist"
                          aria-label="Body top sections"
                        >
                          {BODY_PRIMARY_TABS.map(({ id, label, icon: Icon }) => {
                            const isActive = activeBodyPrimaryTab === id;
                            const primaryUnreadCount = countUnreadSectionKeysInNode(
                              currentAdminUser?.email,
                              BODY_SIDEBAR_CONFIG[id] || [],
                              unseenAppsFeedState?.recentSectionUpdates
                            );
                            return (
                              <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => handleSelectBodyPrimaryTab(id)}
                                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                  isActive
                                    ? "border-cyan bg-cyan text-white shadow-sm"
                                    : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                                }`}
                              >
                                <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                                <span>{label}</span>
                                {!isActive && primaryUnreadCount > 0 && (
                                  <span
                                    className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-white animate-pulse flex-shrink-0"
                                    title={`${primaryUnreadCount} updated section${primaryUnreadCount === 1 ? "" : "s"}`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Level 3 Top Bar: Sub-settings when active sidebar section has nested tabs */}
                      {activeBodySubTabs.length > 0 && (
                        <div className="rounded-2xl border border-border bg-surface-2/70 p-2">
                          <div
                            className="flex flex-wrap items-center gap-1.5"
                            role="tablist"
                            aria-label={`${activeBodySidebarItem?.label || "Section"} sub-settings`}
                          >
                            {activeBodySubTabs.map(({ key, label, icon: SubIcon }) => {
                              const isSubActive = activeControlSection === key;
                              const subUnread = findUnreadPeerSectionUpdate(
                                currentAdminUser?.email,
                                key,
                                unseenAppsFeedState?.recentSectionUpdates
                              );
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  role="tab"
                                  aria-selected={isSubActive}
                                  onClick={() => handleLayoutSelectSection(key)}
                                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs sm:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                    isSubActive
                                      ? "border-cyan bg-cyan text-white shadow-sm"
                                      : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                                  }`}
                                >
                                  <SubIcon size={14} className={isSubActive ? "text-white" : "text-text-muted"} />
                                  <span>{label}</span>
                                  {!isSubActive && subUnread && (
                                    <span
                                      className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-white animate-pulse flex-shrink-0"
                                      title={subUnread.summary || "Updated by team"}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeControlSection &&
                    ![
                      "analytics",
                      "applications",
                      "registered-users",
                      "visitor-analytics",
                      "audit-logs",
                      "transactions",
                      "admin-access",
                      "password-update",
                      "fee-update-manager",
                      "visa-details-table",
                      "chat-support",
                    ].includes(activeControlSection) && (
                      <SectionAuditStrip
                        key={`section-strip-${activeControlSection}`}
                        sectionKey={activeControlSection}
                        title={`Changes in ${activeControlPageTitle || "This Section"}`}
                        limit={8}
                      />
                    )}

                  <div className={isControlSectionVisible("register-page") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <div className="rounded-2xl border border-border bg-surface p-2">
                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        role="tablist"
                        aria-label="Login and Signup settings sections"
                      >
                        {[
                          { id: "auth-controls", label: "Authentication Controls", icon: ShieldCheck, perm: canManageAuthControls },
                          { id: "otp-testing", label: "OTP Testing Only", icon: Zap, perm: canManageAuthControls },
                          { id: "otp-sms", label: "SMS OTP Settings", icon: MessageSquare, perm: canManageAuthControls },
                          { id: "otp-whatsapp", label: "WhatsApp OTP Settings", icon: MessageCircle, perm: canManageAuthControls },
                          { id: "otp-email", label: "Email OTP Settings", icon: Mail, perm: canManageAuthControls },
                          { id: "otp-priority", label: "OTP Priority & Fallback", icon: Sliders, perm: canManageAuthControls },
                          { id: "firebase", label: "Firebase Settings", icon: Lock, perm: canManageAuthControls },
                          { id: "font-preview", label: "Login & Signup (Font & Preview)", icon: Type, perm: canEditFrontendBranding },
                        ].filter((tab) => tab.perm).map(({ id, label, icon: Icon }) => {
                          const effectiveActiveAuthTab =
                            !canManageAuthControls && canEditFrontendBranding
                              ? "font-preview"
                              : !canEditFrontendBranding && activeAuthSettingTab === "font-preview"
                              ? "auth-controls"
                              : activeAuthSettingTab;
                          const isActive = effectiveActiveAuthTab === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => setActiveAuthSettingTab(id)}
                              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                isActive
                                  ? "border-cyan bg-cyan text-white shadow-sm"
                                  : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                              }`}
                            >
                              <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "auth-controls" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="Authentication Controls"
                      description="Control which login and signup methods are visible on the public client."
                      saveLabel="Save Authentication Controls"
                      saveButtonId="save-auth-controls"
                      isSaving={savingSettingsKey === "auth-controls"}
                      onSave={() =>
                        saveOtpSettingsCard("auth-controls", "/admin/auth-settings/auth-controls", {
                          passwordEnabled: otpSettingsForm.authControls.passwordEnabled,
                          googleEnabled: otpSettingsForm.authControls.googleEnabled,
                          facebookEnabled: otpSettingsForm.authControls.facebookEnabled,
                          phoneOtpEnabled: otpSettingsForm.authControls.phoneOtpEnabled,
                          smsOtpEnabled: otpSettingsForm.authControls.smsOtpEnabled,
                          emailOtpEnabled: otpSettingsForm.authControls.emailOtpEnabled,
                        }, "Authentication controls saved.")
                      }
                    >
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        <AuthControlToggle
                          title="Password Login"
                          description="Allow users to login/signup using email and password"
                          checked={otpSettingsForm.authControls.passwordEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              authControls: { ...p.authControls, passwordEnabled: checked },
                            }))
                          }
                        />
                        <AuthControlToggle
                          title="Google Login"
                          description="Allow users to continue with Google"
                          checked={otpSettingsForm.authControls.googleEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              authControls: { ...p.authControls, googleEnabled: checked },
                            }))
                          }
                        />
                        <AuthControlToggle
                          title="Facebook Login"
                          description="Allow users to continue with Facebook"
                          checked={otpSettingsForm.authControls.facebookEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              authControls: { ...p.authControls, facebookEnabled: checked },
                            }))
                          }
                        />
                        <AuthControlToggle
                          title="WhatsApp OTP"
                          description="Allow users to login/signup using WhatsApp OTP"
                          checked={otpSettingsForm.authControls.phoneOtpEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              authControls: { ...p.authControls, phoneOtpEnabled: checked },
                            }))
                          }
                        />
                        {/* <AuthControlToggle
                          title="SMS OTP"
                          description="Allow users to login/signup using SMS OTP"
                          checked={otpSettingsForm.authControls.smsOtpEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              authControls: { ...p.authControls, smsOtpEnabled: checked },
                            }))
                          }
                        /> */}
                        <AuthControlToggle
                          title="Email OTP"
                          description="Allow users to login/signup using email OTP"
                          checked={otpSettingsForm.authControls.emailOtpEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              authControls: { ...p.authControls, emailOtpEnabled: checked },
                            }))
                          }
                        />
                      </div>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "otp-testing" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="OTP Testing Only"
                      description="Use local test OTP without SMS, WhatsApp, or email provider setup. Turn this off before using real OTP providers."
                      saveLabel="Save Testing Settings"
                      saveButtonId="save-auth-settings-testing"
                      isSaving={savingSettingsKey === "otp-testing"}
                      onSave={() =>
                        saveOtpSettingsCard("otp-testing", "/admin/auth-settings/testing", {
                          enabled: otpSettingsForm.testing.enabled,
                          autofillEnabled: otpSettingsForm.testing.autofillEnabled,
                        }, "OTP testing settings saved.")
                      }
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <AuthControlToggle
                          title="Enable Testing OTP Mode"
                          description="Generate test OTPs locally without calling SMS, WhatsApp, or email providers"
                          checked={otpSettingsForm.testing.enabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              testing: { ...p.testing, enabled: checked },
                            }))
                          }
                        />
                        <AuthControlToggle
                          title="Autofill Test OTP in Popup"
                          description="Automatically fill the generated test OTP in login/signup popups"
                          checked={otpSettingsForm.testing.autofillEnabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({
                              ...p,
                              testing: { ...p.testing, autofillEnabled: checked },
                            }))
                          }
                        />
                      </div>
                      <p className="mt-3 text-xs text-text-muted">
                        When enabled, OTP is generated by the server and stored securely for verification, but no real provider is called.
                      </p>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "otp-sms" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="SMS OTP Settings"
                      description="Enable SMS OTP through MSG91/SMS91."
                      saveLabel="Save SMS Settings"
                      saveButtonId="save-auth-settings-sms"
                      isSaving={savingSettingsKey === "otp-sms"}
                      onSave={() =>
                        saveOtpSettingsCard("otp-sms", "/admin/auth-settings/sms", {
                          enabled: otpSettingsForm.sms.enabled,
                          provider: otpSettingsForm.sms.provider,
                          authKey: otpSettingsForm.sms.authKey,
                          templateId: otpSettingsForm.sms.templateId,
                          otpLength: otpSettingsForm.sms.otpLength,
                        }, "SMS OTP settings saved.")
                      }
                    >
                      <div className="space-y-4">
                        <AuthControlToggle
                          title="Enable SMS OTP Delivery"
                          description="Send OTP verification codes via MSG91 / SMS91 text messages"
                          checked={otpSettingsForm.sms.enabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({ ...p, sms: { ...p.sms, enabled: checked } }))
                          }
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                          <Input label="Provider Name" value={otpSettingsForm.sms.provider} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, sms: { ...p.sms, provider: e.target.value } }))} placeholder="MSG91 / SMS91" />
                          <Input label="Auth Key" type="password" value={otpSettingsForm.sms.authKey} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, sms: { ...p.sms, authKey: e.target.value } }))} helper="From MSG91 dashboard." />
                          <Input label="OTP Template ID" value={otpSettingsForm.sms.templateId} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, sms: { ...p.sms, templateId: e.target.value } }))} helper="Approved SMS template ID." />
                          <Select label="OTP Length" value={otpSettingsForm.sms.otpLength} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, sms: { ...p.sms, otpLength: e.target.value } }))} options={[{ value: "4", label: "4 digits" }, { value: "6", label: "6 digits" }]} />
                        </div>
                      </div>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "otp-whatsapp" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="WhatsApp OTP Settings"
                      description="Enable WhatsApp OTP through MSG91 WhatsApp templates."
                      saveLabel="Save WhatsApp Settings"
                      saveButtonId="save-auth-settings-whatsapp"
                      isSaving={savingSettingsKey === "otp-whatsapp"}
                      onSave={() =>
                        saveOtpSettingsCard("otp-whatsapp", "/admin/auth-settings/whatsapp", {
                          enabled: otpSettingsForm.whatsapp.enabled,
                          provider: otpSettingsForm.whatsapp.provider,
                          authKey: otpSettingsForm.whatsapp.authKey,
                          templateId: otpSettingsForm.whatsapp.templateId,
                          businessNumber: otpSettingsForm.whatsapp.businessNumber,
                          otpLength: otpSettingsForm.whatsapp.otpLength,
                        }, "WhatsApp OTP settings saved.")
                      }
                    >
                      <div className="space-y-4">
                        <AuthControlToggle
                          title="Enable WhatsApp OTP Delivery"
                          description="Send OTP messages via your MSG91-connected WhatsApp Business number"
                          checked={otpSettingsForm.whatsapp.enabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({ ...p, whatsapp: { ...p.whatsapp, enabled: checked } }))
                          }
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <Input label="Provider" value={otpSettingsForm.whatsapp.provider} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, whatsapp: { ...p.whatsapp, provider: e.target.value } }))} placeholder="MSG91 WhatsApp" />
                          <Input label="Auth Key / API Key" type="password" value={otpSettingsForm.whatsapp.authKey} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, whatsapp: { ...p.whatsapp, authKey: e.target.value } }))} helper="Provider auth key from MSG91." />
                          <Input label="WhatsApp Template ID" value={otpSettingsForm.whatsapp.templateId} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, whatsapp: { ...p.whatsapp, templateId: e.target.value } }))} helper="Approved OTP template ID." />
                          <Input label="WhatsApp Business Number" value={otpSettingsForm.whatsapp.businessNumber} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, whatsapp: { ...p.whatsapp, businessNumber: e.target.value } }))} helper="Number connected to MSG91 (e.g. 918905886481)." />
                          <Select label="OTP Length" value={otpSettingsForm.whatsapp.otpLength} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, whatsapp: { ...p.whatsapp, otpLength: e.target.value } }))} options={[{ value: "4", label: "4 digits" }, { value: "6", label: "6 digits" }]} />
                        </div>
                      </div>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "otp-email" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="Email OTP Settings"
                      description="Enable Email OTP using MSG91 Email, Brevo, AWS SES, or existing SMTP."
                      saveLabel="Save Email Settings"
                      saveButtonId="save-auth-settings-email"
                      isSaving={savingSettingsKey === "otp-email"}
                      onSave={() =>
                        saveOtpSettingsCard("otp-email", "/admin/auth-settings/email", {
                          enabled: otpSettingsForm.email.enabled,
                          provider: otpSettingsForm.email.provider,
                          apiKey: otpSettingsForm.email.apiKey,
                          senderEmail: otpSettingsForm.email.senderEmail,
                          senderName: otpSettingsForm.email.senderName,
                          templateId: otpSettingsForm.email.templateId,
                          otpLength: otpSettingsForm.email.otpLength,
                        }, "Email OTP settings saved.")
                      }
                    >
                      <div className="space-y-4">
                        <AuthControlToggle
                          title="Enable Email OTP Delivery"
                          description="Send email verification codes via MSG91 Email, Brevo, AWS SES, or SMTP"
                          checked={otpSettingsForm.email.enabled}
                          onChange={(checked) =>
                            setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, enabled: checked } }))
                          }
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <Select label="Provider" value={otpSettingsForm.email.provider} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, provider: e.target.value } }))} options={["MSG91 Email", "Brevo", "AWS SES", "Custom SMTP"].map((value) => ({ value, label: value }))} />
                          <Input label="API Key" type="password" value={otpSettingsForm.email.apiKey} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, apiKey: e.target.value } }))} helper="Provider API key." />
                          <Input label="Sender Email" type="email" value={otpSettingsForm.email.senderEmail} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, senderEmail: e.target.value } }))} helper="Verified email like support@visavo.in." />
                          <Input label="Sender Name" value={otpSettingsForm.email.senderName} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, senderName: e.target.value } }))} />
                          <Input label="Email Template ID" value={otpSettingsForm.email.templateId} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, templateId: e.target.value } }))} helper="Approved template ID." />
                          <Select label="OTP Length" value={otpSettingsForm.email.otpLength} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, email: { ...p.email, otpLength: e.target.value } }))} options={[{ value: "4", label: "4 digits" }, { value: "6", label: "6 digits" }]} />
                        </div>
                      </div>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "otp-priority" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="OTP Priority & Fallback Settings"
                      description="Choose which enabled OTP channel should be attempted first, then fallback order."
                      saveLabel="Save Priority Settings"
                      saveButtonId="save-auth-settings-priority"
                      isSaving={savingSettingsKey === "otp-priority"}
                      onSave={() => saveOtpSettingsCard("otp-priority", "/admin/auth-settings/priority", otpSettingsForm.priority, "OTP priority settings saved.")}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Select label="Primary OTP Channel" value={otpSettingsForm.priority.primary} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, priority: { ...p.priority, primary: e.target.value } }))} options={[{ value: "whatsapp", label: "WhatsApp" }, { value: "sms", label: "SMS" }, { value: "email", label: "Email" }]} />
                        <Select label="Fallback Channel 1" value={otpSettingsForm.priority.fallback1} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, priority: { ...p.priority, fallback1: e.target.value } }))} options={[{ value: "sms", label: "SMS" }, { value: "email", label: "Email" }, { value: "whatsapp", label: "WhatsApp" }, { value: "none", label: "None" }]} />
                        <Select label="Fallback Channel 2" value={otpSettingsForm.priority.fallback2} onChange={(e) => setOtpSettingsForm((p) => ({ ...p, priority: { ...p.priority, fallback2: e.target.value } }))} options={[{ value: "email", label: "Email" }, { value: "sms", label: "SMS" }, { value: "whatsapp", label: "WhatsApp" }, { value: "none", label: "None" }]} />
                      </div>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "firebase" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="Firebase - web app + server verification"
                      description="Paste the Firebase web app fields below for the client. The service account private key is not stored here - set FIREBASE_SERVICE_ACCOUNT_JSON on the server (e.g. server/.env) and restart the API."
                      whereToFind={
                        <>
                          Firebase Console Ã¢â€ â€™ <span className="text-text-secondary">Project settings</span> Ã¢â€ â€™ <span className="text-text-secondary">General</span> Ã¢â€ â€™ Your apps (Web) Ã¢â€ â€™ copy into the fields below. For the Admin SDK JSON:{" "}
                          <span className="text-text-secondary">Project settings</span> Ã¢â€ â€™ <span className="text-text-secondary">Service accounts</span> Ã¢â€ â€™ <strong className="text-text-primary">Generate new private key</strong> Ã¢â€ â€™ put the whole JSON in server environment variable <code className="text-cyan">FIREBASE_SERVICE_ACCOUNT_JSON</code> (single line or use newline escaping per your host).
                        </>
                      }
                      statusSlot={
                        <div className={`rounded-lg border px-3 py-2 text-xs font-semibold ${isFirebaseConfigured ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-600" : "border-amber-500/35 bg-amber-500/10 text-amber-600"}`}>
                          {isFirebaseConfigured
                            ? "Web config is saved and the server reports Firebase Admin credentials (env)."
                            : settingsForm.firebaseAdminFromEnv
                              ? "Server has Admin JSON in env - finish the web fields above and save."
                              : "Save the web fields below, then set FIREBASE_SERVICE_ACCOUNT_JSON on the server and restart the API."}
                        </div>
                      }
                      saveLabel="Save Firebase"
                      saveButtonId="save-settings-firebase"
                      isSaving={savingSettingsKey === "firebase"}
                      onSave={() =>
                        saveSettingsPartial(
                          "firebase",
                          {
                            firebaseApiKey: settingsForm.firebaseApiKey,
                            firebaseAuthDomain: settingsForm.firebaseAuthDomain,
                            firebaseProjectId: settingsForm.firebaseProjectId,
                            firebaseStorageBucket: settingsForm.firebaseStorageBucket,
                            firebaseMessagingSenderId: settingsForm.firebaseMessagingSenderId,
                            firebaseAppId: settingsForm.firebaseAppId,
                          },
                          "Firebase settings saved.",
                        )
                      }
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input label="API Key - paste here" type="password" value={settingsForm.firebaseApiKey} onChange={(e) => setSettingsForm((p) => ({ ...p, firebaseApiKey: e.target.value }))} id="setting-firebase-api-key" />
                        <Input label="Auth Domain - paste here" value={settingsForm.firebaseAuthDomain} onChange={(e) => setSettingsForm((p) => ({ ...p, firebaseAuthDomain: e.target.value }))} id="setting-firebase-auth-domain" placeholder="your-project.firebaseapp.com" helper="Must be your-project-id.firebaseapp.com from Firebase Ã¢â€ â€™ Project settings Ã¢â€ â€™ Web app (never your Vercel/Render URL). Putting a deploy URL here breaks OAuth: Google sends you to that-host/__/auth/handler and you get 404. Authorized domains is separate - add Render hostname there." />
                        <Input label="Project ID - paste here" value={settingsForm.firebaseProjectId} onChange={(e) => setSettingsForm((p) => ({ ...p, firebaseProjectId: e.target.value }))} id="setting-firebase-project-id" />
                        <Input label="App ID - paste here" type="password" value={settingsForm.firebaseAppId} onChange={(e) => setSettingsForm((p) => ({ ...p, firebaseAppId: e.target.value }))} id="setting-firebase-app-id" />
                        <Input label="Storage bucket - paste here" value={settingsForm.firebaseStorageBucket} onChange={(e) => setSettingsForm((p) => ({ ...p, firebaseStorageBucket: e.target.value }))} id="setting-firebase-storage-bucket" />
                        <Input label="Messaging sender ID - paste here" value={settingsForm.firebaseMessagingSenderId} onChange={(e) => setSettingsForm((p) => ({ ...p, firebaseMessagingSenderId: e.target.value }))} id="setting-firebase-sender-id" />
                      </div>
                      <div className="mt-4 rounded-xl border border-border bg-surface-2/80 px-4 py-3 text-xs text-text-secondary leading-relaxed">
                        <p className="font-medium text-text-primary mb-1">Service account (server only)</p>
                        <p>
                          Set environment variable <code className="text-cyan">FIREBASE_SERVICE_ACCOUNT_JSON</code> on the machine that runs this API (see <code className="text-cyan">server/.env.example</code>). Value is the full JSON object as a string. After changing env, restart the server. Current API process:{" "}
                          <span className={settingsForm.firebaseAdminFromEnv ? "text-emerald-400 font-medium" : "text-amber-300 font-medium"}>
                            {settingsForm.firebaseAdminFromEnv ? "variable is set" : "variable not detected - Google / token login will fail until set"}
                          </span>
                          .
                        </p>
                      </div>
                    </SettingsSectionCard>
                  </div>

                  <div className={isControlSectionVisible("register-page") && activeAuthSettingTab === "font-preview" ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    {isControlSectionVisible("register-page") && activeAuthSettingTab === "font-preview" && (
                      <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading Login &amp; Signup preview...</div>}>
                        <HeaderTypographyStudio
                          mode="auth"
                          settingsForm={settingsForm}
                          setSettingsForm={setSettingsForm}
                          savingSettingsKey={savingSettingsKey}
                          saveSettingsPartial={saveSettingsPartial}
                        />
                      </Suspense>
                    )}
                  </div>

                  {/* Google OAuth Section Hidden 
                  <div className={isControlSectionVisible("register-page") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    <SettingsSectionCard
                      title="Google OAuth (optional)"
                      description="If you use Google sign-in flows that need a separate OAuth client, paste those credentials here. Many setups only need Firebase above."
                      whereToFind={
                        <>
                          Google Cloud Console Ã¢â€ â€™ <span className="text-text-secondary">APIs &amp; Services</span> Ã¢â€ â€™ <span className="text-text-secondary">Credentials</span> Ã¢â€ â€™ OAuth 2.0 Client IDs Ã¢â€ â€™ copy <strong className="text-text-primary">Client ID</strong> and <strong className="text-text-primary">Client secret</strong>.
                        </>
                      }
                      saveLabel="Save Google OAuth"
                      saveButtonId="save-settings-google-oauth"
                      isSaving={savingSettingsKey === "google-oauth"}
                      onSave={() =>
                        saveSettingsPartial(
                          "google-oauth",
                          {
                            googleClientId: settingsForm.googleClientId,
                            googleClientSecret: settingsForm.googleClientSecret,
                          },
                          "Google OAuth credentials saved.",
                        )
                      }
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input label="Client ID - paste here" value={settingsForm.googleClientId} onChange={(e) => setSettingsForm((p) => ({ ...p, googleClientId: e.target.value }))} id="setting-google-client-id" placeholder="....apps.googleusercontent.com" />
                        <Input label="Client secret - paste here" type="password" value={settingsForm.googleClientSecret} onChange={(e) => setSettingsForm((p) => ({ ...p, googleClientSecret: e.target.value }))} id="setting-google-client-secret" placeholder="GOCSPX-..." />
                      </div>
                    </SettingsSectionCard>
                  </div>
                  */}

                  {/* ======================================
              TAB: TRANSACTIONS
              ====================================== */}
          <div className={isControlSectionVisible("transactions") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
            {isControlSectionVisible("transactions") && (
              <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading payments...</div>}>
                <PaymentsPage
                  transactions={transactions}
                  onRefreshTransactions={async () => {
                    try {
                      const { data } = await api.get("/admin/transactions");
                      if (data.success) {
                        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
                      }
                    } catch {
                      /* ignore refresh error */
                    }
                  }}
                />
              </Suspense>
            )}
          </div>
          {false && activeTab === "transactions" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <Card>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="font-semibold text-text-primary">Payment Transactions</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border/50 text-sm text-text-muted">
                        <th className="py-3 px-4 font-medium">Date</th>
                        <th className="py-3 px-4 font-medium">User</th>
                        <th className="py-3 px-4 font-medium">Payment ID</th>
                        <th className="py-3 px-4 font-medium">Amount</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {transactions.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="py-8 text-center text-text-muted">No transactions found.</td>
                        </tr>
                      ) : (
                        transactions.map((tx) => (
                          <tr key={tx._id} className="border-b border-border/30 hover:bg-surface-2 transition-colors">
                            <td className="py-3 px-4 text-text-secondary">
                              {fmtDate(tx.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-text-primary font-medium">
                              {tx.user?.name || 'Unknown'}
                              <div className="text-xs text-text-muted font-normal">{tx.user?.email || ''}</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-text-secondary">
                              {tx.razorpayPaymentId || tx.paymentId || tx.razorpayOrderId || "N/A"}
                            </td>
                            <td className="py-3 px-4 font-medium text-text-primary">
                              ₹{Number(tx.amount || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-3 px-4">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${tx.status === 'success' ? 'bg-emerald-500/10 text-emerald-400' : tx.status === 'failed' ? 'bg-red-500/10 text-red-400' : tx.status === 'cancelled' ? 'bg-slate-500/10 text-slate-300' : 'bg-amber-500/10 text-amber-400'}`}>
                                {String(tx.status || "pending").charAt(0).toUpperCase() + String(tx.status || "pending").slice(1)}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </motion.div>
          )}

          {activeTab === "pages" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading pages...</div>}>
              <StaticPagesManager />
            </Suspense>
          )}

          {activeTab === "blogs" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading blogs...</div>}>
              <BlogAdminPanel />
            </Suspense>
          )}

          {/* ======================================
              TAB 1: ANALYTICS
              ====================================== */}
          <div className={isControlSectionVisible("analytics") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
            {isControlSectionVisible("analytics") && (
              <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading analytics...</div>}>
                <AnalyticsPage bookings={bookings} activeChart={activeChart} setActiveChart={setActiveChart} liveAnalytics={liveAnalytics} onNavigateSection={handleLayoutSelectSection} onNavigateStage={handleAnalyticsStageNavigate} onRefreshStats={refreshDashboardOverview} />
              </Suspense>
            )}
          </div>
          <div className={isControlSectionVisible("visitor-analytics") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
            {isControlSectionVisible("visitor-analytics") && (
              <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading visitor analytics...</div>}>
                <VisitorAnalyticsPage onBackToAnalytics={handleBackToAnalytics} />
              </Suspense>
            )}
          </div>
          <div className={isControlSectionVisible("registered-users") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
            {isControlSectionVisible("registered-users") && (
              <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading registered users...</div>}>
                <RegisteredUsersPage bookings={bookings} showBackToAnalytics={canViewAnalytics} onBackToAnalytics={handleBackToAnalytics} />
              </Suspense>
            )}
          </div>
          <div className={isControlSectionVisible("audit-logs") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
            {isControlSectionVisible("audit-logs") && (
              <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading audit trail...</div>}>
                <AuditLogsPage
                  onNavigateSection={(sectionKey) => handleLayoutSelectSection(sectionKey)}
                  onOpenApplication={(targetAppId) => {
                    handleLayoutSelectSection("applications");
                    setSelectedAppId(targetAppId);
                  }}
                />
              </Suspense>
            )}
          </div>
          {false && activeTab === "analytics" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              {/* Stat cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total Bookings",  value: liveAnalytics.total,           icon: FileText,   color: "text-cyan",        bg: "bg-cyan/10",          suffix: "" },
                  { label: "Total Revenue",   value: `₹${liveAnalytics.revenue}`,   icon: IndianRupee, color: "text-gold",        bg: "bg-gold/10",          suffix: "" },
                  { label: "Pending Review", value: liveAnalytics.pendingReview,          icon: Clock,      color: "text-amber-400",   bg: "bg-amber-500/10",     suffix: "" },
                  { label: "Approval Rate",   value: liveAnalytics.approvalRate,    icon: TrendingUp, color: "text-emerald-400", bg: "bg-emerald-500/10",   suffix: "%" },
                ].map(({ label, value, icon: Icon, color, bg, suffix }, i) => (
                  <motion.div
                    key={label}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                  >
                    <Card className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl ${bg} flex items-center justify-center flex-shrink-0`}>
                        <Icon size={22} className={color} />
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-text-primary">
                          {value}{suffix}
                        </div>
                        <div className="text-xs text-text-muted">{label}</div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {/* Revenue + Bookings chart */}
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <h2 className="font-semibold text-text-primary">Monthly Overview</h2>
                  <div className="flex p-1 bg-surface-2 rounded-xl">
                    {[
                      { id: "revenue",  label: "Revenue" },
                      { id: "bookings", label: "Bookings" },
                    ].map(({ id, label }) => (
                      <button
                        key={id}
                        id={`chart-toggle-${id}`}
                        onClick={() => setActiveChart(id)}
                        className={`relative px-4 py-1.5 text-xs font-medium rounded-lg transition-colors ${activeChart === id ? "text-background" : "text-text-muted hover:text-text-primary"}`}
                      >
                        {activeChart === id && (
                          <motion.div
                            layoutId="chartTogglePill"
                            className="absolute inset-0 bg-cyan rounded-lg"
                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                          />
                        )}
                        <span className="relative z-10">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recharts */}
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    {activeChart === "revenue" ? (
                      <LineChart data={MONTHLY_REVENUE}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                        <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: "#9ca3af", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#0284c7', strokeWidth: 1, strokeDasharray: '4 4' }} />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="#0284c7"
                          strokeWidth={3}
                          dot={{ fill: "#ffffff", stroke: "#0284c7", strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6, fill: "#0284c7", stroke: "#ffffff", strokeWidth: 2 }}
                          isAnimationActive={true}
                          animationDuration={1500}
                          animationEasing="ease-in-out"
                        />
                      </LineChart>
                    ) : (
                      <BarChart data={MONTHLY_REVENUE}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                        <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: "#9ca3af", fontSize: 12 }} axisLine={false} tickLine={false} />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#e5e7eb', opacity: 0.6 }} />
                        <Bar 
                          dataKey="bookings" 
                          name="Bookings" 
                          fill="#0284c7" 
                          radius={[4, 4, 0, 0]} 
                          isAnimationActive={true}
                          animationDuration={1500}
                          animationEasing="ease-in-out"
                        />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Status breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
                {[
                  { label: "Approved",    count: bookings.filter(b=>b.status==="approved").length,  color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
                  { label: "Under Review",count: bookings.filter(b=>{
                      const progress = getApplicationProgress(b, settingsForm);
                      return resolveApplicationStatus(b, progress) === "review";
                    }).length, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
                  { label: "Pending Review", count: bookings.filter(b=>{
                      const progress = getApplicationProgress(b, settingsForm);
                      return resolveApplicationStatus(b, progress) === "doc_pending";
                    }).length, color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
                  { label: "Pending", count: bookings.filter(b=>{
                      const progress = getApplicationProgress(b, settingsForm);
                      const status = resolveApplicationStatus(b, progress);
                      return status === "dash" || status === "pending";
                    }).length, color: "text-zinc-400", bg: "bg-zinc-500/10", border: "border-zinc-500/20" },
                  { label: "Submitted", count: bookings.filter(b=>{
                      const progress = getApplicationProgress(b, settingsForm);
                      return resolveApplicationStatus(b, progress) === "submitted";
                    }).length, color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" },
                  { label: "Rejected",    count: bookings.filter(b=>b.status==="rejected").length,  color: "text-red-400",     bg: "bg-red-500/10",     border: "border-red-500/20" },
                ].map(({ label, count, color, bg, border }) => (
                  <div key={label} className={`${bg} border ${border} rounded-xl p-4 text-center`}>
                    <div className={`text-3xl font-bold ${color}`}>{count}</div>
                    <div className="text-xs text-text-muted mt-1">{label}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* ======================================
              TAB 2: APPLICATIONS TABLE
              ====================================== */}
          <div className={isControlSectionVisible("applications") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>{isControlSectionVisible("applications") && (
            <div className="space-y-4">
              {canViewAnalytics && (
                <div>
                  <button
                    type="button"
                    onClick={handleBackToAnalytics}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#e9edf3] bg-white px-3 py-1.5 text-[12.5px] font-bold text-[#0b1220] hover:bg-[#f8fafc] transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Back to Analytics</span>
                  </button>
                </div>
              )}

              {/* Page Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[22px] font-extrabold tracking-[-0.045em] text-[#0b1220] leading-tight">
                    Applications
                  </h2>
                  <p className="text-[13px] text-[#64748b] mt-0.5">
                    Search, filter and review every visa application.
                  </p>
                </div>
                {!canManageApps && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-[11.5px] font-bold text-[#475569]">
                    <Lock size={12} /> Read-Only Access
                  </span>
                )}
              </div>

              <SectionAuditStrip
                module="applications,refunds"
                title="Recent Application & Refund Changes"
                limit={6}
              />

              <div className="bg-white border border-[#e9edf3] rounded-[14px] p-[18px]">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex flex-wrap items-center gap-2.5 flex-1">
                    {/* Search */}
                    <div className="flex items-center gap-2 bg-white border border-[#e9edf3] rounded-[10px] px-3 py-2 flex-1 min-w-[210px] max-w-[340px] focus-within:border-[#2563eb]">
                      <Search size={14} className="text-[#64748b] flex-shrink-0" />
                      <input
                        type="text"
                        placeholder="Search by name, country, ID..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="bg-transparent text-[13px] text-[#0b1220] placeholder-[#64748b] focus:outline-none w-full"
                        id="admin-search"
                        aria-label="Search applications"
                      />
                    </div>

                    {/* Status filter */}
                    <ThemeSelect
                      id="admin-status-filter"
                      value={statusFilter}
                      onChange={(val) => {
                        setStatusFilter(val);
                        setApplicationStageFilter("all");
                      }}
                      icon={Filter}
                      options={[
                        { value: "all", label: "All Status" },
                        { value: "pending", label: "Pending" },
                        { value: "submitted", label: "Submitted" },
                        { value: "review", label: "Under Review" },
                        { value: "approved", label: "Approved" },
                        { value: "rejected", label: "Rejected" },
                        { value: "cancelled", label: "Cancelled" },
                        { value: "refunded", label: "Refunded" },
                      ]}
                    />

                    {applicationStageFilter !== "all" && (
                      <button
                        type="button"
                        onClick={() => setApplicationStageFilter("all")}
                        className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#cfe0ff] bg-[#eff4ff] px-3 py-2 text-[12px] font-semibold text-[#2563eb] hover:bg-[#dbeafe] transition-colors cursor-pointer"
                        title="Clear stage filter"
                      >
                        <span>
                          Stage:{" "}
                          {applicationStageFilter === "paid"
                            ? "Paid"
                            : applicationStageFilter === "pending_payment"
                            ? "Payment Pending"
                            : applicationStageFilter === "docs_uploaded"
                            ? "Docs Uploaded"
                            : applicationStageFilter === "lifetime_review"
                            ? "Under Review+"
                            : applicationStageFilter === "lifetime_submitted"
                            ? "Submitted+"
                            : applicationStageFilter}
                        </span>
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  {/* Google Sheets Link */}
                  <button
                    type="button"
                    onClick={() => window.open("https://docs.google.com/spreadsheets/d/1DKPLXmYW0_AmKcBkrEDD-0E1ZsH_auGK37CczcjCS08/edit?usp=drivesdk", "_blank")}
                    className="inline-flex items-center gap-2 bg-white hover:bg-[#f8fafc] text-[#0b1220] border border-[#e9edf3] transition-colors rounded-[10px] px-3.5 py-2 text-[12.5px] font-bold cursor-pointer"
                    title="Open Google Sheets"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-emerald-600">
                      <path d="M19.1 2.9H4.9c-1.1 0-2 .9-2 2v14.2c0 1.1.9 2 2 2h14.2c1.1 0 2-.9 2-2V4.9c0-1.1-.9-2-2-2zm-6.2 13h-4v-2h4v2zm0-3h-4v-2h4v2zm0-3h-4V7.9h4v2zm4 6h-3v-2h3v2zm0-3h-3v-2h3v2zm0-3h-3V7.9h3v2z" />
                    </svg>
                    <span>Google Sheets</span>
                  </button>
                </div>

                {/* Table */}
                <div className="overflow-x-auto pb-16">
                  <table className="w-full border-collapse min-w-[980px] text-left">
                    <thead>
                      <tr className="bg-[#f8fafc] border-y border-[#e9edf3]">
                        {["Account ID","Application ID","Applicant","Destination","Travel Dates","Travelers","Fee","Payment","Documents","Details"].map((h) => (
                          <th key={h} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#64748b] whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                      <tr className="border-b border-[#e9edf3] bg-white">
                        {["accountId","id","applicant","destination","travelDate","travelers","fee","payment","documents"].map((col) => (
                          <th key={col} className="px-2 py-2">
                            <input
                              type="text"
                              placeholder="Filter..."
                              className="w-full min-w-[80px] bg-white border border-[#e9edf3] rounded-[8px] px-2.5 py-1.5 text-[12px] font-normal text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:border-[#2563eb]"
                              value={columnFilters[col] || ""}
                              onChange={(e) => setColumnFilters({...columnFilters, [col]: e.target.value})}
                              disabled={col === "documents"}
                            />
                          </th>
                        ))}
                        <th className="px-2 py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e9edf3]">
                      {visibleBookings.map((b) => {
                        const progress = getApplicationProgress(b, settingsForm);
                        const transactionId =
                          b.transactionId && b.transactionId !== "pending" ? b.transactionId : "";
                        const payBadge =
                          b.paymentStatus === "completed"
                            ? { text: "Paid", cls: "bg-[#dbeafe] text-[#1d4ed8]" }
                            : b.paymentStatus === "refunded"
                            ? { text: "Refunded", cls: "bg-[#f3e8ff] text-[#7e22ce]" }
                            : b.paymentStatus === "partial_refund"
                            ? { text: "Partial refund", cls: "bg-[#f3e8ff] text-[#7e22ce]" }
                            : b.paymentStatus === "refund_pending"
                            ? { text: "Refund pending", cls: "bg-[#fef3c7] text-[#b45309]" }
                            : b.paymentStatus === "failed"
                            ? { text: "Failed", cls: "bg-[#fee2e2] text-[#b91c1c]" }
                            : b.paymentStatus === "cancelled"
                            ? { text: "Cancelled", cls: "bg-[#f1f5f9] text-[#475569]" }
                            : { text: "Pending payment", cls: "bg-[#fef3c7] text-[#b45309]" };

                        const isNewAppRow = isAppNewlyCreated(
                          currentAdminUser?.email,
                          b,
                          unseenAppsFeedState?.appsSessionCutoff
                        );
                        const peerAppUpdate = findUnreadPeerAppUpdate(
                          currentAdminUser?.email,
                          b,
                          unseenAppsFeedState?.recentAppUpdates
                        );
                        const hasRowAttention = Boolean(isNewAppRow || peerAppUpdate);

                        return (
                          <Fragment key={b._id || b.id}>
                            <tr
                              onClick={(e) => toggleRow(b._id || b.id, e)}
                              className={`transition-colors cursor-pointer ${
                                peerAppUpdate
                                  ? "bg-rose-50/45 hover:bg-rose-50/75"
                                  : isNewAppRow
                                  ? "bg-red-50/25 hover:bg-[#f8fafc]"
                                  : "hover:bg-[#f8fafc]"
                              }`}
                            >
                              <td className="px-3 py-3 font-mono text-[12px] text-[#64748b] whitespace-nowrap">
                                {b.user?.accountId || "-"}
                              </td>
                              <td className="px-3 py-3 font-mono text-[12px] text-[#0b1220] font-semibold whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {hasRowAttention && (
                                    <span
                                      className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0"
                                      title={peerAppUpdate ? "Updated by another admin" : "New application"}
                                    />
                                  )}
                                  <span>{b.applicationId || b._id || b.id}</span>
                                  {isNewAppRow && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold bg-red-500 text-white font-sans">
                                      NEW
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-2.5">
                                  <ProfileAvatar
                                    src={b.user?.profileImage}
                                    name={b.firstName ? `${b.firstName} ${b.lastName}` : (b.userName || "Unknown")}
                                    subtitle={b.email || b.userEmail || ""}
                                    sizeClass="w-8 h-8"
                                    textClass="text-[11px]"
                                  />
                                  <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-[13px] font-semibold text-[#0b1220]">
                                        {b.firstName ? `${b.firstName} ${b.lastName}` : (b.userName || 'Unknown')}
                                      </p>
                                      {peerAppUpdate && (
                                        <span
                                          className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700"
                                          title={peerAppUpdate.summary || "Updated by team"}
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                          Updated by {peerAppUpdate.actorName || peerAppUpdate.actorEmail}
                                        </span>
                                      )}
                                      {b.user?.isDeleted && (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca]">
                                          Deleted Account
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[12px] text-[#64748b]">{b.email || b.userEmail || b.user?.deletedEmail}</p>
                                    {(b.user?.phone || b.user?.deletedPhone) && (
                                      <p className="text-[11.5px] text-[#64748b] mt-0.5">
                                        {(() => {
                                          const rawP = b.user?.phone || b.user?.deletedPhone;
                                          return String(rawP).replace(/\D/g, "").length === 10
                                            ? `+91 ${String(rawP).replace(/\D/g, "").slice(0, 5)} ${String(rawP).replace(/\D/g, "").slice(5)}`
                                            : rawP;
                                        })()}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span className="text-[13px] font-semibold text-[#0b1220]">{b.countryName}</span>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="space-y-0.5">
                                  <p className="text-[12.5px] font-medium text-[#0b1220]">{fmtDate(b.travelDate)}</p>
                                  {b.returnDate && (
                                    <p className="text-[11.5px] text-[#64748b]">Ret: {fmtDate(b.returnDate)}</p>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-full bg-[#eff4ff] text-[#2563eb] text-[12px] font-bold">
                                  {progress.travellerCount}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-[13px] font-bold text-[#0b1220] whitespace-nowrap">
                                ₹{Number(b.fee || 0).toLocaleString("en-IN")}
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="space-y-1">
                                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${payBadge.cls}`}>
                                    {payBadge.text}
                                  </span>
                                  <p className="font-mono text-[11px] text-[#64748b] max-w-[140px] truncate" title={b.transactionId || ""}>
                                    {transactionId || "No transaction yet"}
                                  </p>
                                </div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${progress.allDocumentsUploaded ? "bg-[#dbeafe] text-[#1d4ed8]" : "bg-[#fef3c7] text-[#b45309]"}`}>
                                  {progress.allDocumentsUploaded ? "Complete" : `${progress.totalMissingDocuments} missing`}
                                </span>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    markAppUpdateRead(currentAdminUser?.email, b);
                                    setSelectedAppId(b.id || b._id);
                                  }}
                                  className="relative px-3 py-1.5 bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] text-[12px] font-bold rounded-[10px] transition-colors whitespace-nowrap cursor-pointer"
                                  title={peerAppUpdate ? `Updated: ${peerAppUpdate.summary}` : "View Application Details"}
                                >
                                  View Details
                                  {hasRowAttention && (
                                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white animate-pulse" />
                                  )}
                                </button>
                              </td>
                            </tr>
                            <AnimatePresence>
                              {expandedRows[b._id || b.id] && (
                                <motion.tr
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  className="bg-[#f8fafc] border-b border-[#e9edf3]"
                                >
                                  <td colSpan="10" className="p-0">
                                    <motion.div
                                      initial={{ height: 0, overflow: "hidden" }}
                                      animate={{ height: "auto", overflow: "visible" }}
                                      exit={{ height: 0, overflow: "hidden" }}
                                      transition={{ duration: 0.2, ease: "easeInOut" }}
                                    >
                                      <div className="px-6 py-4 space-y-2.5">
                                        {!isBookingPaymentCompleted(b) && (
                                          <p className="text-center text-[11.5px] font-medium text-[#b45309]">
                                            Payment pending — Analytics stages (Submitted, Under Review, Approved) include paid applications only.
                                          </p>
                                        )}
                                        <div className="flex flex-wrap justify-center gap-3">
                                          {Array.from({ length: getEffectiveTravellerCount(b) }).map((_, i) => {
                                            const travelerNo = i + 1;
                                            const doc = Array.isArray(b.travellerDocuments) ? b.travellerDocuments.find(d => Number(d.travelerNo) === travelerNo) : null;
                                            const status = doc?.status || 'pending';
                                            let nameObj = "";
                                            if (Array.isArray(b.travelerNames) && b.travelerNames[i]) nameObj = b.travelerNames[i];
                                            else if (Array.isArray(b.travelerSelections) && b.travelerSelections[i]?.travelerSnapshot) {
                                              nameObj = `${b.travelerSelections[i].travelerSnapshot.firstName || ""} ${b.travelerSelections[i].travelerSnapshot.lastName || ""}`.trim();
                                            } else if (Array.isArray(b.travelers) && b.travelers[i]) {
                                              nameObj = `${b.travelers[i].firstName || ""} ${b.travelers[i].lastName || ""}`.trim();
                                            }
                                            const finalName = doc?.travelerName || nameObj || `Traveler ${travelerNo}`;
                                            return (
                                              <div key={travelerNo} className="bg-white border border-[#e9edf3] p-3 rounded-[12px] min-w-[210px]">
                                                <div className="flex justify-between items-center gap-3">
                                                  <p className="text-[13px] font-semibold text-[#0b1220]">{finalName}</p>
                                                  {canManageApps ? (
                                                    <StatusDropdown
                                                      currentStatus={status}
                                                      onChange={(newStatus) => handleUpdateTravelerStatus(b.applicationId || b._id, travelerNo, newStatus)}
                                                    />
                                                  ) : (
                                                    <StatusBadge status={status} />
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </motion.div>
                                  </td>
                                </motion.tr>
                              )}
                            </AnimatePresence>
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>

                  {filteredBookings.length === 0 && (
                    <div className="text-center py-10 text-[#64748b] text-[13px]">
                      <AlertCircle size={28} className="mx-auto mb-2 opacity-50" />
                      <p>No applications match your search. Clear the search or filter.</p>
                    </div>
                  )}

                  {visibleBookings.length < filteredBookings.length && (
                    <div ref={appsLoadMoreRef} className="py-3 text-center text-[12px] text-[#64748b]">
                      Scroll down to load more applications...
                    </div>
                  )}
                </div>

                {/* Footer count */}
                <div className="flex items-center justify-between pt-3 border-t border-[#e9edf3]">
                  <p className="text-[12px] text-[#64748b]">
                    {visibleBookings.length < filteredBookings.length
                      ? `Loaded ${visibleBookings.length} of ${filteredBookings.length} applications — scroll for more`
                      : `All ${filteredBookings.length} applications`}
                  </p>
                </div>
              </div>

              {/* Drawer for Application Details */}
              <Suspense fallback={null}>
                <ApplicationDetailsDrawer
                  appId={selectedAppId}
                  applications={filteredBookings}
                  onSelectApp={(nextId) => setSelectedAppId(nextId)}
                  onClose={() => setSelectedAppId(null)}
                />
              </Suspense>
            </div>
          )}</div>

<Card className={isControlSectionVisible("site-logo") ? "" : "hidden"}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6 pb-5 border-b border-border">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-surface-3 text-cyan border border-[#cfe0ff] grid place-items-center shrink-0">
                          <ImageIcon size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-text-primary">
                              Navbar Logo &amp; Position
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-3 text-cyan border border-[#cfe0ff]">
                              {String(settingsForm.navbarLogo || "").trim() ? "Custom Navbar Logo" : "Shared / Default"}
                            </span>
                          </div>
                          <p className="text-xs text-text-muted mt-1 max-w-2xl leading-relaxed">
                            Upload a separate logo for the website Navbar &amp; Header and adjust its height and left/right position. Footer has its own separate logo control under Footer Settings.
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
                              Formats: <strong className="text-text-primary">WEBP, PNG, JPG</strong>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
                              Output: <strong className="text-text-primary">Auto-WEBP Under 50 KB</strong>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
                              Recommended: <strong className="text-text-primary">480×160 or 600×180 px</strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                      {/* Upload & Save Controls */}
                      <div className="rounded-2xl border border-border bg-surface-2 p-5 flex flex-col justify-between gap-4">
                        <label
                          htmlFor="site-logo-file-input"
                          className="group flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed border-border hover:border-cyan bg-background px-5 py-7 transition-colors cursor-pointer"
                        >
                          <div className="w-11 h-11 rounded-xl bg-surface-3 text-cyan grid place-items-center mb-3 group-hover:scale-105 transition-transform">
                            <UploadCloud size={20} />
                          </div>
                          <span className="text-sm font-bold text-text-primary">
                            Click to choose a logo file (PNG, JPG, WEBP)
                          </span>
                          <span className="text-xs text-text-muted mt-1">
                            Automatically converted &amp; compressed to crisp WEBP under 50 KB
                          </span>
                          <input
                            id="site-logo-file-input"
                            type="file"
                            accept="image/webp,image/png,image/jpeg,image/svg+xml,.webp,.png,.jpg,.jpeg,.svg"
                            onChange={async (e) => {
                              const inputEl = e.target;
                              const file = inputEl.files?.[0];
                              await handleSiteLogoFileChange(file, "navbarLogo");
                              inputEl.value = "";
                            }}
                            className="sr-only"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-background p-3.5">
                          <div>
                            <div className="flex items-center justify-between text-xs font-semibold text-text-primary mb-1">
                              <span>Navbar Logo Height</span>
                              <span className="text-cyan">{settingsForm.navbarLogoHeight ?? 48}px</span>
                            </div>
                            <input
                              type="range"
                              min={24}
                              max={96}
                              value={settingsForm.navbarLogoHeight ?? 48}
                              onChange={(e) =>
                                setSettingsForm((prev) => ({
                                  ...prev,
                                  navbarLogoHeight: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-cyan cursor-pointer"
                            />
                          </div>
                          <div>
                            <div className="flex items-center justify-between text-xs font-semibold text-text-primary mb-1">
                              <span>Move Left / Right</span>
                              <div className="flex items-center gap-2">
                                <span className="text-cyan">{settingsForm.navbarLogoOffsetX ?? 0}px</span>
                                {(settingsForm.navbarLogoOffsetX ?? 0) !== 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSettingsForm((prev) => ({ ...prev, navbarLogoOffsetX: 0 }))
                                    }
                                    className="text-[11px] font-semibold text-text-muted hover:text-text-primary underline cursor-pointer"
                                  >
                                    Center
                                  </button>
                                )}
                              </div>
                            </div>
                            <input
                              type="range"
                              min={-120}
                              max={120}
                              value={settingsForm.navbarLogoOffsetX ?? 0}
                              onChange={(e) =>
                                setSettingsForm((prev) => ({
                                  ...prev,
                                  navbarLogoOffsetX: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-cyan cursor-pointer"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<Trash2 size={14} />}
                            disabled={!String(settingsForm.navbarLogo || "").trim()}
                            onClick={() => {
                              setSiteLogoMeta(null);
                              setSettingsForm((prev) => ({ ...prev, navbarLogo: "" }));
                            }}
                          >
                            Reset Navbar Logo
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Save size={15} />}
                            loading={savingSettingsKey === "site-logo"}
                            onClick={() =>
                              saveSettingsPartial(
                                "site-logo",
                                {
                                  navbarLogo: settingsForm.navbarLogo ?? "",
                                  navbarLogoHeight: settingsForm.navbarLogoHeight ?? 48,
                                  navbarLogoOffsetX: settingsForm.navbarLogoOffsetX ?? 0,
                                },
                                "Navbar logo updated successfully."
                              )
                            }
                          >
                            Save Navbar Logo
                          </Button>
                        </div>
                      </div>

                      {/* Live Logo Preview Card */}
                      <div className="rounded-2xl border border-border bg-surface-2 p-4 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                            Live Header Preview
                          </span>
                          <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setLogoPreviewDark(false)}
                              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                                !logoPreviewDark ? "bg-cyan text-white" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Light
                            </button>
                            <button
                              type="button"
                              onClick={() => setLogoPreviewDark(true)}
                              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                                logoPreviewDark ? "bg-cyan text-white" : "text-text-muted hover:text-text-primary"
                              }`}
                            >
                              Dark
                            </button>
                          </div>
                        </div>

                        <div
                          data-tone-preserve="true"
                          style={{ backgroundColor: logoPreviewDark ? "#18191c" : "#ffffff" }}
                          className="min-h-[140px] rounded-xl border border-border px-5 py-6 flex items-center justify-center overflow-hidden transition-colors"
                        >
                          <img
                            src={settingsForm.navbarLogo || settingsForm.footerLogo || "/images/visa-voyage-logo.webp"}
                            alt="Navbar logo preview"
                            style={{
                              height: `${settingsForm.navbarLogoHeight ?? 48}px`,
                              transform: settingsForm.navbarLogoOffsetX
                                ? `translateX(${settingsForm.navbarLogoOffsetX}px)`
                                : undefined,
                            }}
                            className="block w-auto max-w-[240px] object-contain transition-transform"
                          />
                        </div>

                        <p className="text-[11px] text-text-muted text-center">
                          {siteLogoMeta?.width
                            ? siteLogoMeta.compressed
                              ? `Compressed: ${siteLogoMeta.width}×${siteLogoMeta.height} px · ${siteLogoMeta.sizeKb} KB (from ${siteLogoMeta.originalSizeKb} KB)`
                              : `Selected: ${siteLogoMeta.width}×${siteLogoMeta.height} px · ${siteLogoMeta.sizeKb} KB (rendered at navbar height)`
                            : "Toggle Light/Dark preview to check contrast at actual navbar size."}
                        </p>
                      </div>
                    </div>
                  </Card>

                  <div className={isControlSectionVisible("navbar-font-size") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                    {isControlSectionVisible("navbar-font-size") && (
                      <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading navbar font settings...</div>}>
                        <HeaderTypographyStudio
                          mode="navbar"
                          settingsForm={settingsForm}
                          setSettingsForm={setSettingsForm}
                          savingSettingsKey={savingSettingsKey}
                          saveSettingsPartial={saveSettingsPartial}
                        />
                      </Suspense>
                    )}
                  </div>

              <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading upload & razorpay controls...</div>}>
                <BodyUploadAndRazorpaySections
                  isControlSectionVisible={isControlSectionVisible}
                  settingsForm={settingsForm}
                  setSettingsForm={setSettingsForm}
                  saveSettingsPartial={saveSettingsPartial}
                  savingSettingsKey={savingSettingsKey}
                  handleInstantSettingToggle={handleInstantSettingToggle}
                  instantToggleBusyKey={instantToggleBusyKey}
                  isRazorpayConfigured={isRazorpayConfigured}
                  isUnsplashConfigured={isUnsplashConfigured}
                  runUnsplashImageFetch={runUnsplashImageFetch}
                  unsplashFetchRunning={unsplashFetchRunning}
                  unsplashFetchProgress={unsplashFetchProgress}
                  DEFAULT_START_APPLICATION_PAGE_COPY={DEFAULT_START_APPLICATION_PAGE_COPY}
                  FeeUpdateManager={FeeUpdateManager}
                  showToast={showToast}
                  fetchCountries={fetchCountries}
                />
              </Suspense>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start min-w-0">
              <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading hero controls...</div>}>
                <BodyHeroLandingSections
                  isControlSectionVisible={isControlSectionVisible}
                  settingsForm={settingsForm}
                  setSettingsForm={setSettingsForm}
                  saveSettingsPartial={saveSettingsPartial}
                  savingSettingsKey={savingSettingsKey}
                  HighlightIconSelect={HighlightIconSelect}
                  LANDING_HERO_HIGHLIGHTS_DEFAULT={LANDING_HERO_HIGHLIGHTS_DEFAULT}
                  LANDING_HIGHLIGHT_ICONS={LANDING_HIGHLIGHT_ICONS}
                  AVAILABLE_ICONS={AVAILABLE_ICONS}
                />
              </Suspense>

              {/* =========================================================
                  START APPLICATION PAGE TABS
                  ========================================================= */}

              {/* 1. CALENDAR MANAGER */}
              <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading application sections...</div>}>
                <StartApplicationAndPaymentSections
                  isControlSectionVisible={isControlSectionVisible}
                  settingsForm={settingsForm}
                  setSettingsForm={setSettingsForm}
                  saveSettingsPartial={saveSettingsPartial}
                  savingSettingsKey={savingSettingsKey}
                  handleInstantSettingToggle={handleInstantSettingToggle}
                  instantToggleBusyKey={instantToggleBusyKey}
                  newCouponDraft={newCouponDraft}
                  setNewCouponDraft={setNewCouponDraft}
                  calendarPreviewMode={calendarPreviewMode}
                  setCalendarPreviewMode={setCalendarPreviewMode}
                  travelerFormPreviewTab={travelerFormPreviewTab}
                  setTravelerFormPreviewTab={setTravelerFormPreviewTab}
                  setActiveControlGroupKey={setActiveControlGroupKey}
                  setExpandedControlTabKeys={setExpandedControlTabKeys}
                  setActiveControlNavKey={setActiveControlNavKey}
                  selectControlSection={selectControlSection}
                  DEFAULT_START_APPLICATION_PAGE_COPY={DEFAULT_START_APPLICATION_PAGE_COPY}
                />
              </Suspense>

              <div className={isControlSectionVisible("testimonials") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card>
                  <div className="flex flex-col items-center justify-center text-center py-14 px-6">
                    <div className="w-12 h-12 rounded-2xl border border-border bg-surface-2 text-cyan grid place-items-center mb-4">
                      <MessageSquare size={22} />
                    </div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border border-cyan/30 bg-cyan/10 text-cyan mb-3">
                      Coming Soon
                    </span>
                    <h2 className="text-lg font-semibold text-text-primary">Testimonials</h2>
                    <p className="text-sm text-text-muted max-w-md mt-1.5">
                      Customer reviews and video testimonials management will be available here in a future update.
                    </p>
                  </div>
                </Card>
              </div>

              <HeaderTypographySectionWrappers
                isControlSectionVisible={isControlSectionVisible}
                activeNotifSectionTab={activeNotifSectionTab}
                setActiveNotifSectionTab={setActiveNotifSectionTab}
                activeBlogSectionTab={activeBlogSectionTab}
                setActiveBlogSectionTab={setActiveBlogSectionTab}
                activeProfileSectionTab={activeProfileSectionTab}
                setActiveProfileSectionTab={setActiveProfileSectionTab}
                activeDashboardSectionTab={activeDashboardSectionTab}
                setActiveDashboardSectionTab={setActiveDashboardSectionTab}
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
                showToast={showToast}
              />

              <Suspense fallback={null}>
                <LegacyPricingFeeSections
                  isControlSectionVisible={isControlSectionVisible}
                  globalDefaults={globalDefaults}
                  setGlobalDefaults={setGlobalDefaults}
                  serviceFeeHasUnsavedChanges={serviceFeeHasUnsavedChanges}
                  singleServiceFeeDraft={singleServiceFeeDraft}
                  setSingleServiceFeeDraft={setSingleServiceFeeDraft}
                  serviceFeeOverridesLoading={serviceFeeOverridesLoading}
                  serviceFeeCountryOverrides={serviceFeeCountryOverrides}
                  saveSingleServiceFeeOverride={saveSingleServiceFeeOverride}
                  removeSingleServiceFeeOverride={removeSingleServiceFeeOverride}
                  serviceFeeOverrideBusyId={serviceFeeOverrideBusyId}
                  serviceFeeSaveAllDraft={serviceFeeSaveAllDraft}
                  setServiceFeeSaveAllDraft={setServiceFeeSaveAllDraft}
                  savingControlKey={savingControlKey}
                  openFeeSaveModal={openFeeSaveModal}
                  governmentFeeHasUnsavedChanges={governmentFeeHasUnsavedChanges}
                  singleGovernmentFeeDraft={singleGovernmentFeeDraft}
                  setSingleGovernmentFeeDraft={setSingleGovernmentFeeDraft}
                  governmentFeeOverridesLoading={governmentFeeOverridesLoading}
                  governmentFeeCountryOverrides={governmentFeeCountryOverrides}
                  saveSingleGovernmentFeeOverride={saveSingleGovernmentFeeOverride}
                  removeSingleGovernmentFeeOverride={removeSingleGovernmentFeeOverride}
                  governmentFeeOverrideBusyId={governmentFeeOverrideBusyId}
                  governmentFeeSaveAllDraft={governmentFeeSaveAllDraft}
                  setGovernmentFeeSaveAllDraft={setGovernmentFeeSaveAllDraft}
                  allCountryOptions={allCountryOptions}
                  formatPriceINR={formatPriceINR}
                  globalDefaultStats={globalDefaultStats}
                />
              </Suspense>

              </div>
              {/* ==========================================================
                  Universal Required Documents control - admin picks the
                  catalog rows that apply to every country, can add custom
                  document types, and toggles the whole section on/off for
                  the public client.
                  ========================================================== */}
              <Suspense fallback={null}>
                <LegacyGlobalDocsSections
                  isControlSectionVisible={isControlSectionVisible}
                  getControlCardExpansionProps={getControlCardExpansionProps}
                  ExpandableAdminControlCard={ExpandableAdminControlCard}
                  DisplayToggle={DisplayToggle}
                  displayToggles={displayToggles}
                  togglingDisplayKey={togglingDisplayKey}
                  runToggleDisplay={runToggleDisplay}
                  savingControlKey={savingControlKey}
                  runUpdateDocumentSectionCopy={runUpdateDocumentSectionCopy}
                  globalDefaults={globalDefaults}
                  setGlobalDefaults={setGlobalDefaults}
                  globalDefaultStats={globalDefaultStats}
                  withCountryVisibilityMeta={withCountryVisibilityMeta}
                  activeCountryOptions={activeCountryOptions}
                  activeCountryIds={activeCountryIds}
                  runUpdateGlobalRequiredDocuments={runUpdateGlobalRequiredDocuments}
                  runUpdateGlobalOptionalDocuments={runUpdateGlobalOptionalDocuments}
                  documentCatalog={documentCatalog}
                  setDocumentCatalog={setDocumentCatalog}
                  selectedCatalogDocs={selectedCatalogDocs}
                  setSelectedCatalogDocs={setSelectedCatalogDocs}
                  editingCatalogDocKey={editingCatalogDocKey}
                  setEditingCatalogDocKey={setEditingCatalogDocKey}
                  runSaveDocumentCatalogEntry={runSaveDocumentCatalogEntry}
                  savingDocumentMetaKey={savingDocumentMetaKey}
                  runUpdateCatalogVisibility={runUpdateCatalogVisibility}
                  runRemoveCustomDocument={runRemoveCustomDocument}
                  savingCustomDoc={savingCustomDoc}
                  newCustomDocLabel={newCustomDocLabel}
                  setNewCustomDocLabel={setNewCustomDocLabel}
                  newCustomDocIcon={newCustomDocIcon}
                  setNewCustomDocIcon={setNewCustomDocIcon}
                  newCustomDocDescription={newCustomDocDescription}
                  setNewCustomDocDescription={setNewCustomDocDescription}
                  openIconPicker={openIconPicker}
                  IconPickerPreviewButton={IconPickerPreviewButton}
                  runAddCustomDocument={runAddCustomDocument}
                  requiredDocsDraft={requiredDocsDraft}
                  setRequiredDocsDraft={setRequiredDocsDraft}
                  optionalDocsDraft={optionalDocsDraft}
                  setOptionalDocsDraft={setOptionalDocsDraft}
                  editingDocKey={editingDocKey}
                  setEditingDocKey={setEditingDocKey}
                  getDocumentIcon={getDocumentIcon}
                  REMIX_ICON_SUGGESTIONS={REMIX_ICON_SUGGESTIONS}
                />
              </Suspense>

              <div className={isControlSectionVisible("static-pages") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("static-pages") && (
                  <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading pages...</div>}>
                    <StaticPagesManager />
                  </Suspense>
                )}
              </div>

              <div className={isControlSectionVisible("footer-font-size") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("footer-font-size") && (
                  <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading footer font settings...</div>}>
                    <HeaderTypographyStudio
                      mode="footer"
                      settingsForm={settingsForm}
                      setSettingsForm={setSettingsForm}
                      savingSettingsKey={savingSettingsKey}
                      saveSettingsPartial={saveSettingsPartial}
                    />
                  </Suspense>
                )}
              </div>

              <Suspense fallback={null}>
                <FooterAdminSections
                isControlSectionVisible={isControlSectionVisible}
                onSelectSection={handleLayoutSelectSection}
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
                DisplayToggle={DisplayToggle}
                handleSiteLogoFileChange={handleSiteLogoFileChange}
                footerLogoMeta={footerLogoMeta}
                setFooterLogoMeta={setFooterLogoMeta}
                footerSocialIcons={footerSocialIcons}
                footerSocialIconsLoading={footerSocialIconsLoading}
                openCreateFooterSocialIconModal={openCreateFooterSocialIconModal}
                openEditFooterSocialIconModal={openEditFooterSocialIconModal}
                handleFooterSocialIconStatusToggle={handleFooterSocialIconStatusToggle}
                deleteFooterSocialIconItem={deleteFooterSocialIconItem}
                footerSocialIconActionId={footerSocialIconActionId}
                iconTypeOptions={FOOTER_SOCIAL_ICON_TYPE_OPTIONS}
                iconTypeLabels={FOOTER_SOCIAL_ICON_TYPE_LABELS}
                iconComponents={FOOTER_SOCIAL_ICON_COMPONENTS}
                normalizeIconType={normalizeFooterSocialIconType}
                normalizeEmailValue={normalizeFooterEmailValue}
                getIconTypeHelper={getFooterSocialIconTypeHelper}
                footerSocialIconModalOpen={footerSocialIconModalOpen}
                closeFooterSocialIconModal={closeFooterSocialIconModal}
                footerSocialIconEditingId={footerSocialIconEditingId}
                footerSocialIconForm={footerSocialIconForm}
                setFooterSocialIconForm={setFooterSocialIconForm}
                footerSocialIconErrors={footerSocialIconErrors}
                setFooterSocialIconErrors={setFooterSocialIconErrors}
                savingFooterSocialIcon={savingFooterSocialIcon}
                  submitFooterSocialIcon={submitFooterSocialIcon}
                />
              </Suspense>

              <div className={(isControlSectionVisible("admin-access") || isControlSectionVisible("password-update")) ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {(isControlSectionVisible("admin-access") || isControlSectionVisible("password-update")) && (
                  <Card>
                    <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading...</div>}>
                      <AuthorizedAdminsManager showToast={showToast} />
                    </Suspense>
                  </Card>
                )}
              </div>

              <div className={isControlSectionVisible("seo-manager") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("seo-manager") && (
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading SEO manager...</div>}>
                    <SeoManagerPanel
                      settings={settingsForm}
                      setSettings={setSettingsForm}
                      saveSettingsPartial={saveSettingsPartial}
                      savingSettingsKey={savingSettingsKey}
                      showToast={showToast}
                    />
                  </Suspense>
                )}
              </div>

              <div className={isControlSectionVisible("database-backup") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("database-backup") && (
                  <Card>
                    <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading backup manager...</div>}>
                      <DatabaseBackupManager showToast={showToast} />
                    </Suspense>
                  </Card>
                )}
              </div>

              <div className={isControlSectionVisible("maintenance-mode") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("maintenance-mode") && (
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading...</div>}>
                    <SiteMaintenanceSettings
                      displayToggles={displayToggles}
                      togglingDisplayKey={togglingDisplayKey}
                      runToggleDisplay={runToggleDisplay}
                      DisplayToggle={DisplayToggle}
                    />
                  </Suspense>
                )}
              </div>

              <div className={isControlSectionVisible("admin-theme-settings") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("admin-theme-settings") && (
                  <Card>
                    <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading...</div>}>
                      <AdminThemePanel showToast={showToast} />
                    </Suspense>
                  </Card>
                )}
              </div>

              <div className={isControlSectionVisible("theme-settings") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("theme-settings") && (
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading...</div>}>
                    <WebsiteThemeSettings
                      settingsForm={settingsForm}
                      setSettingsForm={setSettingsForm}
                      newThemePresetName={newThemePresetName}
                      setNewThemePresetName={setNewThemePresetName}
                      savingSettingsKey={savingSettingsKey}
                      saveSettingsPartial={saveSettingsPartial}
                    />
                  </Suspense>
                )}
              </div>

              <div className={isControlSectionVisible("customer-support") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                {isControlSectionVisible("customer-support") && (
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading...</div>}>
                    <CustomerSupportWidgetSettings
                      settingsForm={settingsForm}
                      setSettingsForm={setSettingsForm}
                      savingSettingsKey={savingSettingsKey}
                      saveSettingsPartial={saveSettingsPartial}
                      DisplayToggle={DisplayToggle}
                    />
                  </Suspense>
                )}
              </div>

            <div className={isControlSectionVisible("chat-support") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch flex overflow-hidden" : "hidden"}>
                {isControlSectionVisible("chat-support") && (
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading chat support...</div>}>
                    <SupportChatWorkspace />
                  </Suspense>
                )}
              </div>

              <Suspense fallback={null}>
                <VisaInformationPageSections
                isControlSectionVisible={isControlSectionVisible}
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                displayToggles={displayToggles}
                togglingDisplayKey={togglingDisplayKey}
                runToggleDisplay={runToggleDisplay}
                savingSettingsKey={savingSettingsKey}
                saveDestinationContentSection={saveDestinationContentSection}
                saveSettingsPartial={saveSettingsPartial}
                buildDestinationWhyBookNowPayload={buildDestinationWhyBookNowPayload}
                buildDestinationIncludedPayload={buildDestinationIncludedPayload}
                buildDestinationFaqsPayload={buildDestinationFaqsPayload}
                buildDestinationHowItWorksPayload={buildDestinationHowItWorksPayload}
                withCountryVisibilityMeta={withCountryVisibilityMeta}
                activeCountryOptions={activeCountryOptions}
                activeCountryIds={activeCountryIds}
                openIconPicker={openIconPicker}
                onEditCountryDocuments={() => handleLayoutSelectSection("visa-details-table")}
                DisplayToggle={DisplayToggle}
                  IconPickerPreviewButton={IconPickerPreviewButton}
                />
              </Suspense>

              <div className={isControlSectionVisible("visa-details-table") ? "" : "hidden"}>
                {isControlSectionVisible("visa-details-table") && (
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading visa details...</div>}>
                    <VisaDetailsTable />
                  </Suspense>
                )}
              </div>

              <BodyTypographySectionWrapper
                isControlSectionVisible={isControlSectionVisible}
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
              />
            </motion.div>
          )}

      {/* ======================================
          COUNTRIES WITH BANNER (UNSPLASH / UPLOADS)
          ====================================== */}
      <Modal
        isOpen={fetchedCountriesModalOpen}
        onClose={closeFetchedCountriesModal}
        title="Countries with banner images"
        size="full"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-text-muted">
              {countriesWithBanner.length} with a saved image URL ? {filteredFetchedCountries.length} shown
              {fetchedCountriesSearch.trim() ? " (filtered)" : ""}
            </p>
            <Button variant="primary" size="sm" onClick={closeFetchedCountriesModal} id="btn-fetched-countries-close">
              Close
            </Button>
          </div>
        }
      >
        <div className="mx-auto max-w-6xl space-y-4">
          <p className="text-sm text-text-muted leading-relaxed">
            Rows come from MongoDB <span className="text-text-primary font-medium">Country.imageUrl</span>. "Unsplash" means the URL points at images.unsplash.com; uploads use <span className="font-mono text-xs">/uploads/...</span>.
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={16} aria-hidden />
            <input
              type="search"
              value={fetchedCountriesSearch}
              onChange={(e) => setFetchedCountriesSearch(e.target.value)}
              placeholder="Filter by country name or slug..."
              className="w-full rounded-xl border border-border bg-surface-2 pl-10 pr-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              id="fetched-countries-search"
            />
          </div>
          {filteredFetchedCountries.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface-2/60 px-4 py-8 text-center text-sm text-text-muted">
              {countriesWithBanner.length === 0
                ? "No countries have a banner URL yet. Run 'Fetch images' above or upload images from Country Manager."
                : "No countries match your search."}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-surface-2 sticky top-0 z-[1] border-b border-border">
                  <tr className="text-text-muted text-xs uppercase tracking-wide">
                    <th className="px-3 py-3 w-28">Preview</th>
                    <th className="px-3 py-3">Country</th>
                    <th className="px-3 py-3">Slug</th>
                    <th className="px-3 py-3">Continent</th>
                    <th className="px-3 py-3">Source</th>
                    <th className="px-3 py-3">Updated</th>
                    <th className="px-3 py-3 w-24">Image</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredFetchedCountries.map((c) => {
                    const src = resolveCountryBannerSrc(c.imageUrl);
                    const source = bannerSourceLabel(c.imageUrl);
                    return (
                      <tr key={c._id || c.slug} className="hover:bg-surface-2/40 align-top">
                        <td className="px-3 py-2">
                          <div className="relative h-14 w-24 overflow-hidden rounded-lg border border-border bg-surface-3">
                            <img
                              src={src}
                              alt=""
                              className="h-full w-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.style.opacity = "0.35";
                              }}
                            />
                          </div>
                        </td>
                        <td className="px-3 py-2 font-medium text-text-primary">
                          <span className="mr-1.5" aria-hidden>
                            {c.flagEmoji || "??"}
                          </span>
                          {c.name}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-text-secondary">{c.slug}</td>
                        <td className="px-3 py-2 text-text-secondary">{c.continent || "-"}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                              source === "Unsplash"
                                ? "bg-cyan-500/15 text-cyan-300"
                                : source === "Upload"
                                  ? "bg-violet-500/15 text-violet-300"
                                  : "bg-surface-3 text-text-muted"
                            }`}
                          >
                            {source}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-text-muted text-xs whitespace-nowrap">{fmtDate(c.updatedAt)}</td>
                        <td className="px-3 py-2">
                          <a
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-cyan-400 hover:underline text-xs font-medium"
                            title={String(c.imageUrl || "")}
                          >
                            Open <ExternalLink size={12} />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* ======================================
          COUNTRY MANAGER MODAL
          ====================================== */}
      <Modal
        isOpen={iconPickerOpen}
        onClose={closeIconPicker}
        title="Select Remix Icon"
        size="xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-text-muted">
              Pick visually here, or type any valid <span className="font-mono text-text-primary">ri-*</span> class manually in the input.
            </p>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => applyPickedIcon("")}>
                Clear icon
              </Button>
              <Button variant="primary" size="sm" onClick={closeIconPicker}>
                Close
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface-2/50 p-4">
            <p className="text-sm font-medium text-text-primary">Choose an icon for the current field</p>
            <p className="mt-1 text-xs leading-relaxed text-text-muted">
              Clicking any icon below inserts its class immediately into the form. Manual editing still works too.
            </p>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={16} aria-hidden />
            <input
              type="search"
              value={iconPickerSearch}
              onChange={(e) => setIconPickerSearch(e.target.value)}
              placeholder="Search icons by class name..."
              className="w-full rounded-xl border border-border bg-surface-2 pl-10 pr-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          {filteredRemixIcons.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface-2/60 px-4 py-8 text-center text-sm text-text-muted">
              No icon matched your search. You can still type a custom Remix icon class in the field.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredRemixIcons.map((icon) => {
                const isActive =
                  sanitizeRemixIconClass(icon) === sanitizeRemixIconClass(getCurrentPickedIcon());

                return (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => applyPickedIcon(icon)}
                    className={`flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition ${
                      isActive
                        ? "border-cyan bg-cyan/10"
                        : "border-border bg-surface-2/60 hover:border-cyan/40 hover:bg-surface-2"
                    }`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-2xl text-cyan">
                      <i className={icon} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-text-primary">{icon}</span>
                      <span className="block text-xs text-text-muted">Click to use</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={feeSaveModalState.open}
        onClose={savingControlKey ? undefined : closeFeeSaveModal}
        title="Save All Changes"
        size="md"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={closeFeeSaveModal} disabled={Boolean(savingControlKey)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              leftIcon={<Save size={15} />}
              loading={savingControlKey === "base-price" || savingControlKey === "government-fee"}
              onClick={() =>
                feeSaveModalState.feeType === "governmentFee"
                  ? runSaveAllGovernmentFeeChanges()
                  : runSaveAllServiceFeeChanges()
              }
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-text-secondary">
          You are about to save all fee updates. Continue?
        </p>
      </Modal>

      <Suspense fallback={null}>
        <CountryEditModal
          countryModalOpen={countryModalOpen}
          closeCountryModal={closeCountryModal}
          selectedCountry={selectedCountry}
          saveCountry={saveCountry}
          isSavingCountry={isSavingCountry}
          countryForm={countryForm}
          setCountryForm={setCountryForm}
          isDragging={isDragging}
          handleDragOver={handleDragOver}
          handleDragLeave={handleDragLeave}
          handleDrop={handleDrop}
          isUploadingImage={isUploadingImage}
          fileInputRef={fileInputRef}
          handleFileSelect={handleFileSelect}
          syncVisaInfoCoreField={syncVisaInfoCoreField}
          updateVisaInformationField={updateVisaInformationField}
          updateVisaInformationItem={updateVisaInformationItem}
          addRequirement={addRequirement}
          updateRequirement={updateRequirement}
          removeRequirement={removeRequirement}
          toggleRequiredDoc={toggleRequiredDoc}
          documentCatalog={documentCatalog}
          globalDefaults={globalDefaults}
          countryModalGlobalDest={countryModalGlobalDest}
          openIconPicker={openIconPicker}
          getDocumentIcon={getDocumentIcon}
          formatPriceINR={formatPriceINR}
          normDestKey={normDestKey}
          CountryCardActiveToggle={CountryCardActiveToggle}
          DisplayToggle={DisplayToggle}
          IconPickerPreviewButton={IconPickerPreviewButton}
          DOC_OPTIONS={DOC_OPTIONS}
          VISA_TYPE_SUGGESTIONS={VISA_TYPE_SUGGESTIONS}
          LENGTH_OF_STAY_SUGGESTIONS={LENGTH_OF_STAY_SUGGESTIONS}
          PROCESSING_DAYS_SUGGESTIONS={PROCESSING_DAYS_SUGGESTIONS}
          VALIDITY_SUGGESTIONS={VALIDITY_SUGGESTIONS}
          ENTRY_TYPE_SUGGESTIONS={ENTRY_TYPE_SUGGESTIONS}
        />
      </Suspense>
      <datalist id="remix-icon-suggestions">
        {REMIX_ICON_SUGGESTIONS.map((icon) => (
          <option key={icon} value={icon} />
        ))}
      </datalist>
    </AdminLayout>
  );
};

export default Dashboard;
