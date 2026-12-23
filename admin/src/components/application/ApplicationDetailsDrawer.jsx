import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Download, CheckCircle, Clock, MapPin, User, Mail, Calendar, Plane, CreditCard, Link, Upload, UploadCloud, Phone, MessageSquare, Info, ChevronUp, ChevronDown, AlertTriangle, Lock } from "lucide-react";
import { useUIStore } from "../../store/uiStore";
import { useDataStore } from "../../store/dataStore";

import Card from "../ui/Card";
import Button from "../ui/Button";
import { Select } from "../ui/Input";
import { StatusBadge, StatusDropdown } from "../ui/Badge";
import { api, SERVER_URL, useAuthStore } from "../../store/authStore";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { ADMIN_COLLAB_EVENT, ADMIN_ACTIVITY_SIGNAL_EVENT, markAppUpdateRead } from "../../utils/adminCollabClient";
import SectionAuditStrip from "../admin/SectionAuditStrip";
import { getApplicationProgress, getEffectiveTravellerCount, resolveApplicationStatus, getFurtherInfoEntries } from "../../utils/applicationProgress";
import { fmtDate, fmtDateTime } from "../../utils/formatDate";
import { getFileUrl } from "../../utils/fileUrl";
import FilePreviewModal from "../ui/FilePreviewModal";
import ProfileAvatar from "../ui/ProfileAvatar";
import { getApplicationStatusOverview } from "./ApplicationStatusCell";
const getTravelerNoFromDocumentPath = (path) => {
  const fileName = String(path || "").split("/").pop() || "";
  const match = fileName.match(/^traveler-(\d+)_/i);
  return match ? Number(match[1]) : null;
};

const getTravelerDocumentEntries = (documents) => {
  if (!documents) return [];
  if (documents instanceof Map) {
    return Array.from(documents.entries()).filter(([, value]) => Boolean(value));
  }
  if (typeof documents.entries === "function" && typeof documents.get === "function") {
    return Array.from(documents.entries()).filter(([, value]) => Boolean(value));
  }
  return Object.entries(documents).filter(([, value]) => Boolean(value));
};

const DOCUMENT_LABELS = {
  passport: "Passport",
  oldPassport: "Old Passport",
  photo: "Passport Photo",
  idCard: "Aadhaar / ID Card",
  panCard: "PAN Card",
  drivingLicense: "Driving License",
  birthCertificate: "Birth Certificate",
  dobCertificate: "DOB Certificate",
  marriageCertificate: "Marriage Certificate",
  educationCertificate: "Education / Academic Records",
  employmentLetter: "Employment Letter",
  offerLetter: "Offer Letter",
  salarySlip: "Salary Slip / Pay Stub",
  form16: "Form 16",
  taxReturn: "ITR / Tax Return",
  bankStatement: "Bank Statement",
  bankCertificate: "Bank Solvency Certificate",
  propertyDocuments: "Property Documents",
  travelInsurance: "Travel Insurance",
  healthInsurance: "Health Insurance",
  flightTicket: "Flight Ticket",
  hotelBooking: "Hotel Booking",
  itinerary: "Travel Itinerary",
  coverLetter: "Cover Letter",
  invitationLetter: "Invitation Letter",
  sponsorLetter: "Sponsor / Affidavit Letter",
  policeClearance: "Police Clearance Certificate",
  noObjectionCertificate: "No Objection Certificate",
  yellowFever: "Yellow Fever Certificate",
  covidVaccination: "COVID Vaccination Certificate",
  visaApplicationForm: "Visa Application Form",
  businessLicense: "Business License",
  companyRegistration: "Company Registration Certificate",
};

const formatDocumentKeyLabel = (key) => {
  const normalizedKey = String(key || "").trim();
  if (!normalizedKey) return "Document";
  if (DOCUMENT_LABELS[normalizedKey]) return DOCUMENT_LABELS[normalizedKey];

  return normalizedKey
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
};

const getDocumentLabelFromPath = (path, fallback = "Document") => {
  const fileName = String(path || "").split("/").pop() || "";
  const travelerMatch = fileName.match(/^traveler-\d+_([^._]+)/i);
  const legacyMatch = fileName.match(/^([^._]+)/);
  const docKey = travelerMatch?.[1] || legacyMatch?.[1] || "";
  return docKey ? formatDocumentKeyLabel(docKey) : fallback;
};

