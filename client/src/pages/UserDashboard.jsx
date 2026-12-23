import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  PlusCircle, Clock, FileText, ChevronRight, ChevronDown, Check, Calendar, Search, Filter,
  TrendingUp, Globe, ArrowLeft, User, Mail, Smartphone, Download, Users, Star, Pencil, Trash2, ShieldCheck,
  Upload, ExternalLink, LogOut, AlertTriangle, ArrowUpDown, Eye, Plane, X,
} from "lucide-react";
import CompactDateRangePicker from "../components/application/CompactDateRangePicker";
import "../components/application/compactApplication.css";
import "./userDashboardBoardingPass.css";
import { StatusBadge } from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Modal from "../components/ui/Modal";
import { motion } from "framer-motion";
import { api, useAuthStore, SERVER_URL } from "../store/authStore";
import { useDataStore } from "../store/dataStore";
import { useUIStore } from "../store/uiStore";
import { getApplicationProgress, getDerivedApplicationProgress, resolveApplicationStatus } from "../utils/applicationProgress";
import {
  fetchAndCacheConfig,
  hasConfigCache,
  readConfigCache,
  subscribeConfigCache,
} from "../utils/configCache";
import ContactVerificationModal from "../components/account/ContactVerificationModal";
import { needsPhoneContactGate, needsEmailContactGate } from "../utils/contactVerificationGate";
import { formatOrdinalDate } from "../utils/dateUtils";
import FilePreviewModal from "../components/ui/FilePreviewModal";
import { getFileUrl } from "../utils/fileUrl";
import CountryFlagBadge from "../components/ui/CountryFlagBadge";
import Footer from "../components/layout/Footer";
import Navbar from "../components/layout/Navbar";
import AtlasLoader from "../components/ui/AtlasLoader";
import DashboardPaySummaryModal from "../components/dashboard/DashboardPaySummaryModal";

/**
 * Map every built-in doc key → its lucide icon component. Used to render the
 * tiny "missing documents" icon chips on each booking card. Unknown keys
 * (custom admin-added docs) fall back to a generic FileText icon.
 */
const fmtDate = (iso) => {
  if (!iso) return "N/A";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "N/A"
    : formatOrdinalDate(d);
};

const travelerFormDefaults = {
  fullName: "",
  dateOfBirth: "",
  gender: "",
  passportNumber: "",
  passportExpiryDate: "",
  nationality: "",
  mobileNumber: "",
  email: "",
  relationship: "Self",
  isDefault: false,
};

const getApplicationDocSuccessStorageKey = (applicationId) =>
  applicationId ? `application-doc-successes:${applicationId}` : "";

