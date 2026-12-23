const fs = require('fs');
const path = require('path');
const Application = require('../models/Application');
const Counter = require('../models/Counter');
const Country = require('../models/Country');
const User = require('../models/User');
const TravelerProfile = require('../models/TravelerProfile');
const { buildTravelerSnapshot } = require('../utils/travelerProfile');
const { loadSettingsDocument } = require('../utils/settingsDocument');
const {
  areAllTravelersApproved,
  hasUnapprovedOrPartialTravelers,
  resolveEffectiveApplicationStatus,
} = require('../utils/applicationStatus');

const canApplicantModifyTravelerDocs = (application, travelerNo = null) => {
  if (!application || typeof application !== 'object') return false;
  const appStatus = String(application.status || '').trim().toLowerCase();
  const paymentStatus = String(application.paymentStatus || '').trim().toLowerCase();
  if (appStatus === 'cancelled' || paymentStatus === 'refunded') return false;
  if (areAllTravelersApproved(application)) return false;
  if (appStatus === 'approved' && !hasUnapprovedOrPartialTravelers(application)) {
    return false;
  }
  if (Number.isFinite(Number(travelerNo)) && Number(travelerNo) >= 1) {
    const travellers = Array.isArray(application.travellerDocuments)
      ? application.travellerDocuments
      : [];
    const td = travellers.find((entry) => Number(entry?.travelerNo) === Number(travelerNo));
    if (td) {
      const tdStatus = String(td.status || '').trim().toLowerCase();
      if (
        tdStatus === 'approved' ||
        tdStatus === 'cancelled' ||
        Boolean(td.visaFilePath) ||
        Number(td.refundAmount || 0) > 0
      ) {
        return false;
      }
    }
  }
  return true;
};
const { emitCollabActivitySignal } = require('../utils/adminCollabHub');
const { signApplicationUploadUrls } = require('../utils/uploadUrlSigner');

const APPLICATION_ID_COUNTER = 'applicationId';
const APPLICATION_ID_START = 1045601;

// Fix: Improved helper to ensure it ALWAYS returns a valid number
const normalizeProcessingDays = (rawValue) => {
  if (rawValue === undefined || rawValue === null) return 0; // Default to 0 instead of undefined
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) return rawValue;

  const str = String(rawValue).trim();
  if (!str) return 0;

  // Supports values like "5", "3-5", "10-25 days"
  const matches = str.match(/\d+/g);
  
  // Agar koi number nahi milta (e.g. "Instant"), toh 0 return karega
  if (!matches || matches.length === 0) return 0;

  const result = Number(matches[matches.length - 1]);
  return isNaN(result) ? 0 : result; // Final check for NaN
};

const getNextApplicationId = async () => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      let counter = await Counter.findOne({ name: APPLICATION_ID_COUNTER });
      if (!counter) {
        try {
          counter = await Counter.create({
            name: APPLICATION_ID_COUNTER,
            value: APPLICATION_ID_START,
          });
          return String(counter.value);
        } catch (err) {
          if (err.code === 11000 && attempt === 0) {
            continue;
          }
          throw err;
        }
      }

      if (counter.value < APPLICATION_ID_START) {
        counter = await Counter.findOneAndUpdate(
          { name: APPLICATION_ID_COUNTER },
          { $set: { value: APPLICATION_ID_START } },
          { returnDocument: 'after' }
        );
        return String(counter.value);
      }

      counter = await Counter.findOneAndUpdate(
        { name: APPLICATION_ID_COUNTER },
        { $inc: { value: 1 } },
        { returnDocument: 'after' }
      );

      return String(counter.value);
    } catch (error) {
      if (error?.code === 11000 && attempt === 0) continue;
      throw error;
    }
  }

  throw new Error('Could not generate application ID');
};

const appendApplicantNotes = (existingValue, incomingValue) => {
  const existing = String(existingValue || '').trim();
  const incoming = String(incomingValue || '').trim();
  if (!incoming) return existing;
  const combined = existing ? `${existing}\n\n${incoming}` : incoming;
  return combined.slice(0, 8000);
};

const updateDriveLinkWithHistory = (target, nextValue, field = 'gdriveLink', historyField = 'gdriveLinkHistory', auditData = {}) => {
  if (!target) return;
  const incoming = String(nextValue ?? '').trim();
  const current = String(target?.[field] ?? '').trim();
  if (incoming === current) {
    target[field] = incoming;
    return;
  }

  const history = Array.isArray(target?.[historyField])
    ? target[historyField].map((entry) => ({ ...(entry?.toObject ? entry.toObject() : entry) }))
    : [];

  if (current) {
    const alreadyTracked = history.some((entry) => String(entry?.url || '').trim() === current);
    if (!alreadyTracked) {
      history.push({
        url: current,
        updatedAt: new Date(),
        modifiedBy: auditData.modifiedBy || '',
        userRole: auditData.userRole || '',
        action: auditData.action || 'Drive Link Updated',
        reason: auditData.reason || '',
      });
    }
  }

  target[field] = incoming;
  target[historyField] = history;
};

const removeTravelerDocumentFromApplication = (application, travelerEntry, docType) => {
  if (!application || !travelerEntry || !docType) return;

  const documents = travelerEntry.documents || {};
  const documentDetails = travelerEntry.documentDetails || {};
  const documentHistory = Array.isArray(travelerEntry.documentHistory)
    ? travelerEntry.documentHistory.map((entry) => ({ ...(entry?.toObject ? entry.toObject() : entry) }))
    : [];

  const previousPath =
    typeof documents.get === 'function'
      ? documents.get(docType)
      : documents[docType];
  const previousDetail =
    typeof documentDetails.get === 'function'
      ? documentDetails.get(docType)
      : documentDetails[docType];

  if (previousPath) {
    documentHistory.push({
      docType,
      url: String(previousDetail?.url || previousPath || '').trim(),
      fileName: String(previousDetail?.fileName || '').trim(),
      fileSize: Number(previousDetail?.fileSize || 0),
      mimeType: String(previousDetail?.mimeType || '').trim(),
      uploadedAt: previousDetail?.uploadedAt || new Date(),
    });
    application.documents = (Array.isArray(application.documents) ? application.documents : [])
      .filter((storedPath) => String(storedPath || '').trim() !== String(previousPath || '').trim());
  }

  const nextDocuments = {};
  if (documents) {
    const iter = typeof documents.keys === 'function' ? documents.keys() : Object.keys(documents);
    for (const k of iter) {
      const val = typeof documents.get === 'function' ? documents.get(k) : documents[k];
      if (val !== undefined) nextDocuments[k] = val;
    }
  }

  const nextDocumentDetails = {};
  if (documentDetails) {
    const iter = typeof documentDetails.keys === 'function' ? documentDetails.keys() : Object.keys(documentDetails);
    for (const k of iter) {
      const val = typeof documentDetails.get === 'function' ? documentDetails.get(k) : documentDetails[k];
      if (val !== undefined) nextDocumentDetails[k] = val;
    }
  }

  delete nextDocuments[docType];
  delete nextDocumentDetails[docType];

  travelerEntry.documents = nextDocuments;
  travelerEntry.documentDetails = nextDocumentDetails;
  travelerEntry.documentHistory = documentHistory.filter((entry) => String(entry?.url || '').trim());
  travelerEntry.uploadedAt = new Date();
};

const resolveCheckoutPricing = async (countryId, travelerCount = 1) => {
  const country = await Country.findOne({ slug: String(countryId) }).select(
    'requiredDocuments useGlobalRequiredDocuments basePrice useGlobalBasePrice governmentFee useGlobalGovernmentFee useGlobalGst gstEnabled gstRate'
  );
  const settings = await loadSettingsDocument();
  
  const useGlobalRequiredDocuments = country?.useGlobalRequiredDocuments !== false;
  const globalRequiredDocuments = Array.isArray(settings?.globalRequiredDocuments)
    ? settings.globalRequiredDocuments.map((k) => {
        if (!k) return '';
        if (typeof k === 'object') {
          return String(k.key || k.id || '').trim();
        }
        return String(k).trim();
      }).filter(Boolean)
    : [];
    
  const requiredDocuments = useGlobalRequiredDocuments
    ? (globalRequiredDocuments.length ? globalRequiredDocuments : ['passport'])
    : (Array.isArray(country?.requiredDocuments) && country.requiredDocuments.length
        ? country.requiredDocuments.map((k) => {
            if (!k) return '';
            if (typeof k === 'object') {
              return String(k.key || k.id || '').trim();
            }
            return String(k).trim();
          }).filter(Boolean)
        : ['passport']);

  const globalBasePrice = Number(settings?.globalBasePrice);
  const countryBasePrice = Number(country?.basePrice);
  const baseFee =
    country?.useGlobalBasePrice === true &&
    Number.isFinite(globalBasePrice) &&
    globalBasePrice >= 0
      ? globalBasePrice
      : Number.isFinite(countryBasePrice) && countryBasePrice >= 0
        ? countryBasePrice
        : 0;

  const useGlobalGst = country?.useGlobalGst !== false;
  const gstEnabled = useGlobalGst ? settings?.gstEnabled !== false : country?.gstEnabled !== false;
  const globalGstRate = Number(settings?.gstRate);
  const countryGstRate = Number(country?.gstRate);
  const gstRate = useGlobalGst
    ? Number.isFinite(globalGstRate) && globalGstRate >= 0
      ? globalGstRate
      : 18
    : Number.isFinite(countryGstRate) && countryGstRate >= 0
      ? countryGstRate
      : Number.isFinite(globalGstRate) && globalGstRate >= 0
        ? globalGstRate
        : 18;
  const count = Math.max(1, Number(travelerCount) || 1);
  const globalGovernmentFee = Number(settings?.globalGovernmentFee);
  const countryGovernmentFee = Number(country?.governmentFee);
  const governmentFeePerTraveler =
    country?.useGlobalGovernmentFee === true &&
    Number.isFinite(globalGovernmentFee) &&
    globalGovernmentFee >= 0
      ? globalGovernmentFee
      : Number.isFinite(countryGovernmentFee) && countryGovernmentFee >= 0
        ? countryGovernmentFee
        : 0;
  const serviceAmount = baseFee * count;
  const gstAmount = gstEnabled ? Math.round(serviceAmount * (gstRate / 100)) : 0;
  const governmentFeeTotal = governmentFeePerTraveler * count;
  const fee = serviceAmount + gstAmount;
  const totalAmount = governmentFeeTotal + fee;

  return {
    requiredDocuments,
    baseFee,
    governmentFeePerTraveler,
    governmentFeeTotal,
    serviceAmount,
    gstEnabled,
    gstRate,
    gstAmount,
    fee,
    totalAmount,
  };
};