const DocumentHistoryCard = ({
  documentLabel,
  currentPath,
  historyList,
  handleOpenDocument,
  handleDownload,
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const fileName = String(currentPath).split("/").pop();
  const totalVersions = historyList.length + 1;

  return (
    <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] overflow-hidden">
      {/* ── Current Version (always visible) ── */}
      <div className="p-3">
        <div className="flex items-center gap-2.5 mb-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#eff4ff] text-[#2563eb]">
            <FileText size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-[13px] font-bold text-[#0b1220] truncate">{documentLabel}</h4>
            <p className="text-[11px] text-[#64748b]">
              Version {totalVersions} — Current
            </p>
          </div>
          <span className="inline-flex items-center rounded-full bg-[#dbeafe] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1d4ed8] shrink-0">
            Latest
          </span>
        </div>

        <div className="flex items-center justify-between gap-2.5 rounded-[10px] border border-[#e9edf3] bg-white px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-[#0b1220] truncate font-medium">{fileName}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenDocument(currentPath)}
              className="inline-flex h-7 px-2.5 items-center justify-center gap-1 rounded-[8px] bg-[#eff4ff] text-[11.5px] font-bold text-[#2563eb] hover:bg-[#dbeafe] transition-colors cursor-pointer"
              title="Preview"
            >
              <FileText size={12} />
              Preview
            </button>
            <button
              type="button"
              onClick={() => handleDownload(currentPath)}
              className="inline-flex h-7 px-2.5 items-center justify-center gap-1 rounded-[8px] border border-[#e9edf3] bg-white text-[11.5px] font-bold text-[#0b1220] hover:bg-[#f8fafc] transition-colors cursor-pointer"
              title="Download"
            >
              <Download size={12} />
              Download
            </button>
          </div>
        </div>
      </div>

      {/* ── History Toggle ── */}
      <div className="border-t border-[#e9edf3]">
        <button
          type="button"
          onClick={() => setShowHistory(!showHistory)}
          className="flex w-full items-center justify-between px-3 py-2 text-[11.5px] hover:bg-white/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 font-semibold text-[#64748b]">
            <Clock size={12} />
            Previous Versions
            {historyList.length > 0 && (
              <span className="inline-flex items-center rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold text-[#b45309]">
                {historyList.length}
              </span>
            )}
          </span>
          <span className="text-[#64748b] text-[10px]">
            {showHistory ? "▲ Hide" : "▼ Show"}
          </span>
        </button>

        {showHistory && (
          <div className="px-4 pb-4">
            {historyList.length === 0 ? (
              <p className="text-[11px] text-text-muted italic py-2">
                No previous versions — this document has not been replaced yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2 border-l-2 border-amber-500/30 pl-3 mt-1">
                {historyList.slice().reverse().map((entry, idx) => {
                  const hPath = String(entry?.url || "").trim();
                  const hFileName = String(entry?.fileName || hPath.split("/").pop() || "document");
                  const versionNum = historyList.length - idx;
                  const uploadedByStr = entry?.uploadedBy || "";
                  const actionStr = entry?.action || "";

                  return (
                    <div key={idx} className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-xs font-semibold text-amber-400">
                              V{versionNum}
                            </span>
                            <span className="text-[10px] text-text-muted">
                              {fmtDate(entry?.uploadedAt)}
                            </span>
                            {uploadedByStr && (
                              <span className="text-[10px] text-text-muted">
                                by {uploadedByStr}
                              </span>
                            )}
                            {actionStr && (
                              <span className="inline-flex items-center rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-400">
                                {actionStr}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-text-secondary truncate">{hFileName}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenDocument(hPath)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-amber-500/20 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors"
                            title="Preview"
                          >
                            <FileText size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(hPath)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-amber-500/20 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors"
                            title="Download"
                          >
                            <Download size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};


const ApplicationDetailsDrawer = ({ appId: id, onClose, applications, onSelectApp }) => {
  
  const navigate = useNavigate();
  const { showToast } = useUIStore();
  const adminUser = useAuthStore((state) => state.user);
  const canManageApplications = hasAdminPermission(adminUser, "applications.manage");
  const canRefundApplications = hasAdminPermission(adminUser, "applications.refund");
  const bookings = useDataStore((state) => state.bookings);
  const [documentPreview, setDocumentPreview] = useState(null);
  const [fetchedApplication, setFetchedApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [visaFileUploading, setVisaFileUploading] = useState(false);
  const [travelerVisaUploading, setTravelerVisaUploading] = useState({});
  const [sendingVisaMail, setSendingVisaMail] = useState(false);
  const [customEmailNote, setCustomEmailNote] = useState("");
  const [refundPanelOpen, setRefundPanelOpen] = useState(false);
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [refundMailSending, setRefundMailSending] = useState(false);
  const [refundScope, setRefundScope] = useState("all"); // "all" | "specific"
  const [refundTravelerNos, setRefundTravelerNos] = useState([]);
  const [refundStatusAction, setRefundStatusAction] = useState("none"); // "none" | "cancelled" | "rejected"
  const [refundIssueMoney, setRefundIssueMoney] = useState(true);
  const [refundComponents, setRefundComponents] = useState({
    govtFee: true,
    serviceFee: true,
    gst: true,
  });
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMode, setRefundMode] = useState("auto");
  const [refundReason, setRefundReason] = useState("");
  const [refundSendMail, setRefundSendMail] = useState(true);
  const [refundFailureInfo, setRefundFailureInfo] = useState(null);
  const [dismissedAuditFailureTs, setDismissedAuditFailureTs] = useState("");
  const [updatingAppStatus, setUpdatingAppStatus] = useState(false);
  const [appViewers, setAppViewers] = useState([]);
  const refundSectionRef = useRef(null);
  const latestAppIdsRef = useRef({ mongoId: "", appId: "" });

  useEffect(() => {
    latestAppIdsRef.current = {
      mongoId: String(fetchedApplication?._id || ""),
      appId: String(fetchedApplication?.applicationId || ""),
    };
  }, [fetchedApplication?._id, fetchedApplication?.applicationId]);

  useEffect(() => {
    setRefundFailureInfo(null);
    setDismissedAuditFailureTs("");
    setRefundPanelOpen(false);
    setRefundAmount("");
    setRefundScope("all");
    setRefundTravelerNos([]);
    setRefundStatusAction("none");
    setRefundComponents({ govtFee: true, serviceFee: true, gst: true });
    setAppViewers([]);
  }, [id]);

  // Multi-Admin Presence & Live Drawer Sync when another admin opens/updates this application
  useEffect(() => {
    if (!id || String(id).startsWith("bk-")) return;
    let cancelled = false;
    const currentEmail = String(adminUser?.email || "").trim().toLowerCase();

    const pingPresence = async () => {
      try {
        const { data } = await api.post("/admin/collab/presence", {
          section: "application-drawer",
          appId: id,
        });
        if (!cancelled && data?.success && Array.isArray(data.appViewers)) {
          setAppViewers(data.appViewers);
        }
      } catch {
        // non-blocking
      }
    };

    const onCollabEvent = async (e) => {
      const ev = e?.detail;
      if (!ev) return;
      const actorEmail = String(ev.actorEmail || "").trim().toLowerCase();
      if (actorEmail && actorEmail === currentEmail) return;
      if (String(ev.targetId || "") === String(id) || ev.module === "applications" || ev.module === "refunds") {
        try {
          const { data } = await api.get(`/admin/applications/${id}`);
          if (!cancelled && data?.success && data.application) {
            setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
            if (currentEmail) markAppUpdateRead(currentEmail, data.application);
          }
        } catch {
          // non-blocking
        }
      }
    };

    const onSignal = async (e) => {
      const sig = e?.detail;
      if (!sig) return;
      const kind = String(sig.kind || "");
      if (!["new_application", "application_updated", "payment_updated", "user_updated"].includes(kind)) {
        return;
      }
      const target = String(sig.targetId || "").trim();
      const { mongoId, appId: seqAppId } = latestAppIdsRef.current;
      const matchesApp =
        !target ||
        target === String(id) ||
        (mongoId && target === mongoId) ||
        (seqAppId && target === seqAppId);
      if (!matchesApp && kind !== "user_updated") return;
      try {
        const { data } = await api.get(`/admin/applications/${id}`);
        if (!cancelled && data?.success && data.application) {
          setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev, data.application));
        }
      } catch {
        // non-blocking
      }
    };

    pingPresence();
    const timer = setInterval(pingPresence, 12000);
    window.addEventListener(ADMIN_COLLAB_EVENT, onCollabEvent);
    window.addEventListener(ADMIN_ACTIVITY_SIGNAL_EVENT, onSignal);

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener(ADMIN_COLLAB_EVENT, onCollabEvent);
      window.removeEventListener(ADMIN_ACTIVITY_SIGNAL_EVENT, onSignal);
      api.delete(`/admin/collab/presence/app/${id}`).catch(() => {});
    };
  }, [id, adminUser?.email]);
  const [updatingOtherDocs, setUpdatingOtherDocs] = useState({});
  const [fallbackUserProfileImage, setFallbackUserProfileImage] = useState("");
  const visaFileInputRef = useRef(null);
  const travelerVisaInputRefs = useRef({});
  const scrollContainerRef = useRef(null);
  const [expandedTravelerDocs, setExpandedTravelerDocs] = useState({});
  const [uploadSettings, setUploadSettings] = useState({
    enableGDriveUpload: true,
    enableFileUpload: true,
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await api.get("/config/upload-settings");
        if (data?.success && data.config) {
          setUploadSettings(data.config);
        }
      } catch (err) {
        console.error("Failed to fetch upload settings:", err);
      }
    };
    fetchSettings();
  }, []);

  const toggleTravelerDocuments = (travelerNo) => {
    setExpandedTravelerDocs((prev) => ({
      ...prev,
      [travelerNo]: !prev[travelerNo],
    }));
  };

  const mergeApplicationPreservingPricing = (prev, nextApp) => {
    if (!nextApp) return nextApp;
    return {
      ...nextApp,
      governmentFeeTotal: nextApp.governmentFeeTotal ?? prev?.governmentFeeTotal,
      governmentFeePerTraveler: nextApp.governmentFeePerTraveler ?? prev?.governmentFeePerTraveler,
      serviceFeeTotal: nextApp.serviceFeeTotal ?? prev?.serviceFeeTotal,
      gstAmount: nextApp.gstAmount ?? prev?.gstAmount,
      gstRate: nextApp.gstRate ?? prev?.gstRate,
      gstEnabled: nextApp.gstEnabled ?? prev?.gstEnabled,
      discountAmount: nextApp.discountAmount ?? prev?.discountAmount,
      couponCode: nextApp.couponCode ?? prev?.couponCode,
      originalFee: nextApp.originalFee ?? prev?.originalFee,
      totalAmount: nextApp.totalAmount ?? prev?.totalAmount,
    };
  };

  const handleDeleteTravelerOtherDoc = async (travelerNo, docIndex) => {
    if (!fetchedApplication) return;
    const travelerNoNum = Number(travelerNo);
    const traveler = (Array.isArray(fetchedApplication.travellerDocuments) ? fetchedApplication.travellerDocuments : []).find(
      (t) => Number(t.travelerNo) === travelerNoNum
    );
    if (!traveler) {
      showToast('Traveler not found.', 'error');
      return;
    }

    const savedOtherDocs = Array.isArray(traveler.otherDocuments)
      ? traveler.otherDocuments.filter(Boolean)
      : [];
    const updatedOtherDocs = savedOtherDocs.filter((_, idx) => idx !== docIndex);

    setUpdatingOtherDocs((prev) => ({ ...prev, [travelerNoNum]: true }));
    try {
      const { data } = await api.put(`/admin/applications/${id}`, {
        travelerUpdate: {
          travelerNo: travelerNoNum,
          otherDocuments: updatedOtherDocs,
        },
      });

      if (data?.success && data.application) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
        showToast('Other document deleted successfully.', 'success');
      } else {
        showToast(data?.message || 'Failed to delete other document.', 'error');
      }
    } catch (error) {
      showToast(error?.response?.data?.message || 'Could not delete other document.', 'error');
    } finally {
      setUpdatingOtherDocs((prev) => ({ ...prev, [travelerNoNum]: false }));
    }
  };

  const cachedBooking = useMemo(() => {
    if (!id) return null;
    const target = String(id);
    return (
      bookings.find(
        (b) =>
          String(b?._id || "") === target ||
          String(b?.id || "") === target ||
          String(b?.applicationId || "") === target
      ) || null
    );
  }, [id, bookings]);

  const application = useMemo(() => {
    if (!id) return null;
    const target = String(id);
    if (
      fetchedApplication &&
      (String(fetchedApplication._id || "") === target ||
        String(fetchedApplication.id || "") === target ||
        String(fetchedApplication.applicationId || "") === target)
    ) {
      return fetchedApplication;
    }
    return cachedBooking;
  }, [id, fetchedApplication, cachedBooking]);

  useEffect(() => {
    setCustomEmailNote(String(application?.adminEmailNote || ""));
  }, [id, application?._id, application?.adminEmailNote]);

  const appList = useMemo(
    () => (Array.isArray(applications) && applications.length > 0 ? applications : bookings),
    [applications, bookings]
  );

  const currentAppIndex = useMemo(() => {
    if (!id || !appList.length) return -1;
    const target = String(id);
    return appList.findIndex(
      (b) =>
        String(b?._id || "") === target ||
        String(b?.id || "") === target ||
        String(b?.applicationId || "") === target
    );
  }, [id, appList]);

  const prevApp = currentAppIndex > 0 ? appList[currentAppIndex - 1] : null;
  const nextApp =
    currentAppIndex >= 0 && currentAppIndex < appList.length - 1
      ? appList[currentAppIndex + 1]
      : null;

  const goToAdjacentApp = (targetApp) => {
    if (!targetApp || typeof onSelectApp !== "function") return;
    const nextId = targetApp.id || targetApp._id || targetApp.applicationId;
    if (!nextId) return;
    onSelectApp(nextId);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    if (!id || typeof onSelectApp !== "function") return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.key === "ArrowUp" && prevApp) {
        e.preventDefault();
        goToAdjacentApp(prevApp);
      } else if (e.key === "ArrowDown" && nextApp) {
        e.preventDefault();
        goToAdjacentApp(nextApp);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [id, onSelectApp, prevApp, nextApp]);

  useEffect(() => {
    if (!id) {
      setFetchedApplication(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchApplication = async () => {
      setLoading(!cachedBooking);
      // Fallback for mock data
      if (String(id).startsWith("bk-")) {
        const mockBooking = bookings.find(b => (b.id === id || b._id === id));
        if (mockBooking && !cancelled) {
          setFetchedApplication({
            ...mockBooking,
            _id: mockBooking.id,
            firstName: mockBooking.userName.split(" ")[0],
            lastName: mockBooking.userName.split(" ").slice(1).join(" "),
            email: mockBooking.userEmail,
            user: {
              name: mockBooking.userName || "",
              email: mockBooking.userEmail || "",
              phone: mockBooking.userPhone || "",
              age: mockBooking.age ?? "",
              gender: mockBooking.gender || "",
            },
            dob: mockBooking.dob || "1990-01-01T00:00:00.000Z",
          });
        }
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        const { data } = await api.get(`/admin/applications/${id}`);
        if (!cancelled && data.success) {
          setFetchedApplication(data.application);
          if (adminUser?.email && data.application) {
            markAppUpdateRead(adminUser.email, data.application);
          }
          return;
        }
      } catch (error) {
        console.error("Failed to fetch application:", error);
        if (!cancelled && cachedBooking) {
          setFetchedApplication(cachedBooking);
          if (adminUser?.email) {
            markAppUpdateRead(adminUser.email, cachedBooking);
          }
          return;
        }
        if (!cancelled) {
          showToast(error?.response?.data?.message || "Failed to load applicant data", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchApplication();
    return () => {
      cancelled = true;
    };
  }, [id, showToast]);

  /** Paths already shown under per-traveler cards (server also mirrors them on application.documents). */
  const applicationDocPathsInTravellers = useMemo(() => {
    const s = new Set();
    const travellers = application?.travellerDocuments;
    if (!Array.isArray(travellers)) return s;
    for (const t of travellers) {
      getTravelerDocumentEntries(t.documents).forEach(([, p]) => {
        if (p) s.add(p);
      });
      (t.otherDocuments || []).forEach((p) => {
        if (p) s.add(p);
      });
    }
    return s;
  }, [application]);

  const legacyDocumentsFiltered = useMemo(() => {
    if (!application || !Array.isArray(application.documents)) return [];
    return application.documents.filter((p) => p && !applicationDocPathsInTravellers.has(p) && !getTravelerNoFromDocumentPath(p));
  }, [application, applicationDocPathsInTravellers]);

  const legacyDocumentLabelsByPath = useMemo(() => {
    const labels = new Map();
    if (!application || !Array.isArray(legacyDocumentsFiltered) || !legacyDocumentsFiltered.length) {
      return labels;
    }

    const requiredDocuments = Array.isArray(application.requiredDocuments) && application.requiredDocuments.length
      ? application.requiredDocuments
      : ["passport"];

    legacyDocumentsFiltered.forEach((path, index) => {
      const keyFromOrder = requiredDocuments[index];
      if (keyFromOrder) {
        labels.set(path, formatDocumentKeyLabel(keyFromOrder));
        return;
      }

      labels.set(path, getDocumentLabelFromPath(path, `Document ${index + 1}`));
    });

    return labels;
  }, [application, legacyDocumentsFiltered]);

  const rootDocumentsByTraveler = useMemo(() => {
    const groups = new Map();
    if (!application || !Array.isArray(application.documents)) return groups;

    for (const path of application.documents) {
      if (!path || applicationDocPathsInTravellers.has(path)) continue;
      const travelerNo = getTravelerNoFromDocumentPath(path);
      if (!travelerNo) continue;
      const list = groups.get(travelerNo) || [];
      list.push(path);
      groups.set(travelerNo, list);
    }

    return groups;
  }, [application, applicationDocPathsInTravellers]);

  const travelerDocumentCards = useMemo(() => {
    if (!application) return [];
    const existing = Array.isArray(application.travellerDocuments) ? application.travellerDocuments : [];
    const count = getEffectiveTravellerCount(application);
    const byTravelerNo = new Map(existing.map((entry, index) => [Number(entry?.travelerNo || index + 1), entry]));

    return Array.from({ length: count }, (_, index) => {
      const travelerNo = index + 1;
      const existingEntry = byTravelerNo.get(travelerNo);
      const snap = application.travelerSelections?.[index]?.travelerSnapshot;
      const snapName = snap ? `${snap.firstName || ""} ${snap.lastName || ""}`.trim() : "";
      const travObj = application.travelers?.[index];
      const travObjName = travObj ? `${travObj.firstName || ""} ${travObj.lastName || ""}`.trim() : "";
      const fallbackName =
        (Array.isArray(application.travelerNames) ? String(application.travelerNames[index] || "").trim() : "") ||
        snapName ||
        travObjName ||
        "";

      if (existingEntry) {
        return existingEntry.travelerName ? existingEntry : { ...existingEntry, travelerName: fallbackName };
      }

      return {
        travelerNo,
        travelerName: fallbackName,
        documents: {},
        otherDocuments: [],
      };
    });
  }, [application]);

  const hasTravelerUploadedFiles = useMemo(() => {
    if (!application?.travellerDocuments) return false;
    return application.travellerDocuments.some(
      (t) =>
        getTravelerDocumentEntries(t.documents).length > 0 ||
        (Array.isArray(t.otherDocuments) && t.otherDocuments.some(Boolean))
    );
  }, [application]);

  const hasTravelerGdrive = useMemo(
    () => (application?.travellerDocuments || []).some((t) => Boolean(t?.gdriveLink)),
    [application]
  );

  const sharedTravelerDriveLink = useMemo(() => {
    if (!application) return "";
    if (String(application.gdriveLink || "").trim()) return String(application.gdriveLink).trim();
    const firstTravelerLink = travelerDocumentCards.find((traveler) => String(traveler?.gdriveLink || "").trim());
    return String(firstTravelerLink?.gdriveLink || "").trim();
  }, [application, travelerDocumentCards]);

  const sharedDriveLinkHistory = useMemo(() => {
    if (!application) return [];
    return Array.isArray(application.gdriveLinkHistory)
      ? application.gdriveLinkHistory.filter((entry) => Boolean(String(entry?.url || "").trim()))
      : [];
  }, [application]);

  const hasAnyUploadedDocs =
    Boolean(application?.gdriveLink) ||
    sharedDriveLinkHistory.length > 0 ||
    hasTravelerGdrive ||
    travelerDocumentCards.some((traveler) => Array.isArray(traveler?.gdriveLinkHistory) && traveler.gdriveLinkHistory.some((entry) => Boolean(String(entry?.url || "").trim()))) ||
    hasTravelerUploadedFiles ||
    rootDocumentsByTraveler.size > 0 ||
    legacyDocumentsFiltered.length > 0;

  const handleDownload = async (docUrl) => {
    const sourcePath = String(docUrl || "").trim();
    if (!sourcePath) {
      showToast("Document URL is missing.", "error");
      return;
    }

    try {
      const { data } = await api.get("/admin/applications/download-document", {
        params: { path: sourcePath },
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = sourcePath.split("/").pop() || "document";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Error downloading file:", error);
      showToast(error?.response?.data?.message || "Failed to download file.", "error");
    }
  };

  const inferPreviewType = (docUrl) => {
    const clean = String(docUrl || "").split("?")[0].split("#")[0].toLowerCase();
    if (clean.endsWith(".pdf")) return "application/pdf";
    if (clean.endsWith(".png")) return "image/png";
    if (clean.endsWith(".webp")) return "image/webp";
    if (clean.endsWith(".gif")) return "image/gif";
    if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
    return "";
  };

  const handleOpenDocument = (docUrl) => {
    const fullUrl = getFileUrl(docUrl);
    if (!fullUrl) {
      showToast("Document URL is missing.", "error");
      return;
    }
    setDocumentPreview({
      url: fullUrl,
      sourcePath: String(docUrl || "").trim(),
      name: getDocumentLabelFromPath(docUrl),
      type: inferPreviewType(docUrl),
    });
  };

  const handleUpdateStatus = async (newStatus) => {
    setUpdatingAppStatus(true);
    try {
      if (id.startsWith("bk-")) {
        // Fallback for mock data
        useDataStore.getState().updateBookingStatus(id, newStatus);
        setFetchedApplication(prev => ({ ...(prev || application), status: newStatus }));
        showToast(`Application updated to ${newStatus}`, "success");
        return;
      }

      const { data } = await api.put(`/admin/applications/${id}/status`,
        {
          status: newStatus,
          syncTravelers: true,
          expectedUpdatedAt: application?.updatedAt || undefined,
        }
      );

      if (data.success) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
        if (data.application) {
          useDataStore.getState().updateBookingDetails(data.application._id || id, data.application);
        }
        useDataStore.getState().fetchAllApplications?.();
        showToast(`Application updated to ${newStatus === "review" ? "Under Review" : newStatus}`, "success");
      }
    } catch (error) {
      if (error?.response?.status === 409 && error?.response?.data?.application) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, error.response.data.application));
        useDataStore.getState().updateBookingDetails(error.response.data.application._id || id, error.response.data.application);
        showToast(error.response.data.message || "Another admin modified this application. Loaded latest state.", "error");
        return;
      }
      console.error("Error updating status:", error);
      showToast(error?.response?.data?.message || "Failed to update status", "error");
    } finally {
      setUpdatingAppStatus(false);
    }
  };

  const handleUpdateTravelerStatus = async (travelerNo, newStatus) => {
    try {
      if (id.startsWith("bk-")) {
        showToast("Cannot update traveler status for mock data", "error");
        return;
      }

      const { data } = await api.put(`/admin/applications/${id}/travelers/${travelerNo}/status`, 
        {
          status: newStatus,
          expectedUpdatedAt: application?.updatedAt || undefined,
        }
      );
      
      if (data.success) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
        if (data.application) {
          useDataStore.getState().updateBookingDetails(data.application._id || id, data.application);
        }
        useDataStore.getState().fetchAllApplications?.();
        showToast(`Traveler ${travelerNo} status updated to ${newStatus}`, "success");
      }
    } catch (error) {
      if (error?.response?.status === 409 && error?.response?.data?.application) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, error.response.data.application));
        useDataStore.getState().updateBookingDetails(error.response.data.application._id || id, error.response.data.application);
        showToast(error.response.data.message || "Another admin modified this application. Loaded latest state.", "error");
        return;
      }
      console.error("Error updating traveler status:", error);
      showToast(error.response?.data?.message || "Failed to update traveler status", "error");
    }
  };

  const compressImageFile = async (file) => {
    const MAX_BYTES = 500 * 1024;
    if (file.size <= MAX_BYTES) return file;
    if (!file.type.startsWith("image/")) return file;

    const isPng = file.type === "image/png";
    const targetType = isPng ? "image/webp" : file.type;
    const url = URL.createObjectURL(file);

    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = url;
      });
      URL.revokeObjectURL(url);

      const maxDimension = Math.max(img.width, img.height);
      const scale = maxDimension > 2000 ? 2000 / maxDimension : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let quality = 0.85;
      let blob = await new Promise((resolve) => canvas.toBlob(resolve, targetType, quality));
      if (!blob) return file;

      while (blob.size > MAX_BYTES && quality > 0.35) {
        quality -= 0.15;
        blob = await new Promise((resolve) => canvas.toBlob(resolve, targetType, quality));
        if (!blob) return file;
      }

      if (blob.size >= file.size) {
        return file;
      }

      const extension = targetType === file.type
        ? file.name.substring(file.name.lastIndexOf("."))
        : targetType === "image/webp"
          ? ".webp"
          : ".jpg";
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      return new File([blob], `${baseName}${extension}`, { type: targetType });
    } catch (uploadError) {
      URL.revokeObjectURL(url);
      return file;
    }
  };

  const handleVisaFileUpload = async (file) => {
    if (!file) return;
    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ];
    if (!allowedTypes.includes(file.type)) {
      showToast("Only PDF, PNG, JPG, JPEG, and WEBP files are allowed.", "error");
      return;
    }

    setVisaFileUploading(true);
    try {
      const uploadFile = await compressImageFile(file);
      if (uploadFile !== file) {
        showToast("Large image compressed automatically before upload.", "info");
      }
      if (id.startsWith("bk-")) {
        // Fallback for mock data
        showToast("Cannot upload visa file for mock applications.", "info");
        setVisaFileUploading(false);
        return;
      }

      const formData = new FormData();
      formData.append("visaFile", uploadFile);
      const { data } = await api.post(`/admin/applications/${id}/visa-file`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data.success && data.application) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
        showToast("Visa file uploaded successfully.", "success");
      }
    } catch (error) {
      console.error("Error uploading visa file:", error);
      showToast(error?.response?.data?.message || "Failed to upload visa file", "error");
    } finally {
      setVisaFileUploading(false);
    }
  };

  const handleTravelerVisaFileUpload = async (travelerNo, file) => {
    if (!file) return;
    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ];
    if (!allowedTypes.includes(file.type)) {
      showToast("Only PDF, PNG, JPG, JPEG, and WEBP files are allowed.", "error");
      return;
    }

    setTravelerVisaUploading((prev) => ({ ...prev, [travelerNo]: true }));
    try {
      const uploadFile = await compressImageFile(file);
      if (uploadFile !== file) {
        showToast("Large image compressed automatically before upload.", "info");
      }
      if (id.startsWith("bk-")) {
        showToast("Cannot upload visa file for mock applications.", "info");
        return;
      }

      const formData = new FormData();
      formData.append("visaFile", uploadFile);
      const { data } = await api.post(`/admin/applications/${id}/travelers/${travelerNo}/visa-file`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data.success && data.application) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
        showToast(`Traveler ${travelerNo} visa file uploaded & approved.`, "success");
      }
    } catch (error) {
      console.error("Error uploading traveler visa file:", error);
      showToast(error?.response?.data?.message || "Failed to upload traveler visa file", "error");
    } finally {
      setTravelerVisaUploading((prev) => ({ ...prev, [travelerNo]: false }));
    }
  };

  const handleSendVisaMail = async () => {
    if (!id || sendingVisaMail) return;
    setSendingVisaMail(true);
    try {
      const { data } = await api.post(`/admin/applications/${id}/send-visa-mail`, {
        customNote: customEmailNote,
      });
      if (data?.success) {
        if (data.application) {
          setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
        }
        showToast(data.message || "Visa update email sent successfully.", "success");
      } else {
        showToast(data?.message || "Failed to send visa email.", "error");
      }
    } catch (error) {
      console.error("Error sending visa mail:", error);
      showToast(error?.response?.data?.message || "Failed to send visa email", "error");
    } finally {
      setSendingVisaMail(false);
    }
  };

  const resolveAppPricingSummary = (app) => {
    const paidFee = Number(app?.totalAmount ?? app?.fee ?? 0);
    const govFee = Number(app?.governmentFeeTotal || 0);
    const svcFee = Number(app?.serviceFeeTotal || 0);
    const gstAmt = Number(app?.gstAmount || 0);
    const rawSum = govFee + svcFee + gstAmt;
    const explicitDiscount = Number(app?.discountAmount || 0);
    const couponCode = String(app?.couponCode || "").trim();
    const discountVal =
      explicitDiscount > 0
        ? explicitDiscount
        : rawSum > paidFee && (Boolean(couponCode) || Number(app?.originalFee || 0) > paidFee)
          ? Math.max(0, rawSum - paidFee)
          : 0;
    const originalTotal =
      Number(app?.originalFee || 0) > paidFee
        ? Number(app.originalFee)
        : rawSum > paidFee
          ? rawSum
          : discountVal > 0
            ? paidFee + discountVal
            : paidFee;
    return { paidFee, govFee, svcFee, gstAmt, rawSum, discountVal, originalTotal, couponCode };
  };

  const computeSuggestedRefundAmount = ({
    app = application,
    scope = refundScope,
    travelerNos = refundTravelerNos,
    components = refundComponents,
    totalCount,
    remainingRefundable,
  }) => {
    const tCount = Math.max(1, Number(totalCount || getEffectiveTravellerCount(app) || 1));
    const { paidFee, govFee, svcFee, gstAmt, rawSum, discountVal } = resolveAppPricingSummary(app);
    const alreadyRef = Number(app?.refundAmount || 0);
    const remaining =
      remainingRefundable !== undefined ? Math.max(0, Number(remainingRefundable)) : Math.max(0, paidFee - alreadyRef);

    const hasBreakdown = rawSum > 0;
    const selectedCount = scope === "specific" ? (Array.isArray(travelerNos) ? travelerNos.length : 0) : tCount;
    if (selectedCount <= 0 || remaining <= 0) return 0;

    const fraction = Math.min(1, selectedCount / tCount);
    if (hasBreakdown) {
      const govtPart = components?.govtFee ? govFee * fraction : 0;
      const servicePart = components?.serviceFee ? svcFee * fraction : 0;
      const gstPart = components?.gst ? gstAmt * fraction : 0;
      const selectedSum = govtPart + servicePart + gstPart;
      const couponShare =
        discountVal > 0 && rawSum > 0 ? Math.round((selectedSum / rawSum) * discountVal * 100) / 100 : 0;
      const netSum = Math.max(0, Math.round((selectedSum - couponShare) * 100) / 100);
      return Math.min(remaining, netSum);
    }

    const fallbackSum = Math.round((paidFee * fraction) * 100) / 100;
    return Math.min(remaining, fallbackSum);
  };

  const openCancelRefundPanel = (defaultAction = "none", defaultRefund = true) => {
    const feeVal = Number(application?.fee || 0);
    const alreadyRefunded = Number(application?.refundAmount || 0);
    const remaining = Math.max(0, feeVal - alreadyRefunded);
    const canRefundNow =
      ["completed", "partial_refund"].includes(application?.paymentStatus) && remaining > 0;
    const defaultComponents = {
      govtFee: true,
      serviceFee: true,
      gst: Number(application?.gstAmount || 0) > 0 || application?.gstEnabled !== false,
    };
    setRefundScope("all");
    setRefundTravelerNos([]);
    setRefundStatusAction(defaultAction);
    setRefundIssueMoney(Boolean(defaultRefund && canRefundNow));
    setRefundComponents(defaultComponents);
    const suggested = computeSuggestedRefundAmount({
      app: application,
      scope: "all",
      travelerNos: [],
      components: defaultComponents,
      remainingRefundable: remaining,
    });
    setRefundAmount(suggested > 0 ? String(suggested) : remaining > 0 ? String(remaining) : "");
    const txId = String(application?.transactionId || application?.paymentIntentId || "");
    setRefundMode(txId.startsWith("pay_") ? "auto" : "manual");
    setRefundReason(application?.refundReason || "");
    setRefundSendMail(true);
    setRefundPanelOpen((prev) => !prev);
  };

  const openActionPanelFromStatus = (actionKey) => {
    const feeVal = Number(application?.fee || 0);
    const alreadyRefunded = Number(application?.refundAmount || 0);
    const remaining = Math.max(0, feeVal - alreadyRefunded);
    const canRefundNow =
      ["completed", "partial_refund"].includes(application?.paymentStatus) && remaining > 0;
    const defaultComponents = {
      govtFee: true,
      serviceFee: true,
      gst: Number(application?.gstAmount || 0) > 0 || application?.gstEnabled !== false,
    };
    setRefundScope("all");
    setRefundTravelerNos([]);
    setRefundStatusAction(actionKey === "refunded" ? "none" : actionKey);
    setRefundIssueMoney(Boolean(canRefundNow && actionKey === "refunded"));
    setRefundComponents(defaultComponents);
    const suggested = computeSuggestedRefundAmount({
      app: application,
      scope: "all",
      travelerNos: [],
      components: defaultComponents,
      remainingRefundable: remaining,
    });
    setRefundAmount(suggested > 0 ? String(suggested) : remaining > 0 ? String(remaining) : "");
    const txId = String(application?.transactionId || application?.paymentIntentId || "");
    setRefundMode(txId.startsWith("pay_") ? "auto" : "manual");
    setRefundReason(application?.refundReason || "");
    setRefundSendMail(true);
    setRefundPanelOpen(true);
    window.setTimeout(() => {
      refundSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

  const isTravelerAlreadyRefunded = (tNo) => {
    const matched = travelerDocumentCards.find((card) => Number(card.travelerNo) === Number(tNo));
    return Number(matched?.refundAmount || 0) > 0;
  };

  const toggleRefundTraveler = (tNo, totalCount) => {
    if (refundIssueMoney && isTravelerAlreadyRefunded(tNo)) return;
    setRefundTravelerNos((prev) => {
      const next = prev.includes(tNo) ? prev.filter((n) => n !== tNo) : [...prev, tNo];
      const suggested = computeSuggestedRefundAmount({
        app: application,
        scope: "specific",
        travelerNos: next,
        components: refundComponents,
        totalCount,
      });
      setRefundAmount(next.length > 0 ? String(suggested) : "");
      return next;
    });
  };

  const toggleRefundComponent = (key, totalCount) => {
    setRefundComponents((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const suggested = computeSuggestedRefundAmount({
        app: application,
        scope: refundScope,
        travelerNos: refundTravelerNos,
        components: next,
        totalCount,
      });
      setRefundAmount(String(suggested));
      return next;
    });
  };

  const selectRefundComponentPreset = (nextComponents, totalCount) => {
    setRefundComponents(nextComponents);
    const suggested = computeSuggestedRefundAmount({
      app: application,
      scope: refundScope,
      travelerNos: refundTravelerNos,
      components: nextComponents,
      totalCount,
    });
    setRefundAmount(String(suggested));
  };

  const handleCancelOrRefund = async () => {
    if (!id || refundSubmitting) return;
    if (refundScope === "specific" && refundTravelerNos.length === 0) {
      showToast("Please select at least one traveler.", "error");
      return;
    }
    if (refundStatusAction === "none" && !refundIssueMoney) {
      showToast("No refund balance or status change selected.", "error");
      return;
    }
    if (refundIssueMoney) {
      if (refundScope === "specific") {
        const alreadyRefundedSelected = refundTravelerNos.filter((tNo) => isTravelerAlreadyRefunded(tNo));
        if (alreadyRefundedSelected.length > 0) {
          showToast(
            `Traveler ${alreadyRefundedSelected.join(", ")} has already been refunded and cannot be refunded again.`,
            "error"
          );
          return;
        }
      }
      const amt = Number(refundAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        showToast("Please enter a valid refund amount greater than ₹0.", "error");
        return;
      }
    }
    setRefundSubmitting(true);
    setRefundFailureInfo(null);
    try {
      const govtTotal = Number(application?.governmentFeeTotal || 0);
      const serviceTotal = Number(application?.serviceFeeTotal || 0);
      const gstTotal = Number(application?.gstAmount || 0);
      const hasFeeBreakdown = govtTotal + serviceTotal + gstTotal > 0;

      let refundComponentsPayload;
      if (refundIssueMoney && hasFeeBreakdown) {
        const reqAmt = Number(refundAmount || 0);
        const activeKeys = [
          refundComponents.govtFee && govtTotal > 0 ? "govt" : null,
          refundComponents.serviceFee && serviceTotal > 0 ? "service" : null,
          refundComponents.gst && gstTotal > 0 ? "gst" : null,
        ].filter(Boolean);
        const pool =
          (refundComponents.govtFee ? govtTotal : 0) +
          (refundComponents.serviceFee ? serviceTotal : 0) +
          (refundComponents.gst ? gstTotal : 0);
        let govtFeeAmount = 0;
        let serviceFeeAmount = 0;
        let gstAmount = 0;
        if (pool > 0 && activeKeys.length > 0 && reqAmt > 0) {
          const scale = reqAmt / pool;
          let sum = 0;
          activeKeys.forEach((key, idx) => {
            const isLast = idx === activeKeys.length - 1;
            const baseVal = key === "govt" ? govtTotal : key === "service" ? serviceTotal : gstTotal;
            const val = isLast
              ? Math.max(0, Math.round((reqAmt - sum) * 100) / 100)
              : Math.round(baseVal * scale * 100) / 100;
            sum += val;
            if (key === "govt") govtFeeAmount = val;
            else if (key === "service") serviceFeeAmount = val;
            else gstAmount = val;
          });
        }
        refundComponentsPayload = {
          ...refundComponents,
          govtFeeAmount,
          serviceFeeAmount,
          gstAmount,
        };
      }

      const { data } = await api.post(`/admin/applications/${id}/cancel-refund`, {
        scope: refundScope,
        travelerNos: refundScope === "specific" ? refundTravelerNos : [],
        statusAction: refundStatusAction,
        issueRefund: refundIssueMoney,
        amount: refundIssueMoney ? Number(refundAmount) : undefined,
        refundComponents: refundComponentsPayload,
        reason: refundReason,
        refundMode,
        sendEmailNotification: refundSendMail,
      });
      if (data?.success) {
        if (data.application) {
          setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, data.application));
          if (data.application.status) {
            useDataStore.getState().updateBookingStatus(id, data.application.status);
          }
        }
        setRefundFailureInfo(null);
        setRefundPanelOpen(false);
        showToast(data.message || "Updated successfully.", "success");
      } else {
        const msg = data?.message || "Failed to process request.";
        setRefundFailureInfo(
          data?.refundError || {
            title: "Refund Could Not Be Processed",
            reason: msg,
            hint: "Verify payment details or switch Refund Mode to Manual / Bank Transfer.",
          }
        );
        showToast(msg, "error");
      }
    } catch (error) {
      console.error("Error processing cancel/refund:", error);
      const resData = error?.response?.data;
      if (resData?.application) {
        setFetchedApplication((prev) => mergeApplicationPreservingPricing(prev || application, resData.application));
      }
      const msg = resData?.message || error?.message || "Failed to process cancel/refund";
      setRefundFailureInfo(
        resData?.refundError || {
          title: "Refund Failed",
          reason: msg,
          hint: "You can switch Refund Mode to Manual / Bank Transfer if refunding offline.",
        }
      );
      showToast(msg, "error");
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleSendRefundStatusMail = async () => {
    if (!id || refundMailSending) return;
    setRefundMailSending(true);
    try {
      const { data } = await api.post(`/admin/applications/${id}/cancel-refund`, {
        emailOnly: true,
        scope: refundScope,
        travelerNos: refundScope === "specific" ? refundTravelerNos : [],
        reason: refundReason || application?.refundReason || application?.adminRemark || "",
      });
      if (data?.success) {
        showToast(data.message || "Refund / status mail sent.", "success");
      } else {
        showToast(data?.message || "Failed to send mail.", "error");
      }
    } catch (error) {
      showToast(error?.response?.data?.message || "Failed to send mail", "error");
    } finally {
      setRefundMailSending(false);
    }
  };

  const effectiveApp = application;
  const progress = effectiveApp ? getApplicationProgress(effectiveApp, uploadSettings) : null;
  const resolvedAppStatus = effectiveApp ? resolveApplicationStatus(effectiveApp, progress) : "pending";
  const applicantName = effectiveApp
    ? effectiveApp.user?.name || [effectiveApp.firstName, effectiveApp.lastName].filter(Boolean).join(" ") || effectiveApp.userName || "N/A"
    : "N/A";
  const isDeletedUser = Boolean(effectiveApp?.user?.isDeleted);
  const applicantEmail = effectiveApp?.user?.email || effectiveApp?.user?.deletedEmail || effectiveApp?.email || effectiveApp?.userEmail || "N/A";
  const applicantPhone = effectiveApp?.user?.phone || effectiveApp?.user?.deletedPhone || "";
  const formattedPhone = applicantPhone
    ? String(applicantPhone).replace(/\D/g, "").length === 10
      ? `+91 ${String(applicantPhone).replace(/\D/g, "").slice(0, 5)} ${String(applicantPhone).replace(/\D/g, "").slice(5)}`
      : applicantPhone
    : "N/A";
  const applicantAge = effectiveApp?.user?.age ?? "";
  const applicantGender = effectiveApp?.user?.gender || "";
  const applicantDob = effectiveApp?.dob ? fmtDate(effectiveApp.dob) : "N/A";
  const applicantProfileImage = effectiveApp?.user?.profileImage || fallbackUserProfileImage || "";

  useEffect(() => {
    setFallbackUserProfileImage("");
    if (!id || !effectiveApp) return undefined;
    if (effectiveApp?.user?.profileImage) return undefined;
    const rawUserLookup =
      effectiveApp?.user?._id ||
      effectiveApp?.user?.id ||
      effectiveApp?.userId ||
      (typeof effectiveApp?.user === "string" ? effectiveApp.user : "") ||
      effectiveApp?.email ||
      effectiveApp?.userEmail;
    const lookup = String(rawUserLookup || "").trim();
    if (!lookup) return undefined;

    let cancelled = false;
    api
      .get(`/analytics/admin/registered-users/${encodeURIComponent(lookup)}`)
      .then(({ data }) => {
        if (!cancelled && data?.success && data?.user?.profileImage) {
          setFallbackUserProfileImage(data.user.profileImage);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [id, effectiveApp]);

  const statusPillStyle = (st) => {
    const s = String(st || "").toLowerCase();
    if (s === "approved" || s === "completed" || s === "paid") return "bg-[#dbeafe] text-[#1d4ed8]";
    if (s === "refunded") return "bg-[#f3e8ff] text-[#7e22ce]";
    if (s === "rejected" || s === "failed" || s === "cancelled") return "bg-[#fee2e2] text-[#b91c1c]";
    if (s === "review" || s === "under_review" || s === "submitted") return "bg-[#e0e7ff] text-[#4338ca]";
    return "bg-[#fef3c7] text-[#b45309]";
  };

  const statusLabel = (st) => {
    const s = String(st || "").toLowerCase();
    if (s === "review" || s === "under_review") return "Under Review";
    if (s === "doc_pending") return "Doc Pending";
    if (s === "refund_pending") return "Refund Pending";
    if (s === "dash" || !s) return "Pending";
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  return createPortal(
    <AnimatePresence>
      {id && (
        <div className="fixed inset-0 z-[9999] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/25"
            onClick={onClose}
          />
          <motion.div
            key="app-details-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            className="relative w-full max-w-[620px] bg-white h-full border-l border-[#e9edf3] shadow-[-8px_0_30px_rgba(0,0,0,0.08)] flex flex-col overflow-hidden"
          >
            {/* ── Sticky Drawer Top Bar (.dh) ── */}
            <div className="sticky top-0 z-20 bg-white border-b border-[#e9edf3] px-5 py-3 flex items-center justify-between gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 bg-white text-[#0b1220] border border-[#e9edf3] rounded-[10px] px-3.5 py-2 text-[12.5px] font-bold hover:bg-[#f8fafc] transition-colors cursor-pointer"
              >
                ← Applications
              </button>
              <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#64748b] truncate">
                APPLICATION #{effectiveApp?.applicationId || effectiveApp?._id || id}
              </span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {typeof onSelectApp === "function" && appList.length > 1 && (
                  <div className="inline-flex items-center rounded-[10px] border border-[#e9edf3] bg-white overflow-hidden divide-x divide-[#e9edf3]">
                    <button
                      type="button"
                      disabled={!prevApp}
                      onClick={() => goToAdjacentApp(prevApp)}
                      className="w-8 h-8 grid place-items-center text-[#0b1220] hover:bg-[#f8fafc] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      title="Previous application (Up arrow)"
                      aria-label="Previous application"
                    >
                      <ChevronUp size={15} />
                    </button>
                    <button
                      type="button"
                      disabled={!nextApp}
                      onClick={() => goToAdjacentApp(nextApp)}
                      className="w-8 h-8 grid place-items-center text-[#0b1220] hover:bg-[#f8fafc] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      title="Next application (Down arrow)"
                      aria-label="Next application"
                    >
                      <ChevronDown size={15} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-[10px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] grid place-items-center font-bold transition-colors cursor-pointer flex-shrink-0"
                  aria-label="Close details"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {!effectiveApp ? (
              loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#e9edf3] border-t-[#2563eb]" />
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <h2 className="text-[18px] font-extrabold text-[#0b1220] mb-2">Applicant Not Found</h2>
                  <p className="text-[13px] text-[#64748b] mb-4">Could not load this application.</p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-[10px] bg-[#2563eb] text-white text-[13px] font-bold cursor-pointer"
                  >
                    Back to Applications
                  </button>
                </div>
              )
            ) : (
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-5 py-5 custom-scrollbar">
              {/* Live Multi-Admin Presence Banner */}
              {appViewers.length > 0 && (
                <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-amber-800">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                  <span className="font-semibold">
                    Live Notice:{" "}
                    {appViewers
                      .map((v) => v.name || v.email)
                      .join(", ")}{" "}
                    {appViewers.length === 1 ? "is" : "are"} currently viewing this application too.
                  </span>
                </div>
              )}

              {/* Header Title + Subtitle + Status/Mail Pills */}
              <div className="mb-4">
                <div className="flex items-start gap-3.5 mb-3">
                  <ProfileAvatar
                    src={applicantProfileImage}
                    name={applicantName}
                    subtitle={applicantEmail !== "N/A" ? applicantEmail : formattedPhone !== "N/A" ? formattedPhone : ""}
                    sizeClass="w-12 h-12"
                    textClass="text-[16px]"
                    bgClass="bg-[#2563eb] text-white"
                    ringClass="ring-2 ring-[#eff4ff] shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <h1 className="text-[22px] font-extrabold tracking-[-0.03em] text-[#0b1220] leading-tight">
                      {application.countryName ? `${application.countryName} visa application` : "Application Details"}
                    </h1>
                    <p className="text-[13px] text-[#64748b] mt-1">
                      Submitted by {applicantName} on {fmtDate(application.createdAt)}
                    </p>
                  </div>
                </div>
                {(() => {
                  const statusOverview = getApplicationStatusOverview(application, resolvedAppStatus, progress);
                  const mainStatusKey = statusOverview.primaryKey;
                  const mainStatusLabel = statusOverview.primaryLabel;
                  const canCancelOrReject = !["cancelled", "rejected"].includes(mainStatusKey);
                  return (
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold ${statusPillStyle(
                          mainStatusKey === "partial_approved" ? "approved" : mainStatusKey
                        )}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
                        {mainStatusLabel}
                      </span>
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          progress.allDocumentsUploaded
                            ? "bg-[#dbeafe] text-[#1d4ed8]"
                            : "bg-[#fef3c7] text-[#b45309]"
                        }`}
                      >
                        {progress.allDocumentsUploaded
                          ? "All docs uploaded"
                          : `${progress.totalMissingDocuments} missing`}
                      </span>
                      {isDeletedUser && (
                        <span
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca]"
                          title={effectiveApp?.user?.deletedAt ? `Account deleted on ${fmtDate(effectiveApp.user.deletedAt)}` : "User deleted their account"}
                        >
                          Deleted User Account
                        </span>
                      )}
                      {canCancelOrReject && canManageApplications && (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => openActionPanelFromStatus("rejected")}
                            className="px-2.5 py-1 rounded-full border border-[#fecaca] bg-[#fef2f2] hover:bg-[#fee2e2] text-[#b91c1c] text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => openActionPanelFromStatus("cancelled")}
                            className="px-2.5 py-1 rounded-full border border-[#cbd5e1] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[#475569] text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <SectionAuditStrip
                targetId={String(application?.applicationId || id)}
                title="Change History on This Application"
                limit={10}
                className="mb-4"
              />

              {/* ── Section: APPLICATION DETAILS (.sh + .rw) ── */}
              <div className="flex justify-between items-center text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] border-t border-[#e9edf3] pt-4 mt-5 mb-2">
                <span>Application Details</span>
              </div>
              <div className="divide-y divide-[#e9edf3] text-[13px]">
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5 items-center">
                  <span className="text-[#64748b]">Applicant</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <ProfileAvatar
                      src={applicantProfileImage}
                      name={applicantName}
                      subtitle={applicantEmail !== "N/A" ? applicantEmail : formattedPhone !== "N/A" ? formattedPhone : ""}
                      sizeClass="w-7 h-7"
                      textClass="text-[11px]"
                    />
                    <b className="font-semibold text-[#0b1220] break-all min-w-0">{applicantName}</b>
                    {isDeletedUser && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca] flex-shrink-0">
                        Deleted Account
                      </span>
                    )}
                  </div>
                </div>
                {[
                  ["Email", applicantEmail],
                  ["Mobile", formattedPhone],
                  ["Age", applicantAge || "N/A"],
                  ["Gender", applicantGender || "N/A"],
                  ["Date of Birth", applicantDob],
                  ["Destination", application.countryName || "N/A"],
                  ["Visa type", application.visaType || "N/A"],
                  ["Intended Arrival", fmtDate(application.travelDate)],
                  ["Intended Return", application.returnDate ? fmtDate(application.returnDate) : "Not Specified"],
                ].map(([label, val]) => (
                  <div key={label} className="grid grid-cols-[130px_1fr] gap-3 py-2.5 items-start">
                    <span className="text-[#64748b]">{label}</span>
                    <b className="font-semibold text-[#0b1220] break-all min-w-0">{val}</b>
                  </div>
                ))}
              </div>

              {/* ── Section: TRAVELERS (.sh + .tc) ── */}
              <div className="flex justify-between items-center text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] border-t border-[#e9edf3] pt-4 mt-5 mb-2.5">
                <span>Travelers</span>
                <span className="text-[#64748b] font-semibold tracking-normal normal-case">
                  ({travelerDocumentCards.length})
                </span>
              </div>

              <div className="space-y-3">
                {travelerDocumentCards.map((traveler, idx) => {
                  const travelerNo = Number(traveler.travelerNo || idx + 1);
                  const isSingleTravelerApplication = travelerDocumentCards.length === 1;
                  const rootDocs = rootDocumentsByTraveler.get(travelerNo) || [];
                  const effectiveRootDocs =
                    travelerNo === 1
                      ? [...rootDocs, ...legacyDocumentsFiltered]
                      : rootDocs;
                  const effectiveFurtherInfoLink =
                    traveler.gdriveFurtherInfoLink ||
                    (travelerNo === 1 && isSingleTravelerApplication ? application.gdriveFurtherInfoLink || "" : "");
                  const travelerDriveLinkHistory = Array.isArray(traveler.gdriveLinkHistory)
                    ? traveler.gdriveLinkHistory.filter((entry) => Boolean(String(entry?.url || "").trim()))
                    : [];
                  const documentEntries = getTravelerDocumentEntries(traveler.documents);
                  const documentHistory = Array.isArray(traveler.documentHistory)
                    ? traveler.documentHistory.filter((entry) => Boolean(String(entry?.url || "").trim()))
                    : [];
                  const docHistoryMap = {};
                  documentHistory.forEach((entry) => {
                    const dt = entry.docType || "unknown";
                    if (!docHistoryMap[dt]) docHistoryMap[dt] = [];
                    docHistoryMap[dt].push(entry);
                  });
                  const otherDocs = Array.isArray(traveler.otherDocuments)
                    ? traveler.otherDocuments.filter(Boolean)
                    : [];
                  const hasTravelerDocs =
                    documentEntries.length > 0 ||
                    documentHistory.length > 0 ||
                    otherDocs.length > 0 ||
                    effectiveRootDocs.length > 0 ||
                    Boolean(effectiveFurtherInfoLink);
                  const isExpanded = Boolean(expandedTravelerDocs[travelerNo]);
                  const travelerTitle = traveler.travelerName
                    ? `Traveler ${travelerNo} - ${traveler.travelerName}`
                    : `Traveler ${travelerNo}`;
                  const avatarInitial = String(traveler.travelerName || `T${travelerNo}`).trim().charAt(0).toUpperCase();
                  const visaFileName = traveler.visaFilePath
                    ? String(traveler.visaFilePath).split("/").pop()
                    : "";

                  return (
                    <div
                      key={`traveler-docs-${idx}`}
                      className="border border-[#e9edf3] rounded-[14px] p-3.5 bg-white"
                    >
                      {/* Traveler header (.th) */}
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="w-9 h-9 rounded-full bg-[#eff4ff] text-[#2563eb] grid place-items-center font-extrabold text-[13px] flex-shrink-0">
                          {avatarInitial}
                        </div>
                        <div className="flex-1 min-w-[140px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <b className="block text-[13.5px] font-bold text-[#0b1220] truncate">
                              {travelerTitle}
                            </b>
                            {traveler.visaFilePath && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0] text-[10px] font-bold">
                                Visa Ready
                              </span>
                            )}
                            {Number(traveler.refundAmount || 0) > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#f3e8ff] text-[#7e22ce] border border-[#e9d5ff] text-[10px] font-bold">
                                Refunded ₹{Number(traveler.refundAmount).toLocaleString("en-IN")}
                              </span>
                            )}
                          </div>
                          <small className="block text-[11.5px] text-[#64748b]">
                            {hasTravelerDocs ? "Uploaded documents available" : "Documents aren't uploaded"}
                          </small>
                        </div>
                        {canManageApplications ? (
                          <StatusDropdown
                            currentStatus={traveler.status}
                            onChange={(status) => handleUpdateTravelerStatus(travelerNo, status)}
                          />
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold flex-shrink-0 ${statusPillStyle(
                              traveler.status || "pending"
                            )}`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-85" />
                            {statusLabel(traveler.status || "pending")}
                          </span>
                        )}
                      </div>

                      {/* View documents button (.tb) */}
                      <div className="flex flex-wrap gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => toggleTravelerDocuments(travelerNo)}
                          className="inline-flex items-center gap-1.5 bg-white text-[#0b1220] border border-[#e9edf3] rounded-[10px] px-3.5 py-1.5 text-[12.5px] font-bold hover:bg-[#f8fafc] transition-colors cursor-pointer"
                        >
                          {isExpanded ? "Hide documents" : "View documents"}
                        </button>
                      </div>

                      {/* Expanded documents */}
                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-[#e9edf3]">
                          {!hasTravelerDocs ? (
                            <p className="rounded-[10px] border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12px] text-[#b45309]">
                              Documents aren't uploaded for this traveler.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {documentEntries.length > 0 && (
                                <div className="grid grid-cols-1 gap-2.5">
                                  {documentEntries.map(([labelKey, path]) => {
                                    const documentLabel = formatDocumentKeyLabel(labelKey);
                                    const historyForDoc = docHistoryMap[labelKey] || [];
                                    return (
                                      <DocumentHistoryCard
                                        key={`${traveler.travelerNo}-${labelKey}`}
                                        documentLabel={documentLabel}
                                        currentPath={path}
                                        historyList={historyForDoc}
                                        handleOpenDocument={handleOpenDocument}
                                        handleDownload={handleDownload}
                                      />
                                    );
                                  })}
                                </div>
                              )}

                              {/* Archived / history-only docs */}
                              {(() => {
                                const currentDocKeys = new Set(documentEntries.map(([k]) => k));
                                const orphanEntries = Object.entries(docHistoryMap).filter(([k]) => !currentDocKeys.has(k));
                                const orphanWithItems = orphanEntries.filter(([, v]) => v && v.length > 0);
                                if (orphanWithItems.length === 0) return null;
                                return (
                                  <div className="mt-3 pt-3 border-t border-[#e9edf3]">
                                    <p className="text-[11px] text-[#64748b] mb-2 font-bold uppercase tracking-[0.04em]">
                                      Archived Documents
                                    </p>
                                    <div className="grid grid-cols-1 gap-2.5">
                                      {orphanWithItems.map(([orphanKey, histItems]) => {
                                        const documentLabel = formatDocumentKeyLabel(orphanKey);
                                        const latestArchived = histItems[histItems.length - 1];
                                        return (
                                          <DocumentHistoryCard
                                            key={`${traveler.travelerNo}-orphan-${orphanKey}`}
                                            documentLabel={`${documentLabel} (Archived)`}
                                            currentPath={latestArchived.url}
                                            historyList={histItems.slice(0, -1)}
                                            handleOpenDocument={handleOpenDocument}
                                            handleDownload={handleDownload}
                                          />
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })()}

                              {otherDocs.length > 0 && (
                                <div className="mt-2">
                                  <p className="text-[11px] text-[#64748b] mb-1.5 font-semibold">
                                    Optional Documents ({otherDocs.length})
                                  </p>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {otherDocs.map((path, docIdx) => {
                                      const fileName = String(path).split("/").pop();
                                      return (
                                        <div
                                          key={`other-doc-${traveler.travelerNo || idx}-${docIdx}`}
                                          className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-[#e9edf3] bg-[#f8fafc] px-2.5 py-2 text-[11.5px] text-[#475569] hover:border-[#cfe0ff] hover:bg-[#eff4ff] transition-colors"
                                          onClick={() => handleOpenDocument(path)}
                                          role="button"
                                          tabIndex={0}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                              e.preventDefault();
                                              handleOpenDocument(path);
                                            }
                                          }}
                                        >
                                          <div className="flex min-w-0 items-center gap-2">
                                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#eff4ff] text-[#2563eb]">
                                              <FileText size={13} />
                                            </span>
                                            <div className="min-w-0">
                                              <span className="font-semibold text-[#0b1220] block truncate">
                                                Other Document {docIdx + 1}
                                              </span>
                                              <span className="truncate block text-[11px] text-[#64748b]">{fileName}</span>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleDownload(path);
                                              }}
                                              className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-[#e9edf3] bg-white text-[#0b1220] hover:text-[#2563eb]"
                                              title={`Download other document ${docIdx + 1}`}
                                              aria-label={`Download other document ${docIdx + 1}`}
                                            >
                                              <Download size={13} />
                                            </button>
                                            {canManageApplications && (
                                              <button
                                                type="button"
                                                disabled={Boolean(updatingOtherDocs[travelerNo])}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleDeleteTravelerOtherDoc(travelerNo, docIdx);
                                                }}
                                                className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#fee2e2] text-[#b91c1c] hover:bg-red-200 disabled:opacity-50"
                                                title={`Delete other document ${docIdx + 1}`}
                                                aria-label={`Delete other document ${docIdx + 1}`}
                                              >
                                                <span className="text-[11px] font-bold">×</span>
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {uploadSettings.enableGDriveUpload && effectiveFurtherInfoLink && (
                                <div className="mt-2 bg-[#fffbeb] border border-[#fde68a] rounded-[10px] p-2.5 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Link size={14} className="text-[#b45309] shrink-0" />
                                    <div className="text-[11.5px] text-[#0b1220] font-medium truncate">
                                      Further info: {effectiveFurtherInfoLink}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => window.open(effectiveFurtherInfoLink, "_blank")}
                                    className="px-2.5 py-1 rounded-[8px] bg-white border border-[#e9edf3] text-[11px] font-bold text-[#0b1220] hover:bg-[#f8fafc] shrink-0 cursor-pointer"
                                  >
                                    Open
                                  </button>
                                </div>
                              )}

                              {uploadSettings.enableGDriveUpload && travelerDriveLinkHistory.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                  <p className="text-[11px] text-[#64748b] font-semibold">
                                    Previous Drive Links ({travelerDriveLinkHistory.length})
                                  </p>
                                  {travelerDriveLinkHistory.map((entry, linkIdx) => {
                                    const previousUrl = String(entry?.url || "").trim();
                                    if (!previousUrl) return null;
                                    return (
                                      <div
                                        key={`traveler-drive-history-${travelerNo}-${linkIdx}`}
                                        className="p-2 bg-[#fffbeb] border border-[#fde68a] rounded-[8px] flex items-center justify-between gap-2"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <Link size={13} className="text-[#b45309] shrink-0" />
                                          <div className="text-[11.5px] text-[#0b1220] font-medium truncate">
                                            {previousUrl}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => window.open(previousUrl, "_blank")}
                                          className="px-2.5 py-1 rounded-[7px] bg-white border border-[#e9edf3] text-[11px] font-bold text-[#0b1220] shrink-0 cursor-pointer"
                                        >
                                          Open
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Visa upload box (.vb) */}
                      <div className="mt-3 border border-dashed border-[#cfe0ff] rounded-[12px] p-3 bg-[#f8fafc] flex items-center justify-between gap-3 flex-wrap">
                        <div className="min-w-0">
                          <b className="block text-[13px] font-bold text-[#0b1220]">Visa</b>
                          <div className="text-[12px] text-[#64748b] truncate max-w-[260px]">
                            {traveler.visaFilePath ? visaFileName : "No visa uploaded yet"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {canManageApplications && (
                            <input
                              ref={(el) => {
                                travelerVisaInputRefs.current[travelerNo] = el;
                              }}
                              type="file"
                              className="sr-only"
                              accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                              disabled={Boolean(travelerVisaUploading[travelerNo])}
                              onChange={(e) => {
                                handleTravelerVisaFileUpload(travelerNo, e.target.files?.[0] ?? null);
                                e.target.value = "";
                              }}
                            />
                          )}
                          {traveler.visaFilePath && (
                            <button
                              type="button"
                              onClick={() =>
                                setDocumentPreview({
                                  url: getFileUrl(traveler.visaFilePath),
                                  sourcePath: String(traveler.visaFilePath || "").trim(),
                                  name: `Traveler ${travelerNo} - Visa`,
                                  type: inferPreviewType(traveler.visaFilePath),
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white border border-[#e9edf3] text-[12px] font-bold text-[#0b1220] hover:bg-[#f8fafc] cursor-pointer"
                            >
                              <Download size={12} />
                              Open Visa
                            </button>
                          )}
                          {canManageApplications && (
                            <button
                              type="button"
                              disabled={Boolean(travelerVisaUploading[travelerNo])}
                              onClick={() => travelerVisaInputRefs.current[travelerNo]?.click()}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12.5px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                            >
                              <Upload size={12} />
                              <span>
                                {travelerVisaUploading[travelerNo]
                                  ? "Uploading…"
                                  : traveler.visaFilePath
                                  ? "Replace visa"
                                  : "Upload visa"}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Shared Google Drive Link (preserved) */}
              {uploadSettings.enableGDriveUpload && (sharedTravelerDriveLink || sharedDriveLinkHistory.length > 0) && (
                <div className="mt-4 rounded-[12px] border border-[#cfe0ff] bg-[#eff4ff] p-3.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#2563eb]">
                    Shared Google Drive Link
                  </p>

                  {sharedDriveLinkHistory.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <p className="text-[11px] font-semibold text-[#b45309]">
                        Previous links ({sharedDriveLinkHistory.length})
                      </p>
                      {sharedDriveLinkHistory.map((entry, index) => {
                        const previousUrl = String(entry?.url || "").trim();
                        if (!previousUrl) return null;
                        return (
                          <div
                            key={`shared-drive-history-${index}`}
                            className="rounded-[9px] border border-[#fde68a] bg-white px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <p className="min-w-0 break-all text-[12px] text-[#0b1220]">{previousUrl}</p>
                            <button
                              type="button"
                              onClick={() => window.open(previousUrl, "_blank")}
                              className="px-2.5 py-1 rounded-[8px] border border-[#e9edf3] bg-[#f8fafc] text-[11px] font-bold text-[#0b1220] shrink-0 cursor-pointer"
                            >
                              Open
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {sharedTravelerDriveLink && (
                    <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#2563eb]">Current link</p>
                        <p className="mt-0.5 text-[12.5px] text-[#0b1220] break-all">
                          {sharedTravelerDriveLink}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.open(sharedTravelerDriveLink, "_blank")}
                        className="px-3 py-1.5 rounded-[9px] bg-[#2563eb] text-white text-[12px] font-bold shrink-0 cursor-pointer"
                      >
                        Open Link
                      </button>
                    </div>
                  )}
                </div>
              )}

              {!hasAnyUploadedDocs && travelerDocumentCards.length === 0 && (
                <p className="text-[12.5px] text-[#64748b] text-center py-4">No documents were uploaded.</p>
              )}

              {/* ── Section: FURTHER INFORMATION ── */}
              {(() => {
                const furtherInfoEntries = getFurtherInfoEntries(application);
                return (
                  <div className="mt-4">
                    <div className="flex justify-between items-center text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] border-t border-[#e9edf3] pt-4 mb-2.5">
                      <span>Further Information</span>
                      {furtherInfoEntries.length > 0 && (
                        <span className="text-[#64748b] font-semibold tracking-normal normal-case">
                          ({furtherInfoEntries.length})
                        </span>
                      )}
                    </div>
                    {furtherInfoEntries.length > 0 ? (
                      <div className="space-y-2.5">
                        {furtherInfoEntries.map((entry, idx) => (
                          <div
                            key={`further-info-box-${entry.version}-${idx}`}
                            className={`rounded-[12px] border p-3.5 ${
                              entry.isLatest
                                ? "border-[#cfe0ff] bg-[#eff4ff]/50"
                                : "border-[#e9edf3] bg-[#f8fafc]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                  entry.isLatest
                                    ? "bg-[#dbeafe] text-[#1d4ed8]"
                                    : "bg-[#f1f5f9] text-[#475569]"
                                }`}
                              >
                                {entry.isLatest ? "Latest" : `Previous #${entry.version}`}
                              </span>
                              <span className="text-[11px] font-medium text-[#64748b]">
                                {fmtDateTime(entry.createdAt) || "Date N/A"}
                              </span>
                            </div>
                            <p className="text-[13px] leading-relaxed text-[#0b1220] whitespace-pre-wrap break-words">
                              {entry.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] px-3.5 py-2.5 text-[12.5px] text-[#64748b]">
                        No further information provided by applicant.
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── Send Mail Action + Custom Per-Application Note + Info Tooltip (manage permission only) ── */}
              {canManageApplications && (
              <div className="mt-4 rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12.5px] font-semibold text-[#0b1220]">
                      Notify Applicant via Email
                    </span>
                    <div className="relative group inline-flex items-center">
                      <button
                        type="button"
                        tabIndex={0}
                        aria-label="How Send Mail works"
                        className="w-5 h-5 rounded-full bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] grid place-items-center cursor-help hover:bg-[#dbeafe] transition-colors"
                      >
                        <Info size={12} />
                      </button>
                      <div
                        role="tooltip"
                        className="pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 sm:w-80 rounded-[12px] border border-[#e9edf3] bg-[#0b1220] text-white p-3 text-[11.5px] leading-relaxed shadow-xl z-50"
                      >
                        <p className="font-bold text-white mb-1">How Visa Email Delivery Works</p>
                        <ul className="space-y-1 text-slate-200 list-disc pl-4">
                          <li>Sends an official visa update email to <strong>{applicantEmail}</strong>.</li>
                          <li>Includes each traveler&apos;s current status (Approved, Rejected, or Under Review).</li>
                          <li>Automatically attaches any uploaded visa files (PDF/image) plus secure download links.</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`admin-email-note-${id}`}
                    className="block text-[11.5px] font-semibold text-[#475569] mb-1.5"
                  >
                    Custom Note for this Application (Optional — included inside email)
                  </label>
                  <textarea
                    id={`admin-email-note-${id}`}
                    rows={3}
                    value={customEmailNote}
                    onChange={(e) => setCustomEmailNote(e.target.value)}
                    placeholder="Write a specific note for this applicant (e.g. Carry printed visa copy & original passport at airport)..."
                    className="w-full rounded-[10px] border border-[#e9edf3] bg-white px-3 py-2 text-[12.5px] text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:border-[#2563eb] resize-y"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={sendingVisaMail}
                    onClick={handleSendVisaMail}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12.5px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Mail size={13} />
                    <span>{sendingVisaMail ? "Sending…" : "Send Mail"}</span>
                  </button>
                </div>
              </div>
              )}

              {/* ── Section: PAYMENT (.sh + .rw) ── */}
              <div className="flex justify-between items-center text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] border-t border-[#e9edf3] pt-4 mt-5 mb-2">
                <span>Payment</span>
              </div>
              <div className="divide-y divide-[#e9edf3] text-[13px]">
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Fee</span>
                  {(() => {
                    const { paidFee, govFee, svcFee, gstAmt, rawSum, discountVal, originalTotal, couponCode } =
                      resolveAppPricingSummary(application);
                    const tCount = Math.max(1, getEffectiveTravellerCount(application));
                    return (
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="font-semibold text-[#0b1220]">
                            ₹{paidFee.toLocaleString("en-IN")}.00
                          </b>
                          {discountVal > 0 && (
                            <>
                              <span className="text-[12px] text-[#94a3b8] line-through">
                                ₹{originalTotal.toLocaleString("en-IN")}.00
                              </span>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[#047857] text-[10.5px] font-bold">
                                Coupon{couponCode ? ` ${couponCode}` : ""}: -₹{discountVal.toLocaleString("en-IN")}
                              </span>
                            </>
                          )}
                        </div>
                        {(rawSum > 0 || discountVal > 0) && (
                          <div className="rounded-[10px] border border-[#e9edf3] bg-[#f8fafc] px-3 py-2 text-[11.5px] space-y-1 max-w-[340px]">
                            {rawSum > 0 && (
                              <>
                                <div className="flex items-center justify-between gap-3 text-[#475569]">
                                  <span>Government Fee{tCount > 1 ? ` x${tCount}` : ""}</span>
                                  <span className="font-semibold text-[#0b1220] tabular-nums">
                                    ₹{govFee.toLocaleString("en-IN")}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 text-[#475569]">
                                  <span>Service Fee{tCount > 1 ? ` x${tCount}` : ""}</span>
                                  <span className="font-semibold text-[#0b1220] tabular-nums">
                                    ₹{svcFee.toLocaleString("en-IN")}
                                  </span>
                                </div>
                                {gstAmt > 0 && (
                                  <div className="flex items-center justify-between gap-3 text-[#475569]">
                                    <span>GST ({Number(application.gstRate ?? 18)}%)</span>
                                    <span className="font-semibold text-[#0b1220] tabular-nums">
                                      ₹{gstAmt.toLocaleString("en-IN")}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                            {discountVal > 0 && (
                              <>
                                <div className="border-t border-[#e2e8f0] pt-1 flex items-center justify-between gap-3 text-[#475569]">
                                  <span>Subtotal</span>
                                  <span className="font-semibold text-[#0b1220] tabular-nums">
                                    ₹{originalTotal.toLocaleString("en-IN")}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 text-[#047857] font-semibold">
                                  <span>Discount{couponCode ? ` (${couponCode})` : ""}</span>
                                  <span className="tabular-nums">-₹{discountVal.toLocaleString("en-IN")}</span>
                                </div>
                              </>
                            )}
                            <div className="border-t border-[#e2e8f0] pt-1 flex items-center justify-between gap-3 font-bold text-[#0b1220]">
                              <span>Total Amount</span>
                              <span className="tabular-nums">₹{paidFee.toLocaleString("en-IN")}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Status</span>
                  <div>
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-bold ${statusPillStyle(application.paymentStatus === "completed" ? "paid" : application.paymentStatus)}`}>
                      {application.paymentStatus === "completed"
                        ? "Paid"
                        : application.paymentStatus === "refunded"
                        ? "Refunded"
                        : application.paymentStatus === "partial_refund"
                        ? "Partial refund"
                        : application.paymentStatus === "refund_pending"
                        ? "Refund pending"
                        : application.paymentStatus === "pending_payment"
                        ? "Pending payment"
                        : application.paymentStatus === "cancelled"
                        ? "Cancelled"
                        : application.paymentStatus === "failed"
                        ? "Failed"
                        : application.paymentStatus || "Pending"}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Method</span>
                  <b className="font-semibold text-[#0b1220]">
                    {application.paymentMethod || "Card (Default)"}
                  </b>
                </div>
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Application ID</span>
                  <b className="font-mono text-[12px] text-[#0b1220] break-all">
                    {application.applicationId || application._id}
                  </b>
                </div>
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Transaction ID</span>
                  <b className="font-mono text-[12px] text-[#0b1220] break-all">
                    {application.transactionId || application.paymentIntentId || "N/A"}
                  </b>
                </div>
                {application.paymentStatus !== "completed" &&
                  application.paymentStatus !== "refunded" &&
                  application.paymentStatus !== "partial_refund" &&
                  application.lastPaymentAttempt?.status && (
                    <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                      <span className="text-[#64748b]">Last Attempt</span>
                      <div className="text-[12px] space-y-0.5">
                        <b className={application.lastPaymentAttempt.status === "failed" ? "text-[#b91c1c]" : "text-[#b45309]"}>
                          {application.lastPaymentAttempt.status === "failed"
                            ? "Payment Failed"
                            : "Checkout Cancelled"}
                        </b>
                        {application.lastPaymentAttempt.reason && (
                          <div className="text-[#475569]">{application.lastPaymentAttempt.reason}</div>
                        )}
                        {application.lastPaymentAttempt.orderId && (
                          <div className="font-mono text-[11px] text-[#64748b]">
                            Order: {application.lastPaymentAttempt.orderId}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                {(application.paymentStatus === "refunded" || Number(application.refundAmount || 0) > 0) && (
                  <>
                    <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                      <span className="text-[#64748b]">Refund Amount</span>
                      <b className="font-semibold text-[#7e22ce]">
                        ₹{Number(application.refundAmount || 0).toLocaleString("en-IN")}.00
                      </b>
                    </div>
                    {(() => {
                      const adminRefundIds = Array.from(
                        new Set([
                          ...(Array.isArray(application.travellerDocuments)
                            ? application.travellerDocuments.map((t) => String(t?.refundId || "").trim())
                            : []),
                          String(application.refundId || "").trim(),
                        ].filter(Boolean))
                      );
                      const rawMeth = String(application.refundMethod || "").trim().toLowerCase();
                      const hasRzp = rawMeth === "razorpay" || adminRefundIds.some((rid) => /^rfnd_/i.test(rid));
                      const hasMan = rawMeth === "manual" || adminRefundIds.some((rid) => /^manual-/i.test(rid));
                      const refundMethText =
                        hasRzp && hasMan
                          ? "Razorpay & Manual / Bank Transfer"
                          : hasRzp
                            ? "Razorpay"
                            : hasMan
                              ? "Manual / Bank Transfer"
                              : application.refundMethod || "";
                      return (
                        <>
                          {refundMethText && (
                            <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                              <span className="text-[#64748b]">Refund Method</span>
                              <b className="font-semibold text-[#0b1220]">{refundMethText}</b>
                            </div>
                          )}
                          {adminRefundIds.length > 0 && (
                            <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                              <span className="text-[#64748b]">
                                {adminRefundIds.length > 1 ? "Refund IDs" : "Refund ID"}
                              </span>
                              <b className="font-mono text-[12px] text-[#0b1220] break-all">
                                {adminRefundIds.join(", ")}
                              </b>
                            </div>
                          )}
                        </>
                      );
                    })()}
                    {application.refundReason && (
                      <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                        <span className="text-[#64748b]">Refund Reason</span>
                        <span className="text-[#0b1220]">{application.refundReason}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* ── Section: REFUND MONEY & CANCEL / REJECT VISA ── */}
              {(() => {
                const paidFee = Number(application.fee || 0);
                const alreadyRefunded = Number(application.refundAmount || 0);
                const remainingRefundable = Math.max(0, paidFee - alreadyRefunded);
                const canIssueRefund =
                  ["completed", "partial_refund"].includes(application.paymentStatus) &&
                  remainingRefundable > 0;
                const travelerTotal = Math.max(
                  1,
                  getEffectiveTravellerCount(application),
                  travelerDocumentCards.length
                );

                const auditEntries = Array.isArray(application?.auditLog) ? application.auditLog : [];
                const latestRefundAudit = [...auditEntries]
                  .reverse()
                  .find((entry) => entry?.action === "REFUND_FAILED" || entry?.action === "REFUND_PROCESSED");
                const auditFailureTs = latestRefundAudit?.timestamp ? String(latestRefundAudit.timestamp) : "";
                const activeRefundFailure =
                  refundFailureInfo ||
                  (latestRefundAudit?.action === "REFUND_FAILED" && auditFailureTs !== dismissedAuditFailureTs
                    ? {
                        title: "Last Refund Attempt Failed",
                        reason: latestRefundAudit.remark || "Refund could not be completed by payment gateway.",
                        code: latestRefundAudit.newValue || "",
                        hint: "Add balance to Razorpay or switch Refund Mode to Manual / Bank Transfer.",
                        timestamp: latestRefundAudit.timestamp,
                      }
                    : null);

                const showRefundCard =
                  ((canRefundApplications || canManageApplications) && canIssueRefund) ||
                  alreadyRefunded > 0 ||
                  refundPanelOpen ||
                  Boolean(activeRefundFailure) ||
                  ((canRefundApplications || canManageApplications) &&
                    (application.status === "cancelled" || application.status === "rejected"));

                if (!showRefundCard) return null;

                return (
                  <div ref={refundSectionRef} className="mt-4 rounded-[14px] border border-[#e2e8f0] bg-[#f8fafc] p-3.5 space-y-3">
                    {activeRefundFailure && (
                      <div
                        role="alert"
                        className="rounded-[11px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12px] text-[#991b1b] space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-bold text-[#b91c1c]">
                            <AlertTriangle size={14} className="shrink-0" />
                            <span>{activeRefundFailure.title || "Refund Failed"}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#fca5a5] bg-white px-2 py-0.5 text-[10px] font-bold text-[#b91c1c]">
                              <Lock size={9} />
                              Admin Only
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setRefundFailureInfo(null);
                                if (auditFailureTs) setDismissedAuditFailureTs(auditFailureTs);
                              }}
                              className="p-0.5 rounded hover:bg-[#fee2e2] text-[#b91c1c] cursor-pointer"
                              title="Dismiss notice"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                        <p className="text-[12px] font-semibold text-[#7f1d1d] leading-snug">
                          Reason: {activeRefundFailure.reason}
                        </p>
                        {activeRefundFailure.hint && (
                          <p className="text-[11px] text-[#991b1b]/85 leading-snug">
                            {activeRefundFailure.hint}
                          </p>
                        )}
                        <p className="text-[10.5px] text-[#991b1b]/75">
                          This notice is visible to Admins only — not shown to the applicant.
                        </p>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-bold text-[#0b1220]">
                          Refund Money
                        </p>
                        <p className="text-[11.5px] text-[#64748b]">
                          Issue full, partial, or per-traveler refund while keeping current visa status.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {canIssueRefund && canRefundApplications ? (
                          <button
                            type="button"
                            onClick={() => openCancelRefundPanel("none", true)}
                            className="px-3.5 py-1.5 rounded-[9px] bg-[#dc2626] hover:bg-[#b91c1c] text-white text-[12px] font-bold transition-colors cursor-pointer"
                          >
                            Refund
                          </button>
                        ) : canIssueRefund && !canRefundApplications ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[9px] bg-[#f1f5f9] text-[#64748b] text-[11px] font-semibold">
                            <Lock size={11} /> Refund restricted
                          </span>
                        ) : alreadyRefunded > 0 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-[9px] bg-[#f3e8ff] text-[#7e22ce] text-[11.5px] font-bold">
                            Fully Refunded
                          </span>
                        ) : null}
                        {canManageApplications && (application.status === "cancelled" ||
                          application.status === "rejected" ||
                          alreadyRefunded > 0) && (
                          <button
                            type="button"
                            disabled={refundMailSending}
                            onClick={handleSendRefundStatusMail}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[9px] border border-[#cbd5e1] bg-white hover:bg-[#f1f5f9] text-[#0b1220] text-[12px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <Mail size={12} />
                            <span>{refundMailSending ? "Sending…" : "Send Mail"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {refundPanelOpen && (
                      <div className="pt-3 border-t border-[#e2e8f0] space-y-3.5">
                        {!canIssueRefund && refundStatusAction === "none" ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12px] text-[#475569]">
                            <span>No remaining refundable balance. Use Reject / Cancel above to change visa status, or Send Mail.</span>
                            <button
                              type="button"
                              onClick={() => setRefundPanelOpen(false)}
                              className="px-3 py-1 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-[12px] font-semibold text-[#475569] cursor-pointer"
                            >
                              Close
                            </button>
                          </div>
                        ) : (
                        <>
                        {/* Scope: All vs Specific Travelers */}
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wide text-[#64748b] mb-1.5">
                            1. Apply To
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRefundScope("all");
                                setRefundTravelerNos([]);
                                if (refundIssueMoney) {
                                  setRefundStatusAction("none");
                                }
                                const suggested = computeSuggestedRefundAmount({
                                  app: application,
                                  scope: "all",
                                  travelerNos: [],
                                  components: refundComponents,
                                  totalCount: travelerTotal,
                                  remainingRefundable,
                                });
                                if (suggested > 0) setRefundAmount(String(suggested));
                              }}
                              className={`px-3 py-1.5 rounded-[9px] text-[12px] font-semibold border transition-colors cursor-pointer ${
                                refundScope === "all"
                                  ? "border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]"
                                  : "border-[#e2e8f0] bg-white text-[#475569]"
                              }`}
                            >
                              All Travelers (Entire Application)
                            </button>
                            {travelerTotal > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundScope("specific");
                                  const cleanedTravelers = refundIssueMoney
                                    ? refundTravelerNos.filter((tNo) => !isTravelerAlreadyRefunded(tNo))
                                    : refundTravelerNos;
                                  if (cleanedTravelers.length !== refundTravelerNos.length) {
                                    setRefundTravelerNos(cleanedTravelers);
                                  }
                                  if (cleanedTravelers.length === 0) {
                                    setRefundAmount("");
                                  } else {
                                    const suggested = computeSuggestedRefundAmount({
                                      app: application,
                                      scope: "specific",
                                      travelerNos: cleanedTravelers,
                                      components: refundComponents,
                                      totalCount: travelerTotal,
                                      remainingRefundable,
                                    });
                                    setRefundAmount(String(suggested));
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-[9px] text-[12px] font-semibold border transition-colors cursor-pointer ${
                                  refundScope === "specific"
                                    ? "border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]"
                                    : "border-[#e2e8f0] bg-white text-[#475569]"
                                }`}
                              >
                                Specific Travelers ({travelerTotal} total)
                              </button>
                            )}
                          </div>

                          {refundScope === "specific" && travelerTotal > 1 && (
                            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {travelerDocumentCards.map((tCard) => {
                                const tNo = Number(tCard.travelerNo);
                                const tRefundedAmt = Number(tCard.refundAmount || 0);
                                const isAlreadyRefundedLocked = refundIssueMoney && tRefundedAmt > 0;
                                const checked = !isAlreadyRefundedLocked && refundTravelerNos.includes(tNo);
                                const tName =
                                  String(tCard.travelerName || "").trim() ||
                                  (tNo === 1 ? applicantName : `Traveler ${tNo}`);
                                if (isAlreadyRefundedLocked) {
                                  return (
                                    <div
                                      key={`refund-t-${tNo}`}
                                      title="Already refunded — cannot be selected again"
                                      className="flex items-center justify-between gap-2 rounded-[10px] border border-[#e9d5ff] bg-[#faf5ff]/60 px-3 py-2 text-[12px] opacity-75 cursor-not-allowed select-none"
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <CheckCircle size={14} className="text-[#7e22ce] shrink-0" />
                                        <span className="font-semibold text-[#64748b] truncate">
                                          {tNo}. {tName}
                                        </span>
                                      </span>
                                      <span className="flex items-center gap-1.5 shrink-0">
                                        <span className="px-1.5 py-0.5 rounded-full bg-[#f3e8ff] text-[#7e22ce] text-[10px] font-bold">
                                          Refunded ₹{tRefundedAmt.toLocaleString("en-IN")}
                                        </span>
                                      </span>
                                    </div>
                                  );
                                }
                                return (
                                  <label
                                    key={`refund-t-${tNo}`}
                                    className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-[12px] cursor-pointer transition-colors ${
                                      checked
                                        ? "border-[#7e22ce] bg-[#faf5ff]"
                                        : tRefundedAmt > 0
                                        ? "border-[#e9d5ff] bg-[#faf5ff]/50"
                                        : "border-[#e2e8f0] bg-white"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleRefundTraveler(tNo, travelerTotal)}
                                        className="h-3.5 w-3.5 accent-[#7e22ce]"
                                      />
                                      <span className="font-semibold text-[#0b1220] truncate">
                                        {tNo}. {tName}
                                      </span>
                                    </span>
                                    <span className="flex items-center gap-1.5 shrink-0">
                                      {tRefundedAmt > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-[#f3e8ff] text-[#7e22ce] text-[10px] font-bold">
                                          Refunded ₹{tRefundedAmt.toLocaleString("en-IN")}
                                        </span>
                                      )}
                                      <span className="text-[10.5px] font-semibold uppercase text-[#64748b]">
                                        {tCard.status || "pending"}
                                      </span>
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          )}

                          <div className="mt-2.5 pt-2.5 border-t border-[#e2e8f0]">
                            <label className="block text-[11px] font-bold uppercase tracking-wide text-[#64748b] mb-1.5">
                              {refundScope === "specific" ? "Selected Travelers Status" : "Application Status"}
                            </label>
                            <div className="flex flex-wrap gap-2">
                              {[
                                { key: "none", label: "Keep Current Status", active: "border-[#0f172a] bg-[#0f172a] text-white" },
                                {
                                  key: "cancelled",
                                  label: refundScope === "specific" ? "Cancel Selected" : "Cancel All",
                                  active: "border-[#dc2626] bg-[#dc2626] text-white",
                                },
                                {
                                  key: "rejected",
                                  label: refundScope === "specific" ? "Reject Selected" : "Reject All",
                                  active: "border-[#b91c1c] bg-[#b91c1c] text-white",
                                },
                              ].map((opt) => (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => setRefundStatusAction(opt.key)}
                                  className={`px-3 py-1.5 rounded-[9px] text-[12px] font-bold border transition-colors cursor-pointer ${
                                    refundStatusAction === opt.key
                                      ? opt.active
                                      : "border-[#e2e8f0] bg-white text-[#475569]"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Step 2: Refund Money */}
                        {canIssueRefund && (() => {
                          const {
                            govFee: govtTotal,
                            svcFee: serviceTotal,
                            gstAmt: gstTotal,
                            rawSum,
                          } = resolveAppPricingSummary(application);
                          const gstRateVal = Number(application?.gstRate ?? 18);
                          const hasBreakdown = rawSum > 0;
                          const selectedCount =
                            refundScope === "specific" ? refundTravelerNos.length : travelerTotal;
                          const scopeRatio = Math.min(1, selectedCount / Math.max(1, travelerTotal));
                          const scopeGovt = Math.round(govtTotal * scopeRatio * 100) / 100;
                          const scopeService = Math.round(serviceTotal * scopeRatio * 100) / 100;
                          const scopeGst = Math.round(gstTotal * scopeRatio * 100) / 100;

                          return (
                          <div className="rounded-[10px] border border-[#e9d5ff] bg-white p-3 space-y-3">
                            <label className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#6b21a8] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={refundIssueMoney}
                                onChange={(e) => {
                                  const nextChecked = e.target.checked;
                                  setRefundIssueMoney(nextChecked);
                                  if (nextChecked && refundScope === "specific") {
                                    const filtered = refundTravelerNos.filter(
                                      (tNo) => !isTravelerAlreadyRefunded(tNo)
                                    );
                                    if (filtered.length !== refundTravelerNos.length) {
                                      setRefundTravelerNos(filtered);
                                      const suggested = computeSuggestedRefundAmount({
                                        app: application,
                                        scope: "specific",
                                        travelerNos: filtered,
                                        components: refundComponents,
                                        totalCount: travelerTotal,
                                        remainingRefundable,
                                      });
                                      setRefundAmount(filtered.length > 0 ? String(suggested) : "");
                                    }
                                  }
                                }}
                                className="h-4 w-4 accent-[#7e22ce]"
                              />
                              <span>2. Issue Money Refund (Remaining: ₹{remainingRefundable.toLocaleString("en-IN")})</span>
                            </label>

                            {refundIssueMoney && hasBreakdown && (
                              <div className="space-y-2 pt-0.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#64748b]">
                                    Fee Components to Refund
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        selectRefundComponentPreset(
                                          { govtFee: true, serviceFee: true, gst: gstTotal > 0 },
                                          travelerTotal
                                        )
                                      }
                                      className="px-2 py-0.5 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[10.5px] font-semibold text-[#475569] cursor-pointer"
                                    >
                                      All Fees
                                    </button>
                                    {govtTotal > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          selectRefundComponentPreset(
                                            { govtFee: true, serviceFee: false, gst: false },
                                            travelerTotal
                                          )
                                        }
                                        className="px-2 py-0.5 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[10.5px] font-semibold text-[#475569] cursor-pointer"
                                      >
                                        Govt Only
                                      </button>
                                    )}
                                    {serviceTotal > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          selectRefundComponentPreset(
                                            { govtFee: false, serviceFee: true, gst: false },
                                            travelerTotal
                                          )
                                        }
                                        className="px-2 py-0.5 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[10.5px] font-semibold text-[#475569] cursor-pointer"
                                      >
                                        Service Only
                                      </button>
                                    )}
                                    {serviceTotal > 0 && gstTotal > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          selectRefundComponentPreset(
                                            { govtFee: false, serviceFee: true, gst: true },
                                            travelerTotal
                                          )
                                        }
                                        className="px-2 py-0.5 rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[10.5px] font-semibold text-[#475569] cursor-pointer"
                                      >
                                        Service + GST
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <label
                                    className={`flex items-center justify-between gap-2 rounded-[9px] border px-2.5 py-2 text-[12px] cursor-pointer transition-colors ${
                                      refundComponents.govtFee
                                        ? "border-[#7e22ce] bg-[#faf5ff] text-[#581c87]"
                                        : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-1.5 font-semibold">
                                      <input
                                        type="checkbox"
                                        checked={refundComponents.govtFee}
                                        onChange={() => toggleRefundComponent("govtFee", travelerTotal)}
                                        className="h-3.5 w-3.5 accent-[#7e22ce]"
                                      />
                                      <span>Govt Fee</span>
                                    </span>
                                    <span className="font-bold tabular-nums">
                                      ₹{scopeGovt.toLocaleString("en-IN")}
                                    </span>
                                  </label>

                                  <label
                                    className={`flex items-center justify-between gap-2 rounded-[9px] border px-2.5 py-2 text-[12px] cursor-pointer transition-colors ${
                                      refundComponents.serviceFee
                                        ? "border-[#7e22ce] bg-[#faf5ff] text-[#581c87]"
                                        : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-1.5 font-semibold">
                                      <input
                                        type="checkbox"
                                        checked={refundComponents.serviceFee}
                                        onChange={() => toggleRefundComponent("serviceFee", travelerTotal)}
                                        className="h-3.5 w-3.5 accent-[#7e22ce]"
                                      />
                                      <span>Service Fee</span>
                                    </span>
                                    <span className="font-bold tabular-nums">
                                      ₹{scopeService.toLocaleString("en-IN")}
                                    </span>
                                  </label>

                                  <label
                                    className={`flex items-center justify-between gap-2 rounded-[9px] border px-2.5 py-2 text-[12px] cursor-pointer transition-colors ${
                                      refundComponents.gst
                                        ? "border-[#7e22ce] bg-[#faf5ff] text-[#581c87]"
                                        : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-1.5 font-semibold">
                                      <input
                                        type="checkbox"
                                        checked={refundComponents.gst}
                                        onChange={() => toggleRefundComponent("gst", travelerTotal)}
                                        className="h-3.5 w-3.5 accent-[#7e22ce]"
                                      />
                                      <span>GST ({gstRateVal}%)</span>
                                    </span>
                                    <span className="font-bold tabular-nums">
                                      ₹{scopeGst.toLocaleString("en-IN")}
                                    </span>
                                  </label>
                                </div>
                              </div>
                            )}

                            {refundIssueMoney && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-semibold text-[#64748b] mb-1">
                                    Refund Amount (₹)
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    step="any"
                                    max={remainingRefundable || undefined}
                                    value={refundAmount}
                                    onChange={(e) => setRefundAmount(e.target.value)}
                                    className="w-full rounded-[9px] border border-[#e2e8f0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#0b1220] focus:border-[#7e22ce] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-[#64748b] mb-1">
                                    Refund Mode
                                  </label>
                                  <select
                                    value={refundMode}
                                    onChange={(e) => setRefundMode(e.target.value)}
                                    className="w-full rounded-[9px] border border-[#e2e8f0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#0b1220] focus:border-[#7e22ce] focus:outline-none"
                                  >
                                    <option value="auto">Razorpay Auto Refund</option>
                                    <option value="manual">Manual / Bank Transfer</option>
                                  </select>
                                  <p className="mt-1 text-[10.5px] leading-snug text-[#64748b]">
                                    {refundMode === "auto"
                                      ? "Automatically sends money back to the customer's card/UPI via Razorpay."
                                      : "Records a manual bank/UPI refund ID without calling Razorpay."}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                          );
                        })()}

                        {/* Reason + Email Checkbox */}
                        <div className="space-y-2">
                          <label className="block text-[11px] font-semibold text-[#64748b]">
                            Reason / Note for Applicant
                          </label>
                          <textarea
                            rows={2}
                            value={refundReason}
                            onChange={(e) => setRefundReason(e.target.value)}
                            placeholder="e.g. Refund processed for Traveler 2 / Visa application rejected due to..."
                            className="w-full rounded-[9px] border border-[#e2e8f0] bg-white px-3 py-2 text-[12.5px] text-[#0b1220] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
                          />
                          <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#0b1220] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={refundSendMail}
                              onChange={(e) => setRefundSendMail(e.target.checked)}
                              className="h-4 w-4 accent-[#2563eb]"
                            />
                            <span>Send Email Notification to Applicant</span>
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setRefundPanelOpen(false)}
                            disabled={refundSubmitting}
                            className="px-3 py-1.5 rounded-[9px] border border-[#e2e8f0] bg-white text-[12px] font-semibold text-[#475569] cursor-pointer"
                          >
                            Close
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelOrRefund}
                            disabled={refundSubmitting}
                            className="px-4 py-1.5 rounded-[9px] bg-[#0b1220] hover:bg-[#1e293b] text-white text-[12px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {refundSubmitting
                              ? "Processing…"
                              : refundIssueMoney && refundStatusAction !== "none"
                              ? `Confirm Refund & ${refundStatusAction === "rejected" ? "Reject" : "Cancel"}`
                              : refundIssueMoney
                              ? `Confirm Refund (₹${Number(refundAmount || 0).toLocaleString("en-IN")})`
                              : refundStatusAction === "rejected"
                              ? "Confirm Reject Visa"
                              : "Confirm Cancel Visa"}
                          </button>
                        </div>
                        </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            )}

            <FilePreviewModal
              isOpen={Boolean(documentPreview)}
              onClose={() => setDocumentPreview(null)}
              previewFile={documentPreview}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ApplicationDetailsDrawer;