const getStoredUploadSuccesses = (booking) => {
  const applicationId = String(booking?._id || booking?.id || "");
  if (!applicationId) return {};

  try {
    const raw = localStorage.getItem(getApplicationDocSuccessStorageKey(applicationId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const DEFAULT_DASHBOARD_PAGE_COPY = {
  backToHomepageText: "Back to Homepage",
  heroHeading: "Your visa applications",
  overviewSubtitle: "Here's an overview of your visa applications.",
  myProfileButtonText: "My Profile",
  newApplicationButtonText: "New Application",
  signOutButtonText: "Sign Out",

  yourAccountTitle: "YOUR ACCOUNT",
  emailLabel: "Email",
  phoneLabel: "Phone",
  emptyAccountPlaceholder: "—",

  totalApplicationsLabel: "Total Applications",
  approvedLabel: "Approved",
  underReviewLabel: "Under Review",
  pendingActionLabel: "Pending Action",

  urgentNeedActionSingleText: "application needs your action",
  urgentNeedActionPluralText: "applications need your action",
  urgentMostUrgentPrefix: "Most urgent:",
  urgentTravelPrefix: "travel",
  urgentPayButtonPrefix: "Pay",
  urgentUploadDocsButtonText: "Upload docs",
  allCaughtUpTitle: "You are all caught up",
  allCaughtUpSubtitle: "No pending payments or missing documents right now.",

  receivedVisaFilesTitle: "Received Visa Files",
  receivedVisaFilesEmptyText: "Approved visa files sent by admin will appear here.",
  openFileButtonText: "Open File",
  sentOnPrefix: "Sent on",

  myApplicationsTitle: "My Applications",
  searchCountryPlaceholder: "Search country, App ID, date, status...",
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

const hydratedDashboardUsers = new Set();
const dashboardTravelersCache = new Map();
const dashboardRequiredDocsCache = {};

const UserDashboard = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, sessionAuthMethod, logout } = useAuthStore();
  const { bookings, fetchUserApplications } = useDataStore();
  const { showToast } = useUIStore();
  const currentUserId = String(user?._id || user?.id || "").trim();
  const hasWarmDashboard = Boolean(
    currentUserId && (hydratedDashboardUsers.has(currentUserId) || bookings.length > 0)
  );

  const [dashCopy, setDashCopy] = useState(() =>
    readConfigCache("dashboard-copy", DEFAULT_DASHBOARD_PAGE_COPY)
  );
  const [dashCopyReady, setDashCopyReady] = useState(() =>
    hasConfigCache("dashboard-copy")
  );

  useEffect(() => {
    let alive = true;
    const unsubscribe = subscribeConfigCache("dashboard-copy", (nextCopy) => {
      if (alive && nextCopy) {
        setDashCopy({ ...DEFAULT_DASHBOARD_PAGE_COPY, ...nextCopy });
        setDashCopyReady(true);
      }
    });

    const fetchDashCopy = async () => {
      try {
        const copy = await fetchAndCacheConfig(
          "dashboard-copy",
          "/config/dashboard-copy",
          (d) => (d?.success && d?.copy ? d.copy : null),
          true
        );
        if (alive && copy) {
          setDashCopy({ ...DEFAULT_DASHBOARD_PAGE_COPY, ...copy });
        } else if (alive) {
          const destCfg = await fetchAndCacheConfig(
            "destination-content",
            "/config/destination-content",
            (d) => (d?.success && d?.config ? d.config : null),
            true
          );
          if (alive && destCfg?.userDashboardPageCopy) {
            setDashCopy({ ...DEFAULT_DASHBOARD_PAGE_COPY, ...destCfg.userDashboardPageCopy });
          }
        }
      } finally {
        if (alive) setDashCopyReady(true);
      }
    };
    fetchDashCopy();
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(() => {
    try {
      const saved = window.sessionStorage.getItem("vv_dashboard_status_filter");
      return ["all", "pending", "review", "approved", "rejected", "refunded"].includes(saved)
        ? saved
        : "all";
    } catch {
      return "all";
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem("vv_dashboard_status_filter", statusFilter);
    } catch {
      /* ignore */
    }
  }, [statusFilter]);
  const [sortBy, setSortBy] = useState(() => {
    try {
      const saved = window.sessionStorage.getItem("vv_dashboard_sort");
      return saved === "travel" || saved === "oldest" || saved === "applied" ? saved : "applied";
    } catch {
      return "applied";
    }
  });
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortMenuRef = useRef(null);
  const [travelRange, setTravelRange] = useState({ from: "", to: "" });
  const [dateModal, setDateModal] = useState({
    open: false,
    booking: null,
    from: "",
    to: "",
    notice: "",
    openPayAfterSave: false,
  });
  const [dateUpdating, setDateUpdating] = useState(false);
  const [payModalBooking, setPayModalBooking] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(user) && !hasWarmDashboard);
  const [dashContactOpen, setDashContactOpen] = useState(false);
  const [dashContactMode, setDashContactMode] = useState("phone");
  const [uploadSettings, setUploadSettings] = useState(() =>
    readConfigCache("upload-settings", {
      enableGDriveUpload: true,
      enableFileUpload: true,
      showTravelerDetails: true,
    })
  );
  const [requiredDocsByCountry, setRequiredDocsByCountry] = useState(() => ({
    ...dashboardRequiredDocsCache,
  }));
  const [travelers, setTravelers] = useState(() =>
    currentUserId ? dashboardTravelersCache.get(currentUserId) || [] : []
  );
  const [travelersLoading, setTravelersLoading] = useState(() =>
    currentUserId ? !dashboardTravelersCache.has(currentUserId) : false
  );
  const [travelerModalOpen, setTravelerModalOpen] = useState(false);
  const [editingTravelerId, setEditingTravelerId] = useState("");
  const [travelerForm, setTravelerForm] = useState({ ...travelerFormDefaults });
  const [travelerSubmitting, setTravelerSubmitting] = useState(false);
  const [travelerDeletingId, setTravelerDeletingId] = useState("");
  const [documentPreview, setDocumentPreview] = useState(null);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const handleOutside = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setSortMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [sortMenuOpen]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      import("./ProfilePage").catch(() => {});
      import("./ApplicationDetails").catch(() => {});
    }, 150);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let alive = true;
    const loadData = async () => {
      const uid = String(user?._id || user?.id || "").trim();
      const warm = Boolean(
        uid && (hydratedDashboardUsers.has(uid) || (useDataStore.getState().bookings?.length || 0) > 0)
      );
      if (!warm) {
        setLoading(true);
      }
      if (uid && !dashboardTravelersCache.has(uid)) {
        setTravelersLoading(true);
      }

      try {
        const shouldSkipTravelers =
          hasConfigCache("upload-settings") &&
          readConfigCache("upload-settings", null)?.showTravelerDetails === false;

        const [cfg, travelersRes] = await Promise.all([
          fetchAndCacheConfig(
            "upload-settings",
            "/config/upload-settings",
            (d) => (d?.success && d?.config ? d.config : null),
            true
          ),
          shouldSkipTravelers
            ? Promise.resolve(null)
            : api.get("/travelers").catch(() => null),
          fetchUserApplications(),
        ]);

        if (!alive) return;
        if (cfg) {
          setUploadSettings(cfg);
        }
        const shouldShowTravelerDetails = cfg?.showTravelerDetails !== false;
        if (shouldShowTravelerDetails && travelersRes) {
          const nextTravelers = Array.isArray(travelersRes?.data?.travelers)
            ? travelersRes.data.travelers
            : [];
          setTravelers(nextTravelers);
          if (uid) dashboardTravelersCache.set(uid, nextTravelers);
        } else if (!shouldShowTravelerDetails) {
          setTravelers([]);
        }
        if (uid) hydratedDashboardUsers.add(uid);
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
      } finally {
        if (alive) {
          setLoading(false);
          setTravelersLoading(false);
        }
      }
    };

    if (user) loadData();
    else {
      setLoading(false);
      setTravelersLoading(false);
    }

    return () => {
      alive = false;
    };
  }, [user, fetchUserApplications]);

  useEffect(() => {
    if (loading || !user) return;
    if (sessionStorage.getItem("vb_skip_contact_prompt") === "1") return;
    if (!localStorage.getItem("token")) return;
    const method = sessionAuthMethod ?? useAuthStore.getState().sessionAuthMethod;
    if (needsPhoneContactGate(method, user)) {
      setDashContactMode("phone");
      setDashContactOpen(true);
      return;
    }
    if (needsEmailContactGate(method, user)) {
      setDashContactMode("email");
      setDashContactOpen(true);
    }
  }, [user, loading, sessionAuthMethod]);

  useEffect(() => {
    const paymentState = searchParams.get("payment");
    if (!paymentState && searchParams.get("paid") !== "1") return;

    (async () => {
      try {
        await fetchUserApplications();
      } catch (e) {
        console.error(e);
      }
    })();

    if (paymentState === "success" || searchParams.get("paid") === "1") {
      showToast("Payment received. Your application is now in the dashboard.", "success");
    } else if (paymentState === "cancelled") {
      showToast("Payment was cancelled. Your application draft is saved and waiting for payment.", "info");
    } else if (paymentState === "failed") {
      showToast("Payment failed. Your application draft is saved and you can retry from the dashboard.", "error");
    }

    navigate("/dashboard", { replace: true });
  }, [searchParams, navigate, showToast, fetchUserApplications]);

  useEffect(() => {
    const countryIdsToLoad = Array.from(
      new Set(
        (Array.isArray(bookings) ? bookings : [])
          .filter((booking) => booking && typeof booking === "object")
          .map((booking) => String(booking.countryId || "").trim())
          .filter(Boolean)
      )
    ).filter((countryId) => !requiredDocsByCountry[countryId]);

    if (!countryIdsToLoad.length) return;

    let cancelled = false;

    const loadCountryRequirements = async () => {
      const entries = await Promise.all(
        countryIdsToLoad.map(async (countryId) => {
          try {
            const { data } = await api.get(`/countries/${countryId}`);
            const docs = Array.isArray(data?.country?.requiredDocuments)
              ? data.country.requiredDocuments.filter(Boolean)
              : [];
            return [countryId, docs];
          } catch (error) {
            console.error(`Failed to load required documents for ${countryId}:`, error);
            return [countryId, []];
          }
        })
      );

      if (cancelled) return;

      setRequiredDocsByCountry((prev) => {
        const next = { ...prev };
        entries.forEach(([countryId, docs]) => {
          next[countryId] = docs;
          dashboardRequiredDocsCache[countryId] = docs;
        });
        return next;
      });
    };

    loadCountryRequirements();

    return () => {
      cancelled = true;
    };
  }, [bookings, requiredDocsByCountry]);

  useEffect(() => {
    if (!user) return;

    const refreshApplications = async () => {
      try {
        await fetchUserApplications();
      } catch {
        /* background refresh only */
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshApplications();
      }
    };

    window.addEventListener("focus", refreshApplications);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", refreshApplications);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchUserApplications, user]);

  const safeBookings = Array.isArray(bookings)
    ? bookings.filter((booking) => booking && typeof booking === "object")
    : [];

  const getBookingRequiredDocuments = (booking) => {
    const countryId = String(booking?.countryId || "").trim();
    if (countryId && Array.isArray(requiredDocsByCountry[countryId]) && requiredDocsByCountry[countryId].length) {
      return requiredDocsByCountry[countryId];
    }
    if (Array.isArray(booking?.requiredDocuments) && booking.requiredDocuments.length) {
      return booking.requiredDocuments;
    }
    return undefined;
  };

  const isBookingRefunded = (booking) =>
    ["refunded", "partial_refund", "refund_pending"].includes(booking?.paymentStatus) ||
    Number(booking?.refundAmount || 0) > 0;

  const isBookingRejected = (booking, resolvedStatus = "") => {
    if (booking?.status === "rejected" || resolvedStatus === "rejected") return true;
    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const tCount = Math.max(1, Number(booking?.travellerCount || 1));
    return Array.from({ length: tCount }, (_, idx) => idx + 1).some((tNo) => {
      const td = travellers.find((t) => Number(t.travelerNo) === tNo);
      return td?.status === "rejected";
    });
  };

  const getBookingTravelerState = (booking, resolvedStatus = "", derivedProgress = null, uploadedSuccessMap = {}) => {
    const isPaid =
      booking?.paymentStatus === "completed" ||
      booking?.paymentStatus === "partial_refund" ||
      booking?.paymentStatus === "Paid";
    const isRefunded = booking?.paymentStatus === "refunded";
    if (!booking || booking.status === "cancelled" || isRefunded) {
      return {
        hasAnyUnderReviewTraveler: false,
        reviewTravelerCount: 0,
        pendingDocTravelerCount: 0,
        hasPendingAction: false,
      };
    }

    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const tCount = Math.max(1, Number(booking?.travellerCount || 1));
    const appProgress = getApplicationProgress(
      booking,
      {
        ...uploadSettings,
        customRequiredDocs: getBookingRequiredDocuments(booking),
      }
    );
    const missingMap = new Map(
      (appProgress?.missingByTraveler || []).map((item) => [Number(item.travelerNo), item])
    );

    let reviewTravelerCount = 0;
    let pendingDocTravelerCount = 0;
    let approvedTravelerCountLocal = 0;
    let rejectedTravelerCountLocal = 0;
    let cancelledTravelerCountLocal = 0;

    for (let tNo = 1; tNo <= tCount; tNo += 1) {
      const td = travellers.find((t) => Number(t.travelerNo) === tNo);
      const tStatus = String(td?.status || "").toLowerCase();
      const isTApproved = tStatus === "approved" || Boolean(td?.visaFilePath);
      const isTRejected = tStatus === "rejected";
      const isTCancelled = tStatus === "cancelled";
      const isTSubmitted = tStatus === "submitted";

      if (isTApproved) approvedTravelerCountLocal += 1;
      if (isTRejected) rejectedTravelerCountLocal += 1;
      if (isTCancelled) cancelledTravelerCountLocal += 1;
      if (isTApproved || isTCancelled) continue;

      const missingInfo = missingMap.get(tNo);
      const serverComplete = Boolean(missingInfo?.complete);
      const passportUploadedLocally = Boolean(uploadedSuccessMap?.[`${tNo}-passport`]);
      const docsUploaded = uploadSettings.enableFileUpload
        ? serverComplete
        : (serverComplete || passportUploadedLocally);

      if (!docsUploaded) {
        pendingDocTravelerCount += 1;
      }

      if (!isTRejected && !isTSubmitted && (tStatus === "review" || tStatus === "under_review" || (isPaid && docsUploaded))) {
        reviewTravelerCount += 1;
      }
    }

    const allApprovedLocal = tCount > 0 && approvedTravelerCountLocal === tCount;
    const allRejectedLocal = tCount > 0 && rejectedTravelerCountLocal === tCount;
    const allSettledCancelledLocal = tCount > 0 && cancelledTravelerCountLocal === tCount;

    const hasAnyUnderReviewTraveler =
      reviewTravelerCount > 0 ||
      resolvedStatus === "review" ||
      (booking.status === "review" && pendingDocTravelerCount === 0);

    const hasPendingAction =
      !allApprovedLocal &&
      !allRejectedLocal &&
      !allSettledCancelledLocal &&
      booking.status !== "rejected" &&
      (!isPaid || pendingDocTravelerCount > 0);

    return {
      hasAnyUnderReviewTraveler,
      reviewTravelerCount,
      pendingDocTravelerCount,
      hasPendingAction,
    };
  };

  const getBookingCategory = (
    booking,
    resolvedStatus,
    hasAnyApprovedTraveler = false,
    hasAnyUnderReviewTraveler = false
  ) => {
    if (booking.status === "cancelled") return "cancelled";
    if (hasAnyApprovedTraveler || booking.status === "approved" || resolvedStatus === "approved") return "approved";
    if (booking.status === "rejected" || resolvedStatus === "rejected") return "rejected";
    if (resolvedStatus === "review" || hasAnyUnderReviewTraveler) return "review";
    return "pending";
  };

  const getAppliedTimestamp = (booking) => {
    const raw = booking?.appliedAt || booking?.createdAt || booking?.submittedAt;
    if (raw) {
      const ms = new Date(raw).getTime();
      if (Number.isFinite(ms)) return ms;
    }
    const oid = String(booking?._id || booking?.id || "").trim();
    if (/^[a-fA-F0-9]{24}$/.test(oid)) {
      return parseInt(oid.slice(0, 8), 16) * 1000;
    }
    return 0;
  };

  const getNumericAppId = (booking) => {
    const num = Number(String(booking?.applicationId || "").replace(/\D/g, ""));
    return Number.isFinite(num) ? num : 0;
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

  const getTravelCountdownText = (iso) => {
    const delta = getTravelDaysDelta(iso);
    if (!Number.isFinite(delta)) return "";
    if (delta < 0) return "Travel date passed";
    if (delta === 0) return "Today";
    if (delta === 1) return "In 1 day";
    return `In ${delta} days`;
  };

  const enrichedBookings = safeBookings.map((booking) => {
    const uploadedDocSuccesses = getStoredUploadSuccesses(booking);
    const derivedProgress = getDerivedApplicationProgress(
      booking,
      getBookingRequiredDocuments(booking),
      uploadSettings,
      uploadedDocSuccesses
    );
    const resolvedStatus = resolveApplicationStatus(booking, derivedProgress);
    const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
    const tCount = Math.max(1, Number(booking?.travellerCount || 1));
    const hasAnyApprovedTraveler =
      tCount > 0 &&
      Array.from({ length: tCount }, (_, idx) => idx + 1).some((tNo) => {
        const td = travellers.find((t) => Number(t.travelerNo) === tNo);
        return td?.status === "approved" || Boolean(td?.visaFilePath);
      });
    const {
      hasAnyUnderReviewTraveler,
      reviewTravelerCount,
      pendingDocTravelerCount,
      hasPendingAction,
    } = getBookingTravelerState(
      booking,
      resolvedStatus,
      derivedProgress,
      uploadedDocSuccesses
    );
    const category = getBookingCategory(
      booking,
      resolvedStatus,
      hasAnyApprovedTraveler,
      hasAnyUnderReviewTraveler
    );
    return {
      booking,
      derivedProgress,
      resolvedStatus,
      category,
      hasAnyUnderReviewTraveler,
      reviewTravelerCount,
      pendingDocTravelerCount,
      hasPendingAction,
    };
  });

  const toYmdString = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const buildDateSearchText = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const mNum = String(d.getMonth() + 1).padStart(2, "0");
    const dNum = String(d.getDate()).padStart(2, "0");
    const shortMon = d.toLocaleDateString("en-US", { month: "short" });
    const longMon = d.toLocaleDateString("en-US", { month: "long" });
    const formatted = fmtDate(iso);
    return [
      formatted,
      `${d.getDate()} ${shortMon} ${y}`,
      `${dNum} ${shortMon} ${y}`,
      `${d.getDate()} ${longMon} ${y}`,
      `${dNum}/${mNum}/${y}`,
      `${dNum}-${mNum}-${y}`,
      `${y}-${mNum}-${dNum}`,
    ]
      .filter(Boolean)
      .join(" ");
  };

  const filteredBookings = enrichedBookings
    .filter(({ booking, derivedProgress, resolvedStatus, category, hasAnyUnderReviewTraveler, hasPendingAction }) => {
      const rawQ = searchQuery.trim().toLowerCase().replace(/#/g, "");
      let matchSearch = true;
      if (rawQ) {
        const docs = Array.isArray(booking.travellerDocuments) ? booking.travellerDocuments : [];
        const travelerText = docs
          .map((t) => `${t?.travelerName || ""} ${t?.status || ""}`)
          .join(" ");
        const namesText = Array.isArray(booking.travelerNames)
          ? booking.travelerNames.join(" ")
          : "";
        const isPaid =
          booking.paymentStatus === "completed" ||
          booking.paymentStatus === "paid" ||
          booking.isPaid === true;

        const searchableText = [
          booking.countryName,
          booking.countryCode,
          booking.applicationId,
          booking._id,
          booking.visaType,
          booking.status,
          resolvedStatus,
          category,
          isPaid ? "paid completed" : `unpaid pending payment ${booking.paymentStatus || ""}`,
          booking.transactionId && booking.transactionId !== "pending" ? booking.transactionId : "",
          booking.fee != null ? `${booking.fee} ₹${booking.fee}` : "",
          booking.travellerCount ? `${booking.travellerCount} traveler travelers` : "",
          booking.firstName,
          booking.lastName,
          booking.userName,
          booking.email,
          travelerText,
          namesText,
          uploadSettings.enableGDriveUpload &&
          (booking.googleDriveLink || booking.gdriveLink || docs.some((d) => String(d?.gdriveLink || "").trim()))
            ? "drive link added"
            : "",
          derivedProgress?.hasMissingPassport ? "no passport doc pending" : "",
          buildDateSearchText(booking.travelDate),
          buildDateSearchText(booking.returnDate),
          buildDateSearchText(booking.createdAt),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const tokens = rawQ.split(/\s+/).filter(Boolean);
        matchSearch = tokens.every((tok) => searchableText.includes(tok));
      }
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "refunded"
          ? isBookingRefunded(booking)
          : statusFilter === "rejected"
            ? isBookingRejected(booking, resolvedStatus)
            : statusFilter === "review"
              ? hasAnyUnderReviewTraveler || category === "review"
              : statusFilter === "pending"
                ? hasPendingAction || category === "pending"
                : category === statusFilter);

      let matchTravelRange = true;
      if (travelRange.from || travelRange.to) {
        const travelYmd = toYmdString(booking.travelDate);
        if (!travelYmd) {
          matchTravelRange = false;
        } else {
          if (travelRange.from && travelYmd < travelRange.from) matchTravelRange = false;
          if (travelRange.to && travelYmd > travelRange.to) matchTravelRange = false;
        }
      }

      return matchSearch && matchStatus && matchTravelRange;
    })
    .sort((a, b) => {
      if (sortBy === "travel") {
        const da = getTravelDaysDelta(a.booking.travelDate);
        const db = getTravelDaysDelta(b.booking.travelDate);
        const aFuture = Number.isFinite(da) && da >= 0;
        const bFuture = Number.isFinite(db) && db >= 0;
        if (aFuture !== bFuture) return aFuture ? -1 : 1;
        if (aFuture && bFuture) return da - db;
        const aPast = Number.isFinite(da);
        const bPast = Number.isFinite(db);
        if (aPast !== bPast) return aPast ? -1 : 1;
        if (aPast && bPast && da !== db) return db - da;
      }
      const timeDiff = getAppliedTimestamp(b.booking) - getAppliedTimestamp(a.booking);
      const idDiff = getNumericAppId(b.booking) - getNumericAppId(a.booking);
      if (sortBy === "oldest") {
        if (timeDiff !== 0) return -timeDiff;
        return -idDiff;
      }
      if (timeDiff !== 0) return timeDiff;
      return idDiff;
    });

  const hasActiveFilters = Boolean(
    statusFilter !== "all" || searchQuery.trim() || travelRange.from || travelRange.to
  );

  const clearAllFilters = () => {
    setStatusFilter("all");
    setSearchQuery("");
    setTravelRange({ from: "", to: "" });
  };

  const handleSortChange = (nextSort) => {
    setSortBy(nextSort);
    setSortMenuOpen(false);
    try {
      window.sessionStorage.setItem("vv_dashboard_sort", nextSort);
    } catch {
      /* ignore */
    }
  };

  const stats = {
    total: enrichedBookings.length,
    approved: enrichedBookings.filter((item) => item.category === "approved").length,
    pending: enrichedBookings.filter((item) => item.hasPendingAction || item.category === "pending").length,
    review: enrichedBookings.filter((item) => item.hasAnyUnderReviewTraveler || item.category === "review").length,
    rejected: enrichedBookings.filter(({ booking, resolvedStatus }) => isBookingRejected(booking, resolvedStatus)).length,
    refunded: enrichedBookings.filter(({ booking }) => isBookingRefunded(booking)).length,
  };

  const openTravelerModal = (traveler = null) => {
    setEditingTravelerId(traveler?._id || "");
    setTravelerForm(
      traveler
        ? {
            fullName: traveler.fullName || "",
            dateOfBirth: traveler.dateOfBirth ? String(traveler.dateOfBirth).slice(0, 10) : "",
            gender: traveler.gender || "",
            passportNumber: traveler.passportNumber || "",
            passportExpiryDate: traveler.passportExpiryDate ? String(traveler.passportExpiryDate).slice(0, 10) : "",
            nationality: traveler.nationality || "",
            mobileNumber: traveler.mobileNumber || "",
            email: traveler.email || "",
            relationship: traveler.relationship || "Self",
            isDefault: traveler.isDefault === true,
          }
        : { ...travelerFormDefaults }
    );
    setTravelerModalOpen(true);
  };

  const closeTravelerModal = () => {
    setTravelerModalOpen(false);
    setEditingTravelerId("");
    setTravelerForm({ ...travelerFormDefaults });
    setTravelerSubmitting(false);
  };

  const refreshTravelers = async () => {
    if (uploadSettings.showTravelerDetails === false) {
      setTravelers([]);
      return;
    }
    const { data } = await api.get("/travelers");
    setTravelers(Array.isArray(data?.travelers) ? data.travelers : []);
  };

  const handleTravelerSubmit = async () => {
    const requiredFields = [
      ["fullName", "Traveler full name is required"],
      ["dateOfBirth", "Traveler date of birth is required"],
      ["gender", "Traveler gender is required"],
      ["passportNumber", "Traveler passport number is required"],
      ["passportExpiryDate", "Traveler passport expiry date is required"],
      ["nationality", "Traveler nationality is required"],
      ["mobileNumber", "Traveler mobile number is required"],
      ["email", "Traveler email is required"],
      ["relationship", "Traveler relationship is required"],
    ];

    for (const [key, message] of requiredFields) {
      if (!String(travelerForm[key] || "").trim()) {
        showToast(message, "error");
        return;
      }
    }

    setTravelerSubmitting(true);
    try {
      const payload = {
        ...travelerForm,
        passportNumber: String(travelerForm.passportNumber || "").toUpperCase(),
      };
      if (editingTravelerId) {
        await api.put(`/travelers/${editingTravelerId}`, payload);
        showToast("Traveler updated successfully.", "success");
      } else {
        await api.post("/travelers", payload);
        showToast("Traveler saved successfully.", "success");
      }
      await refreshTravelers();
      closeTravelerModal();
    } catch (error) {
      showToast(error.response?.data?.message || "Could not save traveler.", "error");
      setTravelerSubmitting(false);
    }
  };

  const handleDeleteTraveler = async (travelerId) => {
    setTravelerDeletingId(travelerId);
    try {
      await api.delete(`/travelers/${travelerId}`);
      await refreshTravelers();
      showToast("Traveler removed successfully.", "success");
    } catch (error) {
      showToast(error.response?.data?.message || "Could not delete traveler.", "error");
    } finally {
      setTravelerDeletingId("");
    }
  };

  const handleSetDefaultTraveler = async (travelerId) => {
    try {
      await api.patch(`/travelers/${travelerId}/default`);
      await refreshTravelers();
      showToast("Default traveler updated.", "success");
    } catch (error) {
      showToast(error.response?.data?.message || "Could not update default traveler.", "error");
    }
  };

  const openChangeDateModal = (booking, options = {}) => {
    const todayYmd = toYmdString(new Date());
    const existingFrom = toYmdString(booking.travelDate);
    const existingTo = toYmdString(booking.returnDate);
    const delta = getTravelDaysDelta(booking.travelDate);
    const defaultNotice =
      delta === 0
        ? `Your selected travel date (${fmtDate(booking.travelDate)}) is today. Select a new travel date below if you want to reschedule before paying.`
        : `Your selected travel date (${fmtDate(booking.travelDate)}) has already passed. Please select a future travel date to continue with payment.`;
    setDateModal({
      open: true,
      booking,
      from: existingFrom && existingFrom >= todayYmd ? existingFrom : "",
      to: existingTo && existingTo >= todayYmd ? existingTo : "",
      notice: options.notice || defaultNotice,
      openPayAfterSave: Boolean(options.openPayAfterSave),
    });
  };

  const handlePayClick = (booking) => {
    if (!booking) return;
    if (getTravelDaysDelta(booking.travelDate) < 0) {
      openChangeDateModal(booking, {
        openPayAfterSave: true,
        notice: `Your selected travel date (${fmtDate(booking.travelDate)}) has already passed. Please select a future travel date to continue with payment.`,
      });
      return;
    }
    setPayModalBooking(booking);
  };

  const closeChangeDateModal = () => {
    if (dateUpdating) return;
    setDateModal({ open: false, booking: null, from: "", to: "", notice: "", openPayAfterSave: false });
  };

  const handleSaveTravelDate = async () => {
    const booking = dateModal.booking;
    const bookingId = booking?._id || booking?.id;
    if (!bookingId) return;
    if (!dateModal.from) {
      showToast("Please select a new departure date.", "error");
      return;
    }

    const shouldOpenPay = dateModal.openPayAfterSave;
    setDateUpdating(true);
    try {
      const { data } = await api.put(`/users/applications/${bookingId}`, {
        travelDate: dateModal.from,
        returnDate: dateModal.to || null,
      });
      await fetchUserApplications();
      showToast("Travel date updated! You can proceed with payment now.", "success");
      setDateModal({ open: false, booking: null, from: "", to: "", notice: "", openPayAfterSave: false });
      if (shouldOpenPay) {
        const updatedBooking = data?.application || {
          ...booking,
          travelDate: dateModal.from,
          returnDate: dateModal.to || null,
        };
        setPayModalBooking(updatedBooking);
      }
    } catch (error) {
      showToast(error.response?.data?.message || "Could not update travel date.", "error");
    } finally {
      setDateUpdating(false);
    }
  };

  if (loading || (!dashCopyReady && !hasWarmDashboard)) {
    return <AtlasLoader />;
  }



  return (
    <div className="flex flex-col min-h-screen bg-background relative">
      <Navbar />
      <div className="fixed bottom-6 left-6 z-50 hidden md:block">
        <button
          onClick={() => {
            logout();
            navigate("/", { replace: true });
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg)] text-red-400 hover:bg-red-500/10 active:translate-y-[1px] transition-all"
          style={{ boxShadow: "var(--master-btn-outer-drop-shadow)" }}
          title={dashCopy.signOutButtonText || "Sign Out"}
        >
          <LogOut size={18} />
          {dashCopy.signOutButtonText || "Sign Out"}
        </button>
      </div>
      <main className="flex-1 min-w-0">
        <div className="max-w-[1200px] mx-auto px-[14px] sm:px-6 pt-0 pb-8">
          <div className="sticky top-[60px] sm:top-[72px] z-30 -mx-[14px] px-[14px] sm:-mx-4 sm:px-4 pt-3.5 pb-2.5 mb-2 bg-background flex items-center">
            <button
              type="button"
              onClick={() => navigate("/", { replace: true })}
              className="ud-back group"
              id="back-to-home-btn"
            >
              <ArrowLeft size={18} className="group-hover:-translate-x-[3px] transition-transform duration-150" />
              <span>Back</span>
            </button>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="ud-bp-wrap"
          >

            <section className="ud-hero">
              <div>
                <h1>{dashCopy.heroHeading || "Your visa applications"}</h1>
                <p className="ud-hero-sub">
                  {dashCopy.overviewSubtitle || "Track every application and finish what's pending."}
                </p>
              </div>
              <div className="ud-hero-actions">
                <button
                  type="button"
                  className="ud-btn sec"
                  onClick={() => navigate("/dashboard/profile")}
                >
                  <User size={16} />
                  {dashCopy.myProfileButtonText || "My profile"}
                </button>
                <button
                  type="button"
                  className="ud-btn pri"
                  onClick={() => navigate("/", { replace: true })}
                  id="new-application-btn"
                >
                  <PlusCircle size={16} />
                  {dashCopy.newApplicationButtonText || "New application"}
                </button>
              </div>
            </section>
          </motion.div>

          {false && uploadSettings.showTravelerDetails !== false && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="mb-8 rounded-3xl border border-border bg-surface p-5 sm:p-6"
            >
              <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">My Travelers</h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    Save traveler details once and reuse them in future visa applications.
                  </p>
                </div>
                <Button variant="primary" leftIcon={<PlusCircle size={16} />} onClick={() => openTravelerModal()}>
                  Add Traveler
                </Button>
              </div>

              {travelersLoading ? (
                <Card className="flex items-center justify-center gap-3 py-8 text-text-secondary">
                  <div className="h-5 w-5 rounded-full border-2 border-cyan/20 border-t-cyan animate-spin" />
                  Loading saved travelers...
                </Card>
              ) : travelers.length === 0 ? (
                <Card className="border-dashed text-center py-10">
                  <Users size={38} className="mx-auto mb-3 text-cyan" />
                  <p className="text-base font-semibold text-text-primary">No traveler profiles saved yet</p>
                  <p className="mt-2 text-sm text-text-secondary">
                    Add yourself, family members, or friends here so future applications start faster.
                  </p>
                  <Button variant="secondary" className="mt-4" onClick={() => openTravelerModal()}>
                    Create First Traveler
                  </Button>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {travelers.map((traveler) => (
                    <Card key={traveler._id} className="relative overflow-hidden">
                      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan via-blue-500 to-emerald-400" />
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-text-primary">{traveler.fullName}</h3>
                            {traveler.isDefault && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
                                <Star size={12} /> Default
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-text-secondary">{traveler.relationship}</p>
                        </div>
                        <span className="rounded-2xl bg-cyan/10 p-2 text-cyan">
                          <ShieldCheck size={18} />
                        </span>
                      </div>

                      <div className="space-y-2 text-sm text-text-secondary">
                        <p><span className="text-text-primary font-medium">Passport:</span> {traveler.passportNumber}</p>
                        <p><span className="text-text-primary font-medium">Expiry:</span> {fmtDate(traveler.passportExpiryDate)}</p>
                        <p><span className="text-text-primary font-medium">Nationality:</span> {traveler.nationality}</p>
                        <p className="break-all"><span className="text-text-primary font-medium">Email:</span> {traveler.email}</p>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2">
                        {!traveler.isDefault && (
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Star size={14} />}
                            onClick={() => handleSetDefaultTraveler(traveler._id)}
                          >
                            Set Default
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Pencil size={14} />}
                          onClick={() => openTravelerModal(traveler)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Trash2 size={14} />}
                          onClick={() => handleDeleteTraveler(traveler._id)}
                          disabled={travelerDeletingId === traveler._id}
                          className="text-red-400 hover:text-red-300"
                        >
                          {travelerDeletingId === traveler._id ? "Deleting..." : "Delete"}
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          <div className="ud-bp-wrap">
            {/* Segmented Filter Tabs */}
            <div className="ud-tabs-wrap">
              <div className="ud-tabs" role="group" aria-label="Filter applications by status">
                {[
                  { key: "all", label: dashCopy.allStatusFilterLabel || "All", count: stats.total },
                  { key: "pending", label: dashCopy.pendingActionLabel || "Pending Action", count: stats.pending },
                  { key: "review", label: dashCopy.underReviewLabel || "Under Review", count: stats.review },
                  { key: "approved", label: dashCopy.approvedLabel || "Approved", count: stats.approved },
                  { key: "rejected", label: dashCopy.rejectedFilterLabel || "Rejected", count: stats.rejected },
                  { key: "refunded", label: dashCopy.refundedFilterLabel || "Refunded", count: stats.refunded },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={statusFilter === tab.key}
                    onClick={() =>
                      setStatusFilter((prev) =>
                        tab.key === "all" ? "all" : prev === tab.key ? "all" : tab.key
                      )
                    }
                  >
                    {tab.label} <span>{tab.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* My Applications Toolbar & Boarding Pass Cards */}
            <div className="mb-8">
              <div className="ud-sec-h">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg font-semibold text-text-primary">
                    {dashCopy.myApplicationsTitle || "My Applications"}
                  </h2>
                  <span className="ud-count-pill">
                    {hasActiveFilters
                      ? `${filteredBookings.length} of ${stats.total}`
                      : stats.total}
                  </span>
                </div>

                <div className="ud-tools">
                  <label className="ud-field ud-search-field">
                    <Search size={15} />
                    <input
                      type="text"
                      autoComplete="off"
                      placeholder={
                        dashCopy.searchCountryPlaceholder && dashCopy.searchCountryPlaceholder !== "Search country..."
                          ? dashCopy.searchCountryPlaceholder
                          : "Search country, App ID, status..."
                      }
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search applications"
                      id="dashboard-search"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="ud-search-clear"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        title="Clear search"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </label>
                  <CompactDateRangePicker
                    departureDate={travelRange.from}
                    returnDate={travelRange.to}
                    allowPastDates
                    singleTriggerMode
                    singleTriggerPlaceholder={dashCopy.travelDateRangePlaceholder || "Travel date range"}
                    fromStatusLabel="From"
                    toStatusLabel="To"
                    popoverAlign="right"
                    onDateChange={(field, val) =>
                      setTravelRange((prev) => ({
                        ...prev,
                        [field === "departure" ? "from" : "to"]: val,
                      }))
                    }
                  />
                  <div className="ud-sort-wrap" ref={sortMenuRef}>
                    <button
                      type="button"
                      id="dashboard-sort"
                      className={`ud-field ud-sort-btn ${sortMenuOpen ? "is-open" : ""}`}
                      onClick={() => setSortMenuOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={sortMenuOpen}
                      aria-label="Sort applications"
                    >
                      <ArrowUpDown size={15} />
                      <span>
                        {sortBy === "travel"
                          ? "Upcoming travel"
                          : sortBy === "oldest"
                            ? "Oldest applied"
                            : dashCopy.sortRecentlyAppliedLabel || "Recently applied"}
                      </span>
                      <ChevronDown size={15} className="ud-sort-chevron" />
                    </button>

                    {sortMenuOpen && (
                      <div className="ud-sort-menu" role="listbox" aria-label="Sort options">
                        {[
                          { value: "applied", label: dashCopy.sortRecentlyAppliedLabel || "Recently applied" },
                          { value: "travel", label: "Upcoming travel" },
                          { value: "oldest", label: "Oldest applied" },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={sortBy === opt.value}
                            className={`ud-sort-option ${sortBy === opt.value ? "is-active" : ""}`}
                            onClick={() => handleSortChange(opt.value)}
                          >
                            <span>{opt.label}</span>
                            {sortBy === opt.value && <Check size={14} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {(searchQuery.trim() || travelRange.from || travelRange.to) && (
                <div className="ud-active-filters" aria-label="Active filters">
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      className="ud-filter-chip"
                      onClick={() => setSearchQuery("")}
                    >
                      <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                      <X size={12} />
                    </button>
                  )}
                  {(travelRange.from || travelRange.to) && (
                    <button
                      type="button"
                      className="ud-filter-chip"
                      onClick={() => setTravelRange({ from: "", to: "" })}
                    >
                      <span>
                        Travel: {travelRange.from ? fmtDate(travelRange.from) : "Any"} →{" "}
                        {travelRange.to ? fmtDate(travelRange.to) : "Any"}
                      </span>
                      <X size={12} />
                    </button>
                  )}
                </div>
              )}

              {filteredBookings.length === 0 ? (
                <Card className="text-center py-12">
                  <Globe size={40} className="text-text-muted mx-auto mb-3" />
                  <p className="text-text-secondary">
                    {hasActiveFilters
                      ? "No applications match your current filters."
                      : dashCopy.noApplicationsFoundText || "No applications found."}
                  </p>
                  {hasActiveFilters ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-4"
                      onClick={clearAllFilters}
                    >
                      Clear all filters
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      className="mt-4"
                      onClick={() => navigate("/", { replace: true })}
                    >
                      {dashCopy.startNewApplicationButtonText || "Start New Application"}
                    </Button>
                  )}
                </Card>
              ) : (
                filteredBookings.map(({ booking, derivedProgress, resolvedStatus, category, hasAnyUnderReviewTraveler, reviewTravelerCount, pendingDocTravelerCount, hasPendingAction }, i) => {
                  const bookingId = booking._id || booking.id;
                  const amount = Number(booking.totalAmount ?? booking.fee ?? 0);
                  const isPaid = booking.paymentStatus === "completed" || booking.paymentStatus === "partial_refund";
                  const isRefunded = booking.paymentStatus === "refunded";
                  const isPaidOrRefunded = isPaid || isRefunded;
                  const rootDrive = String(booking?.gdriveLink || "").trim();
                  const travellers = Array.isArray(booking?.travellerDocuments) ? booking.travellerDocuments : [];
                  const hasDrive = Boolean(rootDrive) || travellers.some((entry) => String(entry?.gdriveLink || "").trim());
                  const countdown = getTravelCountdownText(booking.travelDate);

                  const tCount = Math.max(1, Number(booking?.travellerCount || 1));
                  const approvedTravelerCount =
                    tCount > 0
                      ? Array.from({ length: tCount }, (_, idx) => idx + 1).filter((tNo) => {
                          const td = travellers.find((t) => Number(t.travelerNo) === tNo);
                          return td?.status === "approved" || Boolean(td?.visaFilePath);
                        }).length
                      : 0;
                  const rejectedTravelerCount =
                    tCount > 0
                      ? Array.from({ length: tCount }, (_, idx) => idx + 1).filter((tNo) => {
                          const td = travellers.find((t) => Number(t.travelerNo) === tNo);
                          return td?.status === "rejected";
                        }).length
                      : 0;
                  const cancelledTravelerCount =
                    tCount > 0
                      ? Array.from({ length: tCount }, (_, idx) => idx + 1).filter((tNo) => {
                          const td = travellers.find((t) => Number(t.travelerNo) === tNo);
                          return td?.status === "cancelled";
                        }).length
                      : 0;
                  const allTravelersApproved = tCount > 0 && approvedTravelerCount === tCount;
                  const isPartiallyApproved = approvedTravelerCount > 0 && approvedTravelerCount < tCount;
                  const isPartiallyRejected =
                    approvedTravelerCount === 0 && rejectedTravelerCount > 0 && rejectedTravelerCount < tCount;
                  const isPartiallyCancelled =
                    approvedTravelerCount === 0 &&
                    rejectedTravelerCount === 0 &&
                    cancelledTravelerCount > 0 &&
                    cancelledTravelerCount < tCount;

                  const hasAllTravelersApproved =
                    allTravelersApproved ||
                    (booking.status === "approved" &&
                      !isPartiallyApproved &&
                      !hasAnyUnderReviewTraveler &&
                      pendingDocTravelerCount === 0 &&
                      rejectedTravelerCount === 0 &&
                      cancelledTravelerCount === 0);
                  const isVisaComplete =
                    hasAllTravelersApproved ||
                    (Boolean(booking.visaFilePath) && !isPartiallyApproved && approvedTravelerCount === 0);
                  const isDocsDone =
                    hasAllTravelersApproved ||
                    isVisaComplete ||
                    (pendingDocTravelerCount === 0 &&
                      (category === "review" ||
                        hasAnyUnderReviewTraveler ||
                        (uploadSettings.enableFileUpload
                          ? Boolean(derivedProgress.allDocumentsUploaded)
                          : Boolean(derivedProgress.allPassportsUploaded))));
                  const isApproved = category === "approved" || allTravelersApproved || isPartiallyApproved;
                  const isSettledOrTerminal =
                    isPaidOrRefunded ||
                    isApproved ||
                    booking.status === "cancelled" ||
                    booking.status === "rejected" ||
                    category === "rejected";
                  const travelDelta = getTravelDaysDelta(booking.travelDate);
                  const isTravelPassed = !isSettledOrTerminal && travelDelta < 0;
                  const canUpdateTravelDate = !isSettledOrTerminal && travelDelta <= 0;
                  const isPaymentStepDone = isPaidOrRefunded || isApproved;
                  const stepDone = [true, isPaymentStepDone, isDocsDone, isVisaComplete, isVisaComplete];
                  const currentStepIndex = category === "rejected" && !isApproved ? -2 : stepDone.indexOf(false);
                  const stepLabels = [
                    dashCopy.stepAppliedLabel || "Applied",
                    dashCopy.stepPaymentLabel || "Payment",
                    dashCopy.stepDocumentsLabel || "Documents",
                    dashCopy.stepReviewLabel || "Review",
                    dashCopy.stepVisaLabel || "Visa",
                  ];

                  const hasAnyRefund = isBookingRefunded(booking);
                  const refundChipLabel =
                    booking.paymentStatus === "refund_pending"
                      ? "Refund Pending"
                      : booking.paymentStatus === "partial_refund"
                        ? "Partial Refund"
                        : "Refunded";

                  const statusChip =
                    booking.status === "cancelled"
                      ? { cls: "c-rej", text: "Cancelled" }
                      : isPartiallyApproved
                        ? { cls: "c-ok", text: `${approvedTravelerCount}/${tCount} Approved` }
                        : allTravelersApproved || (isApproved && rejectedTravelerCount === 0)
                          ? { cls: "c-ok", text: dashCopy.approvedLabel || "Approved" }
                          : isPartiallyRejected
                            ? { cls: "c-rej", text: `${rejectedTravelerCount}/${tCount} Rejected` }
                            : isPartiallyCancelled
                              ? { cls: "c-rej", text: `${cancelledTravelerCount}/${tCount} Cancelled` }
                              : category === "rejected" || rejectedTravelerCount === tCount
                                ? { cls: "c-rej", text: dashCopy.rejectedFilterLabel || "Rejected" }
                                : isRefunded
                                  ? { cls: "c-rev", text: "Refunded" }
                                  : category === "review"
                                    ? { cls: "c-rev", text: dashCopy.underReviewLabel || "Under Review" }
                                    : booking.paymentStatus === "failed"
                                      ? { cls: "c-rej", text: "Payment Failed" }
                                      : !isPaid && booking.lastPaymentAttempt?.status === "cancelled"
                                        ? { cls: "c-pend", text: "Payment Cancelled" }
                                        : !isPaid
                                          ? { cls: "c-pend", text: dashCopy.pendingPaymentChipText || "Pending payment" }
                                          : { cls: "c-pend", text: dashCopy.documentsPendingChipText || "Documents pending" };

                  const approvedFilterChip =
                    approvedTravelerCount > 0 && approvedTravelerCount < tCount
                      ? { cls: "c-ok", text: `${approvedTravelerCount}/${tCount} Approved` }
                      : allTravelersApproved || (isApproved && rejectedTravelerCount === 0)
                        ? { cls: "c-ok", text: dashCopy.approvedLabel || "Approved" }
                        : null;

                  const rejectedFilterChip =
                    rejectedTravelerCount > 0 && rejectedTravelerCount < tCount
                      ? { cls: "c-rej", text: `${rejectedTravelerCount}/${tCount} Rejected` }
                      : category === "rejected" || rejectedTravelerCount === tCount || booking.status === "rejected"
                        ? { cls: "c-rej", text: dashCopy.rejectedFilterLabel || "Rejected" }
                        : null;

                  const cancelledFilterChip =
                    cancelledTravelerCount > 0 && cancelledTravelerCount < tCount
                      ? { cls: "c-rej", text: `${cancelledTravelerCount}/${tCount} Cancelled` }
                      : null;

                  const hasPendingDocForDashboardChip =
                    booking.status !== "cancelled" &&
                    !isRefunded &&
                    !allTravelersApproved &&
                    pendingDocTravelerCount > 0;
                  const pendingDocChipText = dashCopy.detailsPendingUploadDocText || "Pending Upload Doc";
                  const pendingFilterChip = !isPaid
                    ? {
                        cls: booking.paymentStatus === "failed" ? "c-rej" : "c-pend",
                        text:
                          booking.paymentStatus === "failed"
                            ? "Payment Failed"
                            : booking.lastPaymentAttempt?.status === "cancelled"
                              ? "Payment Cancelled"
                              : dashCopy.pendingPaymentChipText || "Pending payment",
                      }
                    : hasPendingDocForDashboardChip || category === "pending"
                      ? { cls: "c-pend", text: pendingDocChipText }
                      : null;

                  let displayedChips = [];
                  if (statusFilter === "approved" && approvedFilterChip) {
                    displayedChips = [approvedFilterChip];
                  } else if (statusFilter === "rejected" && rejectedFilterChip) {
                    displayedChips = [rejectedFilterChip];
                  } else if (statusFilter === "pending" && pendingFilterChip) {
                    displayedChips = [pendingFilterChip];
                  } else {
                    displayedChips = [statusChip];
                    if (isPartiallyApproved && rejectedFilterChip) {
                      displayedChips.push(rejectedFilterChip);
                    }
                    if ((isPartiallyApproved || isPartiallyRejected) && cancelledFilterChip) {
                      displayedChips.push(cancelledFilterChip);
                    }
                    if (
                      hasPendingDocForDashboardChip &&
                      isPaid &&
                      statusChip.text !== (dashCopy.documentsPendingChipText || "Documents pending") &&
                      statusChip.text !== pendingDocChipText
                    ) {
                      displayedChips.push({ cls: "c-pend", text: pendingDocChipText });
                    } else if (
                      !hasPendingDocForDashboardChip &&
                      isPaid &&
                      hasAnyUnderReviewTraveler &&
                      !allTravelersApproved &&
                      booking.status !== "cancelled" &&
                      !isRefunded &&
                      statusChip.text !== (dashCopy.underReviewLabel || "Under Review")
                    ) {
                      displayedChips.push({
                        cls: "c-rev",
                        text: dashCopy.underReviewLabel || "Under Review",
                      });
                    }
                    if (hasAnyRefund && statusChip.text !== "Refunded") {
                      displayedChips.push({ cls: "c-rev", text: refundChipLabel });
                    }
                  }

                  return (
                    <motion.article
                      key={bookingId || i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.04, 0.3) }}
                      className="ud-bp"
                      onClick={() => navigate(`/dashboard/application/${bookingId}`)}
                    >
                      {/* Left: Flag, Country & Status Chips */}
                      <div className="ud-bl">
                        <CountryFlagBadge
                          countryName={booking.countryName}
                          flagEmoji={booking.flagEmoji}
                          sizeClass="h-16 w-16"
                          className="text-4xl"
                        />
                        <h3>{booking.countryName || "Unknown Country"}</h3>
                        <div className="ud-chips">
                          {displayedChips.map((chip, idx) => (
                            <span key={`${chip.text}-${idx}`} className={`ud-chip ${chip.cls}`}>
                              {chip.text}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Middle: 2-col Boarding Pass Metadata */}
                      <div className="ud-bm">
                        <span className="ud-ii mono">
                          <span>{dashCopy.appIdLabel || "App ID:"} {booking.applicationId || bookingId}</span>
                        </span>
                        <span className="ud-ii">
                          <span>{booking.visaType || "Visa Application"}</span>
                        </span>
                        <span className="ud-ii">
                          <Calendar size={16} />
                          <span>{dashCopy.appliedLabel || "Applied:"} {fmtDate(booking.appliedAt || booking.createdAt)}</span>
                        </span>
                        <span className="ud-ii">
                          <Plane size={16} />
                          <span>{dashCopy.travelLabel || "Travel:"} {fmtDate(booking.travelDate)}</span>
                        </span>

                        {uploadSettings.enableFileUpload ? (
                          <span className={`ud-ii ${derivedProgress.allDocumentsUploaded ? "ok" : "no"}`}>
                            <Upload size={16} />
                            <span>
                              {derivedProgress.allDocumentsUploaded
                                ? dashCopy.documentsUploadedText || "Documents uploaded"
                                : dashCopy.noDocumentsText || "No documents"}
                            </span>
                          </span>
                        ) : (
                          <span className={`ud-ii ${derivedProgress.allPassportsUploaded ? "ok" : "no"}`}>
                            <Upload size={16} />
                            <span>
                              {derivedProgress.allPassportsUploaded
                                ? dashCopy.passportUploadedText || "Passport uploaded"
                                : dashCopy.noPassportText || "No passport"}
                            </span>
                          </span>
                        )}

                        {uploadSettings.enableGDriveUpload && (
                          <span className={`ud-ii ${hasDrive ? "ok" : "no"}`}>
                            <ExternalLink size={16} />
                            <span>
                              {hasDrive
                                ? dashCopy.driveLinkAddedText || "Drive link added"
                                : dashCopy.noDriveLinkText || "No drive link"}
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Right: Price, Countdown & CTAs */}
                      <div className="ud-br">
                        <div className="ud-price">
                          ₹{amount.toLocaleString("en-IN")}
                        </div>

                        {isTravelPassed ? (
                          <span className="ud-expired-pill">{dashCopy.travelDatePassedText || "Travel date passed"}</span>
                        ) : (
                          countdown && <span className="ud-countdown">{countdown}</span>
                        )}

                        <div className="ud-cta" onClick={(e) => e.stopPropagation()}>
                          {!isSettledOrTerminal ? (
                            <button
                              type="button"
                              className="ud-btn pri"
                              onClick={() => handlePayClick(booking)}
                            >
                              {booking.paymentStatus === "failed"
                                ? "Retry Payment"
                                : booking.lastPaymentAttempt?.status === "cancelled"
                                  ? "Complete Payment"
                                  : dashCopy.urgentPayButtonPrefix || "Pay"}{" "}
                              ₹{amount.toLocaleString("en-IN")}
                            </button>
                          ) : isPaid && category === "pending" ? (
                            <button
                              type="button"
                              className="ud-btn pri"
                              onClick={() => navigate(`/dashboard/application/${bookingId}`)}
                            >
                              {dashCopy.uploadDocumentsButtonText || "Upload documents"}
                            </button>
                          ) : null}

                          <button
                            type="button"
                            className="ud-btn sec"
                            onClick={() => navigate(`/dashboard/application/${bookingId}`)}
                          >
                            <Eye size={16} />
                            {dashCopy.viewButtonText || "View"}
                          </button>
                        </div>
                      </div>

                      {/* Prominent Update/Expired Travel Date Banner for Unpaid Applications */}
                      {canUpdateTravelDate && (
                        <div className="ud-expired-banner" onClick={(e) => e.stopPropagation()}>
                          <div className="ud-expired-info">
                            <span className="ud-expired-ic" aria-hidden="true">
                              <AlertTriangle size={17} />
                            </span>
                            <div className="ud-expired-text">
                              <strong>
                                {travelDelta === 0
                                  ? `Travel date is today (${fmtDate(booking.travelDate)})`
                                  : `${dashCopy.travelDatePassedText || "Travel date passed"} (${fmtDate(booking.travelDate)})`}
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
                            className="ud-change-date-btn"
                            onClick={() => openChangeDateModal(booking)}
                          >
                            <Calendar size={15} />
                            {dashCopy.updateTravelDateButtonText || "Update travel date"}
                          </button>
                        </div>
                      )}

                      {/* Bottom: 5-step Boarding Pass Stepper */}
                      <div className="ud-bst">
                        <div className="ud-steps">
                          {stepLabels.map((label, idx) => {
                            const isDone = Boolean(stepDone[idx]);
                            const isNow = currentStepIndex === idx;
                            const isBarDone = idx > 0 && Boolean(stepDone[idx - 1] && stepDone[idx]);
                            return (
                              <div key={label} className="contents">
                                {idx > 0 && <div className={`ud-bar ${isBarDone ? "done" : ""}`} />}
                                <div className={`ud-step ${isDone ? "done" : isNow ? "now" : ""}`}>
                                  <i />
                                  <span>{label}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </motion.article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </main>

      <ContactVerificationModal
        isOpen={dashContactOpen}
        mode={dashContactMode}
        allowSkip
        onSkip={() => {
          sessionStorage.setItem("vb_skip_contact_prompt", "1");
          setDashContactOpen(false);
        }}
        onClose={() => setDashContactOpen(false)}
        onCompleted={() => setDashContactOpen(false)}
      />

      <Modal
        isOpen={travelerModalOpen}
        onClose={closeTravelerModal}
        title={editingTravelerId ? "Edit Traveler" : "Add Traveler"}
        size="lg"
        footer={
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="ghost" onClick={closeTravelerModal}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleTravelerSubmit} disabled={travelerSubmitting}>
              {travelerSubmitting ? "Saving..." : editingTravelerId ? "Save Changes" : "Save Traveler"}
            </Button>
          </div>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs text-text-muted">Full Name</label>
            <input
              type="text"
              value={travelerForm.fullName}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, fullName: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Date of Birth</label>
            <input
              type="date"
              value={travelerForm.dateOfBirth}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Gender</label>
            <select
              value={travelerForm.gender}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, gender: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            >
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Passport Number</label>
            <input
              type="text"
              value={travelerForm.passportNumber}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, passportNumber: e.target.value.toUpperCase() }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Passport Expiry Date</label>
            <input
              type="date"
              value={travelerForm.passportExpiryDate}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, passportExpiryDate: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Nationality</label>
            <input
              type="text"
              value={travelerForm.nationality}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, nationality: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Relationship</label>
            <select
              value={travelerForm.relationship}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, relationship: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            >
              <option value="Self">Self</option>
              <option value="Family member">Family member</option>
              <option value="Friend/Other">Friend/Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-text-muted">Mobile Number</label>
            <input
              type="text"
              value={travelerForm.mobileNumber}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, mobileNumber: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs text-text-muted">Email</label>
            <input
              type="email"
              value={travelerForm.email}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, email: e.target.value }))}
              className="w-full rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-primary ![box-shadow:var(--master-inner-drop-shadow)] outline-none focus:border-cyan/50"
            />
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 rounded-xl border border-border bg-[var(--bg,#EEDFC7)] px-3 py-2 text-sm text-text-secondary ![box-shadow:var(--master-inner-drop-shadow)]">
            <input
              type="checkbox"
              checked={travelerForm.isDefault}
              onChange={(e) => setTravelerForm((prev) => ({ ...prev, isDefault: e.target.checked }))}
              className="h-4 w-4 rounded border-border text-cyan focus:ring-cyan/40"
            />
            Set as my default traveler
          </label>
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
              key={dateModal.booking?._id || dateModal.booking?.id || "update-travel-date"}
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

      <DashboardPaySummaryModal
        booking={payModalBooking}
        isOpen={Boolean(payModalBooking)}
        onClose={() => setPayModalBooking(null)}
        onPaymentSuccess={fetchUserApplications}
      />

      <FilePreviewModal
        isOpen={Boolean(documentPreview)}
        onClose={() => setDocumentPreview(null)}
        previewFile={documentPreview}
      />
      <Footer />
    </div>
  );
};

export default UserDashboard;