const serializeApplicationWithPricing = async (application, options = {}) => {
  if (!application) return application;

  const source = typeof application.toObject === 'function'
    ? application.toObject({ flattenMaps: true })
    : { ...application };
  source.status = resolveEffectiveApplicationStatus(source);
  if (options.stripAdminInternal) {
    delete source.auditLog;
    delete source.adminRemark;
    delete source.adminEmailNote;
  }

  try {
    const pricing = await resolveCheckoutPricing(source.countryId, source.travellerCount || 1);
    const discountAmount = Math.max(0, Number(source.discountAmount || 0));
    const effectiveTotal =
      discountAmount > 0 && Number(source.fee) > 0
        ? Number(source.fee)
        : Math.max(0, pricing.totalAmount - discountAmount);
    return signApplicationUploadUrls({
      ...source,
      serviceFeeTotal: pricing.serviceAmount,
      gstEnabled: pricing.gstEnabled,
      gstRate: pricing.gstRate,
      gstAmount: pricing.gstAmount,
      governmentFeePerTraveler: pricing.governmentFeePerTraveler,
      governmentFeeTotal: pricing.governmentFeeTotal,
      totalAmount: effectiveTotal,
    });
  } catch {
    return signApplicationUploadUrls({
      ...source,
      totalAmount: Number(source.fee) || 0,
    });
  }
};

const travelerSnapshotHasRequiredFields = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object') return false;

  const requiredStrings = [
    'fullName',
    'gender',
    'passportNumber',
    'nationality',
    'mobileNumber',
    'email',
    'relationship',
  ];

  for (const key of requiredStrings) {
    if (!String(snapshot[key] || '').trim()) return false;
  }

  const requiredDates = ['dateOfBirth', 'passportExpiryDate'];
  for (const key of requiredDates) {
    const value = snapshot[key];
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.getTime())) return false;
  }

  return true;
};

const UNPAID_APPLICATION_STATUSES = new Set(['pending_payment', 'failed', 'cancelled']);

const isReusableUnpaidApplication = (application) =>
  Boolean(application && UNPAID_APPLICATION_STATUSES.has(String(application.paymentStatus || '').trim()));

const normalizeTravelerSelections = async (
  rawTravelers = [],
  rawTravelerNames = [],
  count = 1,
  userId,
  options = {}
) => {
  const { allowIncompleteSnapshot = false } = options;
  const list = Array.isArray(rawTravelers) ? rawTravelers : [];
  const ids = list
    .map((entry) => String(entry?.travelerProfileId || entry?.travelerId || '').trim())
    .filter(Boolean);

  const savedTravelers = ids.length
    ? await TravelerProfile.find({ _id: { $in: ids }, userId })
    : [];
  const savedTravelerMap = new Map(savedTravelers.map((entry) => [String(entry._id), entry]));

  const travelerSelections = Array.from({ length: count }, (_, index) => {
    const incoming = list[index] || {};
    const travelerNo = index + 1;
    const travelerProfileId = String(incoming.travelerProfileId || incoming.travelerId || '').trim();
    const savedTraveler = travelerProfileId ? savedTravelerMap.get(travelerProfileId) : null;
    const fallbackName = Array.isArray(rawTravelerNames) ? rawTravelerNames[index] : '';
    const snapshotCandidate = buildTravelerSnapshot(
      savedTraveler || { ...incoming, fullName: incoming.fullName || incoming.name || fallbackName || `Traveler ${travelerNo}` },
      savedTraveler ? savedTraveler._id : travelerProfileId || null
    );
    const snapshot = allowIncompleteSnapshot && !travelerSnapshotHasRequiredFields(snapshotCandidate)
      ? null
      : snapshotCandidate;

    return {
      travelerNo,
      travelerProfileId: savedTraveler ? savedTraveler._id : travelerProfileId || null,
      travelerSnapshot: snapshot,
    };
  });

  const travelerNames = travelerSelections.map(
    (entry, index) => String(entry?.travelerSnapshot?.fullName || rawTravelerNames?.[index] || `Traveler ${index + 1}`).trim()
  );

  return { travelerSelections, travelerNames };
};

/**
 * @route   POST /api/users/application
 * @desc    Submit a new visa application with documents
 * @access  Private (User)
 */
/**
 * @route   POST /api/users/application/checkout-draft
 * @desc    Create a minimal application after "pay first" flow; user completes details in dashboard
 * @access  Private
 */
