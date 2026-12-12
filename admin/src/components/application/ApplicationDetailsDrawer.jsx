import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Download, CheckCircle, Clock, MapPin, User, Mail, Calendar, Plane, CreditCard, Link, Upload, UploadCloud, Phone, MessageSquare, Info, ChevronUp, ChevronDown } from "lucide-react";
import { useUIStore } from "../../store/uiStore";
import { useDataStore } from "../../store/dataStore";

import Card from "../ui/Card";
import Button from "../ui/Button";
import { Select } from "../ui/Input";
import { StatusBadge, StatusDropdown } from "../ui/Badge";
import { api, SERVER_URL } from "../../store/authStore";
import { getApplicationProgress, resolveApplicationStatus, getFurtherInfoEntries } from "../../utils/applicationProgress";
import { fmtDate, fmtDateTime } from "../../utils/formatDate";
import { getFileUrl } from "../../utils/fileUrl";
import FilePreviewModal from "../ui/FilePreviewModal";
import ProfileAvatar from "../ui/ProfileAvatar";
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
  const bookings = useDataStore((state) => state.bookings);
  const [documentPreview, setDocumentPreview] = useState(null);
  const [fetchedApplication, setFetchedApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [visaFileUploading, setVisaFileUploading] = useState(false);
  const [travelerVisaUploading, setTravelerVisaUploading] = useState({});
  const [sendingVisaMail, setSendingVisaMail] = useState(false);
  const [customEmailNote, setCustomEmailNote] = useState("");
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
        setFetchedApplication(data.application);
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
          return;
        }
      } catch (error) {
        console.error("Failed to fetch application:", error);
        if (!cancelled && cachedBooking) {
          setFetchedApplication(cachedBooking);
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
    const count = Math.max(1, Number(application.travellerCount || existing.length || 1));
    const byTravelerNo = new Map(existing.map((entry, index) => [Number(entry?.travelerNo || index + 1), entry]));

    return Array.from({ length: count }, (_, index) => {
      const travelerNo = index + 1;
      return byTravelerNo.get(travelerNo) || {
        travelerNo,
        travelerName: Array.isArray(application.travelerNames) ? application.travelerNames[index] : "",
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

  const handleOpenDocument = (docUrl) => {
    const fullUrl = getFileUrl(docUrl);
    if (!fullUrl) {
      showToast("Document URL is missing.", "error");
      return;
    }
    setDocumentPreview({ url: fullUrl, name: getDocumentLabelFromPath(docUrl), type: "application/pdf" });
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      if (id.startsWith("bk-")) {
        // Fallback for mock data
        useDataStore.getState().updateBookingStatus(id, newStatus);
        setFetchedApplication(prev => ({ ...(prev || application), status: newStatus }));
        showToast(`Application updated to ${newStatus}`, "success");
        return;
      }

      const { data } = await api.put(`/admin/applications/${id}/status`, 
        { status: newStatus }
      );
      
      if (data.success) {
        setFetchedApplication(data.application);
        if (data.application) {
          useDataStore.getState().updateBookingDetails(data.application._id || id, data.application);
        }
        useDataStore.getState().fetchAllApplications?.();
        showToast(`Application updated to ${newStatus}`, "success");
      }
    } catch (error) {
      console.error("Error updating status:", error);
      showToast("Failed to update status", "error");
    }
  };

  const handleUpdateTravelerStatus = async (travelerNo, newStatus) => {
    try {
      if (id.startsWith("bk-")) {
        showToast("Cannot update traveler status for mock data", "error");
        return;
      }

      const { data } = await api.put(`/admin/applications/${id}/travelers/${travelerNo}/status`, 
        { status: newStatus }
      );
      
      if (data.success) {
        setFetchedApplication(data.application);
        if (data.application) {
          useDataStore.getState().updateBookingDetails(data.application._id || id, data.application);
        }
        useDataStore.getState().fetchAllApplications?.();
        showToast(`Traveler ${travelerNo} status updated to ${newStatus}`, "success");
      }
    } catch (error) {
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
        setFetchedApplication(data.application);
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
        setFetchedApplication(data.application);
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
        if (data.application) setFetchedApplication(data.application);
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

  const effectiveApp = application;
  const progress = effectiveApp ? getApplicationProgress(effectiveApp, uploadSettings) : null;
  const resolvedAppStatus = effectiveApp ? resolveApplicationStatus(effectiveApp, progress) : "pending";
  const applicantName = effectiveApp
    ? effectiveApp.user?.name || [effectiveApp.firstName, effectiveApp.lastName].filter(Boolean).join(" ") || effectiveApp.userName || "N/A"
    : "N/A";
  const applicantEmail = effectiveApp?.user?.email || effectiveApp?.email || effectiveApp?.userEmail || "N/A";
  const applicantPhone = effectiveApp?.user?.phone || "";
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
    if (s === "rejected" || s === "failed") return "bg-[#fee2e2] text-[#b91c1c]";
    if (s === "review" || s === "under_review" || s === "submitted") return "bg-[#e0e7ff] text-[#4338ca]";
    return "bg-[#fef3c7] text-[#b45309]";
  };

  const statusLabel = (st) => {
    const s = String(st || "").toLowerCase();
    if (s === "review" || s === "under_review") return "Under Review";
    if (s === "doc_pending") return "Doc Pending";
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
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-block px-3 py-1 rounded-full text-[11.5px] font-bold ${statusPillStyle(resolvedAppStatus)}`}>
                    {statusLabel(resolvedAppStatus)}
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
                </div>
              </div>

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
                  </div>
                </div>
                {[
                  ["Email", applicantEmail],
                  ["Mobile", formattedPhone],
                  ["Age", applicantAge || "N/A"],
                  ["Gender", applicantGender || "N/A"],
                  ["Date of Birth", applicantDob],
                  ["Destination", `${application.flagEmoji ? `${application.flagEmoji} ` : ""}${application.countryName || "N/A"}`],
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
                          <b className="block text-[13.5px] font-bold text-[#0b1220] truncate">
                            {travelerTitle}
                          </b>
                          <small className="block text-[11.5px] text-[#64748b]">
                            {hasTravelerDocs ? "Uploaded documents available" : "Documents aren't uploaded"}
                          </small>
                        </div>
                        <StatusDropdown
                          currentStatus={traveler.status}
                          onChange={(status) => handleUpdateTravelerStatus(travelerNo, status)}
                        />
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
                          {traveler.visaFilePath && (
                            <button
                              type="button"
                              onClick={() =>
                                setDocumentPreview({
                                  url: getFileUrl(traveler.visaFilePath),
                                  name: `Traveler ${travelerNo} - Visa`,
                                  type: "application/pdf",
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white border border-[#e9edf3] text-[12px] font-bold text-[#0b1220] hover:bg-[#f8fafc] cursor-pointer"
                            >
                              <Download size={12} />
                              Open Visa
                            </button>
                          )}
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

              {/* ── Send Mail Action + Custom Per-Application Note + Info Tooltip ── */}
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

              {/* ── Section: PAYMENT (.sh + .rw) ── */}
              <div className="flex justify-between items-center text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0b1220] border-t border-[#e9edf3] pt-4 mt-5 mb-2">
                <span>Payment</span>
              </div>
              <div className="divide-y divide-[#e9edf3] text-[13px]">
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Fee</span>
                  <b className="font-semibold text-[#0b1220]">
                    ₹{Number(application.fee || 0).toLocaleString("en-IN")}.00
                  </b>
                </div>
                <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5">
                  <span className="text-[#64748b]">Status</span>
                  <div>
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-bold ${statusPillStyle(application.paymentStatus === "completed" ? "paid" : application.paymentStatus)}`}>
                      {application.paymentStatus === "completed"
                        ? "Paid"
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
              </div>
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
