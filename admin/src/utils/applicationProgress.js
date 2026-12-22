export const DOCUMENT_LABELS = {
  passport: "Passport",
  oldPassport: "Old / Previous Passport",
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
  noObjectionCertificate: "No Objection Certificate (NOC)",
  yellowFever: "Yellow Fever Certificate",
  covidVaccination: "COVID Vaccination Certificate",
  visaApplicationForm: "Visa Application Form",
  businessLicense: "Business License",
  companyRegistration: "Company Registration Certificate",
};

const getTravelerNoFromDocumentPath = (path) => {
  const fileName = String(path || "").split("/").pop() || "";
  const match = fileName.match(/^traveler-(\d+)_/i);
  return match ? Number(match[1]) : null;
};

const getDocumentKeyFromPath = (path) => {
  const fileName = String(path || "").split("/").pop() || "";
  const match = fileName.match(/^traveler-\d+_([^._]+)/i);
  return match ? String(match[1] || "").trim() : "";
};

const resolveVisibleRequiredDocuments = (rawRequiredDocuments = [], settings = {}) => {
  const incoming = Array.isArray(rawRequiredDocuments) && rawRequiredDocuments.length
    ? rawRequiredDocuments
    : ["passport"];
  const normalized = incoming.map((key) => String(key || "").trim()).filter(Boolean);
  const unique = Array.from(new Set(normalized));
  const optionalKeys = settings?.enableFileUpload === false
    ? []
    : unique.filter((key) => key !== "passport");
  return ["passport", ...optionalKeys];
};

export const getEffectiveTravellerCount = (application) => {
  const explicitCount = Number(application?.travellerCount || 0);
  if (Number.isFinite(explicitCount) && explicitCount >= 1) {
    return explicitCount;
  }

  const travellers = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const travelerNamesList = Array.isArray(application?.travelerNames) ? application.travelerNames : [];
  const travelerSelectionsList = Array.isArray(application?.travelerSelections) ? application.travelerSelections : [];
  const travelersArr = Array.isArray(application?.travelers) ? application.travelers : [];
  const maxTravelerNo = travellers.reduce((max, entry) => Math.max(max, Number(entry?.travelerNo || 0)), 0);

  return Math.max(
    1,
    travellers.length,
    maxTravelerNo,
    travelerNamesList.length,
    travelerSelectionsList.length,
    travelersArr.length
  );
};

export const getApplicationProgress = (application, settings = { enableFileUpload: true, enableGDriveUpload: true }) => {
  const travellers = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const travelerNamesList = Array.isArray(application?.travelerNames) ? application.travelerNames : [];
  const travellerCount = getEffectiveTravellerCount(application);
  const requiredDocuments = resolveVisibleRequiredDocuments(
    Array.isArray(application?.requiredDocuments) && application.requiredDocuments.length
      ? application.requiredDocuments
      : Array.isArray(settings?.customRequiredDocs) && settings.customRequiredDocs.length
        ? settings.customRequiredDocs
        : ["passport"],
    settings
  );
  const rootDocuments = Array.isArray(application?.documents) ? application.documents.filter(Boolean) : [];
  const rootGdrive = String(application?.gdriveLink || "").trim();
  const singleTravellerRootDrive = travellerCount === 1 && Boolean(rootGdrive);

  const { enableFileUpload: fileOn, enableGDriveUpload: gdOn } = settings;

  const missingByTraveler = Array.from({ length: travellerCount }, (_, index) => {
    const travelerNo = index + 1;
    const uploaded = travellers.find((entry) => Number(entry?.travelerNo) === travelerNo);
    const snap = application?.travelerSelections?.[index]?.travelerSnapshot;
    const snapName = snap ? `${snap.firstName || ""} ${snap.lastName || ""}`.trim() : "";
    const travObj = application?.travelers?.[index];
    const travObjName = travObj ? `${travObj.firstName || ""} ${travObj.lastName || ""}`.trim() : "";
    const travelerName =
      String(uploaded?.travelerName || "").trim() ||
      String(travelerNamesList[index] || "").trim() ||
      snapName ||
      travObjName ||
      `Traveler ${travelerNo}`;

    const hasTravelerGdrive = Boolean(String(uploaded?.gdriveLink || "").trim());
    const hasLegacyRootGdrive = singleTravellerRootDrive && travelerNo === 1;
    const hasDriveLink = hasTravelerGdrive || hasLegacyRootGdrive;

    const docsRaw = uploaded?.documents || {};
    const rootDocKeys = rootDocuments
      .filter((path) => Number(getTravelerNoFromDocumentPath(path)) === travelerNo)
      .map(getDocumentKeyFromPath)
      .filter(Boolean);
    // Handle both Map (via .get()) and plain object (direct access)
    const getDoc = (key) => {
      if (typeof docsRaw.get === "function") return docsRaw.get(key);
      return docsRaw[key];
    };

    const missingKeys = requiredDocuments.filter((key) => !getDoc(key) && !rootDocKeys.includes(key));
    const hasAllFiles = missingKeys.length === 0;

    return {
      travelerNo,
      travelerName,
      missingKeys,
      missingLabels: missingKeys.map((key) => DOCUMENT_LABELS[key] || key),
      complete: hasAllFiles,
    };
  });

  const allDocsUploaded = missingByTraveler.every((item) => item.complete);
  const anyDriveLink = Boolean(rootGdrive) || travellers.some((entry) => Boolean(String(entry?.gdriveLink || "").trim()));

  return {
    travellerCount,
    requiredDocuments,
    uploadedTravelerCount: missingByTraveler.filter((item) => item.complete).length,
    totalMissingDocuments: missingByTraveler.reduce((sum, item) => sum + item.missingKeys.length, 0),
    missingByTraveler,
    allDocumentsUploaded: allDocsUploaded,
    gdriveEnabled: settings?.enableGDriveUpload !== false,
    hasDriveLink: settings?.enableGDriveUpload !== false && anyDriveLink,
  };
};