const createCheckoutDraft = async (req, res) => {
  try {
    const {
      applicationDraftId,
      countryId,
      countryName,
      flagEmoji,
      visaType,
      travelDateFrom,
      travelDateTo,
      travellerCount: rawCount,
      processingDays: rawProcessing,
      travelerNames: rawTravelerNames,
      travelers: rawTravelers,
    } = req.body;

    if (!countryId || !countryName) {
      return res.status(400).json({ success: false, message: 'Country is required' });
    }

    let user = await User.findById(req.user.id).select('name email');
    if (!user) {
      const Admin = require('../models/Admin');
      user = await Admin.findById(req.user.id).select('email');
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      user.name = 'Admin';
    }

    const count = Math.min(Math.max(1, parseInt(rawCount, 10) || 1), 20);
    const pricing = await resolveCheckoutPricing(countryId, count);
    const requiredDocuments = pricing.requiredDocuments;
    const { travelerSelections, travelerNames } = await normalizeTravelerSelections(
      rawTravelers,
      rawTravelerNames,
      count,
      req.user.id,
      { allowIncompleteSnapshot: true }
    );
    const fee = pricing.totalAmount;

    const nameParts = (user.name || 'Applicant').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Applicant';
    const lastName = nameParts.slice(1).join(' ') || '-';

    let existingDraft = null;
    const normalizedDraftId = String(applicationDraftId || '').trim();
    if (normalizedDraftId) {
      existingDraft = await Application.findOne({
        _id: normalizedDraftId,
        user: req.user.id,
      });
      if (!isReusableUnpaidApplication(existingDraft)) {
        existingDraft = null;
      }
    }

    if (!existingDraft) {
      existingDraft = await Application.findOne({
        user: req.user.id,
        countryId: String(countryId),
        paymentStatus: { $in: Array.from(UNPAID_APPLICATION_STATUSES) },
      }).sort({ createdAt: -1 });
    }

    let travelDate = new Date();
    if (travelDateFrom) {
      travelDate = new Date(`${String(travelDateFrom).slice(0, 10)}T12:00:00.000Z`);
      if (Number.isNaN(travelDate.getTime())) travelDate = new Date();
    }
    let returnDate = null;
    if (travelDateTo) {
      returnDate = new Date(`${String(travelDateTo).slice(0, 10)}T12:00:00.000Z`);
      if (Number.isNaN(returnDate.getTime())) returnDate = null;
    }

    if (existingDraft) {
      const now = new Date();
      existingDraft.firstName = firstName;
      existingDraft.lastName = lastName;
      existingDraft.email = user.email;
      existingDraft.travelDate = travelDate;
      existingDraft.returnDate = returnDate;
      existingDraft.countryName = String(countryName);
      existingDraft.flagEmoji = flagEmoji || existingDraft.flagEmoji;
      existingDraft.visaType = visaType ? String(visaType) : existingDraft.visaType;
      existingDraft.fee = fee;
      existingDraft.processingDays = normalizeProcessingDays(rawProcessing);
      existingDraft.travellerCount = count;
      existingDraft.travelerNames = travelerNames;
      existingDraft.travelerSelections = travelerSelections;
      if (Array.isArray(existingDraft.travellerDocuments)) {
        existingDraft.travellerDocuments = existingDraft.travellerDocuments
          .filter((t) => Number(t?.travelerNo) >= 1 && Number(t?.travelerNo) <= count)
          .sort((a, b) => Number(a.travelerNo) - Number(b.travelerNo));
      }
      existingDraft.requiredDocuments = requiredDocuments;
      existingDraft.detailsPending = true;
      existingDraft.appliedAt = now;
      await existingDraft.save();
      await Application.collection.updateOne(
        { _id: existingDraft._id },
        { $set: { createdAt: now, appliedAt: now } }
      );
      existingDraft.createdAt = now;
      return res.status(200).json({ success: true, application: existingDraft });
    }

    const createdNow = new Date();
    const application = await Application.create({
      user: req.user.id,
      applicationId: await getNextApplicationId(),
      firstName,
      lastName,
      email: user.email,
      passportNo: 'PENDING_UPLOAD',
      nationality: 'Pending',
      dob: new Date('1990-01-01'),
      travelDate,
      returnDate,
      countryId: String(countryId),
      countryName: String(countryName),
      flagEmoji: flagEmoji || '🛂',
      visaType: visaType ? String(visaType) : 'Tourist',
      fee,
      processingDays: normalizeProcessingDays(rawProcessing),
      paymentStatus: 'pending_payment',
      transactionId: 'pending',
      status: 'pending',
      documents: [],
      requiredDocuments,
      travellerCount: count,
      travelerNames,
      travelerSelections,
      detailsPending: true,
      appliedAt: createdNow,
      notes: 'Service fee checkout — complete passport and documents in your dashboard.',
    });
    emitCollabActivitySignal({
      kind: 'new_application',
      targetId: String(application.applicationId || application._id),
      summary: `New application #${application.applicationId} (${countryName})`,
      requiredPermissions: ['applications.view', 'applications.manage'],
      invalidateNamespaces: ['adminApps', 'adminAnalytics'],
    });

    res.status(201).json({ success: true, application });
  } catch (error) {
    console.error('createCheckoutDraft:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

/**
 * @route   PUT /api/users/applications/:id
 * @desc    Update own application (personal / travel fields); clears detailsPending when passport provided
 * @access  Private
 */
const updateUserApplication = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id, user: req.user.id }
      : { applicationId: String(req.params.id).trim(), user: req.user.id };
    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const canEditBasic = application.status === 'pending' || application.detailsPending === true;
    const canSaveApplicantNotes =
      application.status === 'pending' ||
      application.status === 'review' ||
      application.status === 'rejected' ||
      application.detailsPending === true;
    const requestedTravelerNo = req.body?.travelerUpdate?.travelerNo;
    const canUpdateUploadLinks =
      canApplicantModifyTravelerDocs(application, requestedTravelerNo) ||
      application.detailsPending === true;

    const updates = {};

    if (Object.prototype.hasOwnProperty.call(req.body, 'applicantNotes')) {
      if (!canSaveApplicantNotes) {
        return res.status(403).json({ success: false, message: 'Further information cannot be updated for this application.' });
      }
      const incomingNote = String(req.body.applicantNotes || '').trim();
      updates.applicantNotes = appendApplicantNotes(application.applicantNotes, incomingNote);
      if (incomingNote) {
        const existingHistory = Array.isArray(application.applicantNotesHistory) && application.applicantNotesHistory.length > 0
          ? application.applicantNotesHistory.map((entry) => ({
              text: String(entry?.text || '').trim(),
              createdAt: entry?.createdAt || new Date(),
            })).filter((entry) => entry.text)
          : String(application.applicantNotes || '')
              .trim()
              .split(/\n{2,}/)
              .map((chunk) => chunk.trim())
              .filter(Boolean)
              .map((chunk) => ({
                text: chunk,
                createdAt: application.updatedAt || application.createdAt || new Date(),
              }));
        existingHistory.push({
          text: incomingNote.slice(0, 8000),
          createdAt: new Date(),
        });
        updates.applicantNotesHistory = existingHistory;
      }
    }

    const {
      firstName,
      lastName,
      email,
      passportNo,
      nationality,
      dob,
      travelDate,
      returnDate,
      gdriveLink,
      gdriveFurtherInfoLink,
    } = req.body;
    if (canEditBasic) {
      if (firstName !== undefined) updates.firstName = String(firstName).trim() || application.firstName;
      if (lastName !== undefined) updates.lastName = String(lastName).trim() || application.lastName;
      if (email !== undefined) updates.email = String(email).trim() || application.email;
      if (passportNo !== undefined) {
        const p = String(passportNo).trim();
        updates.passportNo = p || application.passportNo;
        if (p && p !== 'PENDING_UPLOAD') updates.detailsPending = false;
      }
      if (nationality !== undefined) updates.nationality = String(nationality).trim() || application.nationality;
      if (dob !== undefined && dob) {
        const d = new Date(dob);
        if (!Number.isNaN(d.getTime())) updates.dob = d;
      }
      if (travelDate !== undefined && travelDate) {
        const d = new Date(travelDate);
        if (!Number.isNaN(d.getTime())) updates.travelDate = d;
      }
      if (returnDate !== undefined) {
        if (!returnDate) updates.returnDate = null;
        else {
          const d = new Date(returnDate);
          if (!Number.isNaN(d.getTime())) updates.returnDate = d;
        }
      }
    }
    
    if (gdriveLink !== undefined) {
      if (!canUpdateUploadLinks) {
        return res.status(403).json({ success: false, message: 'Google Drive link cannot be updated for this application.' });
      }
      updates.gdriveLink = String(gdriveLink).trim();
      const currentHistory = Array.isArray(application.gdriveLinkHistory)
        ? application.gdriveLinkHistory.map((entry) => ({ ...(entry?.toObject ? entry.toObject() : entry) }))
        : [];
      const currentLink = String(application.gdriveLink || '').trim();
      const nextLink = String(gdriveLink || '').trim();
      if (currentLink && currentLink !== nextLink && !currentHistory.some((entry) => String(entry?.url || '').trim() === currentLink)) {
        currentHistory.push({ url: currentLink, updatedAt: new Date() });
      }
      updates.gdriveLinkHistory = currentHistory;
    }
    if (gdriveFurtherInfoLink !== undefined) {
      if (!canUpdateUploadLinks) {
        return res.status(403).json({ success: false, message: 'Further information link cannot be updated for this application.' });
      }
      updates.gdriveFurtherInfoLink = String(gdriveFurtherInfoLink).trim();
    }

    const { travelerUpdate } = req.body;
    if (travelerUpdate) {
      if (!canUpdateUploadLinks) {
        return res.status(403).json({ success: false, message: 'Traveler upload details cannot be updated for this application.' });
      }
      const {
        travelerNo,
        travelerName,
        gdriveLink: travelerGdriveLink,
        gdriveFurtherInfoLink: travelerGdriveFurtherInfoLink,
        otherDocuments: travelerOtherDocuments,
        documents: travelerDocuments,
        removeDocumentTypes,
      } = travelerUpdate;
      if (Number.isFinite(Number(travelerNo))) {
        const travellers = Array.isArray(application.travellerDocuments) ? [...application.travellerDocuments] : [];
        const existingIdx = travellers.findIndex((t) => Number(t.travelerNo) === Number(travelerNo));
        
        if (existingIdx >= 0) {
          if (travelerName !== undefined) travellers[existingIdx].travelerName = travelerName;
          if (travelerGdriveLink !== undefined) {
            updateDriveLinkWithHistory(travellers[existingIdx], travelerGdriveLink, 'gdriveLink', 'gdriveLinkHistory');
          }
          if (travelerGdriveFurtherInfoLink !== undefined) {
            travellers[existingIdx].gdriveFurtherInfoLink = String(travelerGdriveFurtherInfoLink || '').trim();
          }
          if (travelerOtherDocuments !== undefined) {
            travellers[existingIdx].otherDocuments = travelerOtherDocuments;
          }
          if (travelerDocuments !== undefined) {
            travellers[existingIdx].documents = travelerDocuments;
          }
          if (Array.isArray(removeDocumentTypes) && removeDocumentTypes.length) {
            removeDocumentTypes
              .map((entry) => String(entry || '').trim())
              .filter(Boolean)
              .forEach((docType) => removeTravelerDocumentFromApplication(application, travellers[existingIdx], docType));
          }
        } else {
          travellers.push({
            travelerNo: Number(travelerNo),
            travelerName: travelerName || '',
            gdriveLink: travelerGdriveLink || '',
            gdriveLinkHistory: [],
            gdriveFurtherInfoLink: String(travelerGdriveFurtherInfoLink || '').trim(),
            otherDocuments: travelerOtherDocuments || [],
            documents: travelerDocuments || {},
          });
        }
        updates.travellerDocuments = travellers.map(t => t.toObject ? t.toObject() : t).sort((a, b) => a.travelerNo - b.travelerNo);
        updates.documents = Array.isArray(application.documents) ? application.documents : [];
      }
    }

    const { addTraveler } = req.body;
    const isPaymentLocked = ['completed', 'paid', 'refunded', 'partial_refund', 'refund_pending'].includes(
      String(application.paymentStatus || '').toLowerCase()
    );
    const isAppLocked = ['approved', 'rejected', 'cancelled'].includes(
      String(application.status || '').toLowerCase()
    );
    if (addTraveler) {
      if (isPaymentLocked || isAppLocked) {
        return res.status(403).json({ success: false, message: 'Cannot add travelers after payment or decision.' });
      }
      if (!canUpdateUploadLinks) {
        return res.status(403).json({ success: false, message: 'Travelers cannot be added to this application.' });
      }
      const currentCount = Math.max(1, Number(application.travellerCount || 1));
      if (currentCount >= 20) {
        return res.status(400).json({ success: false, message: 'Maximum 20 travelers allowed per application.' });
      }
      const nextCount = currentCount + 1;
      const existingTravellers = Array.isArray(application.travellerDocuments)
        ? application.travellerDocuments.map((t) => (t.toObject ? t.toObject() : { ...t }))
        : [];
      const newName = String(addTraveler.travelerName || '').trim() || `Traveler ${nextCount}`;
      if (!existingTravellers.some((t) => Number(t.travelerNo) === nextCount)) {
        existingTravellers.push({
          travelerNo: nextCount,
          travelerName: newName,
          gdriveLink: '',
          gdriveLinkHistory: [],
          gdriveFurtherInfoLink: '',
          otherDocuments: [],
          documents: {},
        });
      }
      const pricing = await resolveCheckoutPricing(application.countryId, nextCount);
      const nextNames = Array.isArray(application.travelerNames) ? [...application.travelerNames] : [];
      while (nextNames.length < currentCount) {
        const existingDoc = existingTravellers.find((t) => Number(t.travelerNo) === nextNames.length + 1);
        nextNames.push(existingDoc?.travelerName || `Traveler ${nextNames.length + 1}`);
      }
      nextNames[nextCount - 1] = newName;
      updates.travellerCount = nextCount;
      updates.travelerNames = nextNames.slice(0, nextCount);
      updates.travellerDocuments = existingTravellers.sort((a, b) => a.travelerNo - b.travelerNo);
      updates.governmentFeeTotal = pricing.governmentFeeTotal;
      updates.serviceFeeTotal = pricing.serviceAmount;
      updates.gstAmount = pricing.gstAmount;
      updates.fee = pricing.totalAmount;
      updates.originalFee = 0;
      updates.couponCode = '';
      updates.discountAmount = 0;
      updates.totalAmount = pricing.totalAmount;
    }

    const { removeTravelerNo } = req.body;
    if (removeTravelerNo !== undefined && removeTravelerNo !== null) {
      if (isPaymentLocked || isAppLocked) {
        return res.status(403).json({ success: false, message: 'Cannot remove travelers after payment or decision.' });
      }
      if (!canUpdateUploadLinks) {
        return res.status(403).json({ success: false, message: 'Travelers cannot be removed from this application.' });
      }
      const targetNo = Number(removeTravelerNo);
      const currentCount = Math.max(1, Number(application.travellerCount || 1));
      if (!Number.isFinite(targetNo) || targetNo < 1 || targetNo > currentCount) {
        return res.status(400).json({ success: false, message: 'Invalid traveler number.' });
      }
      if (currentCount <= 1) {
        return res.status(400).json({ success: false, message: 'At least 1 traveler is required.' });
      }
      const nextCount = currentCount - 1;
      const existingTravellers = Array.isArray(application.travellerDocuments)
        ? application.travellerDocuments.map((t) => (t.toObject ? t.toObject() : { ...t }))
        : [];
      const renumbered = [];
      for (let i = 1; i <= currentCount; i += 1) {
        if (i === targetNo) continue;
        const found = existingTravellers.find((t) => Number(t.travelerNo) === i);
        if (found) {
          renumbered.push({ ...found, travelerNo: renumbered.length + 1 });
        } else {
          renumbered.push({
            travelerNo: renumbered.length + 1,
            travelerName: `Traveler ${renumbered.length + 1}`,
            gdriveLink: '',
            gdriveLinkHistory: [],
            gdriveFurtherInfoLink: '',
            otherDocuments: [],
            documents: {},
          });
        }
      }
      const pricing = await resolveCheckoutPricing(application.countryId, nextCount);
      const nextNames = Array.isArray(application.travelerNames)
        ? application.travelerNames.filter((_, idx) => idx !== targetNo - 1)
        : renumbered.map((t) => t.travelerName || `Traveler ${t.travelerNo}`);
      const nextSelections = Array.isArray(application.travelerSelections)
        ? application.travelerSelections.filter((_, idx) => idx !== targetNo - 1)
        : undefined;
      updates.travellerCount = nextCount;
      updates.travelerNames = nextNames.slice(0, nextCount);
      if (nextSelections) {
        updates.travelerSelections = nextSelections.slice(0, nextCount);
      }
      updates.travellerDocuments = renumbered;
      updates.governmentFeeTotal = pricing.governmentFeeTotal;
      updates.serviceFeeTotal = pricing.serviceAmount;
      updates.gstAmount = pricing.gstAmount;
      updates.fee = pricing.totalAmount;
      updates.originalFee = 0;
      updates.couponCode = '';
      updates.discountAmount = 0;
      updates.totalAmount = pricing.totalAmount;
    }

    if (!canEditBasic && Object.keys(updates).length === 0) {
      return res.status(403).json({ success: false, message: 'This application cannot be edited' });
    }

    const updated = await Application.findByIdAndUpdate(application._id, updates, {
      returnDocument: 'after',
    });
    if (updated) {
      emitCollabActivitySignal({
        kind: 'application_updated',
        targetId: String(updated.applicationId || updated._id),
        summary: `Applicant updated application #${updated.applicationId || updated._id}`,
        requiredPermissions: ['applications.view', 'applications.manage', 'analytics.view'],
        invalidateNamespaces: ['adminApps', 'adminAnalytics', 'adminUsers'],
      });
    }
    res.json({
      success: true,
      application: await serializeApplicationWithPricing(updated, { stripAdminInternal: true }),
    });
  } catch (error) {
    console.error('updateUserApplication:', error);
    res.status(500).json({ success: false, message: 'Server error updating application' });
  }
};

