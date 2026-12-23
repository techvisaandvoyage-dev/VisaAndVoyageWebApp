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

const hasStoredDocument = (docs, key) => {
  if (!docs || !key) return false;
  if (docs instanceof Map) return Boolean(docs.get(key));
  if (typeof docs.get === "function") return Boolean(docs.get(key));
  if (typeof docs === "object") return Boolean(docs[key]);
  return false;
};

const getStoredDocumentValue = (docs, key) => {
  if (!docs || !key) return "";
  if (docs instanceof Map) return String(docs.get(key) || "").trim();
  if (typeof docs.get === "function") return String(docs.get(key) || "").trim();
  if (typeof docs === "object") return String(docs[key] || "").trim();
  return "";
};

const resolveVisibleRequiredDocuments = (rawRequiredDocuments = [], settings = {}) => {
  const incoming = Array.isArray(rawRequiredDocuments) && rawRequiredDocuments.length
    ? rawRequiredDocuments
    : ["passport"];
  const normalized = incoming.map((item) => {
    let keyStr = "";
    if (typeof item === "string") keyStr = item.trim();
    else if (typeof item === "object" && item !== null) {
      keyStr = String(item.key || item.name || item.id || "").trim();
    } else {
      keyStr = String(item || "").trim();
    }
    if (keyStr.toLowerCase() === "front page of passport" || keyStr.toLowerCase() === "passport") {
      return "passport";
    }
    return keyStr;
  }).filter(Boolean);
  const unique = Array.from(new Set(normalized));
  const optionalKeys = unique.filter((key) => key !== "passport");
  if (settings.enableFileUpload === false) return ["passport"];
  return ["passport", ...optionalKeys];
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

export const getApplicationProgress = (application, settings = { enableFileUpload: true, enableGDriveUpload: true }) => {
  const travellerCount = Math.max(1, Number(application?.travellerCount || 1));
  const requiredDocuments = resolveVisibleRequiredDocuments(
    Array.isArray(application?.requiredDocuments) && application.requiredDocuments.length
      ? application.requiredDocuments
      : Array.isArray(settings?.customRequiredDocs) && settings.customRequiredDocs.length
        ? settings.customRequiredDocs
        : ["passport"],
    settings
  );
  const travellers = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const rootDocuments = Array.isArray(application?.documents) ? application.documents.filter(Boolean) : [];
  const rootGdrive = String(application?.gdriveLink || "").trim();
  const sharedRootDrive = Boolean(rootGdrive);

  const { enableFileUpload: fileOn, enableGDriveUpload: gdOn } = settings;

  const missingByTraveler = Array.from({ length: travellerCount }, (_, index) => {
    const travelerNo = index + 1;
    const uploaded = travellers.find((entry) => Number(entry?.travelerNo) === travelerNo);
    const travelerName =
      uploaded?.travelerName ||
      application?.travelerNames?.[index] ||
      `Traveler ${travelerNo}`;

    const hasTravelerGdrive = Boolean(String(uploaded?.gdriveLink || "").trim());
    const hasDriveLink = sharedRootDrive || hasTravelerGdrive;

    const docs = uploaded?.documents || {};
    const rootDocKeys = rootDocuments
      .filter((path) => Number(getTravelerNoFromDocumentPath(path)) === travelerNo)
      .map(getDocumentKeyFromPath)
      .filter(Boolean);
    const missingKeys = requiredDocuments.filter((key) => !hasStoredDocument(docs, key) && !rootDocKeys.includes(key));
    const hasAllFiles = missingKeys.length === 0;

    return {
      travelerNo,
      travelerName,
      missingKeys,
      missingLabels: missingKeys.map((key) => DOCUMENT_LABELS[key] || key),
      complete: hasAllFiles,
    };
  });

  return {
    travellerCount,
    requiredDocuments,
    uploadedTravelerCount: missingByTraveler.filter((item) => item.complete).length,
    totalMissingDocuments: missingByTraveler.reduce((sum, item) => sum + item.missingKeys.length, 0),
    missingByTraveler,
    allDocumentsUploaded: missingByTraveler.every((item) => item.complete),
  };
};

export const getDerivedApplicationProgress = (
  application,
  requiredDocumentKeys = [],
  settings = { enableFileUpload: true, enableGDriveUpload: true },
  uploadedDocSuccesses = {}
) => {
  if (!application || typeof application !== "object") {
    return {
      allDocumentsUploaded: false,
      allPassportsUploaded: false,
      totalMissingDocuments: 0,
      hasDriveLink: false,
    };
  }

  const travellerCount = Math.max(1, Number(application?.travellerCount || 1));
  const travellers = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const rootDocuments = Array.isArray(application?.documents) ? application.documents.filter(Boolean) : [];
  const requiredDocuments = resolveVisibleRequiredDocuments(
    Array.isArray(requiredDocumentKeys) && requiredDocumentKeys.length
      ? requiredDocumentKeys
      : Array.isArray(application?.requiredDocuments) && application.requiredDocuments.length
        ? application.requiredDocuments
        : ["passport"],
    settings
  );
  const rootGdrive = String(application?.gdriveLink || "").trim();
  const hasDriveLink = Boolean(
    settings?.enableGDriveUpload &&
      (rootGdrive.length > 0 ||
        travellers.some((entry) => typeof entry?.gdriveLink === "string" && entry.gdriveLink.trim().length > 0))
  );

  let totalMissingDocuments = 0;
  let allPassportsUploaded = true;
  for (let travelerNo = 1; travelerNo <= travellerCount; travelerNo += 1) {
    const uploadedTraveler = travellers.find((entry) => Number(entry?.travelerNo) === travelerNo);
    const savedDocuments = uploadedTraveler?.documents;
    const rootDocKeys = rootDocuments
      .filter((path) => Number(getTravelerNoFromDocumentPath(path)) === travelerNo)
      .map(getDocumentKeyFromPath)
      .filter(Boolean);
    const passportSavedValue = getStoredDocumentValue(savedDocuments, "passport");
    const passportLocalSuccess = uploadedDocSuccesses[`${travelerNo}-passport`];
    const hasPassport = Boolean(passportSavedValue || passportLocalSuccess || rootDocKeys.includes("passport"));
    if (!hasPassport) allPassportsUploaded = false;
    const missingCount = requiredDocuments.filter((key) => {
      const savedValue = getStoredDocumentValue(savedDocuments, key);
      const localSuccess = uploadedDocSuccesses[`${travelerNo}-${key}`];
      return !savedValue && !localSuccess && !rootDocKeys.includes(key);
    }).length;
    totalMissingDocuments += missingCount;
  }

  const allFilesUploaded = totalMissingDocuments === 0;
  const isFullySubmitted = settings?.enableFileUpload ? allFilesUploaded : allFilesUploaded && (!settings?.enableGDriveUpload || hasDriveLink);

  return {
    allDocumentsUploaded: totalMissingDocuments === 0,
    allPassportsUploaded,
    totalMissingDocuments,
    hasDriveLink,
    isFullySubmitted,
  };
};

export const areAllTravelersApproved = (application) => {
  if (!application || typeof application !== "object") return false;
  const travellers = Array.isArray(application.travellerDocuments)
    ? application.travellerDocuments
    : [];
  if (travellers.length === 0) return false;
  const totalTravellers = Math.max(
    1,
    Number(application.travellerCount || 0),
    travellers.length,
    Array.isArray(application.travelerNames) ? application.travelerNames.length : 0
  );
  return Array.from({ length: totalTravellers }, (_, idx) => idx + 1).every((tNo) => {
    const td = travellers.find((t) => Number(t?.travelerNo) === tNo);
    return String(td?.status || "").toLowerCase() === "approved" || Boolean(td?.visaFilePath);
  });
};

const hasUnapprovedOrPartialTravelers = (application) => {
  if (!application || typeof application !== "object") return false;
  const travellers = Array.isArray(application.travellerDocuments)
    ? application.travellerDocuments
    : [];
  if (travellers.length === 0) return false;
  const hasExplicitNonApproved = travellers.some((td) =>
    ["pending", "review", "submitted", "rejected", "cancelled"].includes(
      String(td?.status || "").trim().toLowerCase()
    )
  );
  if (hasExplicitNonApproved) return true;
  const hasAnyApproved = travellers.some(
    (td) => String(td?.status || "").trim().toLowerCase() === "approved" || Boolean(td?.visaFilePath)
  );
  return hasAnyApproved && !areAllTravelersApproved(application);
};

export const resolveApplicationStatus = (
  application,
  derivedProgress = { allDocumentsUploaded: false, isFullySubmitted: false }
) => {
  if (!application || typeof application !== "object") return "pending";

  const isPaid =
    application.paymentStatus === "completed" ||
    application.paymentStatus === "partial_refund" ||
    application.paymentStatus === "Paid";

  if (application.status === "rejected" || application.status === "cancelled") {
    return application.status;
  }

  if (
    areAllTravelersApproved(application) ||
    (application.status === "approved" && !hasUnapprovedOrPartialTravelers(application))
  ) {
    return "approved";
  }

  if (!derivedProgress.allDocumentsUploaded) {
    return "doc_pending";
  }

  if (application.status === "review" || application.status === "under_review" || application.status === "submitted") {
    return isPaid ? "review" : "pending_payment";
  }

  if (derivedProgress.isFullySubmitted) {
    return isPaid ? "review" : "pending_payment";
  }

  return "drive_link_pending";
};