export const areAllTravelersApproved = (application) => {
  if (!application || typeof application !== "object") return false;
  const travellers = Array.isArray(application.travellerDocuments)
    ? application.travellerDocuments
    : [];
  if (travellers.length === 0) return false;
  const totalTravellers = getEffectiveTravellerCount(application);
  return Array.from({ length: totalTravellers }, (_, idx) => idx + 1).every((tNo) => {
    const td = travellers.find((t) => Number(t?.travelerNo) === tNo);
    return String(td?.status || "").toLowerCase() === "approved" || Boolean(td?.visaFilePath);
  });
};

export const resolveApplicationStatus = (application, progress) => {
  if (!application || typeof application !== "object") return "pending";

  if (application.status === "rejected" || application.status === "cancelled") {
    return application.status;
  }

  if (application.status === "approved" || areAllTravelersApproved(application)) {
    return "approved";
  }

  if (application.status === "under_review" || application.status === "review") {
    return "review";
  }

  if (application.status === "submitted") {
    return application.status;
  }

  const normalizedPaymentStatus = String(
    application.paymentStatus ||
    application.payment?.status ||
    application.razorpayPaymentStatus ||
    ""
  ).trim().toLowerCase();
  const isPaymentCompleted =
    application.isPaid === true ||
    ["paid", "completed", "success", "captured"].includes(normalizedPaymentStatus);

  if (isPaymentCompleted) {
    return progress?.allDocumentsUploaded ? "review" : "pending";
  }

  return "pending";
};

export const getFurtherInfoEntries = (application) => {
  if (!application || typeof application !== "object") return [];

  const rawHistory = Array.isArray(application.applicantNotesHistory)
    ? application.applicantNotesHistory
        .map((entry) => ({
          text: String(entry?.text || "").trim(),
          createdAt: entry?.createdAt || null,
        }))
        .filter((entry) => entry.text)
    : [];

  const chronological =
    rawHistory.length > 0
      ? rawHistory
      : String(application.applicantNotes || "")
          .trim()
          .split(/\n{2,}/)
          .map((chunk) => chunk.trim())
          .filter(Boolean)
          .map((chunk, idx, arr) => ({
            text: chunk,
            createdAt:
              idx === arr.length - 1
                ? application.updatedAt || application.createdAt || null
                : application.createdAt || null,
          }));

  if (chronological.length === 0) return [];

  const total = chronological.length;
  return chronological
    .map((entry, idx) => ({
      ...entry,
      version: idx + 1,
      isLatest: idx === total - 1,
    }))
    .reverse();
};