/**
 * @route   POST /api/users/applications/:id/documents
 * @desc    Append uploaded document files to an application (same edit rules as PUT)
 * @access  Private
 */
const appendApplicationDocuments = async (req, res) => {
  try {
    const paths = req.savedDocumentPaths;
    const savedDocumentDetails = Array.isArray(req.savedDocumentDetails) ? req.savedDocumentDetails : [];
    if (!Array.isArray(paths) || paths.length === 0) {
      return res.status(400).json({ success: false, message: 'No files saved' });
    }

    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id, user: req.user.id }
      : { applicationId: String(req.params.id).trim(), user: req.user.id };
    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const parsedTravelerNo = parseInt(req.body.travelerNo, 10);
    const canUpload =
      canApplicantModifyTravelerDocs(application, Number.isFinite(parsedTravelerNo) ? parsedTravelerNo : null) ||
      application.detailsPending === true;
    if (!canUpload) {
      return res.status(403).json({ success: false, message: 'Documents cannot be uploaded for this application' });
    }

    const existing = Array.isArray(application.documents) ? application.documents : [];
    application.documents = [...existing, ...paths];

    const travelerNo = parseInt(req.body.travelerNo, 10);
    const travelerName = String(req.body.travelerName || '').trim();
    let documentsMeta = [];
    try {
      documentsMeta = JSON.parse(req.body.documentsMeta || '[]');
      if (!Array.isArray(documentsMeta)) documentsMeta = [];
    } catch (_) {
      documentsMeta = [];
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'gdriveLink')) {
      updateDriveLinkWithHistory(application, req.body.gdriveLink, 'gdriveLink', 'gdriveLinkHistory', {
        modifiedBy: req.user?.name || req.user?.id || 'Unknown',
        userRole: req.user?.role || 'client',
        action: 'Drive Link Updated'
      });
    }

    if (Number.isFinite(travelerNo) && travelerNo > 0 && documentsMeta.length > 0) {
      const docMap = {};
      const docDetailsMap = {};
      const otherDocuments = [];

      for (let i = 0; i < documentsMeta.length; i += 1) {
        const meta = documentsMeta[i] || {};
        const docType = String(meta.docType || '').trim();
        const docKind = String(meta.kind || '').trim();
        const pathForDoc = paths[i] || '';
        const detailForDoc = savedDocumentDetails[i] || null;
        if (docKind === 'other' && pathForDoc) {
          otherDocuments.push(pathForDoc);
          continue;
        }
        if (docType && pathForDoc) {
          docMap[docType] = pathForDoc;
          if (detailForDoc) {
            docDetailsMap[docType] = {
              url: pathForDoc,
              fileName: String(detailForDoc.fileName || '').trim(),
              fileSize: Number(detailForDoc.fileSize || 0),
              mimeType: String(detailForDoc.mimeType || '').trim(),
              uploadedAt: detailForDoc.uploadedAt || new Date(),
            };
          }
        }
      }

      const travellers = Array.isArray(application.travellerDocuments)
        ? [...application.travellerDocuments]
        : [];
      const gdriveLink = String(req.body.gdriveLink || '').trim();
      const gdriveFurtherInfoLink = String(req.body.gdriveFurtherInfoLink || '').trim();

      const existingIdx = travellers.findIndex((t) => Number(t.travelerNo) === travelerNo);
      
      let payload;
      if (existingIdx >= 0) {
        payload = { ...travellers[existingIdx].toObject ? travellers[existingIdx].toObject() : travellers[existingIdx] };
        payload.travelerName = travelerName || payload.travelerName;
        if (Object.prototype.hasOwnProperty.call(req.body, 'gdriveLink')) {
          updateDriveLinkWithHistory(payload, gdriveLink, 'gdriveLink', 'gdriveLinkHistory', {
            modifiedBy: req.user?.name || req.user?.id || 'Unknown',
            userRole: req.user?.role || 'client',
            action: 'Drive Link Updated'
          });
        }
        if (Object.prototype.hasOwnProperty.call(req.body, 'gdriveFurtherInfoLink')) {
          payload.gdriveFurtherInfoLink = gdriveFurtherInfoLink;
        }
        const previousDocuments = payload.documents || {};
        const previousDocumentDetails = payload.documentDetails || {};
        const previousDocumentHistory = Array.isArray(payload.documentHistory)
          ? payload.documentHistory.map((entry) => ({ ...(entry?.toObject ? entry.toObject() : entry) }))
          : [];

        Object.entries(docMap).forEach(([docType, nextPath]) => {
          const previousPath =
            typeof previousDocuments.get === 'function'
              ? previousDocuments.get(docType)
              : previousDocuments[docType];
          const previousDetail =
            typeof previousDocumentDetails.get === 'function'
              ? previousDocumentDetails.get(docType)
              : previousDocumentDetails[docType];
          if (previousPath && previousPath !== nextPath) {
            previousDocumentHistory.push({
              docType,
              url: String(previousDetail?.url || previousPath || '').trim(),
              fileName: String(previousDetail?.fileName || '').trim(),
              fileSize: Number(previousDetail?.fileSize || 0),
              mimeType: String(previousDetail?.mimeType || '').trim(),
              uploadedAt: previousDetail?.uploadedAt || new Date(),
              uploadedBy: req.user?.name || req.user?.id || 'Unknown',
              userRole: req.user?.role || 'client',
              action: 'Document Replaced'
            });
            application.documents = (Array.isArray(application.documents) ? application.documents : [])
              .filter((storedPath) => String(storedPath || '').trim() !== String(previousPath || '').trim());
          }
        });

        payload.documents = { ...(previousDocuments || {}), ...docMap };
        payload.documentDetails = { ...(previousDocumentDetails || {}), ...docDetailsMap };
        payload.documentHistory = previousDocumentHistory.filter((entry) => String(entry?.url || '').trim());
        const existingOther = Array.isArray(payload.otherDocuments)
          ? payload.otherDocuments.map((p) => String(p || '').trim()).filter(Boolean)
          : [];
        const newOther = otherDocuments.map((p) => String(p || '').trim()).filter(Boolean);
        payload.otherDocuments = [...existingOther, ...newOther];
        payload.uploadedAt = new Date();
      } else {
        payload = {
          travelerNo,
          travelerName,
          gdriveLink,
          gdriveLinkHistory: [],
          gdriveFurtherInfoLink,
          documents: docMap,
          documentDetails: docDetailsMap,
          documentHistory: [],
          otherDocuments,
          uploadedAt: new Date(),
        };
      }

      if (existingIdx >= 0) travellers[existingIdx] = payload;
      else travellers.push(payload);
      application.travellerDocuments = travellers.sort((a, b) => a.travelerNo - b.travelerNo);

      // Auto-transition status to 'review' if all required documents are uploaded
      const Settings = require('../models/Settings');
      const settings = await Settings.findOne({}) || {};
      
      const incoming = Array.isArray(application.requiredDocuments) && application.requiredDocuments.length
        ? application.requiredDocuments
        : ['passport'];
      const normalized = incoming.map((key) => String(key || "").trim()).filter(Boolean);
      const unique = Array.from(new Set(normalized));
      const optionalKeys = settings.enableFileUpload === false
        ? []
        : unique.filter((key) => key !== "passport");
      
      const requiredDocs = ["passport", ...optionalKeys];

      const travellerCount = Math.max(1, application.travellerCount || 1);
      const isPaymentCompleted = application.paymentStatus === 'completed';

      let allUploaded = true;
      for (let tNo = 1; tNo <= travellerCount; tNo += 1) {
        const tr = application.travellerDocuments.find((entry) => Number(entry?.travelerNo) === tNo);
        if (!tr) {
          allUploaded = false;
          continue;
        }
        let travelerDocsUploaded = true;
        const docs = tr.documents || {};
        for (const key of requiredDocs) {
          const val = typeof docs.get === 'function' ? docs.get(key) : docs[key];
          if (!val || typeof val !== 'string' || !val.trim()) {
            travelerDocsUploaded = false;
            allUploaded = false;
            break;
          }
        }
        
        if (travelerDocsUploaded) {
          if (
            tr.status === 'rejected' ||
            (isPaymentCompleted && (!tr.status || tr.status === 'pending' || tr.status === 'doc_pending'))
          ) {
            tr.status = isPaymentCompleted ? 'review' : 'pending';
          }
        }
      }

      application.markModified('travellerDocuments');

      console.log('--- auto-transition debug ---');
      console.log('requiredDocs:', requiredDocs);
      console.log('travellerCount:', travellerCount);
      console.log('allUploaded:', allUploaded);
      console.log('currentStatus:', application.status);

      if (isPaymentCompleted && allUploaded && application.status !== 'approved' && application.status !== 'rejected' && application.status !== 'cancelled') {
        application.status = 'review';
        console.log('Transitioned status to: review');
      }
    }

    await application.save();

    emitCollabActivitySignal({
      kind: 'application_updated',
      targetId: String(application.applicationId || application._id),
      summary: `Applicant uploaded documents for #${application.applicationId || application._id}`,
      requiredPermissions: ['applications.view', 'applications.manage', 'analytics.view'],
      invalidateNamespaces: ['adminApps', 'adminAnalytics'],
    });

    res.json({ success: true, application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }) });
  } catch (error) {
    console.error('appendApplicationDocuments:', error);
    res.status(500).json({ success: false, message: 'Server error uploading documents' });
  }
};

