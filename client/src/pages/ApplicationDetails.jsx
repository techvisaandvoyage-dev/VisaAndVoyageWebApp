import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle,
  Upload,
  CreditCard,
  Loader2,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  Plane,
  Building2,
  Download,
  AlertCircle,
  Info,
  Users,
  Wallet,
  X,
  ChevronDown,
  ChevronUp,
  Briefcase,
  Banknote,
  GraduationCap,
  Stethoscope,
  Stamp,
  Receipt,
  Home,
  Car,
  MapPin,
  ScrollText,
  HeartHandshake,
  MessageSquare,
  Link2,
  Clipboard,
  ArrowDown,
  Paperclip,
  Eye,
  Trash2,
  PlusCircle,
  RefreshCw,
  AlertTriangle,
  Calendar,
} from "lucide-react";
import "./userDashboardBoardingPass.css";
import "./applicationDetailsSplit.css";
import "../components/application/compactApplication.css";
import CompactDateRangePicker from "../components/application/CompactDateRangePicker";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import PassportUploadRow from "../components/application/PassportUploadRow";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Modal from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/Badge";
import { api, SERVER_URL, useAuthStore } from "../store/authStore";
import { formatOrdinalDate } from "../utils/dateUtils";
import { useDataStore } from "../store/dataStore";
import { useUIStore } from "../store/uiStore";
import { useCountries } from "../hooks/useCountries";
import {
  getApplicationProgress,
  getDerivedApplicationProgress,
  resolveApplicationStatus,
} from "../utils/applicationProgress";
import {
  optimizeUploadFile,
  FINAL_UPLOAD_TARGET_BYTES,
  getUploadLimitForDocType,
} from "../utils/optimizeUploadFile";
import { getFileValidationRules } from "../utils/fileValidation";
import { openRazorpayForApplication, validateRazorpayCheckoutReadiness } from "../utils/razorpayCheckout";
import SharedGoogleDriveLinkSection from "../components/application/SharedGoogleDriveLinkSection";
import FilePreviewModal from "../components/ui/FilePreviewModal";
import { getFileUrl } from "../utils/fileUrl";
import CountryFlagBadge from "../components/ui/CountryFlagBadge";
import AtlasLoader from "../components/ui/AtlasLoader";
import { saveTravelDraft } from "../utils/travelDraftStorage";
import {
  fetchAndCacheConfig,
  hasConfigCache,
  readConfigCache,
  subscribeConfigCache,
} from "../utils/configCache";

const DEFAULT_APP_DETAILS_COPY = {
  // Linked with Dashboard
  approvedLabel: "Approved",
  underReviewLabel: "Under Review",
  rejectedFilterLabel: "Rejected",
  pendingPaymentChipText: "Pending payment",
  passportUploadedText: "Passport uploaded",
  govFeeLabel: "Government Fee",
  serviceFeeLabel: "Our Service Fee",
  gstLabel: "GST",
  totalAmountLabel: "Total Amount",
  travelDatePassedText: "Travel date passed",
  expiredDateSubtitle: "Update your travel date before completing payment.",
  updateTravelDateButtonText: "Update travel date",
  downloadVisaButtonText: "Download visa",
  stepAppliedLabel: "Applied",
  stepPaymentLabel: "Payment",
  stepDocumentsLabel: "Documents",
  stepReviewLabel: "Review",
  stepVisaLabel: "Visa",

  // Application Details specific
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

const MAX_DOCUMENT_SIZE_BYTES = FINAL_UPLOAD_TARGET_BYTES;
const FILE_SIZE_ERROR = "File must be below 8 MB before optimization.";
const OPTIMIZE_ERROR = "Could not prepare this file for upload.";
const ALLOWED_PASSPORT_MIME_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);
const INVALID_PASSPORT_TYPE_ERROR = "Only PDF, JPG, JPEG and PNG files are allowed.";
const PASSPORT_FILE_SIZE_ERROR = "File size exceeds 300KB limit. Please upload a smaller file.";
const PASSPORT_UPLOAD_ALWAYS_ENABLED = true;
const SERVICE_FEE_PER_TRAVELLER = 1500;
const GST_RATE = 0.18;
const TERMS_CMS_SLUG = "terms-and-conditions";

const DOCUMENT_META = {
  // Identity & personal
  passport: { label: "Passport Upload", Icon: FileText },
  oldPassport: { label: "Old Passport Upload", Icon: FileText },
  photo: { label: "Passport Photo Upload", Icon: ImageIcon },
  idCard: { label: "Aadhaar / ID Card Upload", Icon: CreditCard },
  panCard: { label: "PAN Card Upload", Icon: CreditCard },
  drivingLicense: { label: "Driving License Upload", Icon: Car },
  birthCertificate: { label: "Birth Certificate Upload", Icon: FileText },
  dobCertificate: { label: "DOB Certificate Upload", Icon: FileText },
  marriageCertificate: { label: "Marriage Certificate Upload", Icon: HeartHandshake },
  educationCertificate: { label: "Education / Academic Records Upload", Icon: GraduationCap },
  // Employment & finance
  employmentLetter: { label: "Employment Letter Upload", Icon: Briefcase },
  offerLetter: { label: "Offer Letter Upload", Icon: Briefcase },
  salarySlip: { label: "Salary Slip / Pay Stub Upload", Icon: Receipt },
  form16: { label: "Form 16 Upload", Icon: Receipt },
  taxReturn: { label: "ITR / Tax Return Upload", Icon: Receipt },
  bankStatement: { label: "Bank Statement Upload", Icon: Banknote },
  bankCertificate: { label: "Bank Solvency Certificate Upload", Icon: Banknote },
  propertyDocuments: { label: "Property Documents Upload", Icon: Home },
  // Travel
  travelInsurance: { label: "Travel Insurance Upload", Icon: ShieldCheck },
  healthInsurance: { label: "Health Insurance Upload", Icon: ShieldCheck },
  flightTicket: { label: "Flight Ticket Upload", Icon: Plane },
  hotelBooking: { label: "Hotel Booking Upload", Icon: Building2 },
  itinerary: { label: "Travel Itinerary Upload", Icon: MapPin },
  // Letters & supporting
  coverLetter: { label: "Cover Letter Upload", Icon: FileText },
  invitationLetter: { label: "Invitation Letter Upload", Icon: FileText },
  sponsorLetter: { label: "Sponsor / Affidavit Letter Upload", Icon: FileText },
  // Certificates & clearances
  policeClearance: { label: "Police Clearance Certificate Upload", Icon: ScrollText },
  noObjectionCertificate: { label: "No Objection Certificate Upload", Icon: ScrollText },
  yellowFever: { label: "Yellow Fever Certificate Upload", Icon: Stethoscope },
  covidVaccination: { label: "COVID Vaccination Certificate Upload", Icon: Stethoscope },
  // Forms & business
  visaApplicationForm: { label: "Visa Application Form Upload", Icon: Stamp },
  businessLicense: { label: "Business License Upload", Icon: Briefcase },
  companyRegistration: { label: "Company Registration Certificate Upload", Icon: Briefcase },
};

const buildDocFields = (documentKeys = ["passport"]) => {
  let keys = (Array.isArray(documentKeys) && documentKeys.length ? documentKeys : ["passport"])
    .map((k) => {
      if (!k) return "";
      if (typeof k === "string") return k.trim();
      if (typeof k === "object") {
        return String(k.key || k.name || k.id || "").trim();
      }
      return String(k).trim();
    })
    .filter((k) => k && k !== "[object Object]");

  if (!keys.includes("passport")) keys.unshift("passport");

  const seen = new Set();

  const fields = keys.reduce((acc, key) => {
    if (!key || seen.has(key)) return acc;
    seen.add(key);
    acc.push({
      key,
      label: DOCUMENT_META[key]?.label || `${key.replace(/([A-Z])/g, " $1")} Upload`,
      Icon: DOCUMENT_META[key]?.Icon || FileText,
    });
    return acc;
  }, []);

  return fields.length
    ? fields
    : [{
      key: "passport",
      label: DOCUMENT_META.passport.label,
      Icon: DOCUMENT_META.passport.Icon,
    }];
};

const buildDisplayDocFields = (documentKeys = ["passport"], catalog = []) => {
  const keys = (Array.isArray(documentKeys) && documentKeys.length ? documentKeys : ["passport"])
    .map((k) => {
      if (!k) return "";
      if (typeof k === "string") return k.trim();
      if (typeof k === "object") {
        return String(k.key || k.name || k.id || "").trim();
      }
      return String(k).trim();
    })
    .filter((k) => k && k !== "[object Object]");

  const catalogByKey = new Map(
    (Array.isArray(catalog) ? catalog : [])
      .map((item) => ({
        key: String(item?.key ?? "").trim(),
        label: String(item?.label ?? "").trim(),
        description: String(item?.description ?? "").trim(),
        iconClass: String(item?.icon ?? "").trim(),
      }))
      .filter((item) => item.key && item.key !== "[object Object]")
      .map((item) => [item.key, item])
  );

  return buildDocFields(keys).map((field) => {
    const meta = catalogByKey.get(field.key);
    return {
      ...field,
      label: meta?.label || field.label,
      description: meta?.description || "Supporting document for visa processing.",
      iconClass: meta?.iconClass || "",
    };
  });
};

const formatFileSize = (size = 0) => {
  if (!size) return "0 KB";
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const attachCompressionMeta = (file, meta = {}) => {
  if (!(file instanceof File)) return file;
  try {
    Object.defineProperty(file, "__compressionMeta", {
      value: meta,
      configurable: true,
      enumerable: false,
      writable: true,
    });
  } catch {
    file.__compressionMeta = meta;
  }
  return file;
};

const getApplicationDocSuccessStorageKey = (applicationId) =>
  applicationId ? `application-doc-successes:${applicationId}` : "";

const buildSuccessMapFromBooking = (booking) => {
  const map = {};
  const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];

  travellers.forEach((traveler) => {
    const travelerNo = String(traveler?.travelerNo || "");
    if (!travelerNo) return;

    const docs = traveler?.documents;
    if (docs instanceof Map) {
      docs.forEach((value, key) => {
        if (value) map[`${travelerNo}-${key}`] = true;
      });
      return;
    }

    if (docs && typeof docs === "object") {
      Object.entries(docs).forEach(([key, value]) => {
        if (value) map[`${travelerNo}-${key}`] = true;
      });
    }
  });

  return map;
};

const getStoredDocumentValue = (docs, key) => {
  if (!docs || !key) return "";
  if (docs instanceof Map) return String(docs.get(key) || "").trim();
  if (typeof docs.get === "function") return String(docs.get(key) || "").trim();
  if (typeof docs === "object") return String(docs[key] || "").trim();
  return "";
};

const getStoredFilename = (value, fallback = "Document") => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return fallback;
  const clean = trimmed.split("?")[0].split("#")[0];
  const parts = clean.split("/");
  return parts[parts.length - 1] || fallback;
};

const getDocumentDisplayName = (label = "") =>
  String(label || "").replace(/\s*Upload\s*$/i, "").trim();

const DOCUMENT_HELPER_COPY = {
  passport: "Mandatory",
  oldPassport: "If available",
  photo: "Recent white background",
  bankStatement: "Last 6 months",
  idCard: "Aadhaar Card",
  panCard: "Optional",
  taxReturn: "Last 1 year",
  itinerary: "Optional",
  salarySlip: "Optional",
  hotelBooking: "Optional",
  flightTicket: "Optional",
  marriageCertificate: "If applicable",
  birthCertificate: "Required for minors",
  employmentLetter: "Letter from employer",
  offerLetter: "If newly employed",
  bankCertificate: "Optional",
  propertyDocuments: "Optional",
  travelInsurance: "If applicable",
  healthInsurance: "Optional",
  coverLetter: "Optional",
  invitationLetter: "If invited",
  sponsorLetter: "If sponsored",
  noObjectionCertificate: "If employed",
  visaApplicationForm: "Signed copy",
  businessLicense: "If self employed",
  companyRegistration: "If business owner",
};

const OTHER_DOCUMENT_LIBRARY_KEYS = [
  "bankStatement",
  "idCard",
  "taxReturn",
  "itinerary",
  "salarySlip",
  "flightTicket",
  "hotelBooking",
  "panCard",
  "employmentLetter",
  "marriageCertificate",
  "birthCertificate",
  "travelInsurance",
];

const DEFAULT_DRIVE_GUIDE = {
  step1: "Create one folder in your Google Drive.",
  step2: "Upload every document listed in step 1 for each traveler, with the traveler's name in the file name.",
  step3: "Right-click the folder, choose Share, and select Anyone with the link.",
  step4: "Set the role to Viewer, click Copy link and paste it in step 2.",
};

const DriveShareGuideTrigger = ({ align = "right", copy = {} }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const closeTimerRef = useRef(null);

  const guideTitle = copy.detailsDriveGuideTitle || "How to share your documents";
  const accessBadge = copy.detailsDriveSharingAccessBadge || "Anyone with the link";
  const steps = [
    copy.detailsDriveGuideStep1 && copy.detailsDriveGuideStep1 !== DEFAULT_DRIVE_GUIDE.step1 ? (
      copy.detailsDriveGuideStep1
    ) : (
      <>
        Create one folder in your <strong>Google Drive</strong>.
      </>
    ),
    copy.detailsDriveGuideStep2 || DEFAULT_DRIVE_GUIDE.step2,
    copy.detailsDriveGuideStep3 && copy.detailsDriveGuideStep3 !== DEFAULT_DRIVE_GUIDE.step3 ? (
      copy.detailsDriveGuideStep3
    ) : (
      <>
        Right-click the folder, choose <strong>Share</strong>, and select <strong>{accessBadge}</strong>.
      </>
    ),
    copy.detailsDriveGuideStep4 && copy.detailsDriveGuideStep4 !== DEFAULT_DRIVE_GUIDE.step4 ? (
      copy.detailsDriveGuideStep4
    ) : (
      <>
        Set the role to <strong>{copy.detailsDriveSharingRoleBadge || "Viewer"}</strong>, click{" "}
        <strong>Copy link</strong> and paste it in step 2.
      </>
    ),
  ];

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  useEffect(() => () => clearCloseTimer(), []);

  return (
    <span
      ref={wrapRef}
      className={`ad-guide-wrap ${open ? "is-open" : ""}`}
      onMouseEnter={() => {
        clearCloseTimer();
        setOpen(true);
      }}
      onMouseLeave={() => {
        clearCloseTimer();
        closeTimerRef.current = window.setTimeout(() => setOpen(false), 120);
      }}
    >
      <button
        type="button"
        className="ad-guide-btn"
        aria-label={guideTitle}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          clearCloseTimer();
          setOpen((prev) => !prev);
        }}
      >
        <Info size={14} />
      </button>

      {open && (
        <div
          className={`ad-guide-pop align-${align}`}
          role="dialog"
          aria-label={guideTitle}
        >
          <span className="ad-guide-caret" aria-hidden="true" />
          <div className="ad-guide-title">{guideTitle}</div>
          <ol className="ad-guide-list">
            {steps.map((content, idx) => (
              <li key={idx}>
                <span className="ad-guide-num">{idx + 1}</span>
                <span>{content}</span>
              </li>
            ))}
          </ol>
          <div className="ad-guide-access">
            <span className="ad-guide-access-lbl">
              {copy.detailsDriveGuideGeneralAccessLabel || "General access"}
            </span>
            <span className="ad-guide-pill is-restricted">
              {copy.detailsDriveGuideRestrictedLabel || "Restricted"}
            </span>
            <span className="ad-guide-arrow" aria-hidden="true">→</span>
            <span className="ad-guide-pill is-anyone">{accessBadge}</span>
          </div>
          <p className="ad-guide-foot">
            {copy.detailsDriveGuideFooterNote || "Use the link of the folder, not of a single file."}
          </p>
        </div>
      )}
    </span>
  );
};

const ApplicationDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthStore();
  const { bookings, updateBookingDetails, fetchUserApplications } = useDataStore();
  const storeBooking = bookings.find(
    (b) => String(b._id || b.id) === String(id) || String(b.applicationId || "") === String(id)
  );
  const { showToast } = useUIStore();
  const { documentCatalog, display } = useCountries();

  const [dashCopy, setDashCopy] = useState(() =>
    readConfigCache("dashboard-copy", DEFAULT_APP_DETAILS_COPY)
  );
  const [dashCopyReady, setDashCopyReady] = useState(() =>
    hasConfigCache("dashboard-copy")
  );

  useEffect(() => {
    let alive = true;
    const unsubscribe = subscribeConfigCache("dashboard-copy", (nextCopy) => {
      if (alive && nextCopy) {
        setDashCopy({ ...DEFAULT_APP_DETAILS_COPY, ...nextCopy });
        setDashCopyReady(true);
      }
    });

    const fetchCopy = async () => {
      try {
        const copy = await fetchAndCacheConfig(
          "dashboard-copy",
          "/config/dashboard-copy",
          (d) => (d?.success && d?.copy ? d.copy : null),
          true
        );
        if (alive && copy) {
          setDashCopy({ ...DEFAULT_APP_DETAILS_COPY, ...copy });
        }
      } finally {
        if (alive) setDashCopyReady(true);
      }
    };
    fetchCopy();
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const [uploadingStates, setUploadingStates] = useState({});
  const [optimizingStates, setOptimizingStates] = useState({});
  const [selectedDocs, setSelectedDocs] = useState({});
  const [travelerNames, setTravelerNames] = useState({});
  const [sharedDriveLink, setSharedDriveLink] = useState("");
  const [travelerGdriveFurtherInfoLinks, setTravelerGdriveFurtherInfoLinks] = useState({});
  const [loading, setLoading] = useState(true);
  const [docFields, setDocFields] = useState(() => buildDocFields(storeBooking?.requiredDocuments));
  const [countryOptionalDocuments, setCountryOptionalDocuments] = useState(null);
  const [documentSectionCopy, setDocumentSectionCopy] = useState({
    requiredHeading: "Documents Required",
    requiredDescription: "These are the country documents required for this application.",
    optionalHeading: "Optional Documents",
    optionalDescription: "You can also attach other documents in the same Drive link.",
  });
  const [uploadSettings, setUploadSettings] = useState(() => {
    try {
      const raw = localStorage.getItem("vb-upload-settings");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch { /* ignore */ }
    return {
      enableGDriveUpload: true,
      enableFileUpload: true,
      allowedFileFormats: ["pdf", "jpg", "jpeg", "png"],
    };
  });
  const [docErrors, setDocErrors] = useState({});
  const [applicantNotesDraft, setApplicantNotesDraft] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);
  const [expandedTravelerNo, setExpandedTravelerNo] = useState(undefined);
  const [activeOtherDocsTravelerNo, setActiveOtherDocsTravelerNo] = useState(1);
  const [unlockedDocs, setUnlockedDocs] = useState({});
  const [uploadedDocSuccesses, setUploadedDocSuccesses] = useState({});
  const [uploadedDocDetails, setUploadedDocDetails] = useState({});
  const [liveBooking, setLiveBooking] = useState(null);
  const [bookingLoaded, setBookingLoaded] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsPromptAndPay, setTermsPromptAndPay] = useState(false);
  const [termsPage, setTermsPage] = useState(null);
  const [termsPageLoading, setTermsPageLoading] = useState(false);
  const [termsPageError, setTermsPageError] = useState("");
  const [paying, setPaying] = useState(false);
  const [razorpayReady, setRazorpayReady] = useState(false);
  const [razorpayMessage, setRazorpayMessage] = useState("");
  const [documentPreview, setDocumentPreview] = useState(null);
  const [addingTraveler, setAddingTraveler] = useState(false);
  const [newTravelerName, setNewTravelerName] = useState("");
  const [savingNewTraveler, setSavingNewTraveler] = useState(false);
  const [dateModal, setDateModal] = useState({
    open: false,
    from: "",
    to: "",
    notice: "",
    openPayAfterSave: false,
  });
  const [dateUpdating, setDateUpdating] = useState(false);
  const [removingTravelerNo, setRemovingTravelerNo] = useState(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [showMobileStickyPay, setShowMobileStickyPay] = useState(false);
  const inlinePayCardRef = useRef(null);
  const autoUploadTimersRef = useRef({});
  const bookingRef = useRef(null);
  const docFieldsRef = useRef([]);
  const uploadSettingsRef = useRef({ enableGDriveUpload: true, enableFileUpload: true });
  const selectedDocsRef = useRef({});
  const travelerNamesRef = useRef({});
  const sharedDriveLinkRef = useRef("");
  const travelerGdriveFurtherInfoLinksRef = useRef({});

  const setUploadingState = (key, value) => {
    setUploadingStates((prev) => {
      if (value) return { ...prev, [key]: true };
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const isUploadingState = (key) => Boolean(uploadingStates[key]);
  const docUploading = Object.keys(uploadingStates).length > 0;

  const setOptimizingState = (key, value) => {
    setOptimizingStates((prev) => {
      if (value) return { ...prev, [key]: true };
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  const isOptimizingState = (key) => Boolean(optimizingStates[key]);

  const clearAutoUploadTimer = (travelerNo) => {
    const key = String(travelerNo);
    const timer = autoUploadTimersRef.current[key];
    if (timer) {
      window.clearTimeout(timer);
      delete autoUploadTimersRef.current[key];
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setBookingLoaded(false);
      setLiveBooking(null);

      try {
        const { data } = await api.get("/config/upload-settings");
        if (active && data?.success && data.config) {
          setUploadSettings(data.config);
          try {
            localStorage.setItem("vb-upload-settings", JSON.stringify(data.config));
          } catch { /* ignore */ }
        }
      } catch (err) {
        console.error("Failed to load upload settings:", err);
      }

      if (id) {
        const [, appResult] = await Promise.allSettled([
          fetchUserApplications(),
          api.get(`/users/applications/${encodeURIComponent(id)}`),
        ]);
        if (active) {
          if (appResult.status === "fulfilled" && appResult.value?.data?.success) {
            setLiveBooking(appResult.value.data.application);
          } else {
            if (appResult.status === "rejected") {
              console.error("Failed to load current application:", appResult.reason);
            }
            setLiveBooking(null);
          }
          setBookingLoaded(true);
        }
      } else {
        await fetchUserApplications();
        if (active) setBookingLoaded(true);
      }
      if (active) setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [fetchUserApplications, id]);

  useEffect(() => () => {
    Object.values(autoUploadTimersRef.current).forEach((timer) => window.clearTimeout(timer));
    autoUploadTimersRef.current = {};
  }, []);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const result = await validateRazorpayCheckoutReadiness();
      if (!mounted) return;
      setRazorpayReady(Boolean(result.ok));
      setRazorpayMessage(result.ok ? "" : result.message || "Razorpay unavailable.");
    };
    check();
    const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!termsModalOpen || termsPage) return;
    let cancelled = false;

    const loadTerms = async () => {
      setTermsPageLoading(true);
      setTermsPageError("");
      try {
        const { data } = await api.get(`/pages/${TERMS_CMS_SLUG}`);
        if (cancelled) return;
        if (data?.page) setTermsPage(data.page);
        else setTermsPageError(data?.message || "Terms page is not available.");
      } catch (err) {
        if (!cancelled) {
          setTermsPageError(err.response?.data?.message || "Could not load terms and conditions.");
        }
      } finally {
        if (!cancelled) setTermsPageLoading(false);
      }
    };

    loadTerms();
    const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return () => {
      cancelled = true;
    };
  }, [termsModalOpen, termsPage]);

  const booking = liveBooking || storeBooking;

  useEffect(() => {
    const target = inlinePayCardRef.current;
    if (!target || typeof window === "undefined") {
      setShowMobileStickyPay(false);
      return undefined;
    }

    const updateVisibility = () => {
      if (window.innerWidth > 1000) {
        setShowMobileStickyPay(false);
        return;
      }
      const rect = target.getBoundingClientRect();
      setShowMobileStickyPay(rect.bottom < 72);
    };

    const observer = new IntersectionObserver(updateVisibility, {
      threshold: [0, 0.1],
      rootMargin: "-72px 0px 0px 0px",
    });
    observer.observe(target);
    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("resize", updateVisibility, { passive: true });
    updateVisibility();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("resize", updateVisibility);
    };
  }, [loading, booking?._id, booking?.paymentStatus]);

  const getSharedDriveLink = () => {
    const root = String(booking?.gdriveLink || "").trim();
    if (root) return root;
    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const legacy = travellers.find((entry) => String(entry?.gdriveLink || "").trim());
    return String(legacy?.gdriveLink || "").trim();
  };

  const getSavedTravelerGdriveLink = () => getSharedDriveLink();

  const travelerCount = Math.max(1, Number(booking?.travellerCount || 1));
  const progress = booking
    ? getApplicationProgress(booking, {
        ...uploadSettings,
        customRequiredDocs: docFields.map((f) => f.key)
      })
    : { allDocumentsUploaded: false, totalMissingDocuments: 0, missingByTraveler: [] };
  const derivedApplicationProgress = useMemo(() => {
    const requiredDocumentKeys = docFields.map((field) => field.key);
    return getDerivedApplicationProgress(
      booking,
      requiredDocumentKeys,
      uploadSettings,
      uploadedDocSuccesses
    );
  }, [booking, docFields, uploadedDocSuccesses, uploadSettings]);
  const resolvedApplicationStatus = useMemo(
    () => resolveApplicationStatus(booking, derivedApplicationProgress),
    [booking, derivedApplicationProgress]
  );
  const visibleRequiredDocFields = useMemo(
    () => buildDisplayDocFields(docFields.map((field) => field.key), documentCatalog),
    [docFields, documentCatalog]
  );
  const visibleOtherDocFields = useMemo(() => {
    const requiredKeys = new Set(visibleRequiredDocFields.map((field) => field.key));
    const hasConfiguredOptionalDocuments = Array.isArray(countryOptionalDocuments);
    const configuredOptionalKeys = hasConfiguredOptionalDocuments
      ? countryOptionalDocuments
          .map((key) => String(key ?? "").trim())
          .filter((key) => key && key !== "passport" && !requiredKeys.has(key))
      : [];
    const catalogKeys = Array.isArray(documentCatalog)
      ? documentCatalog
          .filter((d) => !d.deleted)
          .map((item) => String(item?.key ?? "").trim())
          .filter((key) => key && key !== "passport" && !requiredKeys.has(key))
      : [];
    const preferredKeys = hasConfiguredOptionalDocuments
      ? configuredOptionalKeys
      : (Array.isArray(documentCatalog) && documentCatalog.length > 0)
        ? catalogKeys
        : OTHER_DOCUMENT_LIBRARY_KEYS.filter((key) => !requiredKeys.has(key));
    return buildDisplayDocFields(preferredKeys, documentCatalog).filter((field) => field.key !== "passport");
  }, [countryOptionalDocuments, documentCatalog, visibleRequiredDocFields]);
  const detailsHeaderStatus = useMemo(() => {
    if (["approved", "rejected", "cancelled", "review", "doc_pending", "drive_link_pending", "pending_payment"].includes(resolvedApplicationStatus)) {
      return resolvedApplicationStatus;
    }
    return "";
  }, [resolvedApplicationStatus]);

  useEffect(() => {
    bookingRef.current = booking;
  }, [booking]);

  useEffect(() => {
    const applicationId = String(booking?._id || booking?.id || "");
    if (!applicationId) return;

    const serverSuccesses = buildSuccessMapFromBooking(booking);
    let storedSuccesses = {};

    try {
      const raw = localStorage.getItem(getApplicationDocSuccessStorageKey(applicationId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") storedSuccesses = parsed;
      }
    } catch {
      storedSuccesses = {};
    }

    setUploadedDocSuccesses((prev) => ({
      ...storedSuccesses,
      ...serverSuccesses,
      ...prev,
    }));
    try {
      const detailsKey = `application-doc-details:${applicationId}`;
      const detailsRaw = localStorage.getItem(detailsKey);
      if (detailsRaw) {
        const parsed = JSON.parse(detailsRaw);
        if (parsed && typeof parsed === "object") {
          setUploadedDocDetails((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch { /* ignore */ }
  }, [booking?._id, booking?.id, booking?.travellerDocuments]);

  useEffect(() => {
    const applicationId = String(booking?._id || booking?.id || "");
    if (!applicationId) return;

    try {
      localStorage.setItem(
        getApplicationDocSuccessStorageKey(applicationId),
        JSON.stringify(uploadedDocSuccesses)
      );
      const detailsKey = `application-doc-details:${applicationId}`;
      localStorage.setItem(detailsKey, JSON.stringify(uploadedDocDetails));

      const countryId = booking?.countryId;
      if (countryId && Object.keys(uploadedDocSuccesses).length) {
        const existing = (() => {
          try {
            const raw = localStorage.getItem(`vb-travel-draft-${countryId}`);
            return raw ? JSON.parse(raw) : {};
          } catch { return {}; }
        })();
        saveTravelDraft(countryId, {
          ...existing,
          applicationId,
          uploadedDocSuccesses,
          uploadedDocDetails,
        });
      }
    } catch {
      /* ignore storage errors */
    }
  }, [booking?._id, booking?.id, booking?.countryId, uploadedDocSuccesses, uploadedDocDetails]);

  useEffect(() => {
    docFieldsRef.current = docFields;
  }, [docFields]);

  useEffect(() => {
    uploadSettingsRef.current = uploadSettings;
  }, [uploadSettings]);

  useEffect(() => {
    selectedDocsRef.current = selectedDocs;
  }, [selectedDocs]);

  useEffect(() => {
    travelerNamesRef.current = travelerNames;
  }, [travelerNames]);

  useEffect(() => {
    sharedDriveLinkRef.current = sharedDriveLink;
  }, [sharedDriveLink]);

  useEffect(() => {
    if (!booking) return;
    setSharedDriveLink(getSharedDriveLink());
  }, [booking?._id, booking?.gdriveLink, booking?.travellerDocuments]);

  useEffect(() => {
    travelerGdriveFurtherInfoLinksRef.current = travelerGdriveFurtherInfoLinks;
  }, [travelerGdriveFurtherInfoLinks]);

  useEffect(() => {
    if (!booking?.countryId) return;

    const loadCountryDocuments = async () => {
      try {
        const { data } = await api.get(`/countries/${booking.countryId}`);
        const keys = data?.country?.requiredDocuments;
        const optionalKeys = data?.country?.optionalDocuments;
        const copy = data?.country?.documentSectionCopy || {};
        setDocumentSectionCopy({
          requiredHeading: String(copy.requiredHeading ?? "Documents Required").trim() || "Documents Required",
          requiredDescription:
            String(copy.requiredDescription ?? "These are the country documents required for this application.").trim() ||
            "These are the country documents required for this application.",
          optionalHeading: String(copy.optionalHeading ?? "Optional Documents").trim() || "Optional Documents",
          optionalDescription:
            String(copy.optionalDescription ?? "You can also attach other documents in the same Drive link.").trim() ||
            "You can also attach other documents in the same Drive link.",
        });
        setCountryOptionalDocuments(Array.isArray(optionalKeys) ? optionalKeys.filter(Boolean) : []);
        if (Array.isArray(keys) && keys.length > 0) {
          setDocFields(buildDocFields(keys));
          return;
        }
      } catch (err) {
        // Fall back to cached booking documents if live fetch fails
      }

      const bookingRequiredDocuments = Array.isArray(booking?.requiredDocuments) && booking.requiredDocuments.length
        ? booking.requiredDocuments
        : [];
      setCountryOptionalDocuments(null);
      setDocumentSectionCopy({
        requiredHeading: "Documents Required",
        requiredDescription: "These are the country documents required for this application.",
        optionalHeading: "Optional Documents",
        optionalDescription: "You can also attach other documents in the same Drive link.",
      });
      setDocFields(buildDocFields(bookingRequiredDocuments));
    };

    loadCountryDocuments();
  }, [booking?.countryId, booking?.requiredDocuments]);

  useEffect(() => {
    setActiveOtherDocsTravelerNo((prev) => {
      const next = Number(prev) || 1;
      return Math.min(Math.max(next, 1), travelerCount);
    });
  }, [travelerCount]);

  const bookingApplicantNotes = String(booking?.applicantNotes ?? "");
  const savedApplicantNoteEntries = useMemo(() => {
    const history = Array.isArray(booking?.applicantNotesHistory)
      ? booking.applicantNotesHistory
          .map((entry) => String(entry?.text || "").trim())
          .filter(Boolean)
      : [];
    if (history.length > 0) return history;
    return bookingApplicantNotes
      .trim()
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);
  }, [booking?.applicantNotesHistory, bookingApplicantNotes]);
  const activeApplicantNotes = applicantNotesDraft;
  const showLegacyUploadSections = false;
  const hashTarget = (location.hash || "").replace(/^#/, "");
  const hashRequestedUploadSection = hashTarget === "document-upload-section";
  const hashRequestedPaySection = hashTarget === "pay";

  useEffect(() => {
    if (!hashRequestedPaySection) return;
    const t = window.setTimeout(() => {
      inlinePayCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 180);
    return () => window.clearTimeout(t);
  }, [hashRequestedPaySection, booking?._id]);
  const rawTravellerDocs = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
  const hasAnyPerTravelerDecision = rawTravellerDocs.some(
    (t) => Boolean(t?.status) || Boolean(t?.visaFilePath)
  );
  const allTravelersSettledApproved =
    travelerCount > 0 &&
    rawTravellerDocs.length > 0 &&
    Array.from({ length: travelerCount }, (_, i) => i + 1).every((tNo) => {
      const td = rawTravellerDocs.find((t) => Number(t?.travelerNo) === tNo);
      const st = String(td?.status || "").toLowerCase();
      return st === "approved" || Boolean(td?.visaFilePath);
    });
  const isWholeAppFullyApproved =
    allTravelersSettledApproved ||
    (booking?.status === "approved" && !hasAnyPerTravelerDecision);
  const canUploadDocuments =
    !isWholeAppFullyApproved &&
    booking?.status !== "cancelled" &&
    booking?.paymentStatus !== "refunded";
  const canSaveApplicantNotes =
    booking?.status === "pending" ||
    booking?.status === "review" ||
    booking?.status === "rejected" ||
    booking?.detailsPending === true;
  const hashExpandedTravelerNo = hashRequestedUploadSection
    ? (progress.missingByTraveler.find((item) => !item.complete)?.travelerNo || 1)
    : null;
  const activeExpandedTravelerNo = expandedTravelerNo ?? hashExpandedTravelerNo;
  const handleBack = () => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate("/dashboard", { replace: true });
    }
  };
  const getSavedTravelerName = (travelerNo) => {
    const routeNames = Array.isArray(location.state?.travelerNames) ? location.state.travelerNames : [];
    if (routeNames[Number(travelerNo) - 1]) return routeNames[Number(travelerNo) - 1];

    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const uploadedTraveler = travellers.find((x) => String(x.travelerNo) === String(travelerNo));
    if (uploadedTraveler?.travelerName) return uploadedTraveler.travelerName;

    const names = Array.isArray(booking?.travelerNames) ? booking.travelerNames : [];
    return names[Number(travelerNo) - 1] || "";
  };

  const getSavedTravelerGdriveFurtherInfoLink = (travelerNo) => {
    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const uploadedTraveler = travellers.find((x) => String(x.travelerNo) === String(travelerNo));
    if (uploadedTraveler?.gdriveFurtherInfoLink) return uploadedTraveler.gdriveFurtherInfoLink;
    const tc = Math.max(1, Number(booking?.travellerCount || 1));
    if (tc === 1 && Number(travelerNo) === 1 && String(booking?.gdriveFurtherInfoLink || "").trim()) {
      return booking.gdriveFurtherInfoLink;
    }
    return "";
  };

  const getSavedTravelerDocuments = (travelerNo) => {
    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const uploadedTraveler = travellers.find((x) => String(x.travelerNo) === String(travelerNo));
    return uploadedTraveler?.documents && (
      uploadedTraveler.documents instanceof Map
      || typeof uploadedTraveler.documents?.get === "function"
      || typeof uploadedTraveler.documents === "object"
    )
      ? uploadedTraveler.documents
      : {};
  };

  const getTravelerDocInputKey = (travelerNo, docKey) => `${travelerNo}-${docKey}`;

  const hasEffectiveTravelerDocument = (travelerNo, docKey, savedDocuments = getSavedTravelerDocuments(travelerNo)) => {
    const inputKey = getTravelerDocInputKey(travelerNo, docKey);
    if (uploadedDocSuccesses[inputKey]) return true;
    if (unlockedDocs[inputKey]) return false;
    let savedValue = getStoredDocumentValue(savedDocuments, docKey);
    if (!savedValue) {
      const fromDetails = uploadedDocDetails[inputKey];
      if (fromDetails?.url) savedValue = fromDetails.url;
    }
    if (!savedValue && docKey === "passport") {
      const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
      const uploadedTraveler = travellers.find((x) => String(x.travelerNo) === String(travelerNo));
      savedValue = uploadedTraveler?.passportUrl || uploadedTraveler?.passportFile;
    }
    return Boolean(savedValue);
  };

  const getEffectiveSavedTravelerDocumentValue = (
    travelerNo,
    docKey,
    savedDocuments = getSavedTravelerDocuments(travelerNo)
  ) => {
    const inputKey = getTravelerDocInputKey(travelerNo, docKey);
    if (unlockedDocs[inputKey]) return "";
    let savedValue = getStoredDocumentValue(savedDocuments, docKey);
    if (!savedValue) {
      const fromDetails = uploadedDocDetails[inputKey];
      if (fromDetails?.url) savedValue = fromDetails.url;
    }
    if (!savedValue && docKey === "passport") {
      const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
      const uploadedTraveler = travellers.find((x) => String(x.travelerNo) === String(travelerNo));
      savedValue = uploadedTraveler?.passportUrl || uploadedTraveler?.passportFile;
    }
    return savedValue || "";
  };

  const getSavedTravelerOtherDocuments = (travelerNo) => {
    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const uploadedTraveler = travellers.find((x) => String(x.travelerNo) === String(travelerNo));
    return Array.isArray(uploadedTraveler?.otherDocuments) ? uploadedTraveler.otherDocuments : [];
  };



  /** Saved-on-server completion only (never infer from unsaved text in the Drive link box). */
  const travelerServerComplete = (travelerNo) =>
    Boolean(
      progress.missingByTraveler.find((item) => Number(item.travelerNo) === Number(travelerNo))?.complete
    );

  const travelerSubmissionLocked = (travelerNo) => travelerServerComplete(travelerNo);

  const travelerHasUnsavedChanges = (travelerNo) => {
    const travelerNoStr = String(travelerNo);
    const nameNow = String(travelerNames[travelerNoStr] ?? getSavedTravelerName(travelerNo)).trim();
    const nameSaved = String(getSavedTravelerName(travelerNo)).trim();
    if (nameNow !== nameSaved) return true;

    const gFurtherNow = String(
      travelerGdriveFurtherInfoLinks[travelerNoStr] ?? getSavedTravelerGdriveFurtherInfoLink(travelerNo)
    ).trim();
    const gFurtherSaved = String(getSavedTravelerGdriveFurtherInfoLink(travelerNo)).trim();
    if (gFurtherNow !== gFurtherSaved) return true;

    for (const [key, val] of Object.entries(selectedDocs)) {
      if (!key.startsWith(`${travelerNoStr}-`)) continue;
      if (val instanceof File) return true;
      if (Array.isArray(val) && val.some(Boolean)) return true;
    }

    for (const [key, isUnlocked] of Object.entries(unlockedDocs)) {
      if (key.startsWith(`${travelerNoStr}-`) && isUnlocked) {
        return true;
      }
    }

    return false;
  };

  const travelers = Array.from({ length: travelerCount }, (_, idx) => {
    const travelerNo = idx + 1;
    const uploadedTraveler = (Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : []).find(
      (entry) => Number(entry?.travelerNo) === travelerNo
    );
    const savedDocuments = getSavedTravelerDocuments(travelerNo);
    const travelerName = getSavedTravelerName(travelerNo) || `Traveler ${travelerNo}`;
    const submittedDocFields = docFields.filter((field) => {
      return hasEffectiveTravelerDocument(travelerNo, field.key, savedDocuments);
    });
    const uploadedDocumentsCount = submittedDocFields.length;
    const effectiveMissingLabels = docFields
      .filter((field) => !hasEffectiveTravelerDocument(travelerNo, field.key, savedDocuments))
      .map((field) => (field.label || field.key).replace(" Upload", ""));
    const done = effectiveMissingLabels.length === 0 && !travelerHasUnsavedChanges(travelerNo);

    return {
      travelerNo,
      travelerName,
      status: uploadedTraveler?.status || "pending",
      gdriveLink: getSharedDriveLink(),
      gdriveFurtherInfoLink: uploadedTraveler?.gdriveFurtherInfoLink || "",
      uploadedDocumentsCount,
      submittedDocFields,
      uploadedOtherDocumentsCount: Array.isArray(uploadedTraveler?.otherDocuments) ? uploadedTraveler.otherDocuments.length : 0,
      isComplete: done,
      missingLabels: done ? [] : effectiveMissingLabels,
    };
  });

  const resolvedActiveOtherDocsTravelerNo = Math.min(
    Math.max(Number(activeOtherDocsTravelerNo) || 1, 1),
    travelerCount
  );

  const handleDocFieldChange = async (travelerNo, docKey, file) => {
    const inputKey = `${travelerNo}-${docKey}`;
    const prepareStateKey = `traveler-prepare-${inputKey}`;
    if (!file) {
      setUploadingState(prepareStateKey, false);
      setDocErrors((prev) => ({ ...prev, [inputKey]: null }));
      setSelectedDocs((prev) => ({ ...prev, [inputKey]: null }));
      setUploadedDocSuccesses((prev) => {
        const next = { ...prev };
        delete next[inputKey];
        return next;
      });
      return;
    }
    setUploadingState(prepareStateKey, true);
    const rules = getFileValidationRules(uploadSettings?.allowedFileFormats);
    if (!rules.isValidFile(file)) {
      const err = `Only ${rules.displayLabel} files are allowed.`;
      showToast(err, "error");
      setDocErrors((prev) => ({ ...prev, [inputKey]: err }));
      setSelectedDocs((prev) => ({ ...prev, [inputKey]: null }));
      setUploadedDocSuccesses((prev) => {
        const next = { ...prev };
        delete next[inputKey];
        return next;
      });
      setUploadingState(prepareStateKey, false);
      return;
    }
    const { maxBytes, label } = getUploadLimitForDocType(docKey);
    setOptimizingState(prepareStateKey, true);
    const { file: optimizedFile, error, originalSize, compressedSize, wasCompressed } = await optimizeUploadFile(file, {
      targetBytes: maxBytes,
    });
    setOptimizingState(prepareStateKey, false);
    if (error || !optimizedFile) {
      const message = error || OPTIMIZE_ERROR;
      showToast(message, "error");
      setDocErrors((prev) => ({ ...prev, [inputKey]: message }));
      setSelectedDocs((prev) => ({ ...prev, [inputKey]: null }));
      setUploadedDocSuccesses((prev) => {
        const next = { ...prev };
        delete next[inputKey];
        return next;
      });
      setUploadingState(prepareStateKey, false);
      return;
    }
    if (optimizedFile.size > maxBytes) {
      const message = "Document is too large. Please upload a smaller PDF or split the document.";
      showToast(message, "error");
      setDocErrors((prev) => ({ ...prev, [inputKey]: message }));
      setSelectedDocs((prev) => ({ ...prev, [inputKey]: null }));
      setUploadedDocSuccesses((prev) => {
        const next = { ...prev };
        delete next[inputKey];
        return next;
      });
      setUploadingState(prepareStateKey, false);
      return;
    }
    const preparedFile = attachCompressionMeta(optimizedFile, { originalSize, compressedSize, wasCompressed });
    setDocErrors((prev) => ({ ...prev, [inputKey]: null }));
    setSelectedDocs((prev) => ({ ...prev, [inputKey]: preparedFile }));
    setUploadedDocSuccesses((prev) => {
      const next = { ...prev };
      delete next[inputKey];
      return next;
    });
    clearAutoUploadTimer(travelerNo);
    autoUploadTimersRef.current[String(travelerNo)] = window.setTimeout(() => {
      void handleAutoUploadTraveler(travelerNo, "document").finally(() => {
        setUploadingState(prepareStateKey, false);
      });
    }, 250);
  };

  const handleOtherDocsChange = async (travelerNo, files) => {
    const travelerNoStr = String(travelerNo);
    const incoming = Array.from(files || []);
    const rules = getFileValidationRules(uploadSettings?.allowedFileFormats);
    const optimizedFiles = [];
    setOptimizingState(`traveler-prepare-other-${travelerNoStr}`, true);
    for (const rawFile of incoming) {
      if (!rules.isValidFile(rawFile)) {
        setOptimizingState(`traveler-prepare-other-${travelerNoStr}`, false);
        showToast(`Only ${rules.displayLabel} files are allowed.`, "error");
        return;
      }
      const { file: optimizedFile, error, originalSize, compressedSize, wasCompressed } = await optimizeUploadFile(rawFile);
      if (error || !optimizedFile) {
        setOptimizingState(`traveler-prepare-other-${travelerNoStr}`, false);
        showToast(error || OPTIMIZE_ERROR, "error");
        return;
      }
      if (optimizedFile.size > MAX_DOCUMENT_SIZE_BYTES) {
        setOptimizingState(`traveler-prepare-other-${travelerNoStr}`, false);
        showToast("Document is too large. Please upload a smaller PDF or split the document.", "error");
        return;
      }
      optimizedFiles.push(attachCompressionMeta(optimizedFile, { originalSize, compressedSize, wasCompressed }));
    }
    setOptimizingState(`traveler-prepare-other-${travelerNoStr}`, false);
    const fileSig = (f) => `${f.name}|${f.size}|${f.lastModified}`;
    setSelectedDocs((prev) => {
      const key = `${travelerNoStr}-otherDocuments`;
      const existing = Array.isArray(prev[key]) ? [...prev[key]] : [];
      const merged = [...existing];
      for (const f of optimizedFiles) {
        if (!merged.some((x) => fileSig(x) === fileSig(f))) merged.push(f);
      }
      const capped = merged.slice(0, 10);
      return { ...prev, [key]: capped };
    });
    clearAutoUploadTimer(travelerNo);
    autoUploadTimersRef.current[String(travelerNo)] = window.setTimeout(() => {
      void handleAutoUploadTraveler(travelerNo, "document");
    }, 250);
  };

  const removeOtherDoc = (travelerNo, docIndex) => {
    const travelerNoStr = String(travelerNo);
    setSelectedDocs((prev) => {
      const list = Array.isArray(prev[`${travelerNoStr}-otherDocuments`])
        ? [...prev[`${travelerNoStr}-otherDocuments`]]
        : [];
      list.splice(docIndex, 1);
      return { ...prev, [`${travelerNoStr}-otherDocuments`]: list };
    });
  };
  const allTravelersComplete = derivedApplicationProgress.isFullySubmitted;
  const summarySyncing = isUploadingState("summary-sync");

  const toggleTravelerUploadSection = (travelerNo) => {
    setExpandedTravelerNo((prev) => {
      const current = prev ?? hashExpandedTravelerNo;
      return current === travelerNo ? 0 : travelerNo;
    });
  };

  useEffect(() => {
    if (loading || !booking || !hashExpandedTravelerNo) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`document-upload-section-${hashExpandedTravelerNo}`)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [loading, booking, hashExpandedTravelerNo]);

  if (loading || !dashCopyReady) {
    return <AtlasLoader />;
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
          <h2 className="text-2xl font-bold text-text-primary mb-2">Application Not Found</h2>
          <p className="text-text-secondary mb-6">We couldn't find the requested application.</p>
          <Button variant="primary" onClick={() => navigate("/dashboard", { replace: true })}>
            Return to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const handleUploadTraveler = async (travelerNo) => {
    if (!canUploadDocuments) return;
    const uploadStateKey = `traveler-upload-${travelerNo}`;
    const travelerNoStr = String(travelerNo);
    const travelerName =
      String(travelerNames[travelerNoStr] ?? getSavedTravelerName(travelerNo)).trim() ||
      `Traveler ${travelerNo}`;
    const gdriveLinkForTraveler = String(sharedDriveLink || getSharedDriveLink()).trim();
    const gdriveFurtherInfoLinkForTraveler = String(
      travelerGdriveFurtherInfoLinks[travelerNoStr] ?? getSavedTravelerGdriveFurtherInfoLink(travelerNo)
    ).trim();

    const hasGdriveLink = Boolean(gdriveLinkForTraveler);
    const files = [];
    const fileOn = uploadSettings.enableFileUpload;
    const gdOn = uploadSettings.enableGDriveUpload;
    const otherDocsOn = fileOn;
    const selectedOtherDocs = selectedDocs[`${travelerNoStr}-otherDocuments`];
    const otherDocs = Array.isArray(selectedOtherDocs) ? selectedOtherDocs : [];

    const savedDocuments = getSavedTravelerDocuments(travelerNo);
    const passportInputKey = `${travelerNoStr}-passport`;
    const savedPassportUrl = getEffectiveSavedTravelerDocumentValue(
      travelerNo,
      "passport",
      savedDocuments
    );
    const passportFile = selectedDocs[passportInputKey];
    const hasPassport = Boolean(savedPassportUrl || (passportFile instanceof File));

    const hasPassportSelection = passportFile instanceof File;
    const hasRequiredFileSelection =
      hasPassportSelection ||
      (
        fileOn &&
        docFields.some((field) => field.key !== "passport" && selectedDocs[`${travelerNoStr}-${field.key}`] instanceof File)
      );

    const onlyAdditionalOtherUpload =
      fileOn &&
      serverComplete &&
      otherDocs.length > 0 &&
      !hasRequiredFileSelection;

    if (onlyAdditionalOtherUpload) {
      for (const f of otherDocs) {
        if (!(f instanceof File)) continue;
        if (f.size > MAX_DOCUMENT_SIZE_BYTES) {
          showToast(FILE_SIZE_ERROR, "error");
          return;
        }
        files.push({ field: { key: "otherDocument", kind: "other" }, file: f });
      }
    } else {
      if (!hasPassport) {
        showToast(`Traveler ${travelerNo}: Passport is required.`, "error");
        return;
      }
      if (passportFile instanceof File) {
        const { maxBytes, label } = getUploadLimitForDocType("passport");
        if (passportFile.size > maxBytes) {
          showToast(`Passport file must be below ${label} after optimization.`, "error");
          return;
        }
        files.push({ field: { key: "passport", label: "Passport", kind: "required" }, file: passportFile });
      }

      if (fileOn && !gdOn) {
      for (const field of docFields) {
        if (field.key === "passport") continue;
        const f = selectedDocs[`${travelerNoStr}-${field.key}`];
        const savedUrl = unlockedDocs[`${travelerNoStr}-${field.key}`]
          ? ""
          : getStoredDocumentValue(savedDocuments, field.key);
        if (!(f instanceof File) && !savedUrl) {
          showToast(`Traveler ${travelerNo}: ${field.label} is required.`, "error");
          return;
        }
        if (f instanceof File) {
          const { maxBytes, label } = getUploadLimitForDocType(field.key);
          if (f.size > maxBytes) {
            showToast(`File must be below ${label} after optimization.`, "error");
            return;
          }
          files.push({ field, file: f });
        }
      }
      } else if (fileOn && gdOn) {
        for (const field of docFields) {
          if (field.key === "passport") continue;
          const f = selectedDocs[`${travelerNoStr}-${field.key}`];
          if (f instanceof File) {
            const { maxBytes, label } = getUploadLimitForDocType(field.key);
            if (f.size > maxBytes) {
              showToast(`File must be below ${label} after optimization.`, "error");
              return;
            }
            files.push({ field, file: f });
          } else if (!hasGdriveLink) {
            const savedUrl = unlockedDocs[`${travelerNoStr}-${field.key}`]
              ? ""
              : getStoredDocumentValue(savedDocuments, field.key);
            if (!savedUrl) {
              showToast(
                uploadSettings.enableGDriveUpload
                  ? `Traveler ${travelerNo}: ${field.label} is required, or provide a Google Drive link.`
                  : `Traveler ${travelerNo}: ${field.label} is required.`,
                "error"
              );
              return;
            }
          }
        }
      }

      if (otherDocsOn) {
        for (const f of otherDocs) {
          files.push({ field: { key: "otherDocument", kind: "other" }, file: f });
        }
      }
    }

    setUploadingState(uploadStateKey, true);
    try {
      const appId = booking._id || booking.id;
      
      if (files.length === 0) {
        // Only saving traveler name & GDrive link without files
        const { data } = await api.put(`/users/applications/${appId}`, {
          travelerUpdate: {
            travelerNo: travelerNoStr,
            travelerName: travelerName,
            gdriveLink: gdriveLinkForTraveler,
          }
        });
        
        if (data.success && data.application) {
          setLiveBooking(data.application);
          updateBookingDetails(appId, data.application);
          await fetchUserApplications();
          showToast(`Traveler ${travelerNo} details saved successfully!`, "success");
        }
      } else {
        // Uploading files and saving details
        const formData = new FormData();
        const documentsMeta = [];
        for (const { field, file } of files) {
          const ext = (file.name.split(".").pop() || "").toLowerCase();
          const safeExt = ext ? `.${ext}` : "";
          formData.append(
            "documents",
            new File([file], `traveler-${travelerNoStr}_${field.key}${safeExt}`, { type: file.type })
          );
          documentsMeta.push({
            docType: field.key,
            kind: field.kind || "required",
          });
        }
        formData.append("travelerNo", travelerNoStr);
        formData.append("travelerName", travelerName);
        formData.append("gdriveLink", gdriveLinkForTraveler);
        formData.append("documentsMeta", JSON.stringify(documentsMeta));

        const { data } = await api.post(`/users/applications/${appId}/documents`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        if (data.success && data.application) {
          setLiveBooking(data.application);
          updateBookingDetails(appId, data.application);
          const nextDocSuccesses = {};
          files.forEach(({ field }) => {
            if (field.key !== "otherDocument") {
              nextDocSuccesses[`${travelerNoStr}-${field.key}`] = true;
            }
          });
          setUploadedDocSuccesses((prev) => ({ ...prev, ...nextDocSuccesses }));
          const nextDocDetails = {};
          files.forEach(({ field }) => {
            if (field.key === "otherDocument") return;
            const traveler = Array.isArray(data.application?.travellerDocuments)
              ? data.application.travellerDocuments.find((e) => Number(e?.travelerNo) === Number(travelerNo))
              : null;
            if (traveler) {
              const docs = traveler.documents;
              const url = docs instanceof Map ? docs.get(field.key) : typeof docs?.get === "function" ? docs.get(field.key) : docs?.[field.key];
              if (url) {
                const details = traveler.documentDetails;
                const detail = details instanceof Map ? details.get(field.key) : typeof details?.get === "function" ? details.get(field.key) : details?.[field.key];
                nextDocDetails[`${travelerNoStr}-${field.key}`] = {
                  url,
                  fileName: detail?.fileName || String(url).split("/").pop() || field.label,
                  fileSize: Number(detail?.fileSize || 0),
                  mimeType: detail?.mimeType || "",
                };
              }
            }
          });
          if (Object.keys(nextDocDetails).length) {
            setUploadedDocDetails((prev) => ({ ...prev, ...nextDocDetails }));
          }
          setSelectedDocs((prev) => {
            const next = { ...prev };
            docFields.forEach((f) => { delete next[`${travelerNoStr}-${f.key}`]; });
            delete next[`${travelerNoStr}-passport`];
            delete next[`${travelerNoStr}-otherDocuments`];
            return next;
          });
          setUnlockedDocs((prev) => {
            const next = { ...prev };
            docFields.forEach((f) => { delete next[`${travelerNoStr}-${f.key}`]; });
            return next;
          });
          await fetchUserApplications();
          const successLabels = files.map(({ field, file }) => {
            if (field.key === "otherDocument") {
              return file.name || "Additional document";
            } else {
              const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return (field.label || "").replace(" Upload", "");
            }
          });

          if (successLabels.length === 1) {
            showToast(`${successLabels[0]} uploaded successfully!`, "success");
          } else if (successLabels.length > 1) {
            showToast(`Uploaded successfully: ${successLabels.join(", ")}!`, "success");
          }
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not upload documents.", "error");
    } finally {
      setUploadingState(uploadStateKey, false);
    }
  };

  const handleSaveSharedDriveLink = async () => {
    const linkValue = String(sharedDriveLink || "").trim();
    if (!linkValue) {
      showToast("Please enter a Google Drive folder link.", "error");
      return;
    }

    const uploadStateKey = "shared-gdrive";
    setUploadingState(uploadStateKey, true);
    const appId = booking._id || booking.id;
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        gdriveLink: linkValue,
      });

      if (data?.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        await fetchUserApplications();
        setSharedDriveLink(linkValue);
        showToast("Google Drive link saved successfully!", "success");
      }
    } catch (err) {
       showToast(err.response?.data?.message || "Could not save Google Drive link.", "error");
    } finally {
      setUploadingState(uploadStateKey, false);
    }
  };

  const handleRemoveSavedDocument = async (travelerNo, docKey, inputKey) => {
    const appId = booking?._id || booking?.id;
    if (!appId) return;
    setUploadingState(`traveler-upload-${travelerNo}`, true);
    setUploadingState(`traveler-doc-${travelerNo}-${docKey}`, true);
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        travelerUpdate: {
          travelerNo: String(travelerNo),
          removeDocumentTypes: [docKey],
        }
      });
      if (data.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        setUnlockedDocs((prev) => ({ ...prev, [inputKey]: true }));
        setUploadedDocSuccesses((prev) => {
          const next = { ...prev };
          delete next[inputKey];
          return next;
        });
        setUploadedDocDetails((prev) => { const n = { ...prev }; delete n[inputKey]; return n; });
        try {
          const key = getApplicationDocSuccessStorageKey(appId);
          if (key) { const raw = localStorage.getItem(key); if (raw) { const p = JSON.parse(raw); delete p[inputKey]; localStorage.setItem(key, JSON.stringify(p)); } }
          const detailsKey = `application-doc-details:${appId}`;
          const raw = localStorage.getItem(detailsKey);
          if (raw) { const p = JSON.parse(raw); delete p[inputKey]; localStorage.setItem(detailsKey, JSON.stringify(p)); }
        } catch { /* ignore */ }
        await fetchUserApplications();
        showToast("Document removed successfully.", "success");
      }
    } catch (err) {
      showToast("Could not remove document.", "error");
    } finally {
      setUploadingState(`traveler-upload-${travelerNo}`, false);
      setUploadingState(`traveler-doc-${travelerNo}-${docKey}`, false);
    }
  };

  const handleDeleteSavedOtherDoc = async (travelerNo, docIndex) => {
    const travelerNoStr = String(travelerNo);
    const savedOtherDocs = getSavedTravelerOtherDocuments(travelerNo);
    const updatedOtherDocs = savedOtherDocs.filter((_, idx) => idx !== docIndex);

    const appId = booking._id || booking.id;
    const travelerName = getSavedTravelerName(travelerNo);
    const gdriveLink = getSavedTravelerGdriveLink(travelerNo);
    const gdriveFurtherInfoLink = getSavedTravelerGdriveFurtherInfoLink(travelerNo);

    setUploadingState(`traveler-upload-${travelerNo}`, true);
    setUploadingState(`traveler-doc-${travelerNo}-${docKey}`, true);
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        travelerUpdate: {
          travelerNo: travelerNoStr,
          travelerName,
          gdriveLink,
          gdriveFurtherInfoLink,
          otherDocuments: updatedOtherDocs,
        }
      });
      if (data.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        await fetchUserApplications();
        showToast("Additional document deleted successfully.", "success");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not delete additional document.", "error");
    } finally {
      setUploadingState(`traveler-upload-${travelerNo}`, false);
      setUploadingState(`traveler-doc-${travelerNo}-${docKey}`, false);
    }
  };

  const handleSaveTravelerNameAndLink = async (travelerNo) => {
    const travelerNoStr = String(travelerNo);
    const travelerName = travelerNames[travelerNoStr] ?? getSavedTravelerName(travelerNo);
    const appId = booking._id || booking.id;
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        travelerUpdate: {
          travelerNo: travelerNoStr,
          travelerName,
        }
      });
      if (data.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        await fetchUserApplications();
        showToast(`Traveler ${travelerNo} details saved.`, "success");
      }
    } catch (err) {
      const serverMessage = err?.response?.data?.message || err?.response?.data?.error || (typeof err?.response?.data === "string" ? err.response.data : "");
      showToast(serverMessage || err?.message || "Could not save traveler details. Please try again.", "error");
    }
  };

  const handleSaveTravelerDriveLink = async (travelerNo, field = "main") => {
    if (!canUploadDocuments || !uploadSettings.enableGDriveUpload) return;
    if (field === "main") {
      await handleSaveSharedDriveLink();
      return;
    }
    const uploadStateKey = `traveler-drive-${travelerNo}-${field}`;

    const travelerNoStr = String(travelerNo);
    const travelerName =
      String(travelerNames[travelerNoStr] ?? getSavedTravelerName(travelerNo)).trim() ||
      `Traveler ${travelerNo}`;
    const gdriveLinkForTraveler = String(sharedDriveLink || getSharedDriveLink()).trim();
    const gdriveFurtherInfoLinkForTraveler = String(
      travelerGdriveFurtherInfoLinks[travelerNoStr] ?? getSavedTravelerGdriveFurtherInfoLink(travelerNo)
    ).trim();

    if (field === "main" && !gdriveLinkForTraveler) {
      showToast(`Traveler ${travelerNo}: Please paste a Google Drive link first.`, "error");
      return;
    }

    if (field === "further" && !gdriveFurtherInfoLinkForTraveler) {
      showToast(`Traveler ${travelerNo}: Please paste a further information link first.`, "error");
      return;
    }

    setUploadingState(uploadStateKey, true);
    try {
      const appId = booking._id || booking.id;
      const payload = {
        travelerNo: travelerNoStr,
        travelerName,
      };

      if (field === "main") {
        payload.gdriveLink = gdriveLinkForTraveler;
      } else {
        payload.gdriveFurtherInfoLink = gdriveFurtherInfoLinkForTraveler;
      }

      const { data } = await api.put(`/users/applications/${appId}`, {
        travelerUpdate: payload,
      });

      if (data?.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        await fetchUserApplications();
        showToast(
          field === "main"
            ? `Traveler ${travelerNo} Google Drive link uploaded.`
            : `Traveler ${travelerNo} further information link uploaded.`,
          "success"
        );
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not upload Google Drive link.", "error");
    } finally {
      setUploadingState(uploadStateKey, false);
    }
  };

  const persistTravelerDraft = async (travelerNo, options = {}) => {
    const { silent = true } = options;
    if (!canUploadDocuments) return null;

    const bookingSnapshot = bookingRef.current;
    const docFieldsSnapshot = docFieldsRef.current;
    const uploadSettingsSnapshot = uploadSettingsRef.current;
    const selectedDocsSnapshot = selectedDocsRef.current;
    const travelerNamesSnapshot = travelerNamesRef.current;
    const sharedDriveLinkSnapshot = String(sharedDriveLinkRef.current || "").trim();
    const travelerGdriveFurtherInfoLinksSnapshot = travelerGdriveFurtherInfoLinksRef.current;
    if (!bookingSnapshot) return null;

    const travelerNoStr = String(travelerNo);
    const travelerName =
      String(travelerNamesSnapshot[travelerNoStr] ?? getSavedTravelerName(travelerNo)).trim() ||
      `Traveler ${travelerNo}`;
    const gdriveLinkForTraveler = sharedDriveLinkSnapshot;
    const gdriveFurtherInfoLinkForTraveler = String(
      travelerGdriveFurtherInfoLinksSnapshot[travelerNoStr] ?? getSavedTravelerGdriveFurtherInfoLink(travelerNo)
    ).trim();
    const appId = bookingSnapshot._id || bookingSnapshot.id;

    const requiredFiles = uploadSettingsSnapshot.enableFileUpload
      ? docFieldsSnapshot
          .filter((field) => field.key !== "passport")
          .map((field) => ({
            field,
            file: selectedDocsSnapshot[`${travelerNoStr}-${field.key}`],
          }))
          .filter((entry) => entry.file instanceof File)
      : [];

    const passportFile = selectedDocsSnapshot[`${travelerNoStr}-passport`];
    if (passportFile instanceof File) {
      requiredFiles.push({
        field: { key: "passport", kind: "required", label: "Passport" },
        file: passportFile,
      });
    }

    const otherFiles = uploadSettingsSnapshot.enableFileUpload
      ? (Array.isArray(selectedDocsSnapshot[`${travelerNoStr}-otherDocuments`])
          ? selectedDocsSnapshot[`${travelerNoStr}-otherDocuments`].filter((file) => file instanceof File)
          : [])
      : [];
    const hasFileSelections = requiredFiles.length > 0 || otherFiles.length > 0;
    const hasUnsavedTextChanges =
      String(travelerName).trim() !== String(getSavedTravelerName(travelerNo)).trim() ||
      gdriveFurtherInfoLinkForTraveler !== String(getSavedTravelerGdriveFurtherInfoLink(travelerNo)).trim();

    if (!hasFileSelections && !hasUnsavedTextChanges) {
      return null;
    }

    let nextApplication = null;

    if (hasFileSelections) {
      const formData = new FormData();
      const documentsMeta = [];

      requiredFiles.forEach(({ field, file }) => {
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        const safeExt = ext ? `.${ext}` : "";
        formData.append(
          "documents",
          new File([file], `traveler-${travelerNoStr}_${field.key}${safeExt}`, { type: file.type })
        );
        documentsMeta.push({ docType: field.key, kind: "required" });
      });

      otherFiles.forEach((file) => {
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        const safeExt = ext ? `.${ext}` : "";
        formData.append(
          "documents",
          new File([file], `traveler-${travelerNoStr}_otherDocument${safeExt}`, { type: file.type })
        );
        documentsMeta.push({ docType: "otherDocument", kind: "other" });
      });

      formData.append("travelerNo", travelerNoStr);
      formData.append("travelerName", travelerName);
      formData.append("gdriveLink", gdriveLinkForTraveler);
      formData.append("gdriveFurtherInfoLink", gdriveFurtherInfoLinkForTraveler);
      formData.append("documentsMeta", JSON.stringify(documentsMeta));

      const { data } = await api.post(`/users/applications/${appId}/documents`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (data?.success && data.application) {
        nextApplication = data.application;
        const nextDocSuccesses = {};
        requiredFiles.forEach(({ field }) => {
          nextDocSuccesses[`${travelerNoStr}-${field.key}`] = true;
        });
        setUploadedDocSuccesses((prev) => ({ ...prev, ...nextDocSuccesses }));
        const nextDocDetails = {};
        requiredFiles.forEach(({ field }) => {
          const traveler = Array.isArray(data.application?.travellerDocuments)
            ? data.application.travellerDocuments.find((e) => Number(e?.travelerNo) === Number(travelerNo))
            : null;
          if (traveler) {
            const docs = traveler.documents;
            const url = docs instanceof Map ? docs.get(field.key) : typeof docs?.get === "function" ? docs.get(field.key) : docs?.[field.key];
            if (url) {
              const details = traveler.documentDetails;
              const detail = details instanceof Map ? details.get(field.key) : typeof details?.get === "function" ? details.get(field.key) : details?.[field.key];
              nextDocDetails[`${travelerNoStr}-${field.key}`] = {
                url,
                fileName: detail?.fileName || String(url).split("/").pop() || field.label,
                fileSize: Number(detail?.fileSize || 0),
                mimeType: detail?.mimeType || "",
              };
            }
          }
        });
        if (Object.keys(nextDocDetails).length) {
          setUploadedDocDetails((prev) => ({ ...prev, ...nextDocDetails }));
        }
        setUnlockedDocs((prev) => {
          const next = { ...prev };
          requiredFiles.forEach(({ field }) => {
            delete next[`${travelerNoStr}-${field.key}`];
          });
          return next;
        });
        setSelectedDocs((prev) => {
          const next = { ...prev };
          docFieldsSnapshot.forEach((field) => {
            delete next[`${travelerNoStr}-${field.key}`];
          });
          delete next[`${travelerNoStr}-passport`];
          delete next[`${travelerNoStr}-otherDocuments`];
          return next;
        });
      }
    } else {
      const { data } = await api.put(`/users/applications/${appId}`, {
        travelerUpdate: {
          travelerNo: travelerNoStr,
          travelerName,
          gdriveLink: gdriveLinkForTraveler,
          gdriveFurtherInfoLink: gdriveFurtherInfoLinkForTraveler,
        },
      });

      if (data?.success && data.application) {
        nextApplication = data.application;
      }
    }

    if (nextApplication && !silent) {
      showToast(`Traveler ${travelerNo} details saved.`, "success");
    }

    return nextApplication;
  };

  const handleAutoUploadTraveler = async (travelerNo, reason = "document") => {
    const uploadStateKey = `traveler-auto-${travelerNo}`;
    clearAutoUploadTimer(travelerNo);
    setUploadingState(uploadStateKey, true);

    try {
      const updatedApplication = await persistTravelerDraft(travelerNo, { silent: true });
      if (!updatedApplication) return;

      const appId = booking._id || booking.id;
      setLiveBooking(updatedApplication);
      updateBookingDetails(appId, updatedApplication);
      await fetchUserApplications();
      showToast(
        reason === "document"
          ? `Traveler ${travelerNo} documents uploaded successfully.`
          : `Traveler ${travelerNo} details saved successfully.`,
        "success"
      );
    } catch (err) {
      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        (typeof err?.response?.data === "string" ? err.response.data : "");
      showToast(serverMessage || err?.message || "Could not auto-upload traveler documents.", "error");
    } finally {
      setUploadingState(uploadStateKey, false);
    }
  };

  const resolvePayAmountRupees = (appDoc) => {
    const fromTotal = Number(appDoc?.totalAmount);
    if (Number.isFinite(fromTotal) && fromTotal > 0) return fromTotal;
    const count = Math.max(1, Number(appDoc?.travellerCount || 1));
    const service = SERVICE_FEE_PER_TRAVELLER * count;
    const gst = Math.round(service * GST_RATE);
    const fromServer = Number(appDoc?.fee);
    return Number.isFinite(fromServer) && fromServer > 0 ? fromServer : service + gst;
  };

  const getTravelDaysDelta = (iso) => {
    if (!iso) return Number.POSITIVE_INFINITY;
    const target = new Date(iso);
    if (Number.isNaN(target.getTime())) return Number.POSITIVE_INFINITY;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    return Math.round((target - now) / 86400000);
  };

  const toYmdString = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const openChangeDateModal = (targetBooking = booking, options = {}) => {
    if (!targetBooking) return;
    const todayYmd = toYmdString(new Date());
    const existingFrom = toYmdString(targetBooking.travelDate);
    const existingTo = toYmdString(targetBooking.returnDate);
    const delta = getTravelDaysDelta(targetBooking.travelDate);
    const defaultNotice =
      delta === 0
        ? `Your selected travel date (${formatOrdinalDate(targetBooking.travelDate)}) is today. Select a new travel date below if you want to reschedule before paying.`
        : `Your selected travel date (${formatOrdinalDate(targetBooking.travelDate)}) has already passed. Please select a future travel date to continue with payment.`;
    setDateModal({
      open: true,
      from: existingFrom && existingFrom >= todayYmd ? existingFrom : "",
      to: existingTo && existingTo >= todayYmd ? existingTo : "",
      notice: options.notice || defaultNotice,
      openPayAfterSave: Boolean(options.openPayAfterSave),
    });
  };

  const closeChangeDateModal = () => {
    if (dateUpdating) return;
    setDateModal({ open: false, from: "", to: "", notice: "", openPayAfterSave: false });
  };

  const handleSaveTravelDate = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId) return;
    if (!dateModal.from) {
      showToast("Please select a new departure date.", "error");
      return;
    }

    const shouldOpenPay = dateModal.openPayAfterSave;
    setDateUpdating(true);
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        travelDate: dateModal.from,
        returnDate: dateModal.to || null,
      });
      const updatedApplication = data?.application || {
        ...booking,
        travelDate: dateModal.from,
        returnDate: dateModal.to || null,
      };
      setLiveBooking(updatedApplication);
      updateBookingDetails(appId, updatedApplication);
      await fetchUserApplications();
      showToast("Travel date updated! You can proceed with payment now.", "success");
      setDateModal({ open: false, from: "", to: "", notice: "", openPayAfterSave: false });
      if (shouldOpenPay && termsAccepted) {
        handleProceedToPaymentSummary();
      }
    } catch (error) {
      showToast(error.response?.data?.message || "Could not update travel date.", "error");
    } finally {
      setDateUpdating(false);
    }
  };

  const handleOpenPaymentTerms = () => {
    setTermsPromptAndPay(false);
    setTermsModalOpen(true);
  };

  const handleProceedToPaymentSummary = async ({ bypassTermsCheck = false } = {}) => {
    if (booking?.paymentStatus !== "completed" && getTravelDaysDelta(booking?.travelDate) < 0) {
      openChangeDateModal(booking, {
        openPayAfterSave: true,
        notice: `Your selected travel date (${formatOrdinalDate(booking?.travelDate)}) has already passed. Please select a future travel date to continue with payment.`,
      });
      return;
    }
    if (!bypassTermsCheck && !termsAccepted) {
      setTermsPromptAndPay(true);
      setTermsModalOpen(true);
      return;
    }
    if (!razorpayReady) {
      showToast(razorpayMessage || "Payment is not available right now.", "error");
      return;
    }

    const summarySyncKey = "summary-sync";
    setUploadingState(summarySyncKey, true);
    setPaying(true);

    try {
      const appId = booking._id || booking.id;
      let latestApplication = null;
      let savedSomething = false;

      for (const traveler of travelers) {
        const updatedApplication = await persistTravelerDraft(traveler.travelerNo, { silent: true });
        if (updatedApplication) {
          latestApplication = updatedApplication;
          savedSomething = true;
        }
      }

      if (savedSomething && latestApplication) {
        setLiveBooking(latestApplication);
        updateBookingDetails(appId, latestApplication);
        await fetchUserApplications();
        showToast("Latest traveler uploads were saved.", "success");
      }

      const applicationForPayment = latestApplication || booking;
      const amountRupees = resolvePayAmountRupees(applicationForPayment);

      await openRazorpayForApplication({
        applicationId: appId,
        amountRupees,
        description: `${applicationForPayment?.countryName || "Visa"} - service fee`,
        applicantName: user?.name || "Applicant",
        applicantEmail: user?.email || "",
        onSuccess: async () => {
          setTermsModalOpen(false);
          try {
            const { data: refreshed } = await api.get(`/users/applications/${encodeURIComponent(appId)}`);
            if (refreshed?.application) {
              setLiveBooking(refreshed.application);
              updateBookingDetails(appId, refreshed.application);
            }
          } catch {
            /* non-blocking */
          }
          await fetchUserApplications().catch(() => {});
          showToast("Payment successful!", "success");
          navigate(`/dashboard/application/${encodeURIComponent(appId)}`, { replace: true });
        },
        onDismiss: async () => {
          setTermsModalOpen(false);
          try {
            const { data: refreshed } = await api.get(`/users/applications/${encodeURIComponent(appId)}`);
            if (refreshed?.application) {
              setLiveBooking(refreshed.application);
              updateBookingDetails(appId, refreshed.application);
            }
          } catch {
            /* non-blocking */
          }
          await fetchUserApplications().catch(() => {});
          showToast("Payment was not completed. Your draft is saved and you can retry anytime.", "info");
        },
        onFailure: async (message) => {
          setTermsModalOpen(false);
          try {
            const { data: refreshed } = await api.get(`/users/applications/${encodeURIComponent(appId)}`);
            if (refreshed?.application) {
              setLiveBooking(refreshed.application);
              updateBookingDetails(appId, refreshed.application);
            }
          } catch {
            /* non-blocking */
          }
          await fetchUserApplications().catch(() => {});
          showToast(message || "Payment failed. Your application is saved — please retry.", "error");
        },
      });
    } catch (err) {
      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        (typeof err?.response?.data === "string" ? err.response.data : "");
      showToast(serverMessage || err?.message || "Could not start payment.", "error");
    } finally {
      setUploadingState(summarySyncKey, false);
      setPaying(false);
    }
  };

  const handleSaveApplicantNotes = async () => {
    if (!canSaveApplicantNotes) return;
    setNotesSaving(true);
    try {
      const appId = booking._id || booking.id;
      const { data } = await api.put(`/users/applications/${appId}`, { applicantNotes: activeApplicantNotes });
      if (data?.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        setApplicantNotesDraft("");
        await fetchUserApplications();
        showToast("Further information saved.", "success");
      } else {
        showToast(data?.message || "Could not save.", "error");
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Could not save further information.", "error");
    } finally {
      setNotesSaving(false);
    }
  };

  const notesDirty =
    String(activeApplicantNotes).trim().length > 0 &&
    activeApplicantNotes !== bookingApplicantNotes;
  const showFurtherInfoCard =
    booking.status !== "rejected" &&
    (canSaveApplicantNotes ||
      String(booking.applicantNotes || "").trim().length > 0 ||
      (canUploadDocuments && uploadSettings.enableGDriveUpload) ||
      (canUploadDocuments && uploadSettings.enableFileUpload));

  const savedDriveLink = String(getSharedDriveLink() || "").trim();
  const driveLinkSaved = Boolean(savedDriveLink);
  const uploadedPassportCount = travelers.filter((traveler) => {
    const tNo = traveler.travelerNo;
    const tNoStr = String(tNo);
    const savedDocuments = getSavedTravelerDocuments(tNo);
    const passportInputKey = `${tNoStr}-passport`;
    const selectedPassport = selectedDocs[passportInputKey];
    return !selectedPassport && hasEffectiveTravelerDocument(tNo, "passport", savedDocuments);
  }).length;
  const travellerDocsArr = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
  const approvedTravelersCount =
    travelerCount > 0
      ? Array.from({ length: travelerCount }, (_, i) => i + 1).filter((tNo) => {
          const td = travellerDocsArr.find((t) => Number(t.travelerNo) === tNo);
          return td?.status === "approved" || Boolean(td?.visaFilePath);
        }).length
      : 0;
  const rejectedTravelersCount =
    travelerCount > 0
      ? Array.from({ length: travelerCount }, (_, i) => i + 1).filter((tNo) => {
          const td = travellerDocsArr.find((t) => Number(t.travelerNo) === tNo);
          return td?.status === "rejected";
        }).length
      : 0;
  const cancelledTravelersCount =
    travelerCount > 0
      ? Array.from({ length: travelerCount }, (_, i) => i + 1).filter((tNo) => {
          const td = travellerDocsArr.find((t) => Number(t.travelerNo) === tNo);
          return td?.status === "cancelled";
        }).length
      : 0;
  const allTravelersApproved = travelerCount > 0 && approvedTravelersCount === travelerCount;
  const isPartiallyApproved = approvedTravelersCount > 0 && approvedTravelersCount < travelerCount;
  const allTravelersRejected = travelerCount > 0 && rejectedTravelersCount === travelerCount;
  const isPartiallyRejected =
    approvedTravelersCount === 0 && rejectedTravelersCount > 0 && rejectedTravelersCount < travelerCount;
  const isPartiallyCancelled =
    approvedTravelersCount === 0 &&
    rejectedTravelersCount === 0 &&
    cancelledTravelersCount > 0 &&
    cancelledTravelersCount < travelerCount;
  const allTravelersHaveVisa =
    travelerCount > 0 &&
    Array.from({ length: travelerCount }, (_, i) => i + 1).every((tNo) => {
      const td = travellerDocsArr.find((t) => Number(t.travelerNo) === tNo);
      return Boolean(td?.visaFilePath);
    });

  const isPaymentDone = booking.paymentStatus === "completed" || booking.paymentStatus === "partial_refund";
  const isRefunded = booking.paymentStatus === "refunded";
  const isPartialRefund = booking.paymentStatus === "partial_refund";
  const isPaidOrRefunded = isPaymentDone || isRefunded;
  const isPaymentFailed = !isPaidOrRefunded && booking.paymentStatus === "failed";
  const isPaymentCancelled =
    !isPaidOrRefunded &&
    booking.paymentStatus === "pending_payment" &&
    booking.lastPaymentAttempt?.status === "cancelled";
  const hasUnsuccessfulPaymentAttempt = isPaymentFailed || isPaymentCancelled;
  const refundedAmountValue = Number(
    booking.refundAmount || (isRefunded ? (booking.totalAmount ?? booking.fee ?? 0) : 0)
  );
  const hasRefund = isRefunded || isPartialRefund || refundedAmountValue > 0;
  const effectiveBookingStatus =
    allTravelersApproved && booking.status !== "rejected" && booking.status !== "cancelled"
      ? "approved"
      : isPartiallyApproved && booking.status !== "cancelled"
        ? "partial_approved"
        : allTravelersRejected
          ? "rejected"
          : booking.status;
  const isApprovedOrVisaReady =
    effectiveBookingStatus === "approved" ||
    effectiveBookingStatus === "partial_approved" ||
    Boolean(booking.visaFilePath);
  const isTerminalOrSettled =
    isPaidOrRefunded ||
    isApprovedOrVisaReady ||
    effectiveBookingStatus === "cancelled" ||
    effectiveBookingStatus === "rejected";
  const travelDelta = getTravelDaysDelta(booking.travelDate);
  const isTravelDatePassed = !isTerminalOrSettled && travelDelta < 0;
  const canUpdateTravelDate = !isTerminalOrSettled && travelDelta <= 0;
  const isAllApprovedForVisa =
    allTravelersApproved ||
    allTravelersHaveVisa ||
    (effectiveBookingStatus === "approved" && !isPartiallyApproved) ||
    (Boolean(booking.visaFilePath) && !isPartiallyApproved && !hasAnyPerTravelerDecision);
  const isDocsDone =
    allTravelersComplete ||
    derivedApplicationProgress.allDocumentsUploaded ||
    (uploadedPassportCount === travelerCount && (!uploadSettings.enableGDriveUpload || driveLinkSaved));
  const isVisaStepComplete = isAllApprovedForVisa;
  const isDocsStepDone = isDocsDone || isAllApprovedForVisa;
  const isPaymentStepDone = isPaidOrRefunded || isAllApprovedForVisa || isPartiallyApproved;
  const progressStepsDone = [true, isPaymentStepDone, isDocsStepDone, isAllApprovedForVisa, isVisaStepComplete];
  const activeProgressIndex = progressStepsDone.indexOf(false);

  const firstTravelerDoc = travellerDocsArr.find((t) => Number(t.travelerNo) === 1);
  const anyTravelerHasOwnVisa = travellerDocsArr.some((t) => Boolean(t?.visaFilePath));
  const topSingleVisaPath =
    travelerCount === 1
      ? booking.visaFilePath || firstTravelerDoc?.visaFilePath || ""
      : booking.visaFilePath && !anyTravelerHasOwnVisa
        ? booking.visaFilePath
        : "";
  const topSingleVisaName =
    (booking.visaFilePath && booking.visaFileName) ||
    (travelerCount === 1 ? firstTravelerDoc?.visaFileName : "") ||
    (topSingleVisaPath ? topSingleVisaPath.split("/").pop() : "visa.pdf");
  const statusChipClass =
    effectiveBookingStatus === "approved" || effectiveBookingStatus === "partial_approved"
      ? "c-ok"
      : effectiveBookingStatus === "rejected" ||
          effectiveBookingStatus === "cancelled" ||
          isPartiallyRejected ||
          isPartiallyCancelled ||
          isPaymentFailed
        ? "c-err"
        : detailsHeaderStatus === "review"
          ? "c-rev"
          : detailsHeaderStatus === "doc_pending" || detailsHeaderStatus === "drive_link_pending"
            ? "c-doc"
            : isPaymentDone
              ? "c-rev"
              : "c-pay";
  const statusChipLabel =
    effectiveBookingStatus === "approved"
      ? dashCopy.approvedLabel || "Approved"
      : effectiveBookingStatus === "partial_approved"
        ? `${approvedTravelersCount}/${travelerCount} Approved`
        : effectiveBookingStatus === "cancelled"
          ? "Cancelled"
          : effectiveBookingStatus === "rejected"
            ? dashCopy.rejectedFilterLabel || "Rejected"
            : isPartiallyRejected
              ? `${rejectedTravelersCount}/${travelerCount} Rejected`
              : isPartiallyCancelled
                ? `${cancelledTravelersCount}/${travelerCount} Cancelled`
                : booking.paymentStatus === "refunded"
                  ? "Refunded"
                  : isPaymentFailed
                    ? "Payment Failed"
                    : isPaymentCancelled
                      ? "Payment Cancelled"
                      : detailsHeaderStatus === "pending_payment"
                        ? dashCopy.pendingPaymentChipText || "Pending Payment"
                        : detailsHeaderStatus === "review" || detailsHeaderStatus === "under_review"
                          ? dashCopy.underReviewLabel || "Under Review"
                          : dashCopy.detailsPendingUploadDocText || "Pending Upload Doc";
  const underReviewLabel = dashCopy.underReviewLabel || "Under Review";
  const pendingUploadLabel = dashCopy.detailsPendingUploadDocText || "Pending Upload Doc";
  const hasAnyUnderReviewTraveler =
    booking?.status !== "cancelled" &&
    booking?.paymentStatus !== "refunded" &&
    travelers.some((traveler) => {
      const tNo = traveler.travelerNo;
      const tNoStr = String(tNo);
      const td = travellerDocsArr.find((t) => Number(t.travelerNo) === tNo);
      const tStatus = String(td?.status || "").toLowerCase();
      const isTApproved =
        tStatus === "approved" ||
        Boolean(td?.visaFilePath) ||
        (booking?.status === "approved" &&
          !isPartiallyApproved &&
          !hasAnyPerTravelerDecision &&
          tStatus !== "rejected" &&
          tStatus !== "cancelled");
      const isTRejected = !isTApproved && tStatus === "rejected";
      const isTCancelled = !isTApproved && tStatus === "cancelled";
      const isTSubmitted = !isTApproved && !isTRejected && !isTCancelled && tStatus === "submitted";
      if (isTApproved || isTRejected || isTCancelled || isTSubmitted) return false;
      const savedDocs = getSavedTravelerDocuments(tNo);
      const docsUploaded = uploadSettings.enableFileUpload
        ? docFields.every(
            (field) =>
              !selectedDocs[`${tNoStr}-${field.key}`] &&
              hasEffectiveTravelerDocument(tNo, field.key, savedDocs)
          )
        : !selectedDocs[`${tNoStr}-passport`] &&
          hasEffectiveTravelerDocument(tNo, "passport", savedDocs);
      return isPaymentDone && (tStatus === "review" || tStatus === "under_review" || docsUploaded);
    });
  const useUnderReviewAsPrimary =
    hasAnyUnderReviewTraveler &&
    effectiveBookingStatus !== "approved" &&
    effectiveBookingStatus !== "partial_approved" &&
    effectiveBookingStatus !== "rejected" &&
    effectiveBookingStatus !== "cancelled" &&
    !isPartiallyRejected &&
    !isPartiallyCancelled &&
    isPaymentDone &&
    !isPaymentFailed &&
    !isPaymentCancelled;
  const resolvedStatusChipClass = useUnderReviewAsPrimary ? "c-rev" : statusChipClass;
  const resolvedStatusChipLabel = useUnderReviewAsPrimary ? underReviewLabel : statusChipLabel;
  const hasPendingUnapprovedDoc = travelers.some((traveler) => {
    const tNo = traveler.travelerNo;
    const tNoStr = String(tNo);
    const td = travellerDocsArr.find((t) => Number(t.travelerNo) === tNo);
    const tStatus = String(td?.status || "").toLowerCase();
    const isTApproved =
      tStatus === "approved" ||
      Boolean(td?.visaFilePath) ||
      (booking?.status === "approved" &&
        !isPartiallyApproved &&
        !hasAnyPerTravelerDecision &&
        tStatus !== "rejected" &&
        tStatus !== "cancelled");
    const isTCancelled = !isTApproved && tStatus === "cancelled";
    if (isTApproved || isTCancelled) return false;
    const savedDocs = getSavedTravelerDocuments(tNo);
    if (uploadSettings.enableFileUpload) {
      return docFields.some(
        (field) =>
          !selectedDocs[`${tNoStr}-${field.key}`] &&
          !hasEffectiveTravelerDocument(tNo, field.key, savedDocs)
      );
    }
    return (
      !selectedDocs[`${tNoStr}-passport`] &&
      !hasEffectiveTravelerDocument(tNo, "passport", savedDocs)
    );
  });
  const showPendingUploadChip =
    canUploadDocuments &&
    hasPendingUnapprovedDoc &&
    resolvedStatusChipLabel !== pendingUploadLabel;
  const showUnderReviewAllDocsChip =
    !hasPendingUnapprovedDoc &&
    hasAnyUnderReviewTraveler &&
    isPaymentDone &&
    booking?.status !== "cancelled" &&
    !isRefunded &&
    resolvedStatusChipLabel !== underReviewLabel;
  const requiredDriveDocs = visibleRequiredDocFields.filter((field) => field.key !== "passport");
  const optionalDriveDocs = visibleOtherDocFields;

  const handleAddTraveler = async (e) => {
    e?.preventDefault?.();
    const cleanName = String(newTravelerName || "").trim();
    if (!cleanName) {
      showToast("Please enter the traveler's full name.", "error");
      return;
    }
    const appId = booking?._id || booking?.id;
    if (!appId) return;
    setSavingNewTraveler(true);
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        addTraveler: { travelerName: cleanName },
      });
      if (data?.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        await fetchUserApplications();
        setNewTravelerName("");
        setAddingTraveler(false);
        showToast(
          `Traveler "${cleanName}" added! Updated total: ₹${Number(data.application.totalAmount ?? data.application.fee ?? 0).toLocaleString("en-IN")}`,
          "success"
        );
      } else {
        showToast(data?.message || "Could not add traveler.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not add traveler.", "error");
    } finally {
      setSavingNewTraveler(false);
    }
  };

  const handleRemoveTraveler = async (targetNo, targetName) => {
    const appId = booking?._id || booking?.id;
    if (!appId || travelerCount <= 1 || isTerminalOrSettled) return;
    setRemovingTravelerNo(targetNo);
    try {
      const { data } = await api.put(`/users/applications/${appId}`, {
        removeTravelerNo: targetNo,
      });
      if (data?.success && data.application) {
        setLiveBooking(data.application);
        updateBookingDetails(appId, data.application);
        setSelectedDocs({});
        setUnlockedDocs({});
        setDocErrors({});
        setUploadedDocSuccesses(buildSuccessMapFromApplication(data.application));
        await fetchUserApplications();
        showToast(
          `Removed ${targetName || `Traveler ${targetNo}`}. Updated total: ₹${Number(data.application.totalAmount ?? data.application.fee ?? 0).toLocaleString("en-IN")}`,
          "success"
        );
      } else {
        showToast(data?.message || "Could not remove traveler.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not remove traveler.", "error");
    } finally {
      setRemovingTravelerNo(null);
    }
  };

  const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return (
    <div className="ad-page">
      <Navbar />
      <main className="ad-main">
        <div className="ad-back-row">
          <button onClick={handleBack} type="button" className="ad-back group">
            <ArrowLeft size={18} className="group-hover:-translate-x-[3px] transition-transform duration-150" />
            <span>{dashCopy.detailsBackToAppsText || "Back to applications"}</span>
          </button>
        </div>

        <div className="ad-sp">
          {/* Left Sticky Accent Panel */}
          <aside className="ad-card ad-gpn">
            <div className="flex items-center gap-3.5">
              <div className="ad-flg">
                <CountryFlagBadge
                  countryName={booking.countryName}
                  flagEmoji={booking.flagEmoji}
                  sizeClass="h-9 w-9"
                  className="text-2xl"
                />
              </div>
              <div className="min-w-0">
                <div className="ad-gpn-eyebrow">{dashCopy.detailsEyebrowText || "Application Details"}</div>
                <h2 className="ad-gpn-title">{booking.countryName}</h2>
              </div>
            </div>

            <div className="my-1.5 flex flex-wrap items-center gap-2">
              <span className={`ad-chip ${resolvedStatusChipClass}`}>{resolvedStatusChipLabel}</span>
              {showUnderReviewAllDocsChip && (
                <span className="ad-chip c-rev">{underReviewLabel}</span>
              )}
              {showPendingUploadChip && (
                <span className="ad-chip c-doc">{pendingUploadLabel}</span>
              )}
              {hasRefund && resolvedStatusChipLabel !== "Refunded" && (
                <span className={`ad-chip ${booking.paymentStatus === "refund_pending" ? "c-pay" : "c-ok"}`}>
                  {booking.paymentStatus === "refund_pending"
                    ? "Refund Pending"
                    : isPartialRefund
                      ? "Partial Refund"
                      : "Refunded"}
                </span>
              )}
            </div>

            <div className="ad-rows">
              <div>
                <span>{dashCopy.detailsDestinationLabel || "Destination"}</span>
                <b>{booking.countryName}</b>
              </div>
              <div>
                <span>{dashCopy.detailsVisaTypeLabel || "Visa Type"}</span>
                <b>{booking.visaType || "N/A"}</b>
              </div>
              <div>
                <span>{dashCopy.detailsAppIdLabel || "Application ID"}</span>
                <b>{booking.applicationId || booking._id || booking.id}</b>
              </div>
              <div>
                <span>{dashCopy.detailsAppliedOnLabel || "Applied On"}</span>
                <b>{formatOrdinalDate(booking.appliedAt || booking.createdAt)}</b>
              </div>
              <div>
                <span>{dashCopy.detailsTravelDateLabel || "Travel Date"}</span>
                <b>{booking.travelDate ? formatOrdinalDate(booking.travelDate) : "N/A"}</b>
              </div>
              <div>
                <span>{dashCopy.detailsReturnDateLabel || "Return Date"}</span>
                <b>{booking.returnDate ? formatOrdinalDate(booking.returnDate) : (dashCopy.detailsNotSpecifiedText || "Not specified")}</b>
              </div>
              {isPaidOrRefunded && (
                <>
                  <div>
                    <span>{dashCopy.detailsPaymentStatusLabel || "Payment Status"}</span>
                    <b>
                      {isRefunded
                        ? "Refunded"
                        : isPartialRefund
                          ? "Partial Refund"
                          : booking.paymentStatus === "refund_pending"
                            ? "Refund Pending"
                            : (dashCopy.detailsPaymentCompletedText || "Completed")}
                    </b>
                  </div>
                  <div>
                    <span>{dashCopy.detailsTransactionIdLabel || "Transaction ID"}</span>
                    <b className="font-mono text-xs">{booking.transactionId || "N/A"}</b>
                  </div>
                  <div>
                    <span>{dashCopy.detailsPaymentMethodLabel || "Payment Method"}</span>
                    <b>{booking.paymentMethod || "Razorpay"}</b>
                  </div>
                </>
              )}
              {!isPaidOrRefunded && (
                <div>
                  <span>{dashCopy.detailsPaymentStatusLabel || "Payment Status"}</span>
                  <b>
                    {isPaymentFailed
                      ? "Payment Failed"
                      : isPaymentCancelled
                        ? "Checkout Cancelled"
                        : "Pending Payment"}
                  </b>
                </div>
              )}
              <div>
                <span>{dashCopy.detailsTravellersLabel || "Travellers"}</span>
                <b>{travelerCount}</b>
              </div>
            </div>

            <div className="mt-auto pt-2.5">
              <div className="inline-block">
                <div className="relative inline-flex items-center gap-1.5 text-xs">
                  <span className="text-white/90">
                    {isPaidOrRefunded ? (dashCopy.detailsAmountPaidLabel || "Amount paid") : (dashCopy.detailsAmountDueLabel || "Amount due")}
                  </span>
                  <span
                    tabIndex={0}
                    aria-label="Fee breakdown"
                    className="peer inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-white/50 text-white/90 transition hover:bg-white/20 hover:text-white focus:outline-none"
                  >
                    <Info size={11} />
                  </span>
                  <div className="pointer-events-none invisible absolute bottom-full left-0 z-50 mb-2 w-64 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-left text-[#1e293b] opacity-0 shadow-xl transition duration-200 peer-hover:visible peer-hover:opacity-100 peer-focus:visible peer-focus:opacity-100 sm:bottom-0 sm:left-full sm:mb-0 sm:ml-2.5">
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-3 text-[#475569]">
                        <span>
                          {dashCopy.govFeeLabel || "Government Fee"}
                          {travelerCount > 1 ? ` x${travelerCount}` : ""}
                        </span>
                        <span className="font-semibold text-[#0f172a]">
                          {"\u20B9"}{Number(booking.governmentFeeTotal || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-[#475569]">
                        <span>
                          {dashCopy.serviceFeeLabel || "Our Service Fee"}
                          {travelerCount > 1 ? ` x${travelerCount}` : ""}
                        </span>
                        <span className="font-semibold text-[#0f172a]">
                          {"\u20B9"}{Number(booking.serviceFeeTotal || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-[#475569]">
                        <span>{dashCopy.gstLabel || "GST"}</span>
                        <span className="font-semibold text-[#0f172a]">
                          {"\u20B9"}{Number(booking.gstAmount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      {(() => {
                        const rawFeeSum =
                          Number(booking.governmentFeeTotal || 0) +
                          Number(booking.serviceFeeTotal || 0) +
                          Number(booking.gstAmount || 0);
                        const finalPaid = Number(booking.totalAmount ?? booking.fee ?? 0);
                        const explicitDiscount = Number(booking.discountAmount || 0);
                        const discountVal =
                          explicitDiscount > 0
                            ? explicitDiscount
                            : rawFeeSum > finalPaid &&
                                (Boolean(booking.couponCode) || Number(booking.originalFee || 0) > finalPaid)
                              ? Math.max(0, rawFeeSum - finalPaid)
                              : 0;
                        if (discountVal <= 0) return null;
                        const originalTotal =
                          Number(booking.originalFee || 0) > finalPaid
                            ? Number(booking.originalFee)
                            : rawFeeSum > finalPaid
                              ? rawFeeSum
                              : finalPaid + discountVal;
                        return (
                          <>
                            <div className="border-t border-slate-100 pt-1.5 flex items-center justify-between gap-3 text-[#475569]">
                              <span>Subtotal</span>
                              <span className="font-semibold text-[#0f172a]">
                                {"\u20B9"}{originalTotal.toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3 text-emerald-700">
                              <span>
                                {dashCopy.couponDiscountLabel || "Discount"}
                                {booking.couponCode ? ` (${booking.couponCode})` : ""}
                              </span>
                              <span className="font-semibold">
                                -{"\u20B9"}{discountVal.toLocaleString("en-IN")}
                              </span>
                            </div>
                          </>
                        );
                      })()}
                      <div className="border-t border-slate-200 pt-2 flex items-center justify-between gap-3 font-bold text-[#0f172a]">
                        <span>{dashCopy.totalAmountLabel || "Total Amount"}</span>
                        <span>{"\u20B9"}{Number(booking.totalAmount ?? booking.fee ?? 0).toLocaleString("en-IN")}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="ad-big cursor-default">
                  {"\u20B9"}{Number(booking.totalAmount ?? booking.fee ?? 0).toLocaleString("en-IN")}
                </div>
              </div>

              {isPaidOrRefunded && (
                <button
                  type="button"
                  onClick={handleDownloadReceipt}
                  disabled={downloadingReceipt}
                  className="ad-btn sec wide mb-3"
                >
                  {downloadingReceipt ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Download size={16} />
                  )}
                  {downloadingReceipt ? "Preparing receipt..." : (dashCopy.detailsDownloadReceiptText || "Download receipt")}
                </button>
              )}

              {topSingleVisaPath && (
                <button
                  type="button"
                  onClick={() =>
                    setDocumentPreview({
                      url: getFileUrl(topSingleVisaPath),
                      fileName: topSingleVisaName || "Visa File",
                      type: "application/pdf",
                    })
                  }
                  className="ad-btn sec wide mb-3"
                >
                  <Download size={16} />
                  {dashCopy.detailsOpenVisaFileText || "Open Visa File"}
                </button>
              )}

              {!hasRefund && effectiveBookingStatus === "cancelled" && (
                <div className="mb-3 rounded-[14px] border border-white/15 bg-white/12 p-3.5 text-xs leading-relaxed text-white">
                  <strong>Application Cancelled</strong>
                  {booking.refundReason || booking.adminRemark ? (
                    <div className="mt-1 opacity-90">{booking.refundReason || booking.adminRemark}</div>
                  ) : null}
                </div>
              )}

              {!isTerminalOrSettled && (
                <div ref={inlinePayCardRef} className="flex flex-col gap-2">
                  <label className="ad-terms">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                    />
                    <span>
                      {dashCopy.detailsTermsPrefixText || "I agree to the"}{" "}
                      <button type="button" onClick={handleOpenPaymentTerms}>
                        {dashCopy.detailsTermsLinkText || "Terms & Conditions"}
                      </button>{" "}
                      {dashCopy.detailsTermsSuffixText || "and understand that the amount above covers service charges only."}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="ad-btn pri wide"
                    disabled={summarySyncing || paying || docUploading || !termsAccepted}
                    onClick={handleProceedToPaymentSummary}
                  >
                    {summarySyncing || paying ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <CreditCard size={16} />
                    )}
                    {summarySyncing || paying
                      ? "Processing..."
                      : isPaymentFailed
                        ? "Retry Payment"
                        : isPaymentCancelled
                          ? "Complete Payment"
                          : (dashCopy.detailsProceedToPaymentText || "Proceed to Payment")}
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Right Main Column */}
          <div>
            {topSingleVisaPath && (
              <section className="ad-visa-banner" aria-label="Approved Visa File">
                <div className="ad-visa-banner-left">
                  <span className="ad-visa-ic">
                    <CheckCircle size={22} />
                  </span>
                  <div className="min-w-0">
                    <div className="ad-visa-eyebrow">{dashCopy.detailsVisaBannerEyebrow || "Visa Approved & Received"}</div>
                    <div className="ad-visa-title">{dashCopy.detailsVisaBannerTitle || "Your approved visa is ready"}</div>
                    <div className="ad-visa-file">
                      {topSingleVisaName}
                    </div>
                  </div>
                </div>
                <div className="ad-visa-actions">
                  <button
                    type="button"
                    className="ad-btn sec sm"
                    onClick={() =>
                      setDocumentPreview({
                        url: getFileUrl(topSingleVisaPath),
                        fileName: topSingleVisaName || "Visa File",
                        type: "application/pdf",
                      })
                    }
                  >
                    <Eye size={14} />
                    {dashCopy.detailsPreviewButtonText || "Preview"}
                  </button>
                  <button
                    type="button"
                    className="ad-btn pri sm"
                    onClick={async () => {
                      const fileUrl = getFileUrl(topSingleVisaPath);
                      const dlName = topSingleVisaName || "visa.pdf";
                      try {
                        const res = await fetch(fileUrl);
                        if (!res.ok) throw new Error("fetch failed");
                        const blob = await res.blob();
                        const blobUrl = URL.createObjectURL(blob);
                        const link = document.createElement("a");
                        link.href = blobUrl;
                        link.download = dlName;
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                        URL.revokeObjectURL(blobUrl);
                      } catch {
                        const link = document.createElement("a");
                        link.href = fileUrl;
                        link.download = dlName;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                      }
                    }}
                  >
                    <Download size={14} />
                    {dashCopy.downloadVisaButtonText || "Download visa"}
                  </button>
                </div>
              </section>
            )}

            {/* Update/Expired Travel Date Banner for Unpaid Applications */}
            {canUpdateTravelDate && (
              <section className="ad-expired-banner" aria-label="Travel date notice">
                <div className="ad-expired-info">
                  <span className="ad-expired-ic" aria-hidden="true">
                    <AlertTriangle size={18} />
                  </span>
                  <div className="ad-expired-text">
                    <strong>
                      {travelDelta === 0
                        ? `Travel date is today (${formatOrdinalDate(booking.travelDate)})`
                        : `${dashCopy.travelDatePassedText || "Travel date passed"} (${formatOrdinalDate(booking.travelDate)})`}
                    </strong>
                    <span>
                      {travelDelta === 0
                        ? "Update your travel date before payment if you need more processing time."
                        : dashCopy.expiredDateSubtitle || "Update your travel date before completing payment."}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="ad-change-date-btn"
                  onClick={() => openChangeDateModal(booking)}
                >
                  <Calendar size={15} />
                  {dashCopy.updateTravelDateButtonText || "Update travel date"}
                </button>
              </section>
            )}

            {/* 1. Application Progress */}
            <section className="ad-card ad-sec">
              <h2 className="ad-sh">
                <CheckCircle size={20} />
                {dashCopy.detailsProgressTitle || "Application progress"}
              </h2>
              <ol className="ad-pg" aria-label="Application progress">
                {[
                  dashCopy.stepAppliedLabel || "Applied",
                  dashCopy.stepPaymentLabel || "Payment",
                  dashCopy.stepDocumentsLabel || "Documents",
                  dashCopy.stepReviewLabel || "Review",
                  dashCopy.stepVisaLabel || "Visa",
                ].map((label, idx, arr) => {
                  const isDone = activeProgressIndex === -1 || idx < activeProgressIndex;
                  const isNow = idx === activeProgressIndex;
                  const isBarDone = activeProgressIndex === -1 || idx < activeProgressIndex;
                  const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return (
                    <li
                      key={label}
                      className={`ad-pg-step ${isDone ? "done" : isNow ? "now" : ""}`}
                    >
                      <span className="ad-pg-dot" aria-hidden="true" />
                      <span className="ad-pg-lbl">{label}</span>
                      {idx < arr.length - 1 && (
                        <span
                          className={`ad-pg-bar ${isBarDone ? "done" : ""}`}
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Payment Unsuccessful / Cancelled Card (Right Column) */}
            {hasUnsuccessfulPaymentAttempt && !isTerminalOrSettled && (() => {
              const dueValue = Number(booking.totalAmount ?? booking.fee ?? 0);
              const attemptInfo = booking.lastPaymentAttempt || {};
              const attemptReason = String(attemptInfo.reason || "").trim();
              const attemptPaymentId = String(attemptInfo.paymentId || "").trim();
              const attemptDate = attemptInfo.attemptedAt ? formatOrdinalDate(attemptInfo.attemptedAt) : "";

              return (
                <section className="ad-card ad-sec" aria-label="Payment Incomplete">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <h2 className="ad-sh" style={{ margin: 0 }}>
                        <AlertTriangle size={20} />
                        {isPaymentFailed ? "Payment Unsuccessful" : "Payment Incomplete"}
                      </h2>
                      <p className="text-xs opacity-75 mt-0.5 pl-8">
                        {isPaymentFailed
                          ? "Your payment could not be completed. Your visa details are safely saved — retry anytime."
                          : "Checkout was closed before payment was completed. Your draft is saved — complete payment anytime."}
                      </p>
                    </div>
                    <span className={`ad-chip ${isPaymentFailed ? "c-err" : "c-pay"}`}>
                      {isPaymentFailed ? "Payment Failed" : "Checkout Cancelled"}
                    </span>
                  </div>

                  <div className="ad-ledger">
                    <div className="ad-ledger-group">
                      <div className="ad-ledger-row">
                        <span className="ad-ledger-lbl">Amount due</span>
                        <span className="ad-ledger-val" style={{ fontWeight: 700 }}>
                          {"\u20B9"}{dueValue.toLocaleString("en-IN")}
                        </span>
                      </div>
                      {attemptDate && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Attempted on</span>
                          <span className="ad-ledger-val">{attemptDate}</span>
                        </div>
                      )}
                      {attemptReason && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Reason</span>
                          <span className="ad-ledger-val" style={{ whiteSpace: "normal", flexShrink: 1 }}>
                            {attemptReason}
                          </span>
                        </div>
                      )}
                      {attemptPaymentId && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Attempted payment ID</span>
                          <span className="ad-ledger-val mono">{attemptPaymentId}</span>
                        </div>
                      )}
                    </div>

                    <div className="ad-ledger-group ad-ledger-section-rule" style={{ gap: "12px" }}>
                      <p className="text-xs opacity-75">
                        If any amount was debited, your bank automatically refunds it within 5–7 business days.
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label
                          className="flex items-start gap-2.5 text-xs cursor-pointer select-none min-w-0 flex-1"
                          style={{ color: "var(--ad-ink)" }}
                        >
                          <input
                            type="checkbox"
                            checked={termsAccepted}
                            onChange={(e) => setTermsAccepted(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#5f7a38]"
                          />
                          <span className="leading-relaxed">
                            {dashCopy.detailsTermsPrefixText || "I agree to the"}{" "}
                            <button
                              type="button"
                              onClick={handleOpenPaymentTerms}
                              className="font-bold underline underline-offset-2 cursor-pointer"
                              style={{ color: "var(--ad-ac-d)" }}
                            >
                              {dashCopy.detailsTermsLinkText || "Terms & Conditions"}
                            </button>{" "}
                            {dashCopy.detailsTermsSuffixText || "and understand that the amount above covers service charges only."}
                          </span>
                        </label>
                        <button
                          type="button"
                          className="ad-btn pri sm shrink-0"
                          disabled={summarySyncing || paying || docUploading}
                          onClick={() => {
                            if (!termsAccepted) {
                              setTermsPromptAndPay(true);
                              setTermsModalOpen(true);
                              return;
                            }
                            handleProceedToPaymentSummary();
                          }}
                        >
                          {summarySyncing || paying ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <CreditCard size={15} />
                          )}
                          {summarySyncing || paying
                            ? "Processing..."
                            : isPaymentFailed
                              ? `Retry Payment (\u20B9${dueValue.toLocaleString("en-IN")})`
                              : `Complete Payment (\u20B9${dueValue.toLocaleString("en-IN")})`}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* Dedicated Refund Summary Card (Right Column) */}
            {hasRefund && (() => {
              const govtFeePaid = Number(booking.governmentFeeTotal || 0);
              const serviceFeePaid = Number(booking.serviceFeeTotal || 0);
              const gstPaid = Number(booking.gstAmount || 0);
              const gstRateVal = Number(booking.gstRate ?? 18);
              const hasFeeBreakdown = govtFeePaid + serviceFeePaid + gstPaid > 0;

              const hasExplicitComp = Boolean(booking.refundComponents?.label);
              const showFeeBreakdownLines = hasFeeBreakdown;
              const compGovt = hasExplicitComp ? Boolean(booking.refundComponents.govtFee) : govtFeePaid > 0;
              const compService = hasExplicitComp ? Boolean(booking.refundComponents.serviceFee) : serviceFeePaid > 0;
              const compGst = hasExplicitComp ? Boolean(booking.refundComponents.gst) : gstPaid > 0;

              const activeRefundKeys = [
                compGovt && govtFeePaid > 0 ? "govt" : null,
                compService && serviceFeePaid > 0 ? "service" : null,
                compGst && gstPaid > 0 ? "gst" : null,
              ].filter(Boolean);
              const selectedPool =
                (compGovt ? govtFeePaid : 0) + (compService ? serviceFeePaid : 0) + (compGst ? gstPaid : 0);

              let refundedGovtAmt = 0;
              let refundedServiceAmt = 0;
              let refundedGstAmt = 0;
              const storedGovtAmt = Number(booking.refundComponents?.govtFeeAmount || 0);
              const storedServiceAmt = Number(booking.refundComponents?.serviceFeeAmount || 0);
              const storedGstAmt = Number(booking.refundComponents?.gstAmount || 0);
              const storedSum = storedGovtAmt + storedServiceAmt + storedGstAmt;
              if (showFeeBreakdownLines && storedSum > 0 && Math.abs(storedSum - refundedAmountValue) <= 1) {
                refundedGovtAmt = storedGovtAmt;
                refundedServiceAmt = storedServiceAmt;
                refundedGstAmt = storedGstAmt;
              } else if (showFeeBreakdownLines && selectedPool > 0 && activeRefundKeys.length > 0) {
                const scale = refundedAmountValue / selectedPool;
                let assignedSum = 0;
                activeRefundKeys.forEach((key, idx) => {
                  const isLast = idx === activeRefundKeys.length - 1;
                  const baseVal = key === "govt" ? govtFeePaid : key === "service" ? serviceFeePaid : gstPaid;
                  const val = isLast
                    ? Math.max(0, Math.round((refundedAmountValue - assignedSum) * 100) / 100)
                    : Math.round(baseVal * scale * 100) / 100;
                  assignedSum += val;
                  if (key === "govt") refundedGovtAmt = val;
                  else if (key === "service") refundedServiceAmt = val;
                  else refundedGstAmt = val;
                });
              }

              const refundedTravelers = travellerDocsArr.filter((t) => Number(t?.refundAmount || 0) > 0);
              const allRefundIds = Array.from(
                new Set([
                  ...travellerDocsArr.map((t) => String(t?.refundId || "").trim()),
                  String(booking.refundId || "").trim(),
                ].filter(Boolean))
              );
              const rawRefundMethod = String(booking.refundMethod || "").trim().toLowerCase();
              const hasRazorpayRefund =
                rawRefundMethod === "razorpay" || allRefundIds.some((rid) => /^rfnd_/i.test(rid));
              const hasManualRefund =
                rawRefundMethod === "manual" || allRefundIds.some((rid) => /^manual-/i.test(rid));
              const refundMethodLabel =
                hasRazorpayRefund && hasManualRefund
                  ? "Razorpay & Manual / Bank Transfer"
                  : hasRazorpayRefund
                    ? "Razorpay"
                    : hasManualRefund
                      ? "Manual / Bank Transfer"
                      : booking.refundMethod
                        ? String(booking.refundMethod).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                        : (booking.paymentMethod || "Original Method");
              const refundBadgeLabel = booking.paymentStatus === "refund_pending"
                ? "Refund Pending"
                : isPartialRefund
                  ? "Partial Refund"
                  : "Full Refund";
              const refundBadgeClass = booking.paymentStatus === "refund_pending"
                ? "c-pay"
                : "c-ok";

              const statusBreakdownParts = [];
              let summarySubmittedCount = 0;
              let summaryReviewCount = 0;
              let summaryPendingDocCount = 0;
              travelers.forEach((tr) => {
                const tNo = tr.travelerNo;
                const tNoStr = String(tNo);
                const td = travellerDocsArr.find((d) => Number(d.travelerNo) === Number(tNo));
                const tSt = String(td?.status || "").toLowerCase();
                const isTApproved =
                  tSt === "approved" ||
                  Boolean(td?.visaFilePath) ||
                  (booking?.status === "approved" &&
                    !isPartiallyApproved &&
                    !hasAnyPerTravelerDecision &&
                    tSt !== "rejected" &&
                    tSt !== "cancelled");
                const isTRejected = !isTApproved && tSt === "rejected";
                const isTCancelled = !isTApproved && tSt === "cancelled";
                if (isTApproved || isTRejected || isTCancelled) return;
                if (tSt === "submitted") {
                  summarySubmittedCount += 1;
                  return;
                }
                const savedDocs = getSavedTravelerDocuments(tNo);
                const docsUploaded = uploadSettings.enableFileUpload
                  ? docFields.every(
                      (field) =>
                        !selectedDocs[`${tNoStr}-${field.key}`] &&
                        hasEffectiveTravelerDocument(tNo, field.key, savedDocs)
                    )
                  : !selectedDocs[`${tNoStr}-passport`] &&
                    hasEffectiveTravelerDocument(tNo, "passport", savedDocs);
                if (tSt === "review" || tSt === "under_review" || docsUploaded) {
                  summaryReviewCount += 1;
                } else {
                  summaryPendingDocCount += 1;
                }
              });

              if (approvedTravelersCount > 0) statusBreakdownParts.push(`${approvedTravelersCount} Approved`);
              if (rejectedTravelersCount > 0) statusBreakdownParts.push(`${rejectedTravelersCount} Rejected`);
              if (cancelledTravelersCount > 0) statusBreakdownParts.push(`${cancelledTravelersCount} Cancelled`);
              if (summarySubmittedCount > 0) statusBreakdownParts.push(`${summarySubmittedCount} Submitted`);
              if (summaryReviewCount > 0) statusBreakdownParts.push(`${summaryReviewCount} Under Review`);
              if (
                summaryPendingDocCount > 0 &&
                (approvedTravelersCount > 0 ||
                  rejectedTravelersCount > 0 ||
                  cancelledTravelersCount > 0 ||
                  summarySubmittedCount > 0 ||
                  summaryReviewCount > 0)
              ) {
                statusBreakdownParts.push(`${summaryPendingDocCount} Pending`);
              }

              const travelerRowsForSummary = travelers.map((tr) => {
                const td = travellerDocsArr.find((d) => Number(d.travelerNo) === Number(tr.travelerNo));
                const travRefundAmt = Number(td?.refundAmount || 0);
                const travName =
                  String(td?.travelerName || tr.travelerName || "").trim() ||
                  `Traveler ${tr.travelerNo}`;
                const travStatusRaw = String(td?.status || "").toLowerCase();
                const travStatusLabel =
                  travStatusRaw === "approved" || td?.visaFilePath
                    ? "Approved"
                    : travStatusRaw === "rejected"
                      ? "Rejected"
                      : travStatusRaw === "cancelled"
                        ? "Cancelled"
                        : "";
                return {
                  travelerNo: tr.travelerNo,
                  name: travName,
                  refundAmount: travRefundAmt,
                  refundId: String(td?.refundId || "").trim(),
                  statusLabel: travStatusLabel,
                };
              });

              const showTravelerBreakdown =
                refundedTravelers.length > 0 &&
                (travelerRowsForSummary.length > 1 || refundedTravelers.length >= 1);

              return (
                <section className="ad-card ad-sec" aria-label="Refund Summary">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="ad-sh" style={{ margin: 0 }}>
                        <Banknote size={20} />
                        Refund Summary
                      </h2>
                      <p className="text-xs opacity-70 mt-0.5 pl-8">
                        {booking.paymentStatus === "refund_pending"
                          ? `Refund initiated via ${refundMethodLabel}`
                          : `Refund processed via ${refundMethodLabel}`}
                        {booking.refundedAt ? ` on ${formatOrdinalDate(booking.refundedAt)}` : ""}
                      </p>
                    </div>
                    <span className={`ad-chip ${refundBadgeClass}`}>{refundBadgeLabel}</span>
                  </div>

                  <div className="ad-ledger">
                    {/* Refund Breakdown */}
                    <div className="ad-ledger-group">
                      <div className="ad-ledger-title">
                        Refund breakdown
                        {refundedTravelers.length > 0
                          ? ` (${refundedTravelers.length} of ${travelerCount} refunded)`
                          : ""}
                      </div>

                      {showTravelerBreakdown ? (
                        travelerRowsForSummary.map((row) => (
                          <div key={row.travelerNo} className="ad-ledger-row">
                            <span className="ad-ledger-lbl">
                              {row.name}
                              {row.statusLabel && (
                                <span className="ad-ledger-sub">· {row.statusLabel}</span>
                              )}
                            </span>
                            <span className="ad-ledger-val">
                              {row.refundAmount > 0
                                ? `\u20B9${row.refundAmount.toLocaleString("en-IN")}`
                                : "\u20B90"}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Refund amount</span>
                          <span className="ad-ledger-val">
                            {"\u20B9"}{refundedAmountValue.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      <div className="ad-ledger-subtotal-rule">
                        {showFeeBreakdownLines && activeRefundKeys.length > 0 && (
                          <>
                            {compGovt && govtFeePaid > 0 && (
                              <div className="ad-ledger-row">
                                <span className="ad-ledger-lbl">Government Fee</span>
                                <span className="ad-ledger-val">
                                  {"\u20B9"}{refundedGovtAmt.toLocaleString("en-IN")}
                                </span>
                              </div>
                            )}
                            {compService && serviceFeePaid > 0 && (
                              <div className="ad-ledger-row">
                                <span className="ad-ledger-lbl">Service Fee</span>
                                <span className="ad-ledger-val">
                                  {"\u20B9"}{refundedServiceAmt.toLocaleString("en-IN")}
                                </span>
                              </div>
                            )}
                            {compGst && (gstPaid > 0 || booking.gstEnabled) && (
                              <div className="ad-ledger-row">
                                <span className="ad-ledger-lbl">GST ({gstRateVal}%)</span>
                                <span className="ad-ledger-val">
                                  {"\u20B9"}{refundedGstAmt.toLocaleString("en-IN")}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        <div className="ad-ledger-row accent">
                          <span className="ad-ledger-lbl">Total Refund</span>
                          <span className="ad-ledger-val">
                            {"\u20B9"}{refundedAmountValue.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Reference & Status Details */}
                    <div className="ad-ledger-group ad-ledger-section-rule">
                      <div className="ad-ledger-title">Refund details</div>
                      <div className="ad-ledger-row">
                        <span className="ad-ledger-lbl">Method</span>
                        <span className="ad-ledger-val">{refundMethodLabel}</span>
                      </div>
                      {booking.refundedAt && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Refunded on</span>
                          <span className="ad-ledger-val">{formatOrdinalDate(booking.refundedAt)}</span>
                        </div>
                      )}
                      {allRefundIds.length > 0 && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">
                            {allRefundIds.length > 1 ? "Refund IDs" : "Refund ID"}
                          </span>
                          <span className="ad-ledger-val mono">{allRefundIds.join(", ")}</span>
                        </div>
                      )}
                      {hasRazorpayRefund && booking.transactionId && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Payment Transaction ID</span>
                          <span className="ad-ledger-val mono">{booking.transactionId}</span>
                        </div>
                      )}
                      {statusBreakdownParts.length > 0 && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Traveler status</span>
                          <span className="ad-ledger-val">{statusBreakdownParts.join(" · ")}</span>
                        </div>
                      )}
                      {booking.refundReason && (
                        <div className="ad-ledger-row">
                          <span className="ad-ledger-lbl">Note</span>
                          <span className="ad-ledger-val" style={{ whiteSpace: "normal", flexShrink: 1 }}>
                            {booking.refundReason}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* 2. Traveler Details */}
            <section className="ad-card ad-sec" id="trav">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="ad-sh" style={{ margin: 0 }}>
                    <Users size={20} />
                    {dashCopy.detailsTravelerTitle || "Traveler Details"}
                  </h2>
                  <p className="text-xs opacity-70 mt-0.5 pl-8">
                    {getFileValidationRules(uploadSettings?.allowedFileFormats).displayLabel} · max 300 KB (auto-compressed)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`ad-chip ${uploadedPassportCount === travelerCount ? "c-ok" : "c-doc"}`}>
                    {uploadedPassportCount} of {travelerCount} {dashCopy.detailsPassportsUploadedSuffix || "passports uploaded"}
                  </span>
                  {!isTerminalOrSettled && canUploadDocuments && travelerCount < 20 && !addingTraveler && (
                    <button
                      type="button"
                      className="ad-btn sec sm ad-add-btn"
                      onClick={() => setAddingTraveler(true)}
                    >
                      <PlusCircle size={14} />
                      {dashCopy.detailsAddTravelerText || "Add traveler"}
                    </button>
                  )}
                </div>
              </div>

              <div className="ad-trwrap">
                {travelers.map((traveler) => {
                  const travelerNo = traveler.travelerNo;
                  const travelerNoStr = String(travelerNo);
                  const savedDocuments = getSavedTravelerDocuments(travelerNo);
                  const passportInputKey = `${travelerNoStr}-passport`;
                  const savedPassportUrl = getEffectiveSavedTravelerDocumentValue(
                    travelerNo,
                    "passport",
                    savedDocuments
                  );
                  const localSuccess = uploadedDocSuccesses[passportInputKey];
                  const selectedFile = selectedDocs[passportInputKey];
                  const isPassportUploading =
                    isUploadingState(`traveler-upload-${travelerNo}`) ||
                    isUploadingState(`traveler-auto-${travelerNo}`) ||
                    isUploadingState(`traveler-prepare-${travelerNoStr}-passport`);
                  const isPassportOptimizing = isOptimizingState(`traveler-prepare-${travelerNoStr}-passport`);
                  const passportError = docErrors[passportInputKey];
                  const hasSuccessfulUpload = !selectedFile && (Boolean(savedPassportUrl) || Boolean(localSuccess));
                  const travelerDocsOk = hasSuccessfulUpload && (!uploadSettings.enableGDriveUpload || driveLinkSaved);

                  const resetPassportUploadState = () => {
                    setUnlockedDocs((prev) => ({ ...prev, [passportInputKey]: true }));
                    setUploadedDocSuccesses((prev) => {
                      const next = { ...prev };
                      delete next[passportInputKey];
                      return next;
                    });
                    setUploadedDocDetails((prev) => {
                      const n = { ...prev };
                      delete n[passportInputKey];
                      return n;
                    });
                    try {
                      const appId = booking?._id || booking?.id;
                      if (appId) {
                        const key = getApplicationDocSuccessStorageKey(appId);
                        if (key) {
                          const raw = localStorage.getItem(key);
                          if (raw) {
                            const p = JSON.parse(raw);
                            delete p[passportInputKey];
                            localStorage.setItem(key, JSON.stringify(p));
                          }
                        }
                        const detailsKey = `application-doc-details:${appId}`;
                        const raw = localStorage.getItem(detailsKey);
                        if (raw) {
                          const p = JSON.parse(raw);
                          delete p[passportInputKey];
                          localStorage.setItem(detailsKey, JSON.stringify(p));
                        }
                      }
                    } catch {
                      /* ignore */
                    }
                  };

                  const travelerDocRecord = Array.isArray(booking?.travellerDocuments)
                    ? booking.travellerDocuments.find((t) => Number(t.travelerNo) === Number(travelerNo))
                    : null;
                  const passportDetail =
                    uploadedDocDetails[passportInputKey] ||
                    (travelerDocRecord?.documentDetails instanceof Map
                      ? travelerDocRecord.documentDetails.get("passport")
                      : travelerDocRecord?.documentDetails?.passport) ||
                    null;

                  const canPreview = Boolean(selectedFile || savedPassportUrl);
                  const openPassportPreview = () => {
                    if (selectedFile) {
                      setDocumentPreview({
                        url: URL.createObjectURL(selectedFile),
                        fileName: selectedFile.name,
                        type: selectedFile.type,
                      });
                    } else if (savedPassportUrl) {
                      setDocumentPreview({
                        url: getFileUrl(savedPassportUrl),
                        fileName: passportDetail?.fileName || "Passport Document",
                        ...(passportDetail?.mimeType ? { type: passportDetail.mimeType } : {}),
                      });
                    }
                  };
                  const travelerVisaPath =
                    travelerDocRecord?.visaFilePath ||
                    (booking?.status === "approved" &&
                    !isPartiallyApproved &&
                    !anyTravelerHasOwnVisa &&
                    !hasAnyPerTravelerDecision &&
                    booking?.visaFilePath
                      ? booking.visaFilePath
                      : "");
                  const rawVisaFileRef =
                    travelerDocRecord?.visaFileName ||
                    (travelerVisaPath === booking?.visaFilePath ? booking?.visaFileName : "") ||
                    travelerVisaPath;
                  const visaExtMatch = String(rawVisaFileRef || "").split("?")[0].match(/\.[a-zA-Z0-9]{2,5}$/);
                  const visaExt = visaExtMatch ? visaExtMatch[0].toLowerCase() : ".pdf";
                  const cleanFilePart = (val, fallback) =>
                    String(val || fallback).trim().replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || fallback;
                  const travelerVisaName = `Visa-Voyage-${cleanFilePart(
                    traveler.travelerName || travelerDocRecord?.travelerName,
                    `Traveler-${travelerNo}`
                  )}-${cleanFilePart(booking?.countryName, "Country")}-Visa${visaExt}`;
                  const travelerStatus = String(travelerDocRecord?.status || "").toLowerCase();
                  const isTravelerApproved =
                    travelerStatus === "approved" ||
                    Boolean(travelerDocRecord?.visaFilePath) ||
                    (booking?.status === "approved" &&
                      !isPartiallyApproved &&
                      !hasAnyPerTravelerDecision &&
                      travelerStatus !== "rejected" &&
                      travelerStatus !== "cancelled");
                  const isTravelerRejected = !isTravelerApproved && travelerStatus === "rejected";
                  const isTravelerCancelled = !isTravelerApproved && travelerStatus === "cancelled";
                  const isTravelerSubmitted =
                    !isTravelerApproved && !isTravelerRejected && !isTravelerCancelled && travelerStatus === "submitted";
                  const hasTravelerVisaFile = Boolean(travelerVisaPath);
                  const canUploadForTraveler =
                    canUploadDocuments && !isTravelerApproved && !isTravelerCancelled;

                  const showRemoveTraveler = !isTravelerApproved && !isTravelerRejected && !isTravelerCancelled && !isTerminalOrSettled && canUploadDocuments && travelerCount > 1;
                  const isFileMode = Boolean(uploadSettings.enableFileUpload);
                  const isAccordionOpen = isFileMode && Number(activeExpandedTravelerNo) === Number(travelerNo);
                  const submittedDocCount = isFileMode
                    ? docFields.filter((field) => {
                        const fk = `${travelerNoStr}-${field.key}`;
                        return !selectedDocs[fk] && hasEffectiveTravelerDocument(travelerNo, field.key, savedDocuments);
                      }).length
                    : (hasSuccessfulUpload ? 1 : 0);
                  const totalDocCount = isFileMode ? docFields.length : 1;
                  const allTravelerDocsUploaded = submittedDocCount === totalDocCount && totalDocCount > 0;
                  const isTravelerUploaded = isFileMode
                    ? allTravelerDocsUploaded
                    : (travelerDocsOk || hasSuccessfulUpload);

                  const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return (
                    <div
                      key={`summary-traveler-${travelerNo}`}
                      id={`document-upload-section-${travelerNo}`}
                    >
                      <div className={`ad-trow ${showRemoveTraveler ? "has-rm" : ""}`}>
                        <div className="ad-av">{travelerNo}</div>
                        <div className="min-w-0">
                          <b className="ad-tn block">{traveler.travelerName}</b>
                          {passportError && (
                            <span className="block text-xs text-red-600 mt-0.5">{passportError}</span>
                          )}
                        </div>
                        {isTravelerApproved ? (
                          <span
                            className={`ad-chip c-ok ${hasTravelerVisaFile ? "cursor-pointer" : ""}`}
                            title={hasTravelerVisaFile ? "Click to preview visa" : undefined}
                            onClick={
                              hasTravelerVisaFile
                                ? () =>
                                    setDocumentPreview({
                                      url: getFileUrl(travelerVisaPath),
                                      fileName: travelerVisaName,
                                      type: "application/pdf",
                                    })
                                : undefined
                            }
                          >
                            {dashCopy.detailsTravelerVisaApprovedText || "Visa Approved"}
                          </span>
                        ) : isTravelerRejected ? (
                          <span className="ad-chip c-err">{dashCopy.rejectedFilterLabel || "Rejected"}</span>
                        ) : isTravelerCancelled ? (
                          <span className="ad-chip c-err">Cancelled</span>
                        ) : isTravelerSubmitted ? (
                          <span className="ad-chip c-ok">
                            {dashCopy.detailsTravelerSubmittedText || "Submitted"}
                          </span>
                        ) : isTravelerUploaded ? (
                          isPaymentDone ? (
                            <span className="ad-chip c-rev">
                              {dashCopy.underReviewLabel || "Under Review"}
                            </span>
                          ) : (
                            <span className="ad-chip c-pay">
                              {dashCopy.pendingPaymentChipText || "Pending Payment"}
                            </span>
                          )
                        ) : (
                          <span className="ad-chip c-doc">
                            {dashCopy.detailsPendingUploadDocText || "Pending Upload Doc"}
                          </span>
                        )}
                        <div className={`ad-trb ${!isFileMode && hasSuccessfulUpload && canPreview ? "has-view" : ""}`}>
                          {isTravelerApproved ? (
                            hasTravelerVisaFile && travelerCount > 1 ? (
                              <button
                                type="button"
                                className="ad-btn pri sm"
                                onClick={async () => {
                                  const fileUrl = getFileUrl(travelerVisaPath);
                                  try {
                                    const res = await fetch(fileUrl);
                                    if (!res.ok) throw new Error("fetch failed");
                                    const blob = await res.blob();
                                    const blobUrl = URL.createObjectURL(blob);
                                    const link = document.createElement("a");
                                    link.href = blobUrl;
                                    link.download = travelerVisaName;
                                    document.body.appendChild(link);
                                    link.click();
                                    link.remove();
                                    URL.revokeObjectURL(blobUrl);
                                  } catch {
                                    const link = document.createElement("a");
                                    link.href = fileUrl;
                                    link.download = travelerVisaName;
                                    link.target = "_blank";
                                    link.rel = "noopener noreferrer";
                                    document.body.appendChild(link);
                                    link.click();
                                    link.remove();
                                  }
                                }}
                              >
                                <Download size={14} />
                                {dashCopy.downloadVisaButtonText || "Download visa"}
                              </button>
                            ) : Number(traveler?.refundAmount || 0) > 0 ? (
                              <span className="ad-chip c-ok">
                                Refunded {"\u20B9"}{Number(traveler.refundAmount).toLocaleString("en-IN")}
                              </span>
                            ) : null
                          ) : isTravelerCancelled ? (
                            Number(traveler?.refundAmount || 0) > 0 ? (
                              <span className="ad-chip c-ok">
                                Refunded {"\u20B9"}{Number(traveler.refundAmount).toLocaleString("en-IN")}
                              </span>
                            ) : null
                          ) : isFileMode ? (
                            <>
                              {isTravelerRejected && Number(traveler?.refundAmount || 0) > 0 && (
                                <span className="ad-chip c-ok">
                                  Refunded {"\u20B9"}{Number(traveler.refundAmount).toLocaleString("en-IN")}
                                </span>
                              )}
                              <button
                                type="button"
                                className={`ad-doc-toggle ${isAccordionOpen ? "is-open" : ""} ${allTravelerDocsUploaded ? "is-complete" : ""}`}
                                aria-expanded={isAccordionOpen}
                                aria-controls={`ad-trav-panel-${travelerNoStr}`}
                                onClick={() => setExpandedTravelerNo(isAccordionOpen ? 0 : travelerNo)}
                              >
                                {allTravelerDocsUploaded ? <CheckCircle size={14} /> : <Upload size={14} />}
                                <span>
                                  {isAccordionOpen
                                    ? `${dashCopy.detailsHideDocsPrefix || "Hide docs"} (${submittedDocCount}/${totalDocCount})`
                                    : allTravelerDocsUploaded
                                      ? `${dashCopy.detailsDocsReadyPrefix || "Docs ready"} (${submittedDocCount}/${totalDocCount})`
                                      : `${dashCopy.detailsUploadDocsPrefix || "Upload docs"} (${submittedDocCount}/${totalDocCount})`}
                                </span>
                                <ChevronDown size={15} className="ad-doc-toggle-chev" />
                              </button>
                            </>
                          ) : (
                            <>
                              {isTravelerRejected && Number(traveler?.refundAmount || 0) > 0 && (
                                <span className="ad-chip c-ok">
                                  Refunded {"\u20B9"}{Number(traveler.refundAmount).toLocaleString("en-IN")}
                                </span>
                              )}
                              <input
                                id={`passport-input-${travelerNoStr}`}
                                type="file"
                                accept={getFileValidationRules(uploadSettings?.allowedFileFormats).acceptString}
                                disabled={isPassportUploading || !canUploadForTraveler}
                                onChange={(e) => {
                                  const file = e.target.files?.[0] || null;
                                  if (file) handleDocFieldChange(travelerNo, "passport", file);
                                  e.target.value = "";
                                }}
                                className="sr-only"
                              />
                              {canUploadForTraveler && (isPassportOptimizing || isPassportUploading) ? (
                                <div className="ad-upload-busy-box">
                                  <div className="ad-upload-progress">
                                    <div className="ad-upload-progress-bar" />
                                  </div>
                                  <span className="ad-upload-spinner-badge" aria-hidden="true">
                                    <Loader2 size={14} className="ad-upload-spinner" />
                                  </span>
                                  <span className="ad-upload-busy-text">
                                    {isPassportOptimizing ? "Optimizing file\u2026" : "Uploading document\u2026"}
                                  </span>
                                  <span className="ad-upload-busy-pill">
                                    <span className="ad-upload-busy-dot" />
                                    {isPassportOptimizing ? "Compressing" : "Saving"}
                                  </span>
                                </div>
                              ) : hasSuccessfulUpload && canUploadForTraveler ? (
                                <>
                                  {canPreview && (
                                    <button
                                      type="button"
                                      className="ad-btn sec sm ad-btn-view"
                                      onClick={openPassportPreview}
                                    >
                                      <Eye size={14} />
                                      {dashCopy.detailsViewDocButtonText || "View doc"}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="ad-btn sec sm"
                                    disabled={isPassportUploading}
                                    onClick={() => handleRemoveSavedDocument(travelerNo, "passport", passportInputKey)}
                                  >
                                    {dashCopy.detailsRemoveButtonText || "Remove"}
                                  </button>
                                  <label
                                    htmlFor={`passport-input-${travelerNoStr}`}
                                    className="ad-btn sec sm"
                                    onClick={resetPassportUploadState}
                                  >
                                    {dashCopy.detailsReuploadButtonText || "Re-upload"}
                                  </label>
                                </>
                              ) : hasSuccessfulUpload && canPreview ? (
                                <button
                                  type="button"
                                  className="ad-btn sec sm ad-btn-view"
                                  onClick={openPassportPreview}
                                >
                                  <Eye size={14} />
                                  {dashCopy.detailsViewDocButtonText || "View doc"}
                                </button>
                              ) : !hasSuccessfulUpload && canUploadForTraveler ? (
                                <>
                                  <label
                                    htmlFor={`passport-input-${travelerNoStr}`}
                                    className="ad-btn pri sm"
                                  >
                                    <Upload size={14} />
                                    {dashCopy.detailsUploadPassportText || "Upload passport"}
                                  </label>
                                </>
                              ) : null}
                            </>
                          )}
                        </div>
                        {showRemoveTraveler && (
                          <button
                            type="button"
                            className="ad-rm-trav"
                            title={`Remove ${traveler.travelerName || `Traveler ${travelerNo}`}`}
                            aria-label={`Remove ${traveler.travelerName || `Traveler ${travelerNo}`}`}
                            disabled={removingTravelerNo === travelerNo}
                            onClick={() => handleRemoveTraveler(travelerNo, traveler.travelerName)}
                          >
                            {removingTravelerNo === travelerNo ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Trash2 size={14} />
                            )}
                          </button>
                        )}
                      </div>

                      {isFileMode && (
                        <div
                          id={`ad-trav-panel-${travelerNoStr}`}
                          role="region"
                          aria-hidden={!isAccordionOpen}
                          className={`ad-acc-collapse ${isAccordionOpen ? "is-open" : ""}`}
                        >
                          <div className="ad-acc-collapse-inner">
                            <div className="ad-acc-body">
                              <div className="ad-doc-grid">
                                {docFields.map((field) => {
                                  const inputKey = `${travelerNoStr}-${field.key}`;
                                  const fieldSelectedFile = selectedDocs[inputKey];
                                  const savedDocUrl =
                                    getEffectiveSavedTravelerDocumentValue(travelerNo, field.key, savedDocuments) ||
                                    traveler[field.key + "Url"] ||
                                    traveler[field.key + "File"];
                                  const fieldSaved = !fieldSelectedFile && hasEffectiveTravelerDocument(travelerNo, field.key, savedDocuments);
                                  const fieldOptimizing = isOptimizingState(`traveler-prepare-${travelerNoStr}-${field.key}`);
                                  const fieldRemoving = isUploadingState(`traveler-doc-${travelerNo}-${field.key}`);
                                  const fieldUploading =
                                    (Boolean(fieldSelectedFile) &&
                                      (isUploadingState(`traveler-upload-${travelerNo}`) ||
                                        isUploadingState(`traveler-auto-${travelerNo}`))) ||
                                    isUploadingState(`traveler-prepare-${travelerNoStr}-${field.key}`);
                                  const fieldBusy = fieldOptimizing || fieldUploading || fieldRemoving;
                                  const fieldError = docErrors[inputKey];
                                  const FieldIcon = field.Icon || FileText;
                                  const fieldLabel = getDocumentDisplayName(field.label || field.key);

                                  const handleDownloadReceipt = async () => {
    const appId = booking?._id || booking?.id;
    if (!appId || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const response = await api.get(`/users/applications/${encodeURIComponent(appId)}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Visa-Voyage-Receipt-${booking?.applicationId || appId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err?.response?.data?.message || "Could not download receipt.", "error");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  return (
                                    <div key={inputKey} className="ad-doc-item">
                                      <div className="ad-doc-item-top">
                                        <span className="ad-doc-item-ic">
                                          <FieldIcon size={16} />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <b className="block text-sm truncate">{fieldLabel}</b>
                                          <span className="block text-xs opacity-70 truncate">
                                            {fieldSelectedFile
                                              ? fieldSelectedFile.name
                                              : fieldSaved
                                                ? "Uploaded"
                                                : `${getFileValidationRules(uploadSettings?.allowedFileFormats).displayLabel} - max 300 KB`}
                                          </span>
                                        </div>
                                        {fieldSaved && (
                                          <span className="ad-chip c-ok text-[11px]">Uploaded</span>
                                        )}
                                      </div>

                                      {fieldError && (
                                        <span className="text-xs text-red-600">{fieldError}</span>
                                      )}

                                      <input
                                        id={`ad-file-${inputKey}`}
                                        type="file"
                                        accept={getFileValidationRules(uploadSettings?.allowedFileFormats).acceptString}
                                        disabled={fieldBusy || !canUploadForTraveler}
                                        onChange={(e) => {
                                          const f = e.target.files?.[0] || null;
                                          if (f) handleDocFieldChange(travelerNo, field.key, f);
                                          e.target.value = "";
                                        }}
                                        className="sr-only"
                                      />

                                      <div className="ad-doc-item-actions">
                                        {canUploadForTraveler && fieldBusy ? (
                                          <div className="ad-upload-busy-box" style={{ height: "36px" }}>
                                            <div className="ad-upload-progress">
                                              <div className="ad-upload-progress-bar" />
                                            </div>
                                            <span className="ad-upload-spinner-badge" aria-hidden="true">
                                              <Loader2 size={13} className="ad-upload-spinner" />
                                            </span>
                                            <span className="ad-upload-busy-text">
                                              {fieldOptimizing
                                                ? "Optimizing file\u2026"
                                                : fieldRemoving
                                                  ? "Removing\u2026"
                                                  : "Uploading document\u2026"}
                                            </span>
                                            <span className="ad-upload-busy-pill">
                                              <span className="ad-upload-busy-dot" />
                                              {fieldOptimizing
                                                ? "Compressing"
                                                : fieldRemoving
                                                  ? "Deleting"
                                                  : "Saving"}
                                            </span>
                                          </div>
                                        ) : fieldSaved ? (
                                          <>
                                            {(fieldSelectedFile || savedDocUrl) && (
                                              <button
                                                type="button"
                                                className="ad-btn sec sm ad-doc-act-btn"
                                                onClick={() => {
                                                  if (fieldSelectedFile) {
                                                    setDocumentPreview({
                                                      url: URL.createObjectURL(fieldSelectedFile),
                                                      fileName: fieldSelectedFile.name,
                                                      mimeType: fieldSelectedFile.type,
                                                    });
                                                  } else if (savedDocUrl) {
                                                    setDocumentPreview({
                                                      url: getFileUrl(savedDocUrl),
                                                      fileName: `${fieldLabel} Document`,
                                                      type: "application/pdf",
                                                    });
                                                  }
                                                }}
                                              >
                                                <Eye size={13} />
                                                {dashCopy.detailsPreviewButtonText || "Preview"}
                                              </button>
                                            )}
                                            {canUploadForTraveler && (
                                              <>
                                                <label
                                                  htmlFor={`ad-file-${inputKey}`}
                                                  className="ad-btn sec sm ad-doc-act-btn"
                                                  onClick={() => {
                                                    setUnlockedDocs((prev) => ({ ...prev, [inputKey]: true }));
                                                    setUploadedDocSuccesses((prev) => {
                                                      const next = { ...prev };
                                                      delete next[inputKey];
                                                      return next;
                                                    });
                                                  }}
                                                >
                                                  <RefreshCw size={12} />
                                                  {dashCopy.detailsReplaceButtonText || "Replace"}
                                                </label>
                                                <button
                                                  type="button"
                                                  className="ad-btn sec sm ad-doc-act-btn ad-doc-rm-btn"
                                                  title={`Remove ${fieldLabel}`}
                                                  aria-label={`Remove ${fieldLabel}`}
                                                  onClick={() => handleRemoveSavedDocument(travelerNo, field.key, inputKey)}
                                                >
                                                  <Trash2 size={12} />
                                                  {dashCopy.detailsRemoveButtonText || "Remove"}
                                                </button>
                                              </>
                                            )}
                                          </>
                                        ) : canUploadForTraveler ? (
                                          <label
                                            htmlFor={`ad-file-${inputKey}`}
                                            className="ad-btn pri sm ad-doc-act-btn"
                                          >
                                            <Upload size={13} />
                                            Upload
                                          </label>
                                        ) : null}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {!isTerminalOrSettled && canUploadDocuments && addingTraveler && (
                  <form className="ad-add-trav" onSubmit={handleAddTraveler}>
                    <input
                      type="text"
                      className="ad-inp"
                      value={newTravelerName}
                      onChange={(e) => setNewTravelerName(e.target.value)}
                      placeholder={`Traveler ${travelerCount + 1} full name (as on passport)`}
                      disabled={savingNewTraveler}
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="ad-btn pri sm"
                      disabled={savingNewTraveler || !newTravelerName.trim()}
                    >
                      {savingNewTraveler ? <Loader2 size={14} className="animate-spin" /> : <PlusCircle size={14} />}
                      {savingNewTraveler ? "Adding..." : "Add"}
                    </button>
                    <button
                      type="button"
                      className="ad-btn sec sm"
                      disabled={savingNewTraveler}
                      onClick={() => {
                        setAddingTraveler(false);
                        setNewTravelerName("");
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>
            </section>

            {/* 3. Documents & Google Drive */}
            {(() => {
              const gdriveEnabled = Boolean(uploadSettings.enableGDriveUpload);
              const hasVisibleReqDocs = requiredDriveDocs.length > 0 && display?.showDestinationRequiredDocs !== false;
              const hasVisibleOptDocs = optionalDriveDocs.length > 0 && display?.showDestinationOptionalDocs !== false;
              if (!gdriveEnabled && !hasVisibleReqDocs && !hasVisibleOptDocs) return null;

              const cleanNonDriveText = (raw, fallback) => {
                const txt = String(raw || "").trim();
                if (!txt || (!gdriveEnabled && /\b(drive|folder)\b/i.test(txt))) return fallback;
                return txt;
              };

              const sectionTitle = gdriveEnabled
                ? dashCopy.detailsDriveTitle || "Documents & Google Drive"
                : cleanNonDriveText(dashCopy.detailsChecklistTitle, "Documents Checklist");
              const sectionSubText = gdriveEnabled
                ? dashCopy.detailsDriveSubtitle || "One shared folder for all travelers"
                : cleanNonDriveText(
                    dashCopy.detailsChecklistSubtitle,
                    "Required & optional documents for all travelers"
                  );

              const step1SubRaw = String(dashCopy.detailsDriveStep1Subtitle || "").trim();
              const isDefaultStep1Sub =
                !step1SubRaw ||
                step1SubRaw === "Upload the files below for each traveler." ||
                step1SubRaw ===
                  "Create one folder in your Google Drive and add these files in it for every traveler. Name files like Aarav_BirthCertificate.pdf.";

              const step2Title =
                dashCopy.detailsDriveStep2Title &&
                dashCopy.detailsDriveStep2Title !== "Paste your Google Drive link here"
                  ? dashCopy.detailsDriveStep2Title
                  : "Upload your Drive folder link here";

              const step2SubRaw = String(dashCopy.detailsDriveStep2Subtitle || "").trim();
              const isDefaultStep2Sub =
                !step2SubRaw ||
                step2SubRaw ===
                  "Share the folder as “Anyone with the link can view”, then paste its link in the box below." ||
                step2SubRaw ===
                  'Share the folder as "Anyone with the link can view", then paste its link in the box below.' ||
                step2SubRaw ===
                  "Paste the link of your Drive folder in the box below. First make sure the folder is shared with this setting:";

              const docPanels = [
                hasVisibleReqDocs && {
                  key: "required",
                  variant: "rq",
                  Icon: ShieldCheck,
                  heading:
                    documentSectionCopy?.requiredHeading === "Documents Required"
                      ? "Required documents"
                      : documentSectionCopy?.requiredHeading || "Required documents",
                  description:
                    documentSectionCopy?.requiredDescription &&
                    documentSectionCopy.requiredDescription !==
                      "These are the country documents required for this application."
                      ? documentSectionCopy.requiredDescription
                      : "These are the documents required for this application.",
                  items: requiredDriveDocs,
                },
                hasVisibleOptDocs && {
                  key: "optional",
                  variant: "op",
                  Icon: Paperclip,
                  heading:
                    documentSectionCopy?.optionalHeading === "Optional Documents"
                      ? "Optional documents"
                      : documentSectionCopy?.optionalHeading || "Optional documents",
                  description: gdriveEnabled
                    ? cleanNonDriveText(
                        documentSectionCopy?.optionalDescription ===
                          "You can also attach other documents in the same Drive link."
                          ? "You can also add these in the same Drive folder."
                          : documentSectionCopy?.optionalDescription,
                        "You can also add these in the same Drive folder."
                      )
                    : cleanNonDriveText(
                        documentSectionCopy?.optionalDescription,
                        "Add only if applicable"
                      ),
                  items: optionalDriveDocs,
                },
              ].filter(Boolean);

              const shouldStackPanels =
                docPanels.length === 1 ||
                requiredDriveDocs.length > 4 ||
                optionalDriveDocs.length > 4;

              const renderDocColumns = () => (
                <div className={`ad-dcols ${shouldStackPanels ? "stacked" : ""}`}>
                  {docPanels.map((panel) => {
                    const PanelIcon = panel.Icon;
                    return (
                      <div key={panel.key} className={`ad-dpan ${panel.variant}`}>
                        <div className="ad-dpan-h">
                          <span className="ad-dpan-ic">
                            <PanelIcon size={17} />
                          </span>
                          <div className="ad-dpan-t">
                            <h3>{panel.heading}</h3>
                            <p>{panel.description}</p>
                          </div>
                          <em className="ad-dpan-n">{panel.items.length}</em>
                        </div>
                        <div className="ad-dpan-l">
                          {panel.items.map((field) => {
                            const Icon = field.Icon || FileText;
                            return (
                              <div key={`${panel.key}-doc-${field.key}`} className="ad-doc">
                                <Icon size={17} />
                                <div>
                                  <b>{getDocumentDisplayName(field.label)}</b>
                                  {field.description && <span>{field.description}</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );

              return (
                <section className="ad-card ad-sec ad-drive-card" id="drive">
                  <div className="ad-drive-head">
                    <div className="ad-drive-head-l">
                      <div className="ad-ic">
                        {gdriveEnabled ? <Link2 size={19} /> : <FileText size={19} />}
                      </div>
                      <div>
                        <h2 className="ad-sh" style={{ margin: 0 }}>
                          {sectionTitle}
                        </h2>
                        <p className="ad-drive-sub">{sectionSubText}</p>
                      </div>
                    </div>
                    {gdriveEnabled && (
                      <span className={`ad-chip ${driveLinkSaved ? "c-ok" : "c-doc"}`}>
                        {driveLinkSaved
                          ? dashCopy.detailsDriveLinkSavedChip || "Link saved"
                          : dashCopy.detailsDriveLinkNeededChip || "Link needed"}
                      </span>
                    )}
                  </div>

                  {gdriveEnabled && (
                    <div className="ad-drive-alert">
                      <div className="ad-drive-alert-l">
                        <span className="ad-drive-alert-ic" aria-hidden="true">
                          <ArrowDown size={16} />
                        </span>
                        <p className="ad-drive-alert-txt">
                          <span className="ad-hl ad-hl-amber">
                            {dashCopy.detailsDriveAlertHighlight || "Documents are not uploaded on this page."}
                          </span>{" "}
                          {dashCopy.detailsDriveAlertBody || "Add them to your Google Drive folder, then"}{" "}
                          <strong>{dashCopy.detailsDriveAlertBold || "upload the folder link in Step 2 below."}</strong>
                        </p>
                      </div>
                      <div className="ad-drive-alert-r">
                        <button
                          type="button"
                          className="ad-drive-go-btn"
                          onClick={() => {
                            const target = document.getElementById("drv-step2");
                            if (target) {
                              target.scrollIntoView({ behavior: "smooth", block: "center" });
                            }
                            window.setTimeout(() => document.getElementById("drv")?.focus(), 260);
                          }}
                        >
                          {dashCopy.detailsDriveGoToStep2Text || "Go to step 2"}
                        </button>
                        <DriveShareGuideTrigger align="right" copy={dashCopy} />
                      </div>
                    </div>
                  )}

                  {gdriveEnabled ? (
                    <div className="ad-tl">
                      {(hasVisibleReqDocs || hasVisibleOptDocs) && (
                        <div className="ad-tl-row">
                          <div className="ad-tl-rail">
                            <i className="ad-sn">1</i>
                            <span className="ad-tl-line" aria-hidden="true" />
                          </div>
                          <div className="ad-tl-body">
                            <h3 className="ad-tl-title">
                              {dashCopy.detailsDriveStep1Title || "Add these documents to your Drive folder"}
                            </h3>
                            <p className="ad-tl-sub">
                              {isDefaultStep1Sub ? (
                                <>
                                  Create one folder in your <span className="ad-hl">Google Drive</span> and
                                  add these files in it for every traveler. Name files like{" "}
                                  <strong>Aarav_BirthCertificate.pdf</strong>.
                                </>
                              ) : (
                                step1SubRaw
                              )}
                            </p>

                            <div className="ad-dwrap">{renderDocColumns()}</div>

                            <p className="ad-dnote">
                              {dashCopy.detailsDriveSameFolderNote ||
                                "Required and optional documents go in the same Drive folder."}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="ad-tl-row is-last" id="drv-step2">
                        <div className="ad-tl-rail">
                          <i className="ad-sn">2</i>
                        </div>
                        <div className="ad-tl-body">
                          <div className="ad-dstep2-head">
                            <h3 className="ad-tl-title">{step2Title}</h3>
                            <DriveShareGuideTrigger align="step2" copy={dashCopy} />
                          </div>
                          <p className="ad-tl-sub">
                            {isDefaultStep2Sub ? (
                              <>
                                Paste the link of your Drive folder in the{" "}
                                <span className="ad-hl">box below</span>. First make sure the folder is
                                shared with this setting:
                              </>
                            ) : (
                              step2SubRaw
                            )}
                          </p>

                          <div className="ad-sharing-row">
                            <span className="ad-sharing-lbl">
                              {dashCopy.detailsDriveSetSharingLabel || "Set sharing to"}
                            </span>
                            <span className="ad-pill-green">
                              {dashCopy.detailsDriveSharingAccessBadge || "Anyone with the link"}
                            </span>
                            <span className="ad-pill-green">
                              {dashCopy.detailsDriveSharingRoleBadge || "Viewer"}
                            </span>
                          </div>

                          {driveLinkSaved && (
                            <div className="ad-saved ad-saved-tl">
                              <CheckCircle size={18} />
                              <div className="min-w-0">
                                <b>{dashCopy.detailsDriveSavedConfirmText || "Google Drive link saved"}</b>
                                <br />
                                <span className="font-mono text-xs break-all">{savedDriveLink}</span>
                              </div>
                            </div>
                          )}

                          <div className="ad-dpaste-r ad-dpaste-r-tl">
                            <input
                              className="ad-inp ad-inp-clean"
                              id="drv"
                              type="url"
                              value={sharedDriveLink}
                              onChange={(e) => setSharedDriveLink(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  if (canUploadDocuments) handleSaveSharedDriveLink();
                                }
                              }}
                              placeholder={
                                dashCopy.detailsDriveInputPlaceholder ||
                                "https://drive.google.com/drive/folders/…"
                              }
                              disabled={!canUploadDocuments || docUploading}
                              aria-label="Google Drive link"
                            />
                            <button
                              type="button"
                              className="ad-btn sec"
                              disabled={!canUploadDocuments || docUploading}
                              onClick={() => {
                                if (navigator.clipboard?.readText) {
                                  navigator.clipboard
                                    .readText()
                                    .then((text) => setSharedDriveLink(text.trim()))
                                    .catch(() => document.getElementById("drv")?.focus());
                                } else {
                                  document.getElementById("drv")?.focus();
                                }
                              }}
                            >
                              <Clipboard size={15} />
                              {dashCopy.detailsPasteButtonText || "Paste"}
                            </button>
                            <button
                              type="button"
                              className="ad-btn pri"
                              disabled={!canUploadDocuments || docUploading || isUploadingState("shared-gdrive")}
                              onClick={handleSaveSharedDriveLink}
                            >
                              {isUploadingState("shared-gdrive") ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : null}
                              {driveLinkSaved
                                ? dashCopy.detailsUpdateLinkButtonText || "Update link"
                                : dashCopy.detailsSaveLinkButtonText || "Save link"}
                            </button>
                          </div>

                          <p className="ad-dfoot-note">
                            {dashCopy.detailsDriveDashboardLaterNote ||
                              "You can also add this link later from your application dashboard."}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    (hasVisibleReqDocs || hasVisibleOptDocs) && (
                      <div className="ad-dwrap mt-5 mb-0">{renderDocColumns()}</div>
                    )
                  )}
                </section>
              );
            })()}

            {/* 4. Further information */}
            {showFurtherInfoCard && (
              <section className="ad-card ad-sec" id="info">
                <h2 className="ad-sh">
                  <MessageSquare size={20} />
                  {dashCopy.detailsFurtherInfoTitle || "Further information"}
                </h2>

                {(canSaveApplicantNotes || String(booking.applicantNotes || "").trim()) && (
                  <div>
                    <label className="text-xs opacity-75 block mb-2" htmlFor="applicant-notes">
                      {dashCopy.detailsMessageLabel || "Message for our team (optional)"}
                    </label>
                    {canSaveApplicantNotes ? (
                      <>
                        <textarea
                          id="applicant-notes"
                          className="ad-inp"
                          rows={4}
                          maxLength={8000}
                          value={activeApplicantNotes}
                          onChange={(e) => setApplicantNotesDraft(e.target.value)}
                          disabled={notesSaving}
                          placeholder={dashCopy.detailsMessagePlaceholder || "Special requests, travel context, document explanations"}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                          <span className="ad-notes-count text-xs opacity-70">{activeApplicantNotes.length} / 8000</span>
                          <button
                            type="button"
                            className="ad-btn sec sm"
                            disabled={!notesDirty || notesSaving}
                            onClick={handleSaveApplicantNotes}
                          >
                            {notesSaving ? <Loader2 size={14} className="animate-spin" /> : null}
                            {dashCopy.detailsSaveMessageButtonText || "Save message"}
                          </button>
                        </div>
                        {savedApplicantNoteEntries.length > 0 && (
                          <div className="ad-notes-saved">
                            <div className="ad-notes-saved-h">
                              <span>
                                <CheckCircle size={15} />
                                {dashCopy.detailsSavedMessageTitle || "Saved message for our team"}
                              </span>
                              <span className="ad-chip c-ok" style={{ fontSize: "11px", padding: "2px 9px" }}>
                                {dashCopy.detailsSavedLabel || "Saved"}
                              </span>
                            </div>
                            <div className="ad-notes-list">
                              {savedApplicantNoteEntries.map((entryText, idx) => (
                                <p
                                  key={`saved-note-${idx}`}
                                  className="ad-notes-item"
                                  style={{ padding: "10px 14px", lineHeight: 1.6 }}
                                >
                                  {entryText}
                                </p>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="ad-notes-saved" style={{ marginTop: 0 }}>
                        <div className="ad-notes-saved-h">
                          <span>
                            <CheckCircle size={15} />
                            {dashCopy.detailsSavedMessageTitle || "Saved message for our team"}
                          </span>
                        </div>
                        <div className="ad-notes-list">
                          {savedApplicantNoteEntries.map((entryText, idx) => (
                            <p
                              key={`readonly-note-${idx}`}
                              className="ad-notes-item"
                              style={{ padding: "10px 14px", lineHeight: 1.6 }}
                            >
                              {entryText}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
      <Modal
        isOpen={termsModalOpen}
        onClose={() => {
          if (paying || summarySyncing) return;
          setTermsPromptAndPay(false);
          setTermsModalOpen(false);
        }}
        title="Terms and Conditions"
        size="lg"
        footer={(
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                setTermsAccepted(false);
                setTermsPromptAndPay(false);
                setTermsModalOpen(false);
              }}
              disabled={paying || summarySyncing}
            >
              Deny
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                const shouldPay = termsPromptAndPay;
                setTermsAccepted(true);
                setTermsPromptAndPay(false);
                setTermsModalOpen(false);
                if (shouldPay) {
                  handleProceedToPaymentSummary({ bypassTermsCheck: true });
                }
              }}
              disabled={paying || summarySyncing}
            >
              {termsPromptAndPay ? "Accept & Proceed to Pay" : "Accept"}
            </Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface-2 p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-text-muted">Amount payable</span>
              <span className="font-semibold text-text-primary">
                Rs {Number(resolvePayAmountRupees(booking || {})).toLocaleString("en-IN")}
              </span>
            </div>
            <p className="mt-2 text-xs text-text-muted">
              Read the terms here, then choose Accept or Deny.
            </p>
          </div>

          {termsPageLoading ? (
            <div className="flex items-center justify-center py-10 text-text-muted">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : termsPageError ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300">
              {termsPageError}
            </div>
          ) : (
            <div className="prose prose-invert max-w-none text-sm text-text-secondary">
              <h3 className="text-base font-semibold text-text-primary">
                {termsPage?.title || "Terms and Conditions"}
              </h3>
              <div
                className="mt-3 space-y-3"
                dangerouslySetInnerHTML={{
                  __html: String(termsPage?.content || "<p>Terms and conditions are not available right now.</p>"),
                }}
              />
            </div>
          )}

          {!razorpayReady && (
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-300">
              {razorpayMessage || "Payment is not available right now."}
            </div>
          )}
        </div>
      </Modal>

      {dateModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(0,0,0,0.7)" }}
          onClick={closeChangeDateModal}
          role="dialog"
          aria-modal="true"
          aria-label="Update travel date"
        >
          <div
            className="ud-bp-wrap ud-cal-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {dateModal.notice && (
              <div className="ud-cal-top-notice" role="alert">
                <AlertTriangle size={17} />
                <span>{dateModal.notice}</span>
              </div>
            )}
            <CompactDateRangePicker
              key={booking?._id || booking?.id || "update-travel-date"}
              inlineCalendarOnly
              departureDate={dateModal.from}
              returnDate={dateModal.to}
              fromStatusLabel="From"
              toStatusLabel="To"
              doneLabel={dateUpdating ? "Saving..." : "Save Date"}
              onDone={handleSaveTravelDate}
              onCancel={closeChangeDateModal}
              onDateChange={(field, val) =>
                setDateModal((prev) => ({
                  ...prev,
                  [field === "departure" ? "from" : "to"]: val,
                }))
              }
            />
          </div>
        </div>
      )}

      <FilePreviewModal
        isOpen={Boolean(documentPreview)}
        onClose={() => setDocumentPreview(null)}
        previewFile={documentPreview ? {
          url: documentPreview.url,
          name: documentPreview.fileName,
          type: documentPreview.type || documentPreview.mimeType
        } : null}
      />

      {!isTerminalOrSettled && showMobileStickyPay && (
        <div
          className="ad-mobile-pay-bar lg:hidden"
          data-mobile-sticky-bar="true"
          role="region"
          aria-label="Sticky payment bar"
        >
          <div className="ad-mobile-pay-amount">
            <span>{dashCopy.detailsAmountDueLabel || "Amount due"}</span>
            <strong>
              {"\u20B9"}{Number(booking.totalAmount ?? booking.fee ?? 0).toLocaleString("en-IN")}
            </strong>
          </div>
          <button
            type="button"
            className="ad-btn pri ad-mobile-pay-cta"
            disabled={summarySyncing || paying || docUploading}
            onClick={() => {
              if (!termsAccepted) {
                setTermsPromptAndPay(true);
                setTermsModalOpen(true);
                return;
              }
              handleProceedToPaymentSummary();
            }}
          >
            {summarySyncing || paying ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <CreditCard size={16} />
            )}
            <span>
              {summarySyncing || paying
                ? "Processing..."
                : (dashCopy.detailsProceedToPaymentText || "Proceed to Payment")}
            </span>
          </button>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default ApplicationDetails;