/**
 * @route   GET /api/users/applications/:id
 * @desc    Get one user application by id
 * @access  Private
 */
const getUserApplicationById = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id, user: req.user.id }
      : { applicationId: String(req.params.id).trim(), user: req.user.id };
    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    res.json({ success: true, application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }) });
  } catch (error) {
    console.error('getUserApplicationById:', error);
    res.status(500).json({ success: false, message: 'Server error fetching application' });
  }
};

const submitApplication = async (req, res) => {
  try {
    const {
      firstName, lastName, email, passportNo, nationality,
      dob, travelDate, returnDate, countryId, countryName,
      flagEmoji, visaType, processingDays,
      travelerNames: rawTravelerNames,
      travelers: rawTravelers,
      travellerCount: rawTravellerCount,
    } = req.body;

    // Normalizing the processing days to avoid "NaN" error
    const parsedProcessingDays = normalizeProcessingDays(processingDays);

    const count = Math.min(Math.max(1, parseInt(rawTravellerCount, 10) || 1), 20);
    const pricing = await resolveCheckoutPricing(countryId, count);
    const { travelerSelections, travelerNames } = await normalizeTravelerSelections(
      rawTravelers,
      rawTravelerNames,
      count,
      req.user.id
    );

    const application = await Application.create({
      user: req.user.id,
      applicationId: await getNextApplicationId(),
      firstName,
      lastName,
      email,
      passportNo,
      nationality,
      dob,
      travelDate,
      returnDate: returnDate || null,
      countryId,
      countryName,
      flagEmoji,
      visaType,
      fee: pricing.totalAmount,
      processingDays: parsedProcessingDays,
      transactionId: "pending",
      paymentMethod: "Razorpay",
      paymentStatus: 'pending_payment',
      status: 'pending',
      documents: req.body.documents || [],
      requiredDocuments: pricing.requiredDocuments,
      travellerCount: count,
      travelerNames,
      travelerSelections,
      appliedAt: new Date(),
    });
    emitCollabActivitySignal({
      kind: 'new_application',
      targetId: String(application.applicationId || application._id),
      summary: `New application #${application.applicationId} (${countryName})`,
      requiredPermissions: ['applications.view', 'applications.manage'],
      invalidateNamespaces: ['adminApps', 'adminAnalytics'],
    });

    res.status(201).json({ success: true, application });
  } catch (error) {
    // Detailed error logging to catch any other schema issues
    console.error("Error submitting application:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error submitting application',
      error: error.message 
    });
  }
};

/**
 * @route   GET /api/users/applications
 * @desc    Get logged in user's applications
 * @access  Private (User)
 */
const getUserApplications = async (req, res) => {
  try {
    const applications = await Application.find({ user: req.user.id }).sort({ appliedAt: -1, createdAt: -1 }).lean();
    res.json({
      success: true,
      applications: await Promise.all(
        applications.map((application) => serializeApplicationWithPricing(application, { stripAdminInternal: true }))
      ),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error fetching applications' });
  }
};

/**
 * @route   GET /api/admin/applications
 * @desc    Get all applications (Admin)
 * @access  Private (Admin)
 */
const getAllApplications = async (req, res) => {
  try {
    let applications = await Application.find()
      .populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone')
      .sort({ createdAt: -1 });
    if (applications.some((app) => app.user && !app.user.accountId)) {
      const updatedCount = await User.backfillMissingAccountIds().catch(() => 0);
      if (updatedCount > 0) {
        applications = await Application.find()
          .populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone')
          .sort({ createdAt: -1 });
      }
    }
    res.json({
      success: true,
      applications: await Promise.all(
        applications.map((application) => serializeApplicationWithPricing(application, { stripAdminInternal: true }))
      ),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error fetching applications' });
  }
};

const findApplicationByIdOrSeq = async (id, populateUser = false) => {
  const mongoose = require('mongoose');
  let query;
  if (mongoose.Types.ObjectId.isValid(id)) {
    query = { _id: id };
  } else {
    query = { applicationId: String(id).trim() };
  }
  let q = Application.findOne(query);
  if (populateUser) {
    q = q.populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');
  }
  return q;
};

/**
 * @route   GET /api/admin/applications/:id
 * @desc    Get specific application details
 * @access  Private (Admin)
 */
const getApplicationById = async (req, res) => {
  try {
    const application = await findApplicationByIdOrSeq(req.params.id, true);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    res.json({ success: true, application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error fetching application' });
  }
};

const updateApplicationByAdmin = async (req, res) => {
  try {
    const application = await findApplicationByIdOrSeq(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const updates = {};
    const { travelerUpdate } = req.body;
    if (travelerUpdate) {
      const {
        travelerNo,
        travelerName,
        gdriveLink: travelerGdriveLink,
        gdriveFurtherInfoLink,
        otherDocuments: travelerOtherDocuments,
        documents: travelerDocuments,
      } = travelerUpdate;

      if (Number.isFinite(Number(travelerNo))) {
        const travellers = Array.isArray(application.travellerDocuments)
          ? [...application.travellerDocuments]
          : [];
        const existingIdx = travellers.findIndex(
          (t) => Number(t.travelerNo) === Number(travelerNo)
        );

        if (existingIdx >= 0) {
          if (travelerName !== undefined) travellers[existingIdx].travelerName = travelerName;
          if (travelerGdriveLink !== undefined) {
            updateDriveLinkWithHistory(travellers[existingIdx], travelerGdriveLink, 'gdriveLink', 'gdriveLinkHistory');
          }
          if (gdriveFurtherInfoLink !== undefined) {
            travellers[existingIdx].gdriveFurtherInfoLink = String(travelerUpdate.gdriveFurtherInfoLink || '').trim();
          }
          if (travelerOtherDocuments !== undefined) {
            travellers[existingIdx].otherDocuments = travelerOtherDocuments;
          }
          if (travelerDocuments !== undefined) {
            travellers[existingIdx].documents = travelerDocuments;
          }
        } else {
          travellers.push({
            travelerNo: Number(travelerNo),
            travelerName: travelerName || '',
            gdriveLink: travelerGdriveLink || '',
            gdriveLinkHistory: [],
            gdriveFurtherInfoLink: String(travelerUpdate.gdriveFurtherInfoLink || '').trim(),
            otherDocuments: travelerOtherDocuments || [],
            documents: travelerDocuments || {},
          });
        }

        updates.travellerDocuments = travellers.map(t => t.toObject ? t.toObject() : t).sort((a, b) => a.travelerNo - b.travelerNo);
      }
    }

    if (req.body.adminEmailNote !== undefined) {
      updates.adminEmailNote = String(req.body.adminEmailNote || '').trim().slice(0, 4000);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'Nothing to update.' });
    }

    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { applicationId: String(req.params.id).trim() };

    const updated = await Application.findOneAndUpdate(query, updates, {
      returnDocument: 'after',
    });

    if (updated) {
      const appRef = String(updated.applicationId || updated._id);
      res.locals.auditMeta = {
        module: 'applications',
        sectionKey: 'applications',
        sectionLabel: 'Activity Center → Applications',
        action: 'application.updated',
        summary: `Updated documents or notes on Application #${appRef} (${updated.countryName || ''})`,
        targetType: 'Application',
        targetId: appRef,
        severity: 'info',
        changes: [],
      };
    }

    res.json({ success: true, application: await serializeApplicationWithPricing(updated, { stripAdminInternal: true }) });
  } catch (error) {
    console.error('updateApplicationByAdmin:', error);
    res.status(500).json({ success: false, message: 'Server error updating application' });
  }
};

/**
 * @route   POST /api/admin/applications/:id/visa-file
 * @desc    Upload approved visa file for an application
 * @access  Private (Admin)
 */
const uploadApprovedVisaFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a visa file' });
    }

    const application = await findApplicationByIdOrSeq(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const { uploadToFirebase } = require('../utils/uploadOptimizer');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const filename = `visa-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    const firebaseUrl = await uploadToFirebase(req.file.buffer, filename, req.file.mimetype, {
      allowLocalFallback: true,
    });

    application.visaFilePath = firebaseUrl;
    application.visaFileName = req.file.originalname || filename;
    application.visaFileUploadedAt = new Date();
    if (application.status !== 'approved') {
      application.status = 'approved';
    }
    await application.save();

    res.locals.auditMeta = {
      module: 'applications',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications',
      action: 'application.visa_uploaded',
      summary: `Uploaded approved visa file on Application #${application.applicationId || application._id}`,
      targetType: 'Application',
      targetId: String(application.applicationId || application._id),
      severity: 'important',
      changes: [
        { field: 'Application Visa', from: application.status || 'pending', to: 'Approved + Visa Uploaded' },
      ],
    };

    const populated = await Application.findById(application._id).populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');
    res.json({ success: true, application: await serializeApplicationWithPricing(populated, { stripAdminInternal: true }) });
  } catch (error) {
    console.error('uploadApprovedVisaFile:', error);
    res.status(500).json({ success: false, message: 'Server error uploading visa file' });
  }
};

/**
 * @route   POST /api/admin/applications/:id/travelers/:travelerNo/visa-file
 * @desc    Upload approved visa file for a specific traveler
 * @access  Private (Admin)
 */
const uploadTravelerApprovedVisaFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select a visa file to upload.' });
    }

    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { applicationId: String(req.params.id).trim() };

    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const tNum = parseInt(req.params.travelerNo, 10);
    if (!Number.isFinite(tNum) || tNum < 1) {
      return res.status(400).json({ success: false, message: 'Invalid traveler number' });
    }

    const { uploadToFirebase } = require('../utils/uploadOptimizer');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const filename = `visa-t${tNum}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    const firebaseUrl = await uploadToFirebase(req.file.buffer, filename, req.file.mimetype, {
      allowLocalFallback: true,
    });

    let travelerDoc = application.travellerDocuments.find((t) => t.travelerNo === tNum);
    if (!travelerDoc) {
      const fallbackName =
        (Array.isArray(application.travelerNames) && application.travelerNames[tNum - 1]) ||
        `Traveler ${tNum}`;
      application.travellerDocuments.push({
        travelerNo: tNum,
        travelerName: fallbackName,
        status: 'approved',
        documents: {},
      });
      travelerDoc = application.travellerDocuments.find((t) => t.travelerNo === tNum);
    }

    const previousStatus = travelerDoc.status || 'pending';
    travelerDoc.visaFilePath = firebaseUrl;
    travelerDoc.visaFileName = req.file.originalname || filename;
    travelerDoc.visaFileUploadedAt = new Date();
    travelerDoc.status = 'approved';

    application.auditLog.push({
      action: 'TRAVELER_VISA_UPLOAD',
      adminName: req.adminAccess?.name || req.user?.name || req.adminAccess?.email || req.user?.email || 'Admin',
      previousStatus,
      newStatus: 'approved',
      fieldName: `Traveler ${tNum} Visa File`,
    });

    application.markModified('travellerDocuments');
    if (
      areAllTravelersApproved(application) &&
      application.status !== 'approved' &&
      application.status !== 'rejected' &&
      application.status !== 'cancelled'
    ) {
      application.status = 'approved';
    } else if (
      application.status === 'approved' &&
      !areAllTravelersApproved(application)
    ) {
      const hasReviewOrSubmittedOrApproved = application.travellerDocuments.some((td) => {
        const st = String(td?.status || '').trim().toLowerCase();
        return st === 'review' || st === 'submitted' || st === 'approved' || Boolean(td?.visaFilePath);
      });
      application.status = hasReviewOrSubmittedOrApproved ? 'review' : 'pending';
    }

    await application.save();

    res.locals.auditMeta = {
      module: 'applications',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications',
      action: 'application.visa_uploaded',
      summary: `Uploaded visa for Traveler #${tNum} (${travelerDoc.travelerName || `Traveler ${tNum}`}) on Application #${application.applicationId || application._id}`,
      targetType: 'Application',
      targetId: String(application.applicationId || application._id),
      severity: 'important',
      changes: [
        { field: `Traveler #${tNum} Visa`, from: previousStatus, to: 'Approved + Visa Uploaded' },
      ],
    };

    const populated = await Application.findById(application._id).populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');
    res.json({ success: true, application: await serializeApplicationWithPricing(populated) });
  } catch (error) {
    console.error('uploadTravelerApprovedVisaFile:', error);
    res.status(500).json({ success: false, message: 'Server error uploading traveler visa file' });
  }
};

/**
 * @route   POST /api/admin/applications/:id/send-visa-mail
 * @desc    Send Visa Result boarding-pass email with per-traveler statuses & visa PDF attachments
 * @access  Private (Admin)
 */
const sendTravelerVisaResultEmail = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const axios = require('axios');
    const sendEmail = require('../utils/sendEmail');
    const { buildVisaResultEmail, formatProfessionalVisaFilename } = require('../utils/visaResultEmail');
    const { getBrandLogoEmailAttachment } = require('../utils/siteLogoResolver');

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { applicationId: String(req.params.id).trim() };

    const application = await Application.findOne(query).populate('user', 'name email phone age gender');
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const recipientEmail = String(application.user?.email || application.email || '').trim();
    if (!recipientEmail) {
      return res.status(400).json({ success: false, message: 'Applicant email is missing on this application.' });
    }

    const clientOrigin = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://visavo.in';
    const apiOrigin =
      process.env.PUBLIC_API_URL ||
      process.env.BACKEND_URL ||
      `${req.protocol}://${req.get('host')}`;

    const attachments = [];
    const { attachment: logoAttachment, logoSrc } = await getBrandLogoEmailAttachment();
    if (logoAttachment) attachments.push(logoAttachment);

    const incomingCustomNote =
      req.body?.customNote !== undefined
        ? String(req.body.customNote || '').trim().slice(0, 4000)
        : undefined;
    if (incomingCustomNote !== undefined) {
      application.adminEmailNote = incomingCustomNote;
    }

    const Settings = require('../models/Settings');
    const siteSettings = await Settings.findOne({ singleton: 'global' }).lean().catch(() => null);
    const serializedApp = await serializeApplicationWithPricing(application, { stripAdminInternal: true }).catch(() => application);
    const { subject, html, text, travelers } = buildVisaResultEmail({
      application: serializedApp,
      clientOrigin,
      apiOrigin,
      logoSrc,
      customNote: incomingCustomNote !== undefined ? incomingCustomNote : application.adminEmailNote || '',
      uploadSettings: {
        enableFileUpload: siteSettings?.enableFileUpload !== false,
        enableGDriveUpload: siteSettings?.enableGDriveUpload !== false,
      },
    });

    for (const t of travelers) {
      if (!t.visaFilePath) continue;
      const safeName = formatProfessionalVisaFilename(
        t.name || `Traveler-${t.tNo}`,
        application.countryName,
        t.visaFileName || t.visaFilePath
      );

      if (/^https?:\/\//i.test(t.visaFilePath)) {
        try {
          const fileRes = await axios.get(t.visaFilePath, { responseType: 'arraybuffer', timeout: 10000 });
          attachments.push({ filename: safeName, content: Buffer.from(fileRes.data) });
        } catch (fetchErr) {
          console.warn(`Could not attach remote visa file for traveler ${t.tNo}:`, fetchErr.message);
        }
      } else {
        const cleanLocalRel = String(t.visaFilePath || '').split('?')[0].split('#')[0].replace(/^\/+/, '');
        const localAbs = path.join(__dirname, '..', cleanLocalRel);
        if (cleanLocalRel && fs.existsSync(localAbs)) {
          attachments.push({ filename: safeName, path: localAbs });
        }
      }
    }

    const sent = await sendEmail({
      email: recipientEmail,
      subject,
      message: text,
      html,
      fromName: 'Visa & Voyage',
      attachments,
    });

    if (!sent) {
      return res.status(500).json({
        success: false,
        message: 'Email could not be sent. Please check SMTP / Email settings in Admin.',
      });
    }

    application.auditLog.push({
      action: 'VISA_RESULT_EMAIL_SENT',
      adminName: req.adminAccess?.name || req.user?.name || req.adminAccess?.email || req.user?.email || 'Admin',
      previousStatus: application.status || 'pending',
      newStatus: application.status || 'pending',
      fieldName: `Visa Result Email (${recipientEmail})`,
    });
    await application.save();

    const appRef = String(application.applicationId || application._id);
    res.locals.auditMeta = {
      module: 'applications',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications',
      action: 'application.email_sent',
      summary: `Sent visa decision email for Application #${appRef}${application.countryName ? ` (${application.countryName})` : ''}`,
      targetType: 'Application',
      targetId: appRef,
      severity: 'info',
      changes: [{ field: 'Email Sent To', from: '', to: recipientEmail }],
    };

    res.json({
      success: true,
      message: `Visa result email sent to ${recipientEmail}`,
      application,
    });
  } catch (error) {
    console.error('sendTravelerVisaResultEmail:', error);
    res.status(500).json({ success: false, message: 'Server error sending visa result email' });
  }
};

/**
 * @route   GET /api/users/applications/:id/travelers/:travelerNo/visa-download
 * @desc    Direct attachment download for a traveler's visa file (signed via HMAC)
 * @access  Public (HMAC signature verified)
 */
const downloadTravelerVisaFile = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const crypto = require('crypto');
    const axios = require('axios');
    const fs = require('fs');
    const { signVisaDownloadToken, formatProfessionalVisaFilename } = require('../utils/visaResultEmail');

    const tNum = parseInt(req.params.travelerNo, 10);
    if (!Number.isFinite(tNum) || tNum < 1) {
      return res.status(400).send('Invalid traveler number');
    }

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { applicationId: String(req.params.id).trim() };

    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).send('Application not found');
    }

    const expectedSig = signVisaDownloadToken(application._id, tNum);
    const providedSig = String(req.query.sig || '').trim();
    const expectedBuf = Buffer.from(expectedSig);
    const providedBuf = Buffer.from(providedSig);
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(403).send('Invalid or expired download link');
    }

    const tDoc = (application.travellerDocuments || []).find((t) => Number(t.travelerNo) === tNum);
    const visaPath = String(tDoc?.visaFilePath || application.visaFilePath || '').trim();
    if (!visaPath) {
      return res.status(404).send('Visa file not found');
    }

    const downloadName = formatProfessionalVisaFilename(
      tDoc?.travelerName || `Traveler-${tNum}`,
      application.countryName,
      tDoc?.visaFileName || visaPath
    );

    if (/^https?:\/\//i.test(visaPath)) {
      const fileRes = await axios.get(visaPath, { responseType: 'arraybuffer', timeout: 15000 });
      const contentType = fileRes.headers['content-type'] || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      return res.send(Buffer.from(fileRes.data));
    }

    const cleanLocalRel = visaPath.split('?')[0].split('#')[0].replace(/^\/+/, '');
    const localAbs = path.join(__dirname, '..', cleanLocalRel);
    if (!cleanLocalRel || !fs.existsSync(localAbs)) {
      return res.status(404).send('Visa file not found on server');
    }
    return res.download(localAbs, downloadName);
  } catch (error) {
    console.error('downloadTravelerVisaFile:', error);
    return res.status(500).send('Server error downloading visa file');
  }
};

/**
 * @route   PUT /api/admin/applications/:id/status
 * @desc    Update application status
 * @access  Private (Admin)
 */
const updateApplicationStatus = async (req, res) => {
  try {
    const rawStatus = String(req.body?.status || '').trim().toLowerCase().replace(/\s+/g, '_');
    const normalizedStatus = rawStatus === 'under_review' ? 'review' : rawStatus;
    const syncTravelers = Boolean(req.body?.syncTravelers);
    const reason = String(req.body?.reason || '').trim();
    const ALLOWED_STATUSES = ['pending', 'review', 'submitted', 'approved', 'rejected', 'cancelled'];

    if (!ALLOWED_STATUSES.includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status "${req.body?.status}". Allowed values: ${ALLOWED_STATUSES.join(', ')}`,
      });
    }

    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { applicationId: String(req.params.id).trim() };

    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (req.body?.expectedUpdatedAt && application.updatedAt) {
      const expectedMs = new Date(req.body.expectedUpdatedAt).getTime();
      const actualMs = new Date(application.updatedAt).getTime();
      if (Number.isFinite(expectedMs) && Math.abs(actualMs - expectedMs) > 1000) {
        await application.populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');
        return res.status(409).json({
          success: false,
          code: 'CONCURRENT_MODIFICATION',
          message: 'Another admin updated this application just now. Loaded the latest version.',
          application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }),
        });
      }
    }

    const previousStatus = application.status || 'pending';
    application.status = normalizedStatus;
    if (normalizedStatus === 'cancelled' && !application.cancelledAt) {
      application.cancelledAt = new Date();
    }
    if (reason) {
      application.refundReason = reason;
    }

    if (syncTravelers || ['review', 'submitted', 'approved', 'rejected'].includes(normalizedStatus)) {
      const totalTrav = Math.max(1, Number(application.travellerCount || 1));
      if (Array.isArray(application.travellerDocuments)) {
        application.travellerDocuments = application.travellerDocuments.filter(
          (t) => Number(t?.travelerNo) >= 1 && Number(t?.travelerNo) <= totalTrav
        );
      }
      for (let i = 1; i <= totalTrav; i += 1) {
        let td = application.travellerDocuments.find((t) => Number(t.travelerNo) === i);
        if (!td) {
          application.travellerDocuments.push({
            travelerNo: i,
            travelerName: application.travelerNames?.[i - 1] || `Traveler ${i}`,
            status: normalizedStatus,
            documents: {},
          });
        } else if (
          syncTravelers ||
          !td.status ||
          td.status === 'pending' ||
          normalizedStatus === 'submitted' ||
          normalizedStatus === 'approved' ||
          normalizedStatus === 'rejected'
        ) {
          td.status = normalizedStatus;
        }
      }
      application.markModified('travellerDocuments');
    }

    application.auditLog = Array.isArray(application.auditLog) ? application.auditLog : [];
    application.auditLog.push({
      action: 'APPLICATION_STATUS_UPDATE',
      adminName: req.adminAccess?.name || req.user?.name || req.adminAccess?.email || req.user?.email || 'Admin',
      previousStatus,
      newStatus: normalizedStatus,
      fieldName: 'Application Status',
      note: reason || undefined,
    });

    await application.save();
    await application.populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');

    const appRef = String(application.applicationId || application._id);
    const applicantLabel = application.user?.name || application.user?.email || '';
    res.locals.auditMeta = {
      module: 'applications',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications',
      action: 'application.status_updated',
      summary: `Updated Application #${appRef} status${applicantLabel ? ` (${applicantLabel} · ${application.countryName || ''})` : ''}`,
      targetType: 'Application',
      targetId: appRef,
      severity: normalizedStatus === 'rejected' || normalizedStatus === 'cancelled' ? 'critical' : 'important',
      changes: [{ field: 'Application Status', from: previousStatus, to: normalizedStatus }],
    };

    res.json({ success: true, application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error updating status' });
  }
};

const updateTravelerStatus = async (req, res) => {
  try {
    const { travelerNo } = req.params;
    const { status } = req.body;
    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { applicationId: String(req.params.id).trim() };

    const application = await Application.findOne(query);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (req.body?.expectedUpdatedAt && application.updatedAt) {
      const expectedMs = new Date(req.body.expectedUpdatedAt).getTime();
      const actualMs = new Date(application.updatedAt).getTime();
      if (Number.isFinite(expectedMs) && Math.abs(actualMs - expectedMs) > 1000) {
        await application.populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');
        return res.status(409).json({
          success: false,
          code: 'CONCURRENT_MODIFICATION',
          message: 'Another admin updated this application just now. Loaded the latest version.',
          application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }),
        });
      }
    }

    const tNum = parseInt(travelerNo, 10);
    let travelerDoc = application.travellerDocuments.find(t => Number(t.travelerNo) === tNum);

    if (!travelerDoc) {
      application.travellerDocuments.push({
        travelerNo: tNum,
        travelerName: application.travelerNames?.[tNum - 1] || `Traveler ${tNum}`,
        status: 'pending',
        documents: {}
      });
      travelerDoc = application.travellerDocuments.find(t => Number(t.travelerNo) === tNum);
    }

    const previousStatus = travelerDoc.status;
    travelerDoc.status = status;

    application.auditLog.push({
      action: 'TRAVELER_STATUS_UPDATE',
      adminName: req.adminAccess?.name || req.user?.name || req.adminAccess?.email || req.user?.email || 'Admin',
      previousStatus: previousStatus || 'pending',
      newStatus: status,
      fieldName: `Traveler ${tNum} Status`,
    });

    application.markModified('travellerDocuments');
    if (
      areAllTravelersApproved(application) &&
      application.status !== 'approved' &&
      application.status !== 'rejected' &&
      application.status !== 'cancelled'
    ) {
      application.status = 'approved';
    } else if (
      application.status === 'approved' &&
      !areAllTravelersApproved(application)
    ) {
      const hasReviewOrSubmittedOrApproved = application.travellerDocuments.some((td) => {
        const st = String(td?.status || '').trim().toLowerCase();
        return st === 'review' || st === 'submitted' || st === 'approved' || Boolean(td?.visaFilePath);
      });
      application.status = hasReviewOrSubmittedOrApproved ? 'review' : 'pending';
    }

    await application.save();
    await application.populate('user', 'name email phone age gender accountId profileImage isDeleted deletedAt deletedEmail deletedPhone');

    const appRef = String(application.applicationId || application._id);
    const travelerLabel = travelerDoc.travelerName || `Traveler #${tNum}`;
    res.locals.auditMeta = {
      module: 'applications',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications',
      action: 'application.traveler_status_updated',
      summary: `Updated ${travelerLabel} status on Application #${appRef} (${application.countryName || ''})`,
      targetType: 'Application',
      targetId: appRef,
      severity: status === 'rejected' || status === 'cancelled' ? 'critical' : 'important',
      changes: [
        { field: `${travelerLabel} Status`, from: previousStatus || 'pending', to: status },
      ],
    };

    res.json({ success: true, application: await serializeApplicationWithPricing(application, { stripAdminInternal: true }) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error updating traveler status' });
  }
};

/**
 * @route   GET /api/admin/applications/download-document
 * @desc    Download an uploaded application document as attachment
 * @access  Private (Admin)
 * @query   ?path=/uploads/... or absolute url
 */
const downloadApplicationDocument = async (req, res) => {
  try {
    const rawPath = String(req.query?.path || '').trim();
    if (!rawPath) {
      return res.status(400).json({ success: false, message: 'Document path is required.' });
    }

    const isInline = String(req.query?.inline || '').trim() === '1' || String(req.query?.inline || '').trim() === 'true';
    const disposition = isInline ? 'inline' : 'attachment';
    const cleanRawPath = rawPath.split('?')[0].split('#')[0];
    const safeFilename = decodeURIComponent(cleanRawPath.split('/').pop() || 'document')
      .replace(/["\r\n\\]/g, '_')
      .slice(0, 180) || 'document';
    const { readFirebaseStoredFile, inferMimeTypeFromFilename } = require('../utils/uploadOptimizer');

    if (/^https?:\/\//i.test(cleanRawPath)) {
      let parsedUrl;
      try {
        parsedUrl = new URL(cleanRawPath);
      } catch {
        return res.status(400).json({ success: false, message: 'Invalid document URL.' });
      }

      const ALLOWED_REMOTE_HOSTS = new Set([
        'storage.googleapis.com',
        'firebasestorage.googleapis.com',
      ]);
      if (parsedUrl.protocol !== 'https:' || !ALLOWED_REMOTE_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
        return res.status(403).json({
          success: false,
          message: 'Remote document host is not allowed.',
        });
      }

      const fbRemote = await readFirebaseStoredFile(cleanRawPath);
      if (fbRemote?.buffer) {
        res.setHeader('Content-Type', fbRemote.contentType || inferMimeTypeFromFilename(safeFilename));
        res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename}"`);
        return res.send(fbRemote.buffer);
      }

      const response = await fetch(parsedUrl.toString());
      if (!response.ok) {
        return res.status(response.status).json({
          success: false,
          message: `Failed to fetch remote document (HTTP ${response.status}).`,
        });
      }

      const headerType = response.headers.get('content-type') || '';
      const contentType =
        headerType && headerType !== 'application/octet-stream'
          ? headerType
          : inferMimeTypeFromFilename(safeFilename);
      const arrayBuffer = await response.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename}"`);
      return res.send(Buffer.from(arrayBuffer));
    }

    const normalizedPath = cleanRawPath.startsWith('/') ? cleanRawPath : `/${cleanRawPath}`;
    if (!normalizedPath.startsWith('/uploads/')) {
      return res.status(400).json({
        success: false,
        message: 'Only uploaded documents can be downloaded.',
      });
    }

    const uploadsRoot = path.resolve(__dirname, '..', 'uploads');
    const absoluteFilePath = path.resolve(__dirname, '..', normalizedPath.replace(/^\//, ''));
    if (absoluteFilePath !== uploadsRoot && !absoluteFilePath.startsWith(uploadsRoot + path.sep)) {
      return res.status(400).json({ success: false, message: 'Invalid document path.' });
    }
    if (!fs.existsSync(absoluteFilePath)) {
      const fbLocalFallback = await readFirebaseStoredFile(normalizedPath);
      if (fbLocalFallback?.buffer) {
        res.setHeader('Content-Type', fbLocalFallback.contentType || inferMimeTypeFromFilename(safeFilename));
        res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename}"`);
        return res.send(fbLocalFallback.buffer);
      }
      return res.status(404).json({ success: false, message: 'Document file not found.' });
    }

    if (isInline) {
      res.setHeader('Content-Type', inferMimeTypeFromFilename(safeFilename));
      res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
      return res.sendFile(absoluteFilePath);
    }
    return res.download(absoluteFilePath, safeFilename);
  } catch (error) {
    console.error('downloadApplicationDocument:', error);
    return res.status(500).json({ success: false, message: 'Server error downloading document.' });
  }
};

module.exports = {
  submitApplication,
  createCheckoutDraft,
  updateUserApplication,
  appendApplicationDocuments,
  getUserApplicationById,
  getUserApplications,
  getAllApplications,
  getApplicationById,
  updateApplicationByAdmin,
  uploadApprovedVisaFile,
  uploadTravelerApprovedVisaFile,
  sendTravelerVisaResultEmail,
  downloadTravelerVisaFile,
  updateApplicationStatus,
  updateTravelerStatus,
  downloadApplicationDocument,
  serializeApplicationWithPricing,
};  
