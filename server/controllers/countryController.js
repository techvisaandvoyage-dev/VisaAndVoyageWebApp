const Country = require('../models/Country');
const Application = require('../models/Application');
const Settings = require('../models/Settings');
const VisaConfiguration = require('../models/VisaConfiguration');
const { processUnsplashCountryImageBatch } = require('../services/unsplashCountryImages');
const { loadSettingsDocument } = require('../utils/settingsDocument');

const mongoose = require('mongoose');
const POPULAR_COUNTRIES_LIMIT = 8;

/**
 * Built-in catalog of document types every deployment ships with. Admin can
 * extend this via `Settings.customDocuments` (server only — the admin UI calls
 * `POST /admin/control/custom-documents` to add/remove).
 *
 * Built-in keys MUST stay stable since existing country docs reference them.
 */
const BUILT_IN_DOCUMENT_CATALOG = Object.freeze([
  // ── Identity & personal ─────────────────────────────────────────
  { key: 'passport', label: 'Passport', description: 'Valid passport with minimum 6 months validity.' },
  { key: 'oldPassport', label: 'Old / Previous Passport', description: 'Previous passport copies for travel and visa history review.' },
  { key: 'photo', label: 'Passport Photo', description: 'Recent passport-size photo matching embassy specifications.' },
  { key: 'idCard', label: 'Aadhaar / ID Card', description: 'Government-issued identity proof for applicant verification.' },
  { key: 'panCard', label: 'PAN Card', description: 'PAN card copy for identity and financial record support.' },
  { key: 'drivingLicense', label: 'Driving License', description: 'Driving license copy when accepted as supporting ID proof.' },
  { key: 'birthCertificate', label: 'Birth Certificate', description: 'Birth certificate copy for age and identity confirmation.' },
  { key: 'dobCertificate', label: 'DOB Certificate', description: 'Proof of date of birth as required by the application.' },
  { key: 'marriageCertificate', label: 'Marriage Certificate', description: 'Marriage certificate for spouse-linked visa applications.' },
  { key: 'educationCertificate', label: 'Education / Academic Records', description: 'Educational documents and academic transcripts.' },
  // ── Employment & finance ────────────────────────────────────────
  { key: 'employmentLetter', label: 'Employment Letter', description: 'Employment confirmation letter from your current employer.' },
  { key: 'offerLetter', label: 'Offer Letter', description: 'Offer or admission letter supporting the purpose of travel.' },
  { key: 'salarySlip', label: 'Salary Slip / Pay Stub', description: 'Recent salary slips to support employment and finances.' },
  { key: 'form16', label: 'Form 16', description: 'Form 16 or equivalent tax proof where applicable.' },
  { key: 'taxReturn', label: 'ITR / Tax Return', description: 'Income tax return documents to support financial eligibility.' },
  { key: 'bankStatement', label: 'Bank Statement', description: 'Recent bank statements showing stable financial capacity.' },
  { key: 'bankCertificate', label: 'Bank Solvency Certificate', description: 'Bank solvency or balance certificate from your bank.' },
  { key: 'propertyDocuments', label: 'Property Documents', description: 'Property ownership proof to strengthen home-ties evidence.' },
  // ── Travel ─────────────────────────────────────────────────────
  { key: 'travelInsurance', label: 'Travel Insurance', description: 'Travel insurance covering your planned stay and duration.' },
  { key: 'healthInsurance', label: 'Health Insurance', description: 'Health insurance proof if the destination requires it.' },
  { key: 'flightTicket', label: 'Flight Ticket', description: 'Confirmed flight itinerary or flight reservation.' },
  { key: 'hotelBooking', label: 'Hotel Booking', description: 'Confirmed hotel reservation for your stay.' },
  { key: 'itinerary', label: 'Travel Itinerary', description: 'Planned day-wise itinerary covering major travel details.' },
  // ── Letters & supporting ───────────────────────────────────────
  { key: 'coverLetter', label: 'Cover Letter', description: 'Cover letter explaining the purpose and plan of travel.' },
  { key: 'invitationLetter', label: 'Invitation Letter', description: 'Invitation letter from host, company, or family member.' },
  { key: 'sponsorLetter', label: 'Sponsor / Affidavit Letter', description: 'Sponsor letter with relationship and funding confirmation.' },
  // ── Certificates & clearances ──────────────────────────────────
  { key: 'policeClearance', label: 'Police Clearance Certificate', description: 'Police clearance certificate for background verification.' },
  { key: 'noObjectionCertificate', label: 'No Objection Certificate (NOC)', description: 'NOC from employer or institution when required.' },
  { key: 'yellowFever', label: 'Yellow Fever Certificate', description: 'Yellow fever vaccination certificate for eligible destinations.' },
  { key: 'covidVaccination', label: 'COVID Vaccination Certificate', description: 'COVID vaccination proof if the embassy asks for it.' },
  // ── Forms & business ───────────────────────────────────────────
  { key: 'visaApplicationForm', label: 'Visa Application Form', description: 'Completed visa application form signed where needed.' },
  { key: 'businessLicense', label: 'Business License', description: 'Business license copy for business or self-employed applicants.' },
  { key: 'companyRegistration', label: 'Company Registration Certificate', description: 'Company registration proof for business documentation.' },
]);
const BUILT_IN_DOCUMENT_KEYS = new Set(BUILT_IN_DOCUMENT_CATALOG.map((d) => d.key));

const sanitizeRemixIconClass = (value) => {
  const icon = String(value ?? '').trim();
  if (!icon) return '';
  return /^ri-[a-z0-9-]+$/.test(icon) ? icon : '';
};

const VISA_INFORMATION_ITEM_DEFAULTS = Object.freeze([
  {
    id: 'lengthOfStay',
    label: 'Length of Stay',
    description: 'You can stay up to the approved duration in the country.',
    icon: 'calendar',
    color: 'blue',
  },
  {
    id: 'validity',
    label: 'Validity',
    description: 'Your visa remains valid for the approved duration after issue.',
    icon: 'clock3',
    color: 'green',
  },
  {
    id: 'entry',
    label: 'Entry',
    description: 'This visa determines how many times you can enter the country.',
    icon: 'door-open',
    color: 'purple',
  },
]);

const getVisaInformationDefaultValues = (source = {}) => ({
  lengthOfStay: String(source?.lengthOfStay ?? '').trim() || 'On request',
  validity: String(source?.validity ?? '').trim() || 'On request',
  entry: String(source?.entryType ?? '').trim() || 'Single',
});

const normalizeScopedTextConfig = (value = {}, fallbackAll = '') => ({
  all: String(value?.all ?? fallbackAll ?? '').trim(),
  single: String(value?.single ?? '').trim(),
  some: String(value?.some ?? '').trim(),
});

const normalizeScopedTargetConfig = (value = {}, activeCountryIds = []) => {
  const activeSet = new Set((activeCountryIds || []).map((id) => String(id ?? '').trim()).filter(Boolean));
  const singleCountryId = String(value?.singleCountryId ?? '').trim();
  const someCountryIds = normalizeControlSelectedCountries(value?.someCountryIds).filter((id) =>
    activeSet.has(id)
  );
  return {
    singleCountryId: activeSet.has(singleCountryId) ? singleCountryId : '',
    someCountryIds,
  };
};

const normalizeVisaTypeSingleCountryOverrides = (value = [], activeCountryIds = []) => {
  const activeSet = new Set((activeCountryIds || []).map((id) => String(id ?? '').trim()).filter(Boolean));
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((item) => ({
      countryId: String(item?.countryId ?? '').trim(),
      visaType: String(item?.visaType ?? '').trim(),
    }))
    .filter((item) => item.countryId && item.visaType && activeSet.has(item.countryId))
    .filter((item) => {
      if (seen.has(item.countryId)) return false;
      seen.add(item.countryId);
      return true;
    });
};

const normalizeLengthOfStaySingleCountryOverrides = (value = [], activeCountryIds = []) => {
  const activeSet = new Set((activeCountryIds || []).map((id) => String(id ?? '').trim()).filter(Boolean));
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((item) => ({
      countryId: String(item?.countryId ?? '').trim(),
      lengthOfStay: String(item?.lengthOfStay ?? '').trim(),
    }))
    .filter((item) => item.countryId && item.lengthOfStay && activeSet.has(item.countryId))
    .filter((item) => {
      if (seen.has(item.countryId)) return false;
      seen.add(item.countryId);
      return true;
    });
};

const normalizeEntryTypeSingleCountryOverrides = (value = [], activeCountryIds = []) => {
  const activeSet = new Set((activeCountryIds || []).map((id) => String(id ?? '').trim()).filter(Boolean));
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((item) => ({
      countryId: String(item?.countryId ?? '').trim(),
      entryType: String(item?.entryType ?? '').trim(),
    }))
    .filter((item) => item.countryId && item.entryType && activeSet.has(item.countryId))
    .filter((item) => {
      if (seen.has(item.countryId)) return false;
      seen.add(item.countryId);
      return true;
    });
};

const normalizeValiditySingleCountryOverrides = (value = [], activeCountryIds = []) => {
  const activeSet = new Set((activeCountryIds || []).map((id) => String(id ?? '').trim()).filter(Boolean));
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((item) => ({
      countryId: String(item?.countryId ?? '').trim(),
      validity: String(item?.validity ?? '').trim(),
    }))
    .filter((item) => item.countryId && item.validity && activeSet.has(item.countryId))
    .filter((item) => {
      if (seen.has(item.countryId)) return false;
      seen.add(item.countryId);
      return true;
    });
};

const normalizeProcessingDaysSingleCountryOverrides = (value = [], activeCountryIds = []) => {
  const activeSet = new Set((activeCountryIds || []).map((id) => String(id ?? '').trim()).filter(Boolean));
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((item) => ({
      countryId: String(item?.countryId ?? '').trim(),
      processingDays: String(item?.processingDays ?? '').trim(),
    }))
    .filter((item) => item.countryId && item.processingDays && activeSet.has(item.countryId))
    .filter((item) => {
      if (seen.has(item.countryId)) return false;
      seen.add(item.countryId);
      return true;
    });
};

const buildDefaultVisaInformation = (source = {}) => {
  const values = getVisaInformationDefaultValues(source);
  return {
    enabled: true,
    badgeText: '100% Online Process',
    title: 'Visa Information',
    subtitle: 'A 100% online visa application process that is simple, secure and hassle-free.',
    note: 'Visa rules and conditions may change. Please check the latest requirements before applying.',
    items: VISA_INFORMATION_ITEM_DEFAULTS.map((item) => ({
      ...item,
      enabled: true,
      value: values[item.id] || '',
    })),
  };
};

const sanitizeVisaInformation = (raw, source = {}) => {
  const defaults = buildDefaultVisaInformation(source);
  const data = raw && typeof raw === 'object' ? raw : {};
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const itemsById = new Map(
    rawItems
      .map((item) => ({
        id: String(item?.id ?? '').trim(),
        enabled: item?.enabled !== false,
        label: String(item?.label ?? '').trim(),
        value: String(item?.value ?? '').trim(),
        description: String(item?.description ?? '').trim(),
        icon: String(item?.icon ?? '').trim(),
        color: String(item?.color ?? '').trim(),
      }))
      .filter((item) => item.id)
      .map((item) => [item.id, item])
  );

  return {
    enabled: data.enabled !== false,
    badgeText: String(data.badgeText ?? defaults.badgeText).trim() || defaults.badgeText,
    title: String(data.title ?? defaults.title).trim() || defaults.title,
    subtitle: String(data.subtitle ?? defaults.subtitle).trim() || defaults.subtitle,
    note: String(data.note ?? defaults.note).trim() || defaults.note,
    items: defaults.items.map((fallback) => {
      const item = itemsById.get(fallback.id);
      return {
        id: fallback.id,
        enabled: item?.enabled !== false,
        label: item?.label || fallback.label,
        value: item?.value || fallback.value,
        description: item?.description || fallback.description,
        icon: item?.icon || fallback.icon,
        color: item?.color || fallback.color,
      };
    }),
  };
};

/**
 * Convert a free-text label into a stable, prefixed key. Always starts with
 * `custom_` so it can never collide with a built-in key.
 */
const customDocumentKey = (label) => {
  const slug = String(label ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  if (!slug) return '';
  // camelCase: "medical certificate" → "medicalCertificate"
  const camel = slug.split(' ').map((w, i) =>
    i === 0 ? w : w[0].toUpperCase() + w.slice(1)
  ).join('');
  return `custom_${camel}`;
};

/**
 * Merge the built-in catalog with the admin's custom additions and return a
 * `[{ key, label, builtIn }]` array the client can use to render labels for
 * any document key the server might return.
 */
const buildDocumentCatalog = (settings, includeDeleted = false) => {
  const overridesByKey = new Map(
    (Array.isArray(settings?.documentCatalogOverrides) ? settings.documentCatalogOverrides : [])
      .map((doc) => ({
        key: String(doc?.key ?? '').trim(),
        label: String(doc?.label ?? '').trim(),
        description: String(doc?.description ?? '').trim(),
        icon: sanitizeRemixIconClass(doc?.icon),
        deleted: !!doc?.deleted,
      }))
      .filter((doc) => doc.key)
      .map((doc) => [doc.key, doc])
  );
  const customs = Array.isArray(settings?.customDocuments) ? settings.customDocuments : [];
  const customDocs = customs
    .map((doc) => {
      const override = overridesByKey.get(doc.key);
      return {
        key: String(doc?.key ?? '').trim(),
        label: override?.label || String(doc?.label ?? '').trim(),
        description: override?.description || String(doc?.description ?? '').trim(),
        icon: override?.icon || sanitizeRemixIconClass(doc?.icon),
        deleted: !!override?.deleted,
      };
    })
    .filter((d) => d.key && d.label && (includeDeleted || !d.deleted))
    .map((d) => ({ ...d, builtIn: false }));

  const builtIns = BUILT_IN_DOCUMENT_CATALOG
    .filter((d) => {
      const override = overridesByKey.get(d.key);
      return includeDeleted || !override?.deleted;
    })
    .map((d) => {
      const override = overridesByKey.get(d.key);
      return {
        ...d,
        label: override?.label || d.label,
        description: override?.description || d.description || '',
        icon: override?.icon || '',
        deleted: !!override?.deleted,
        builtIn: true,
      };
    });
  // Deduplicate — admin should never be able to shadow a built-in, but be defensive.
  const seen = new Set();
  const merged = [];
  for (const d of [...builtIns, ...customDocs]) {
    if (seen.has(d.key)) continue;
    seen.add(d.key);
    merged.push(d);
  }
  return merged;
};

/**
 * Fetch (and lazily create) the singleton Settings document. Returns a plain object
 * with at least `globalVisaType` and `globalValidity` defined.
 */
const getOrCreateSettings = async () => {
  return loadSettingsDocument();
};

const normalizeControlSelectedCountries = (values) =>
  Array.isArray(values)
    ? Array.from(new Set(values.map((value) => String(value ?? '').trim()).filter(Boolean)))
    : [];

const resolveControlCountryScope = async (body = {}) => {
  const activeCountries = await Country.find({ isActive: { $ne: false } }).select('_id slug').lean();
  const activeIds = new Set(
    activeCountries.flatMap((country) =>
      [country?._id, country?.slug].map((value) => String(value ?? '').trim()).filter(Boolean)
    )
  );
  const selectedCountries = normalizeControlSelectedCountries(body?.selectedCountries).filter((id) =>
    activeIds.has(id)
  );
  const hasExplicitSubset = selectedCountries.length > 0 && selectedCountries.length < activeIds.size;
  const applyToAllActiveCountries = hasExplicitSubset
    ? false
    : body?.applyToAllActiveCountries !== false;
  if (!applyToAllActiveCountries && selectedCountries.length === 0) {
    const error = new Error('Please select at least one country.');
    error.statusCode = 400;
    throw error;
  }
  const targetIds = applyToAllActiveCountries
    ? activeCountries.map((country) => country._id)
    : activeCountries
        .filter((country) => {
          const candidates = [country?._id, country?.slug]
            .map((value) => String(value ?? '').trim())
            .filter(Boolean);
          return candidates.some((candidate) => selectedCountries.includes(candidate));
        })
        .map((country) => country._id);
  return {
    applyToAllActiveCountries,
    selectedCountries: applyToAllActiveCountries ? [] : selectedCountries,
    targetIds,
  };
};

const resolveFeeBulkScope = async (body = {}) => {
  const scope = String(body?.scope ?? '').trim().toLowerCase();
  const allCountries = await Country.find({ isActive: { $ne: false } }, '_id');
  const allCountryIds = allCountries.map((country) => String(country._id));
  const availableCountryIds = new Set(allCountryIds);
  const countryIds = normalizeControlSelectedCountries(body?.countryIds).filter((id) =>
    availableCountryIds.has(id)
  );

  if (!['all', 'single', 'some'].includes(scope)) {
    const err = new Error('Scope is required.');
    err.statusCode = 400;
    throw err;
  }

  if (scope === 'all') {
    return { scope, countryIds: [], targetIds: allCountryIds };
  }
  if (scope === 'single' && countryIds.length !== 1) {
    const err = new Error('Select exactly one country.');
    err.statusCode = 400;
    throw err;
  }
  if (scope === 'some' && countryIds.length < 1) {
    const err = new Error('Select at least one country.');
    err.statusCode = 400;
    throw err;
  }

  return { scope, countryIds, targetIds: countryIds };
};

const normalizeFeeScopeTargetConfig = (value, activeCountryIds = []) => {
  const activeIdSet = new Set(activeCountryIds.map((id) => String(id ?? '').trim()).filter(Boolean));
  const singleCountryId = String(value?.singleCountryId ?? '').trim();
  const someCountryIds = normalizeControlSelectedCountries(value?.someCountryIds).filter((id) =>
    activeIdSet.has(id)
  );
  return {
    singleCountryId: activeIdSet.has(singleCountryId) ? singleCountryId : '',
    someCountryIds,
  };
};

const normalizeServiceFeeCountryOverrides = (items, activeCountryIds = []) => {
  const activeIdSet = new Set(activeCountryIds.map((id) => String(id ?? '').trim()).filter(Boolean));
  const seen = new Set();
  const normalized = [];

  for (const item of Array.isArray(items) ? items : []) {
    const countryId = String(item?.countryId ?? '').trim();
    const amount = Number(item?.amount);
    if (!countryId || seen.has(countryId)) continue;
    if (activeIdSet.size > 0 && !activeIdSet.has(countryId)) continue;
    if (!Number.isFinite(amount) || amount <= 0) continue;
    seen.add(countryId);
    normalized.push({
      countryId,
      amount,
      updatedAt: item?.updatedAt ? new Date(item.updatedAt) : new Date(),
    });
  }

  return normalized;
};

const serializeServiceFeeCountryOverrides = (items = []) =>
  JSON.stringify(
    items.map((item) => ({
      countryId: String(item?.countryId ?? '').trim(),
      amount: Number(item?.amount),
    }))
  );

const hydrateServiceFeeCountryOverrides = async (settings) => {
  const activeCountries = await Country.find({ isActive: { $ne: false } }).select('_id name').lean();
  const activeCountryIds = activeCountries
    .map((country) => String(country?._id ?? '').trim())
    .filter(Boolean);
  const normalized = normalizeServiceFeeCountryOverrides(settings?.serviceFeeCountryOverrides, activeCountryIds);

  if (serializeServiceFeeCountryOverrides(normalized) !== serializeServiceFeeCountryOverrides(settings?.serviceFeeCountryOverrides || [])) {
    settings.serviceFeeCountryOverrides = normalized;
    await settings.save();
  }

  return {
    activeCountries,
    activeCountryIds,
    overrides: normalized,
  };
};

const applyServiceFeeCountryOverrides = async (settings, overrides = null) => {
  const resolvedOverrides = Array.isArray(overrides)
    ? overrides
    : normalizeServiceFeeCountryOverrides(settings?.serviceFeeCountryOverrides);
  if (!resolvedOverrides.length) return;

  await Country.bulkWrite(
    resolvedOverrides.map((item) => ({
      updateOne: {
        filter: { _id: item.countryId, isActive: { $ne: false } },
        update: {
          $set: {
            useGlobalBasePrice: false,
            basePrice: item.amount,
          },
        },
      },
    })),
    { ordered: false }
  );
};

const formatServiceFeeCountryOverrideRows = (overrides, activeCountries) => {
  const countriesById = new Map(
    (Array.isArray(activeCountries) ? activeCountries : []).map((country) => [
      String(country?._id ?? '').trim(),
      country,
    ])
  );

  return overrides
    .map((item) => {
      const country = countriesById.get(String(item?.countryId ?? '').trim());
      if (!country) return null;
      return {
        countryId: String(country._id),
        countryName: String(country.name || '').trim(),
        amount: Number(item.amount),
        updatedAt: item.updatedAt || null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.countryName.localeCompare(b.countryName));
};

const parsePositiveFeeAmount = (value, label) => {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    const err = new Error(`${label} must be a positive number.`);
    err.statusCode = 400;
    throw err;
  }
  return amount;
};

const applyResolvedVisaInformationValue = (visaInformation, itemId, value) => {
  if (!visaInformation || typeof visaInformation !== 'object') return visaInformation;
  const trimmedValue = String(value ?? '').trim();
  if (!trimmedValue || !Array.isArray(visaInformation.items)) return visaInformation;
  return {
    ...visaInformation,
    items: visaInformation.items.map((item) =>
      item?.id === itemId
        ? {
            ...item,
            value: trimmedValue,
          }
        : item
    ),
  };
};

const normalizeCountryVisibilityIdCandidates = (country = {}) =>
  [
    country?._id,
    country?.id,
    country?.slug,
    country?.name,
  ]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);

const sanitizeGlobalRequiredDocumentEntries = (items) =>
  Array.isArray(items)
    ? items
        .map((item) => {
          if (typeof item === 'string') {
            const key = String(item).trim();
            return key ? { key, showInAllActiveCountries: true, selectedCountries: [] } : null;
          }
          const key = String(item?.key ?? '').trim();
          return key
            ? {
                key,
                showInAllActiveCountries: item?.showInAllActiveCountries !== false,
                selectedCountries: Array.isArray(item?.selectedCountries)
                  ? item.selectedCountries.map((value) => String(value ?? '').trim()).filter(Boolean)
                  : [],
              }
            : null;
        })
        .filter(Boolean)
    : [];

const sanitizeGlobalOptionalDocumentEntries = sanitizeGlobalRequiredDocumentEntries;

const resolveVisibleGlobalRequiredDocuments = (items, country) => {
  const candidates = new Set(normalizeCountryVisibilityIdCandidates(country));
  return sanitizeGlobalRequiredDocumentEntries(items)
    .filter((item) => {
      if (item.showInAllActiveCountries !== false) return true;
      if (!candidates.size) return false;
      return item.selectedCountries.some((value) => candidates.has(String(value ?? '').trim()));
    })
    .map((item) => item.key);
};

const resolveVisibleGlobalOptionalDocuments = (items, country) => {
  const candidates = new Set(normalizeCountryVisibilityIdCandidates(country));
  return sanitizeGlobalOptionalDocumentEntries(items)
    .filter((item) => {
      if (item.showInAllActiveCountries !== false) return true;
      if (!candidates.size) return false;
      return item.selectedCountries.some((value) => candidates.has(String(value ?? '').trim()));
    })
    .map((item) => item.key);
};

const resolveDocumentSectionCopy = (settings) => ({
  requiredHeading: String(settings?.requiredDocumentsHeading ?? 'Documents Required').trim() || 'Documents Required',
  requiredDescription:
    String(settings?.requiredDocumentsDescription ?? 'These are the country documents required for this application.').trim() ||
    'These are the country documents required for this application.',
  optionalHeading: String(settings?.optionalDocumentsHeading ?? 'Optional Documents').trim() || 'Optional Documents',
  optionalDescription:
    String(settings?.optionalDocumentsDescription ?? 'You can also attach other documents in the same Drive link.').trim() ||
    'You can also attach other documents in the same Drive link.',
});

/**
 * Convert a stored country document into the public-facing shape consumed by every
 * card, the destination details page, and the admin edit modal.
 *
 * Resolution rules:
 *   - If `useGlobalVisaType` is true AND a non-empty `globalVisaType` exists,
 *     the response's `visaType` is the global value.
 *   - Otherwise, the response's `visaType` is whatever the country stored.
 *   - `visaTypeOverride` always exposes the raw per-country value so the admin
 *     edit modal can render the override badge / per-country edits.
 *   - Same rules for `validity`.
 */
const resolveCountryDoc = (country, settings) => {
  const obj = country?.toObject ? country.toObject() : { ...country };
  const globalBasePrice = Number(settings?.globalBasePrice);
  const globalGovernmentFee = Number(settings?.globalGovernmentFee);
  const globalVisaType = String(settings?.globalVisaType ?? '').trim();
  const globalValidity = String(settings?.globalValidity ?? '').trim();
  const globalLengthOfStay = String(settings?.globalLengthOfStay ?? '').trim();
  const globalEntryType = String(settings?.globalEntryType ?? '').trim();
  const globalProcessingDays = String(settings?.globalProcessingDays ?? '').trim();
  const globalRequiredDocumentEntries = sanitizeGlobalRequiredDocumentEntries(settings?.globalRequiredDocuments);
  const globalRequiredDocuments = resolveVisibleGlobalRequiredDocuments(globalRequiredDocumentEntries, obj);
  const globalOptionalDocumentEntries = sanitizeGlobalOptionalDocumentEntries(settings?.globalOptionalDocuments);
  const globalOptionalDocuments = resolveVisibleGlobalOptionalDocuments(globalOptionalDocumentEntries, obj);
  const hasConfiguredOptionalDocuments = settings?.globalOptionalDocumentsConfigured === true;
  const useGlobalVisaType = obj.useGlobalVisaType !== false;
  const useGlobalValidity = obj.useGlobalValidity !== false;
  const useGlobalLengthOfStay = obj.useGlobalLengthOfStay !== false;
  const useGlobalEntryType = obj.useGlobalEntryType !== false;
  const useGlobalProcessingDays = obj.useGlobalProcessingDays !== false;
  const useGlobalBasePrice = obj.useGlobalBasePrice === true;
  const useGlobalGovernmentFee = obj.useGlobalGovernmentFee !== false;
  const useGlobalGst = obj.useGlobalGst !== false;
  const useGlobalRequiredDocuments = obj.useGlobalRequiredDocuments !== false;
  const basePriceOverride = Number.isFinite(Number(obj.basePrice)) ? Number(obj.basePrice) : 0;
  const governmentFeeOverride = Number.isFinite(Number(obj.governmentFee)) ? Number(obj.governmentFee) : 0;
  const visaTypeOverride = String(obj.visaType ?? '').trim();
  const validityOverride = String(obj.validity ?? '').trim();
  const lengthOfStayOverride = String(obj.lengthOfStay ?? '').trim();
  const entryTypeOverride = String(obj.entryType ?? '').trim();
  const processingDaysOverride = String(obj.processingDays ?? '').trim();
  const requiredDocumentsOverride = Array.isArray(obj.requiredDocuments)
    ? obj.requiredDocuments.map((k) => String(k ?? '').trim()).filter(Boolean)
    : [];
  const optionalDocumentsOverride = Array.isArray(obj.optionalDocuments)
    ? obj.optionalDocuments.map((k) => String(k ?? '').trim()).filter(Boolean)
    : [];
  const resolvedGstEnabled = useGlobalGst
    ? settings?.gstEnabled !== false
    : obj.gstEnabled !== false;
  const resolvedGstRate = useGlobalGst
    ? Number.isFinite(Number(settings?.gstRate))
      ? Number(settings?.gstRate)
      : 18
    : Number.isFinite(Number(obj.gstRate))
      ? Number(obj.gstRate)
      : Number.isFinite(Number(settings?.gstRate))
        ? Number(settings?.gstRate)
        : 18;
  const resolvedBasePrice =
    useGlobalBasePrice && Number.isFinite(globalBasePrice) && globalBasePrice >= 0
      ? globalBasePrice
      : basePriceOverride;
  const resolvedGovernmentFee =
    useGlobalGovernmentFee && Number.isFinite(globalGovernmentFee) && globalGovernmentFee >= 0
      ? globalGovernmentFee
      : governmentFeeOverride;
  const resolvedVisaType =
    useGlobalVisaType && globalVisaType ? globalVisaType : visaTypeOverride || 'Tourist Visa';
  const resolvedValidity =
    useGlobalValidity && globalValidity ? globalValidity : validityOverride;
  const resolvedLengthOfStay =
    useGlobalLengthOfStay && globalLengthOfStay ? globalLengthOfStay : lengthOfStayOverride;
  const resolvedEntryType =
    useGlobalEntryType && globalEntryType ? globalEntryType : entryTypeOverride;
  const resolvedProcessingDays =
    useGlobalProcessingDays && globalProcessingDays
      ? globalProcessingDays
      : processingDaysOverride || '5-10';
  const resolvedRequiredDocuments =
    useGlobalRequiredDocuments && globalRequiredDocuments.length
      ? [...globalRequiredDocuments]
      : requiredDocumentsOverride.length
        ? requiredDocumentsOverride
        : ['passport'];
  const resolvedVisaInformation = sanitizeVisaInformation(obj.visaInformation, {
    ...obj,
    validity: resolvedValidity,
    lengthOfStay: resolvedLengthOfStay,
    entryType: resolvedEntryType,
  });
  const syncedVisaInformation = applyResolvedVisaInformationValue(
    applyResolvedVisaInformationValue(
      applyResolvedVisaInformationValue(resolvedVisaInformation, 'lengthOfStay', resolvedLengthOfStay),
      'validity',
      resolvedValidity
    ),
    'entry',
    resolvedEntryType
  );
  return {
    ...obj,
    isActive: obj.isActive !== false,
    basePrice: resolvedBasePrice,
    governmentFee: resolvedGovernmentFee,
    visaType: resolvedVisaType,
    validity: resolvedValidity,
    lengthOfStay: resolvedLengthOfStay,
    entryType: resolvedEntryType,
    visaInformation: syncedVisaInformation,
    processingDays: resolvedProcessingDays,
    requiredDocuments: resolvedRequiredDocuments,
    optionalDocuments: optionalDocumentsOverride.length
      ? optionalDocumentsOverride
      : hasConfiguredOptionalDocuments
        ? globalOptionalDocuments.filter((key) => !resolvedRequiredDocuments.includes(key))
        : [],
    documentSectionCopy: resolveDocumentSectionCopy(settings),
    useGlobalVisaType,
    useGlobalValidity,
    useGlobalLengthOfStay,
    useGlobalEntryType,
    useGlobalProcessingDays,
    useGlobalBasePrice,
    useGlobalGovernmentFee,
    useGlobalGst,
    useGlobalRequiredDocuments,
    useCustomVisaTypes: obj.useCustomVisaTypes === true,
    customVisaTypes: Array.isArray(obj.customVisaTypes) ? obj.customVisaTypes : [],
    gstEnabled: resolvedGstEnabled,
    gstRate: resolvedGstRate,
    basePriceOverride,
    governmentFeeOverride,
    visaTypeOverride,
    validityOverride,
    lengthOfStayOverride,
    entryTypeOverride,
    processingDaysOverride,
    requiredDocumentsOverride,
    optionalDocumentsOverride,
  };
};

/**
 * Read the four universal display toggles from Settings. Each defaults to `true`
 * so existing deployments keep showing every field until an admin explicitly hides
 * one. Used as a top-level `display` blob in public + admin country responses.
 */
const resolveDisplayToggles = (settings) => ({
  showVisaType: settings?.showVisaType !== false,
  showValidity: settings?.showValidity !== false,
  showLengthOfStay: settings?.showLengthOfStay !== false,
  showEntryType: settings?.showEntryType !== false,
  showProcessingDays: settings?.showProcessingDays !== false,
  showRequiredDocuments: settings?.showRequiredDocuments !== false,
  showVisaRequirements: settings?.showVisaRequirements === true,
  showHowItWorks: settings?.showHowItWorks !== false,
  showWhyBookNow: settings?.showWhyBookNow !== false,
  showDestinationDocuments: settings?.showDestinationDocuments !== false,
  showDestinationRequiredDocs: settings?.showDestinationRequiredDocs !== false,
  showDestinationOptionalDocs: settings?.showDestinationOptionalDocs !== false,
  showWhatsIncluded: settings?.showWhatsIncluded !== false,
  showFaqs: settings?.showFaqs !== false,
  maintenanceModeEnabled: settings?.maintenanceModeEnabled === true,
});

const slugify = (str) =>
  str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

/** Trim a string-array payload, dropping empty entries. */
const sanitizeStringList = (arr) =>
  Array.isArray(arr)
    ? arr.map((s) => String(s ?? '').trim()).filter(Boolean)
    : [];

/** Trim destination "What's included" objects, preserving shape for client/admin. */
const sanitizeIncludedItemsList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((item) => {
          if (typeof item === 'string') {
            return {
              title: item.trim(),
              description: '',
              icon: '',
              color: 'blue',
            };
          }

          return {
            title: String(item?.title ?? '').trim(),
            description: String(item?.description ?? '').trim(),
            icon: String(item?.icon ?? '').trim(),
            color: String(item?.color ?? 'blue').trim() || 'blue',
          };
        })
        .filter((item) => item.title)
    : [];

/** Trim FAQ pairs, dropping rows with empty question or answer. */
const sanitizeFaqList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((f) => ({
          question: String(f?.question ?? '').trim(),
          answer: String(f?.answer ?? '').trim(),
        }))
        .filter((f) => f.question && f.answer)
    : [];

/** Trim "How it works" step pairs, dropping rows with empty title or description. */
const sanitizeHowItWorksList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((s) => ({
          title: String(s?.title ?? '').trim(),
          description: String(s?.description ?? '').trim(),
        }))
        .filter((s) => s.title && s.description)
    : [];

/** Keys for per-country hiding of global destination bullets / FAQ questions / step titles. */
const sanitizeExcludeKeys = (arr) =>
  Array.isArray(arr)
    ? arr.map((s) => String(s ?? '').trim().toLowerCase()).filter(Boolean)
    : [];

/** Find a country by MongoDB _id or by slug (fallback) */
const findCountry = (id) => {
  if (mongoose.Types.ObjectId.isValid(id)) {
    return Country.findById(id);
  }
  return Country.findOne({ slug: id });
};

const normalizePopularCountriesLimit = (value, fallback = POPULAR_COUNTRIES_LIMIT) => {
  const parsed = Number.parseInt(String(value ?? fallback), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, 300);
};

const applyDefaultVisaToSettings = (settings, defaultVisa) => {
  if (!defaultVisa || !settings) return;
  if (defaultVisa.visaType !== undefined && defaultVisa.visaType !== '') settings.globalVisaType = defaultVisa.visaType;
  if (defaultVisa.validity !== undefined && defaultVisa.validity !== '') settings.globalValidity = defaultVisa.validity;
  if (defaultVisa.lengthOfStay !== undefined && defaultVisa.lengthOfStay !== '') settings.globalLengthOfStay = defaultVisa.lengthOfStay;
  if (defaultVisa.entryType !== undefined && defaultVisa.entryType !== '') settings.globalEntryType = defaultVisa.entryType;
  if (defaultVisa.processingDays !== undefined && defaultVisa.processingDays !== '') settings.globalProcessingDays = defaultVisa.processingDays;
  if (Array.isArray(defaultVisa.requiredDocuments) && defaultVisa.requiredDocuments.length > 0) {
    settings.globalRequiredDocuments = defaultVisa.requiredDocuments.map(key => ({ key, showInAllActiveCountries: true }));
  }
  if (Array.isArray(defaultVisa.optionalDocuments) && defaultVisa.optionalDocuments.length > 0) {
    settings.globalOptionalDocuments = defaultVisa.optionalDocuments.map(key => ({ key, showInAllActiveCountries: true }));
  }
};

const setDynamicCountryResponseHeaders = (res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
};

const applyVisaConfigToCountry = (cObj, overrideVisa) => {
  if (!overrideVisa || !cObj) return;
  const fields = [
    'visaType', 'validity', 'lengthOfStay', 'entryType', 'processingDays',
    'requiredDocuments', 'optionalDocuments', 'customVisaTypes',
    'useGlobalVisaType', 'useGlobalValidity', 'useGlobalLengthOfStay',
    'useGlobalEntryType', 'useGlobalProcessingDays', 'useGlobalRequiredDocuments',
    'useGlobalOptionalDocuments', 'useGlobalCustomVisaTypes'
  ];
  
  fields.forEach(field => {
    if (overrideVisa[field] !== undefined) {
      cObj[field] = overrideVisa[field];
    }
  });

  if (overrideVisa.useGlobalCustomVisaTypes !== undefined) {
    cObj.useCustomVisaTypes = !overrideVisa.useGlobalCustomVisaTypes;
  }
};

/**
 * @route   GET /api/countries
 * @desc    Get all countries (public)
 */
const getCountries = async (req, res) => {
  try {
    const filter = {};
    if (req.query.active === 'true') {
      filter.isActive = { $ne: false };
    }
    const [countries, settings, defaultVisa, overrides] = await Promise.all([
      Country.find(filter).sort({ name: 1 }),
      getOrCreateSettings(),
      VisaConfiguration.findOne({ sourceType: 'DEFAULT' }),
      VisaConfiguration.find({ sourceType: 'OVERRIDE' })
    ]);
    
    applyDefaultVisaToSettings(settings, defaultVisa);
    const overridesMap = {};
    overrides.forEach(o => overridesMap[String(o.countryId)] = o);

    const resolved = countries.map((c) => {
      const cObj = c.toObject();
      const overrideVisa = overridesMap[String(c._id)];
      applyVisaConfigToCountry(cObj, overrideVisa);
      return resolveCountryDoc(cObj, settings);
    });

    setDynamicCountryResponseHeaders(res);
    res.json({
      success: true,
      countries: resolved,
      display: resolveDisplayToggles(settings),
      documentCatalog: buildDocumentCatalog(settings),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   GET /api/countries/:slug
 * @desc    Get single country by slug (public)
 */
const getCountryBySlug = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const query = mongoose.Types.ObjectId.isValid(req.params.slug)
      ? { _id: req.params.slug }
      : { slug: req.params.slug };
    const countryRaw = await Country.findOne(query);
    if (!countryRaw) return res.status(404).json({ success: false, message: 'Country not found' });

    const [settings, defaultVisa, overrideVisa] = await Promise.all([
      getOrCreateSettings(),
      VisaConfiguration.findOne({ sourceType: 'DEFAULT' }),
      VisaConfiguration.findOne({ countryId: countryRaw._id, sourceType: 'OVERRIDE' }),
    ]);

    applyDefaultVisaToSettings(settings, defaultVisa);
    
    const cObj = countryRaw.toObject();
    applyVisaConfigToCountry(cObj, overrideVisa);

    setDynamicCountryResponseHeaders(res);
    res.json({
      success: true,
      country: resolveCountryDoc(cObj, settings),
      display: resolveDisplayToggles(settings),
      documentCatalog: buildDocumentCatalog(settings),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/admin/countries
 * @desc    Add a new country (admin only)
 */
const addCountry = async (req, res) => {
  try {
    const {
      name, flagEmoji, basePrice, governmentFee, processingDays, difficulty,
      visaType, validity, lengthOfStay, entryType, continent, imageUrl, description,
      visaInformation,
      requirements, requiredDocuments, trending, successRate, isActive,
      whyBookNow, includedItems, faqs, howItWorks,
      gstEnabled, gstRate, useGlobalGst,
      excludeDestinationWhyBookNow,
      excludeDestinationIncludedItems,
      excludeDestinationFaqQuestions,
      excludeDestinationHowItWorksTitles,
      excludeDestinationVisaRequirements,
      useCustomVisaTypes,
      customVisaTypes,
      optionalDocuments,
    } = req.body;

    if (!name || !basePrice) {
      return res.status(400).json({ success: false, message: 'Name and service fee are required.' });
    }
    if (!Number.isFinite(Number(basePrice)) || Number(basePrice) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Service Fee must be a valid number greater than or equal to 0.',
      });
    }

    const slug = slugify(name);
    const existing = await Country.findOne({ slug });
    if (existing) {
      return res.status(409).json({ success: false, message: `Country "${name}" already exists.` });
    }

    // Same "matches global = use global" auto-resolution as updateCountry below.
    const settings = await getOrCreateSettings();
    const globalVisaType = String(settings?.globalVisaType ?? '').trim();
    const globalValidity = String(settings?.globalValidity ?? '').trim();
    const globalLengthOfStay = String(settings?.globalLengthOfStay ?? '').trim();
    const globalEntryType = String(settings?.globalEntryType ?? '').trim();
    const globalProcessingDays = String(settings?.globalProcessingDays ?? '').trim();
    const globalBasePrice = Number(settings?.globalBasePrice);
    const globalGovernmentFee = Number(settings?.globalGovernmentFee);
    const globalRequiredDocs = sanitizeGlobalRequiredDocumentEntries(settings?.globalRequiredDocuments)
      .map((item) => item.key);
    const typedVisa = String(visaType ?? '').trim();
    const typedValidity = String(validity ?? '').trim();
    const typedLengthOfStay = String(lengthOfStay ?? '').trim();
    const typedEntryType = String(entryType ?? '').trim();
    const typedProcessingDays = String(processingDays ?? '').trim();
    const parsedBasePrice = Number(basePrice);
    const parsedGovernmentFee = Number.isFinite(Number(governmentFee)) ? Number(governmentFee) : 0;
    const sanitizedVisaInformation = sanitizeVisaInformation(
      visaInformation,
      {
        validity: typedValidity,
        lengthOfStay: typedLengthOfStay,
        entryType: typedEntryType,
      }
    );
    const typedReqDocs = Array.isArray(requiredDocuments)
      ? requiredDocuments.map((k) => String(k ?? '').trim()).filter(Boolean)
      : [];
    const newUseGlobalVisaType = !typedVisa || typedVisa === globalVisaType;
    const newUseGlobalValidity = !typedValidity || typedValidity === globalValidity;
    const newUseGlobalLengthOfStay = !typedLengthOfStay || typedLengthOfStay === globalLengthOfStay;
    const newUseGlobalEntryType = !typedEntryType || typedEntryType === globalEntryType;
    const newUseGlobalProcessingDays = !typedProcessingDays || typedProcessingDays === globalProcessingDays;
    const newUseGlobalBasePrice =
      Number.isFinite(parsedBasePrice) &&
      parsedBasePrice >= 0 &&
      Number.isFinite(globalBasePrice) &&
      globalBasePrice >= 0 &&
      parsedBasePrice === globalBasePrice;
    const newUseGlobalGovernmentFee =
      !Number.isFinite(Number(governmentFee)) ||
      (parsedGovernmentFee >= 0 &&
        Number.isFinite(globalGovernmentFee) &&
        globalGovernmentFee >= 0 &&
        parsedGovernmentFee === globalGovernmentFee);
    // Treat as "same as global" when the typed set equals the global set (ignore order).
    const newUseGlobalRequiredDocuments =
      typedReqDocs.length === 0 ||
      (globalRequiredDocs.length === typedReqDocs.length &&
        new Set(globalRequiredDocs).size === globalRequiredDocs.length &&
        typedReqDocs.every((k) => globalRequiredDocs.includes(k)));

    const country = await Country.create({
      slug,
      name,
      isActive: isActive !== false,
      flagEmoji: flagEmoji || '🌍',
      basePrice: parsedBasePrice,
      useGlobalBasePrice: newUseGlobalBasePrice,
      governmentFee: parsedGovernmentFee >= 0 ? parsedGovernmentFee : 0,
      useGlobalGovernmentFee: newUseGlobalGovernmentFee,
      processingDays: typedProcessingDays || '5-10',
      useGlobalProcessingDays: newUseGlobalProcessingDays,
      difficulty: difficulty || 'moderate',
      visaType: typedVisa || 'Tourist Visa',
      useGlobalVisaType: newUseGlobalVisaType,
      validity: typedValidity,
      useGlobalValidity: newUseGlobalValidity,
      lengthOfStay: typedLengthOfStay,
      useGlobalLengthOfStay: newUseGlobalLengthOfStay,
      entryType: typedEntryType,
      useGlobalEntryType: newUseGlobalEntryType,
      visaInformation: sanitizedVisaInformation,
      continent: continent || 'Global',
      imageUrl: imageUrl || '',
      description: description || '',
      requirements: Array.isArray(requirements) ? requirements.filter(Boolean) : [],
      requiredDocuments: typedReqDocs.length ? typedReqDocs : ['passport'],
      optionalDocuments: Array.isArray(optionalDocuments)
        ? optionalDocuments.map((k) => String(k ?? '').trim()).filter(Boolean)
        : [],
      useGlobalGst: useGlobalGst !== false,
      gstEnabled: gstEnabled !== undefined ? Boolean(gstEnabled) : undefined,
      gstRate: gstRate !== undefined ? (Number.isFinite(Number(gstRate)) ? Number(gstRate) : 0) : undefined,
      useGlobalRequiredDocuments: newUseGlobalRequiredDocuments,
      trending: Boolean(trending),
      successRate: Number(successRate) || 80,
      whyBookNow: sanitizeStringList(whyBookNow),
      includedItems: sanitizeIncludedItemsList(includedItems),
      faqs: sanitizeFaqList(faqs),
      howItWorks: sanitizeHowItWorksList(howItWorks),
      excludeDestinationWhyBookNow: sanitizeExcludeKeys(excludeDestinationWhyBookNow),
      excludeDestinationIncludedItems: sanitizeExcludeKeys(excludeDestinationIncludedItems),
      excludeDestinationFaqQuestions: sanitizeExcludeKeys(excludeDestinationFaqQuestions),
      excludeDestinationHowItWorksTitles: sanitizeExcludeKeys(excludeDestinationHowItWorksTitles),
      excludeDestinationVisaRequirements: sanitizeExcludeKeys(excludeDestinationVisaRequirements),
      useCustomVisaTypes: Boolean(useCustomVisaTypes),
      customVisaTypes: Array.isArray(customVisaTypes) ? customVisaTypes : [],
    });

    res.status(201).json({ success: true, country });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   PUT /api/admin/countries/:id
 * @desc    Update a country (admin only)
 */
const updateCountry = async (req, res) => {
  try {
    const {
      name, flagEmoji, basePrice, governmentFee, processingDays, difficulty,
      visaType, validity, lengthOfStay, entryType, continent, imageUrl, description,
      visaInformation,
      requirements, requiredDocuments, optionalDocuments, trending, successRate, isActive,
      whyBookNow, includedItems, faqs, howItWorks,
      gstEnabled, gstRate, useGlobalGst,
      excludeDestinationWhyBookNow,
      excludeDestinationIncludedItems,
      excludeDestinationFaqQuestions,
      excludeDestinationHowItWorksTitles,
      excludeDestinationVisaRequirements,
      customVisaTypes, useCustomVisaTypes,
    } = req.body;

    const country = await findCountry(req.params.id);
    if (!country) return res.status(404).json({ success: false, message: 'Country not found' });

    const prevCountrySnapshot = {
      name: country.name,
      isActive: country.isActive !== false,
      visaType: country.visaType || 'Global default',
      validity: country.validity || 'Global default',
      processingDays: country.processingDays || 'Global default',
      lengthOfStay: country.lengthOfStay || 'Global default',
      entryType: country.entryType || 'Global default',
    };

    if (name && name !== country.name) {
      country.slug = slugify(name);
    }
    if (name !== undefined) country.name = name;
    if (isActive !== undefined) country.isActive = Boolean(isActive);
    if (flagEmoji !== undefined) country.flagEmoji = flagEmoji;
    if (difficulty !== undefined) country.difficulty = difficulty;
    // Visa Type / Validity / Processing Days are part of the universal control system. The save logic:
    //   • If the admin clears the field → flip `useGlobal*` = true so the country
    //     falls back to the global default again.
    //   • If the admin types something that matches the current global → same as above
    //     (no point in storing a redundant override).
    //   • If the admin types something different → mark as a per-country override.
    if (
      basePrice !== undefined ||
      governmentFee !== undefined ||
      visaType !== undefined ||
      validity !== undefined ||
      lengthOfStay !== undefined ||
      entryType !== undefined ||
      processingDays !== undefined
    ) {
      const settings = await getOrCreateSettings();
      const globalVisaType = String(settings?.globalVisaType ?? '').trim();
      const globalValidity = String(settings?.globalValidity ?? '').trim();
      const globalLengthOfStay = String(settings?.globalLengthOfStay ?? '').trim();
      const globalEntryType = String(settings?.globalEntryType ?? '').trim();
      const globalProcessingDays = String(settings?.globalProcessingDays ?? '').trim();
      const globalBasePrice = Number(settings?.globalBasePrice);
      const globalGovernmentFee = Number(settings?.globalGovernmentFee);
      if (basePrice !== undefined) {
        const parsed = Number(basePrice);
        if (!Number.isFinite(parsed) || parsed < 0) {
          return res.status(400).json({
            success: false,
            message: 'Service Fee must be a valid number greater than or equal to 0.',
          });
        }
        if (Number.isFinite(globalBasePrice) && globalBasePrice >= 0 && parsed === globalBasePrice) {
          country.useGlobalBasePrice = true;
          country.basePrice = parsed;
        } else {
          country.useGlobalBasePrice = false;
          country.basePrice = parsed;
        }
      }
      if (governmentFee !== undefined) {
        const parsed = Number(governmentFee);
        if (!Number.isFinite(parsed) || parsed < 0) {
          return res.status(400).json({
            success: false,
            message: 'Government Fee must be a valid number greater than or equal to 0.',
          });
        }
        if (Number.isFinite(globalGovernmentFee) && globalGovernmentFee >= 0 && parsed === globalGovernmentFee) {
          country.useGlobalGovernmentFee = true;
          country.governmentFee = parsed;
        } else {
          country.useGlobalGovernmentFee = false;
          country.governmentFee = parsed;
        }
      }
      if (visaType !== undefined) {
        const typed = String(visaType ?? '').trim();
        if (!typed || typed === globalVisaType) {
          country.useGlobalVisaType = true;
          if (typed) country.visaType = typed;
        } else {
          country.useGlobalVisaType = false;
          country.visaType = typed;
        }
      }
      if (validity !== undefined) {
        const typed = String(validity ?? '').trim();
        if (!typed || typed === globalValidity) {
          country.useGlobalValidity = true;
          if (typed) country.validity = typed;
        } else {
          country.useGlobalValidity = false;
          country.validity = typed;
        }
      }
      if (lengthOfStay !== undefined) {
        const typed = String(lengthOfStay ?? '').trim();
        if (!typed || typed === globalLengthOfStay) {
          country.useGlobalLengthOfStay = true;
          if (typed) country.lengthOfStay = typed;
        } else {
          country.useGlobalLengthOfStay = false;
          country.lengthOfStay = typed;
        }
      }
      if (entryType !== undefined) {
        const typed = String(entryType ?? '').trim();
        if (!typed || typed === globalEntryType) {
          country.useGlobalEntryType = true;
          if (typed) country.entryType = typed;
        } else {
          country.useGlobalEntryType = false;
          country.entryType = typed;
        }
      }
      if (processingDays !== undefined) {
        const typed = String(processingDays ?? '').trim();
        if (!typed || typed === globalProcessingDays) {
          country.useGlobalProcessingDays = true;
          if (typed) country.processingDays = typed;
        } else {
          country.useGlobalProcessingDays = false;
          country.processingDays = typed;
        }
      }
    }
    if (useGlobalGst !== undefined) country.useGlobalGst = Boolean(useGlobalGst);
    if (gstEnabled !== undefined) country.gstEnabled = Boolean(gstEnabled);
    if (gstRate !== undefined) {
      const parsedRate = Number(gstRate);
      country.gstRate = Number.isFinite(parsedRate) && parsedRate >= 0 ? parsedRate : 0;
    }
    if (continent !== undefined) country.continent = continent;
    if (imageUrl !== undefined) country.imageUrl = imageUrl;
    if (description !== undefined) country.description = description;
    if (Array.isArray(requirements)) country.requirements = requirements.filter(Boolean);
    // Required Documents — universal control: same auto-resolve rules.
    //   • Empty array OR equal-set to global → useGlobalRequiredDocuments = true
    //   • Anything else (different members) → per-country override
    if (Array.isArray(requiredDocuments)) {
      const settings = await getOrCreateSettings();
      const globalDocs = sanitizeGlobalRequiredDocumentEntries(settings?.globalRequiredDocuments)
        .map((item) => item.key);
      const typed = requiredDocuments.map((k) => String(k ?? '').trim()).filter(Boolean);
      const sameAsGlobal =
        typed.length === 0 ||
        (globalDocs.length === typed.length &&
          new Set(globalDocs).size === globalDocs.length &&
          typed.every((k) => globalDocs.includes(k)));
      if (sameAsGlobal) {
        country.useGlobalRequiredDocuments = true;
        // Still persist the typed list so the override snapshot stays accurate.
        if (typed.length) country.requiredDocuments = typed;
      } else {
        country.useGlobalRequiredDocuments = false;
        country.requiredDocuments = typed;
      }
    }
    if (Array.isArray(optionalDocuments)) {
      country.optionalDocuments = optionalDocuments.map((k) => String(k ?? '').trim()).filter(Boolean);
    }
    if (visaInformation !== undefined) {
      country.visaInformation = sanitizeVisaInformation(visaInformation, {
        validity: country.validity,
        lengthOfStay: country.lengthOfStay,
        entryType: country.entryType,
      });
    }
    if (trending !== undefined) country.trending = Boolean(trending);
    if (successRate !== undefined) country.successRate = Number(successRate);
    if (whyBookNow !== undefined) country.whyBookNow = sanitizeStringList(whyBookNow);
    if (includedItems !== undefined) country.includedItems = sanitizeIncludedItemsList(includedItems);
    if (faqs !== undefined) country.faqs = sanitizeFaqList(faqs);
    if (howItWorks !== undefined) country.howItWorks = sanitizeHowItWorksList(howItWorks);
    if (excludeDestinationWhyBookNow !== undefined) {
      country.excludeDestinationWhyBookNow = sanitizeExcludeKeys(excludeDestinationWhyBookNow);
    }
    if (excludeDestinationIncludedItems !== undefined) {
      country.excludeDestinationIncludedItems = sanitizeExcludeKeys(excludeDestinationIncludedItems);
    }
    if (excludeDestinationFaqQuestions !== undefined) {
      country.excludeDestinationFaqQuestions = sanitizeExcludeKeys(excludeDestinationFaqQuestions);
    }
    if (excludeDestinationHowItWorksTitles !== undefined) {
      country.excludeDestinationHowItWorksTitles = sanitizeExcludeKeys(excludeDestinationHowItWorksTitles);
    }
    if (excludeDestinationVisaRequirements !== undefined) {
      country.excludeDestinationVisaRequirements = sanitizeExcludeKeys(excludeDestinationVisaRequirements);
    }
    if (useCustomVisaTypes !== undefined) country.useCustomVisaTypes = Boolean(useCustomVisaTypes);
    if (customVisaTypes !== undefined) {
      country.customVisaTypes = Array.isArray(customVisaTypes)
        ? customVisaTypes.map((vt) => ({
            id: String(vt?.id ?? new mongoose.Types.ObjectId().toString()),
            name: String(vt?.name ?? '').trim(),
            active: vt?.active !== false,
          }))
        : [];
    }

    await country.save();
    const settings = await getOrCreateSettings();

    const countryChanges = [];
    if (isActive !== undefined && prevCountrySnapshot.isActive !== Boolean(isActive)) {
      countryChanges.push({
        field: 'Website Status',
        from: prevCountrySnapshot.isActive ? 'Active' : 'Hidden',
        to: Boolean(isActive) ? 'Active' : 'Hidden',
      });
    }
    if (visaType !== undefined && String(prevCountrySnapshot.visaType) !== String(country.visaType || 'Global default')) {
      countryChanges.push({ field: 'Visa Type', from: prevCountrySnapshot.visaType, to: country.visaType || 'Global default' });
    }
    if (validity !== undefined && String(prevCountrySnapshot.validity) !== String(country.validity || 'Global default')) {
      countryChanges.push({ field: 'Validity', from: prevCountrySnapshot.validity, to: country.validity || 'Global default' });
    }
    if (processingDays !== undefined && String(prevCountrySnapshot.processingDays) !== String(country.processingDays || 'Global default')) {
      countryChanges.push({ field: 'Processing Days', from: prevCountrySnapshot.processingDays, to: country.processingDays || 'Global default' });
    }
    if (lengthOfStay !== undefined && String(prevCountrySnapshot.lengthOfStay) !== String(country.lengthOfStay || 'Global default')) {
      countryChanges.push({ field: 'Length of Stay', from: prevCountrySnapshot.lengthOfStay, to: country.lengthOfStay || 'Global default' });
    }
    if (entryType !== undefined && String(prevCountrySnapshot.entryType) !== String(country.entryType || 'Global default')) {
      countryChanges.push({ field: 'Entry Type', from: prevCountrySnapshot.entryType, to: country.entryType || 'Global default' });
    }

    res.locals.auditMeta = {
      module: 'countries',
      sectionKey: 'visa-details-table',
      sectionLabel: 'Body → Cards → Country Visa Details',
      action: isActive !== undefined && countryChanges.length === 1 && countryChanges[0].field === 'Website Status'
        ? (Boolean(isActive) ? 'country.activated' : 'country.deactivated')
        : 'country.updated',
      summary:
        isActive !== undefined && countryChanges.length === 1 && countryChanges[0].field === 'Website Status'
          ? `${Boolean(isActive) ? 'Activated' : 'Hidden'} country ${country.name}`
          : `Updated Visa Details for ${country.name}`,
      targetType: 'Country',
      targetId: String(country._id),
      severity: 'important',
      changes: countryChanges,
    };

    res.json({
      success: true,
      country: resolveCountryDoc(country, settings),
      documentCatalog: buildDocumentCatalog(settings),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   DELETE /api/admin/countries/:id
 * @desc    Delete a country (admin only)
 */
const deleteCountry = async (req, res) => {
  try {
    let country;
    if (mongoose.Types.ObjectId.isValid(req.params.id)) {
      country = await Country.findByIdAndDelete(req.params.id);
    } else {
      country = await Country.findOneAndDelete({ slug: req.params.id });
    }
    if (!country) return res.status(404).json({ success: false, message: 'Country not found' });
    res.json({ success: true, message: 'Country deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/countries/:id/visit
 * @desc    Increment visit metrics for a single country
 */
const trackCountryVisit = async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, message: 'Country id is required.' });
    }

    const filter = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id.toLowerCase() };
    const country = await Country.findOneAndUpdate(
      filter,
      {
        $inc: { visitCount: 1 },
        $set: { lastVisitedAt: new Date() },
      },
      {
        returnDocument: 'after',
        projection: { _id: 1, slug: 1, visitCount: 1, lastVisitedAt: 1, isActive: 1 },
      }
    ).lean();

    if (!country) {
      return res.status(404).json({ success: false, message: 'Country not found.' });
    }

    return res.json({
      success: true,
      country: {
        _id: country._id,
        slug: country.slug,
        visitCount: Number(country.visitCount || 0),
        lastVisitedAt: country.lastVisitedAt || null,
        isActive: country.isActive !== false,
      },
    });
  } catch (err) {
    console.error('trackCountryVisit error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   GET /api/countries/popular
 * @desc    Return the most-visited active countries for the homepage
 */
const getPopularCountries = async (req, res) => {
  try {
    const limit = normalizePopularCountriesLimit(req.query.limit);
    const cardOnly = req.query.cardOnly === '1' || req.query.cardOnly === 'true';
    const countryProjection = cardOnly
      ? {
          faqs: 0,
          howItWorks: 0,
          includedItems: 0,
          whyBookNow: 0,
          description: 0,
          visaInformation: 0,
          requirements: 0,
        }
      : undefined;

    const [rawCountries, paymentAgg, settings, defaultVisa, overrides] = await Promise.all([
      Country.find({ isActive: { $ne: false } }, countryProjection).lean(),
      Application.aggregate([
        { $match: { paymentStatus: 'completed' } },
        { $group: { _id: '$countryId', count: { $sum: 1 } } },
      ]),
      getOrCreateSettings(),
      VisaConfiguration.findOne({ sourceType: 'DEFAULT' }).lean(),
      VisaConfiguration.find({ sourceType: 'OVERRIDE' }).lean(),
    ]);

    const paymentCountByKey = new Map();
    for (const row of paymentAgg) {
      if (row?._id) {
        paymentCountByKey.set(String(row._id), Number(row.count || 0));
      }
    }

    const toTs = (val) => (val ? new Date(val).getTime() || 0 : 0);

    const enriched = rawCountries.map((country) => {
      const slugKey = country.slug ? String(country.slug) : '';
      const idKey = String(country._id);
      const slugCount = slugKey ? paymentCountByKey.get(slugKey) || 0 : 0;
      const idCount = idKey && idKey !== slugKey ? paymentCountByKey.get(idKey) || 0 : 0;
      const paymentCount = slugCount + idCount;
      const visitCount = Number(country.visitCount || 0);
      return {
        ...country,
        paymentCount,
        popularityScore: paymentCount * 1000 + visitCount,
      };
    });

    enriched.sort((a, b) => {
      if (b.paymentCount !== a.paymentCount) return b.paymentCount - a.paymentCount;
      const visitDiff = Number(b.visitCount || 0) - Number(a.visitCount || 0);
      if (visitDiff !== 0) return visitDiff;
      const lastVisitDiff = toTs(b.lastVisitedAt) - toTs(a.lastVisitedAt);
      if (lastVisitDiff !== 0) return lastVisitDiff;
      const updatedDiff = toTs(b.updatedAt) - toTs(a.updatedAt);
      if (updatedDiff !== 0) return updatedDiff;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });

    const countries = enriched.slice(0, limit);

    applyDefaultVisaToSettings(settings, defaultVisa);
    const overridesMap = {};
    overrides.forEach((override) => {
      overridesMap[String(override.countryId)] = override;
    });

    const resolved = countries.map((country) => {
      const cObj = { ...country };
      const overrideVisa = overridesMap[String(country._id)];
      applyVisaConfigToCountry(cObj, overrideVisa);
      return resolveCountryDoc(cObj, settings);
    });

    setDynamicCountryResponseHeaders(res);
    return res.json({
      success: true,
      countries: resolved,
      display: resolveDisplayToggles(settings),
      documentCatalog: buildDocumentCatalog(settings),
    });
  } catch (err) {
    console.error('getPopularCountries error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/admin/countries/visibility
 * @desc    Bulk update country public visibility
 * @access  Admin
 * @body    { isActive: boolean }
 */
const bulkUpdateCountryVisibility = async (req, res) => {
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'isActive (boolean) is required.',
    });
  }
  try {
    const result = await Country.updateMany({}, { $set: { isActive } });
    res.json({
      success: true,
      isActive,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: isActive
        ? 'All countries are now visible on the public site.'
        : 'All countries are now hidden from the public site.',
    });
  } catch (err) {
    console.error('bulkUpdateCountryVisibility error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/countries/:id/reset-popularity
 * @desc    Reset one country's visit metrics
 */
const resetCountryPopularity = async (req, res) => {
  try {
    const country = await findCountry(req.params.id);
    if (!country) {
      return res.status(404).json({ success: false, message: 'Country not found' });
    }

    country.visitCount = 0;
    country.lastVisitedAt = null;
    await country.save();

    const settings = await getOrCreateSettings();
    return res.json({
      success: true,
      country: resolveCountryDoc(country, settings),
      message: `Popularity reset for ${country.name}.`,
    });
  } catch (err) {
    console.error('resetCountryPopularity error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/admin/countries/reset-popularity
 * @desc    Reset every country's visit metrics
 */
const resetAllCountryPopularity = async (_req, res) => {
  try {
    const result = await Country.updateMany(
      {},
      {
        $set: {
          visitCount: 0,
          lastVisitedAt: null,
        },
      }
    );

    return res.json({
      success: true,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: 'Popularity reset for all countries.',
    });
  } catch (err) {
    console.error('resetAllCountryPopularity error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/admin/countries/upload-image
 * @desc    Upload a country banner image (admin only)
 */
const uploadCountryImage = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file provided.' });
  }
  try {
    const { uploadToFirebase } = require('../utils/uploadOptimizer');
    const path = require('path');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const filename = `country-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    const firebaseUrl = await uploadToFirebase(req.file.buffer, filename, req.file.mimetype, {
      allowLocalFallback: true,
    });
    res.json({ success: true, url: firebaseUrl });
  } catch (error) {
    console.error('uploadCountryImage error:', error);
    res.status(500).json({ success: false, message: error.message || 'Error uploading image to cloud storage' });
  }
};

/**
 * @route   POST /api/admin/countries/refresh-unsplash-images
 * @desc    Fetch Unsplash URLs for a batch of countries (uses Settings + env for Access Key)
 * @access  Admin
 * @body    { onlyMissing?: boolean, onlyTrending?: boolean, skip?: number, limit?: number, accessKey?: string }  limit max 50; onlyTrending targets landing "featured" rows (`trending: true`); accessKey optional override
 */
const refreshUnsplashCountryImages = async (req, res) => {
  try {
    const onlyMissing = Boolean(req.body?.onlyMissing);
    const onlyTrending = Boolean(req.body?.onlyTrending);
    const onlyActive = Boolean(req.body?.onlyActive);
    const skip = Math.max(0, parseInt(String(req.body?.skip ?? '0'), 10) || 0);
    const rawLimit = parseInt(String(req.body?.limit ?? '25'), 10);
    const limit = Math.min(50, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 25));

    const accessKeyOverride = typeof req.body?.accessKey === 'string' ? req.body.accessKey : '';

    const result = await processUnsplashCountryImageBatch({
      onlyMissing,
      onlyTrending,
      onlyActive,
      skip,
      limit,
      accessKeyOverride,
    });
    if (!result.success) {
      return res.status(400).json(result);
    }
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('refreshUnsplashCountryImages:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   GET /api/admin/control/country-defaults
 * @desc    Universal Visa Type + Validity currently applied as the global default
 *          for every country whose override is disabled. Powers the "Update Visa
 *          Type" and "Update Validity" cards in Admin → Controls.
 * @access  Admin
 */
const getGlobalCountryDefaults = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const totalCountries = await Country.countDocuments();
    const activeCountries = await Country.find({ isActive: { $ne: false } }).select('_id name').lean();
    const activeCountryIds = activeCountries.map((country) => String(country?._id ?? '').trim()).filter(Boolean);
    const serviceFeeCountryOverrides = normalizeServiceFeeCountryOverrides(
      settings?.serviceFeeCountryOverrides,
      activeCountryIds
    );
    if (
      serializeServiceFeeCountryOverrides(serviceFeeCountryOverrides) !==
      serializeServiceFeeCountryOverrides(settings?.serviceFeeCountryOverrides || [])
    ) {
      settings.serviceFeeCountryOverrides = serviceFeeCountryOverrides;
      await settings.save();
    }
    const governmentFeeCountryOverrides = normalizeServiceFeeCountryOverrides(
      settings?.governmentFeeCountryOverrides,
      activeCountryIds
    );
    if (
      serializeServiceFeeCountryOverrides(governmentFeeCountryOverrides) !==
      serializeServiceFeeCountryOverrides(settings?.governmentFeeCountryOverrides || [])
    ) {
      settings.governmentFeeCountryOverrides = governmentFeeCountryOverrides;
      await settings.save();
    }
    const usingGlobalBasePrice = await Country.countDocuments({
      useGlobalBasePrice: true,
    });
    const usingGlobalGovernmentFee = await Country.countDocuments({
      $or: [{ useGlobalGovernmentFee: { $exists: false } }, { useGlobalGovernmentFee: true }],
    });
    const usingGlobalVisaType = await Country.countDocuments({
      $or: [{ useGlobalVisaType: { $exists: false } }, { useGlobalVisaType: true }],
    });
    const usingGlobalValidity = await Country.countDocuments({
      $or: [{ useGlobalValidity: { $exists: false } }, { useGlobalValidity: true }],
    });
    const usingGlobalLengthOfStay = await Country.countDocuments({
      $or: [{ useGlobalLengthOfStay: { $exists: false } }, { useGlobalLengthOfStay: true }],
    });
    const usingGlobalEntryType = await Country.countDocuments({
      $or: [{ useGlobalEntryType: { $exists: false } }, { useGlobalEntryType: true }],
    });
    const usingGlobalProcessingDays = await Country.countDocuments({
      $or: [{ useGlobalProcessingDays: { $exists: false } }, { useGlobalProcessingDays: true }],
    });
    const usingGlobalRequiredDocuments = await Country.countDocuments({
      $or: [{ useGlobalRequiredDocuments: { $exists: false } }, { useGlobalRequiredDocuments: true }],
    });
    const globalRequiredDocumentEntries = sanitizeGlobalRequiredDocumentEntries(settings?.globalRequiredDocuments);
    const globalRequiredDocuments = globalRequiredDocumentEntries.map((item) => item.key);
    const globalOptionalDocumentEntries = sanitizeGlobalOptionalDocumentEntries(settings?.globalOptionalDocuments);
    const globalOptionalDocuments = globalOptionalDocumentEntries.map((item) => item.key);
    res.json({
      success: true,
      defaults: {
        globalBasePrice:
          Number.isFinite(Number(settings?.globalBasePrice)) && Number(settings?.globalBasePrice) >= 0
            ? Number(settings?.globalBasePrice)
            : null,
        globalBasePriceVisibility: {
          applyToAllActiveCountries: settings?.globalBasePriceVisibility?.applyToAllActiveCountries !== false,
          selectedCountries: normalizeControlSelectedCountries(settings?.globalBasePriceVisibility?.selectedCountries),
        },
        serviceFeeScopeValues: {
          all: Number.isFinite(Number(settings?.serviceFeeScopeValues?.all))
            ? Number(settings.serviceFeeScopeValues.all)
            : Number.isFinite(Number(settings?.globalBasePrice))
              ? Number(settings.globalBasePrice)
              : null,
          single: Number.isFinite(Number(settings?.serviceFeeScopeValues?.single))
            ? Number(settings.serviceFeeScopeValues.single)
            : null,
          some: Number.isFinite(Number(settings?.serviceFeeScopeValues?.some))
            ? Number(settings.serviceFeeScopeValues.some)
            : null,
        },
        serviceFeeScopeTargets: normalizeFeeScopeTargetConfig(
          settings?.serviceFeeScopeTargets,
          activeCountryIds
        ),
        serviceFeeCountryOverrides: formatServiceFeeCountryOverrideRows(
          serviceFeeCountryOverrides,
          activeCountries
        ),
        globalGovernmentFee:
          Number.isFinite(Number(settings?.globalGovernmentFee)) && Number(settings?.globalGovernmentFee) >= 0
            ? Number(settings?.globalGovernmentFee)
            : null,
        globalGovernmentFeeVisibility: {
          applyToAllActiveCountries: settings?.globalGovernmentFeeVisibility?.applyToAllActiveCountries !== false,
          selectedCountries: normalizeControlSelectedCountries(settings?.globalGovernmentFeeVisibility?.selectedCountries),
        },
        governmentFeeScopeValues: {
          all: Number.isFinite(Number(settings?.governmentFeeScopeValues?.all))
            ? Number(settings.governmentFeeScopeValues.all)
            : Number.isFinite(Number(settings?.globalGovernmentFee))
              ? Number(settings.globalGovernmentFee)
              : null,
          single: Number.isFinite(Number(settings?.governmentFeeScopeValues?.single))
            ? Number(settings.governmentFeeScopeValues.single)
            : null,
          some: Number.isFinite(Number(settings?.governmentFeeScopeValues?.some))
            ? Number(settings.governmentFeeScopeValues.some)
            : null,
        },
        governmentFeeScopeTargets: normalizeFeeScopeTargetConfig(
          settings?.governmentFeeScopeTargets,
          activeCountryIds
        ),
        governmentFeeCountryOverrides: formatServiceFeeCountryOverrideRows(
          governmentFeeCountryOverrides,
          activeCountries
        ),
        globalVisaType: String(settings?.globalVisaType ?? '').trim(),
        visaTypeScopeValues: normalizeScopedTextConfig(
          settings?.visaTypeScopeValues,
          settings?.globalVisaType
        ),
        visaTypeScopeTargets: normalizeScopedTargetConfig(
          settings?.visaTypeScopeTargets,
          activeCountryIds
        ),
        visaTypeSingleCountryOverrides: normalizeVisaTypeSingleCountryOverrides(
          Array.isArray(settings?.visaTypeSingleCountryOverrides) && settings.visaTypeSingleCountryOverrides.length > 0
            ? settings.visaTypeSingleCountryOverrides
            : settings?.visaTypeScopeTargets?.singleCountryId && settings?.visaTypeScopeValues?.single
              ? [{ countryId: settings.visaTypeScopeTargets.singleCountryId, visaType: settings.visaTypeScopeValues.single }]
              : [],
          activeCountryIds
        ),
        globalValidity: String(settings?.globalValidity ?? '').trim(),
        validityScopeValues: normalizeScopedTextConfig(
          settings?.validityScopeValues,
          settings?.globalValidity
        ),
        validityScopeTargets: normalizeScopedTargetConfig(
          settings?.validityScopeTargets,
          activeCountryIds
        ),
        validitySingleCountryOverrides: normalizeValiditySingleCountryOverrides(
          Array.isArray(settings?.validitySingleCountryOverrides) && settings.validitySingleCountryOverrides.length > 0
            ? settings.validitySingleCountryOverrides
            : settings?.validityScopeTargets?.singleCountryId && settings?.validityScopeValues?.single
              ? [{ countryId: settings.validityScopeTargets.singleCountryId, validity: settings.validityScopeValues.single }]
              : [],
          activeCountryIds
        ),
        globalLengthOfStay: String(settings?.globalLengthOfStay ?? '').trim(),
        lengthOfStayScopeValues: normalizeScopedTextConfig(
          settings?.lengthOfStayScopeValues,
          settings?.globalLengthOfStay
        ),
        lengthOfStayScopeTargets: normalizeScopedTargetConfig(
          settings?.lengthOfStayScopeTargets,
          activeCountryIds
        ),
        lengthOfStaySingleCountryOverrides: normalizeLengthOfStaySingleCountryOverrides(
          Array.isArray(settings?.lengthOfStaySingleCountryOverrides) && settings.lengthOfStaySingleCountryOverrides.length > 0
            ? settings.lengthOfStaySingleCountryOverrides
            : settings?.lengthOfStayScopeTargets?.singleCountryId && settings?.lengthOfStayScopeValues?.single
              ? [{ countryId: settings.lengthOfStayScopeTargets.singleCountryId, lengthOfStay: settings.lengthOfStayScopeValues.single }]
              : [],
          activeCountryIds
        ),
        globalEntryType: String(settings?.globalEntryType ?? '').trim(),
        entryTypeScopeValues: normalizeScopedTextConfig(
          settings?.entryTypeScopeValues,
          settings?.globalEntryType
        ),
        entryTypeScopeTargets: normalizeScopedTargetConfig(
          settings?.entryTypeScopeTargets,
          activeCountryIds
        ),
        entryTypeSingleCountryOverrides: normalizeEntryTypeSingleCountryOverrides(
          Array.isArray(settings?.entryTypeSingleCountryOverrides) && settings.entryTypeSingleCountryOverrides.length > 0
            ? settings.entryTypeSingleCountryOverrides
            : settings?.entryTypeScopeTargets?.singleCountryId && settings?.entryTypeScopeValues?.single
              ? [{ countryId: settings.entryTypeScopeTargets.singleCountryId, entryType: settings.entryTypeScopeValues.single }]
              : [],
          activeCountryIds
        ),
        globalEntryTypeVisibility: {
          applyToAllActiveCountries: settings?.globalEntryTypeVisibility?.applyToAllActiveCountries !== false,
          selectedCountries: normalizeControlSelectedCountries(settings?.globalEntryTypeVisibility?.selectedCountries),
        },
        globalProcessingDays: String(settings?.globalProcessingDays ?? '').trim(),
        processingDaysScopeValues: normalizeScopedTextConfig(
          settings?.processingDaysScopeValues,
          settings?.globalProcessingDays
        ),
        processingDaysScopeTargets: normalizeScopedTargetConfig(
          settings?.processingDaysScopeTargets,
          activeCountryIds
        ),
        processingDaysSingleCountryOverrides: normalizeProcessingDaysSingleCountryOverrides(
          Array.isArray(settings?.processingDaysSingleCountryOverrides) && settings.processingDaysSingleCountryOverrides.length > 0
            ? settings.processingDaysSingleCountryOverrides
            : settings?.processingDaysScopeTargets?.singleCountryId && settings?.processingDaysScopeValues?.single
              ? [{ countryId: settings.processingDaysScopeTargets.singleCountryId, processingDays: settings.processingDaysScopeValues.single }]
              : [],
          activeCountryIds
        ),
        globalProcessingDaysVisibility: {
          applyToAllActiveCountries: settings?.globalProcessingDaysVisibility?.applyToAllActiveCountries !== false,
          selectedCountries: normalizeControlSelectedCountries(settings?.globalProcessingDaysVisibility?.selectedCountries),
        },
        globalRequiredDocuments,
        globalRequiredDocumentEntries,
        globalOptionalDocuments,
        globalOptionalDocumentEntries,
        globalOptionalDocumentsConfigured: settings?.globalOptionalDocumentsConfigured === true,
        documentSectionCopy: resolveDocumentSectionCopy(settings),
      },
      display: resolveDisplayToggles(settings),
      documentCatalog: buildDocumentCatalog(settings, true),
      stats: {
        totalCountries,
        usingGlobalBasePrice,
        usingGlobalGovernmentFee,
        usingGlobalVisaType,
        usingGlobalValidity,
        usingGlobalLengthOfStay,
        usingGlobalEntryType,
        usingGlobalProcessingDays,
        usingGlobalRequiredDocuments,
        overridingBasePrice: Math.max(0, totalCountries - usingGlobalBasePrice),
        overridingGovernmentFee: Math.max(0, totalCountries - usingGlobalGovernmentFee),
        overridingVisaType: Math.max(0, totalCountries - usingGlobalVisaType),
        overridingValidity: Math.max(0, totalCountries - usingGlobalValidity),
        overridingLengthOfStay: Math.max(0, totalCountries - usingGlobalLengthOfStay),
        overridingEntryType: Math.max(0, totalCountries - usingGlobalEntryType),
        overridingProcessingDays: Math.max(0, totalCountries - usingGlobalProcessingDays),
        overridingRequiredDocuments: Math.max(0, totalCountries - usingGlobalRequiredDocuments),
      },
    });
  } catch (err) {
    console.error('[control] getGlobalCountryDefaults error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   GET /api/admin/service-fee-overrides
 * @desc    Fetch all active per-country service-fee overrides
 * @access  Admin
 */
const getServiceFeeCountryOverrides = async (_req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const { activeCountries, overrides } = await hydrateServiceFeeCountryOverrides(settings);
    return res.json({
      success: true,
      overrides: formatServiceFeeCountryOverrideRows(overrides, activeCountries),
    });
  } catch (err) {
    console.error('[control] getServiceFeeCountryOverrides error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   PUT /api/admin/service-fee-overrides/:countryId
 * @desc    Create/update a single-country service-fee override
 * @access  Admin
 */
const upsertServiceFeeCountryOverride = async (req, res) => {
  try {
    const countryId = String(req.params?.countryId ?? '').trim();
    const amount = Number(req.body?.amount);
    if (!mongoose.Types.ObjectId.isValid(countryId)) {
      return res.status(400).json({ success: false, message: 'Invalid country id.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Service fee must be a positive number.' });
    }

    const country = await Country.findOne({ _id: countryId, isActive: { $ne: false } }).select('_id name basePrice');
    if (!country) {
      return res.status(404).json({ success: false, message: 'Country not found.' });
    }

    const settings = await getOrCreateSettings();
    const { activeCountries, overrides } = await hydrateServiceFeeCountryOverrides(settings);
    const nextOverrides = [
      ...overrides.filter((item) => item.countryId !== countryId),
      { countryId, amount, updatedAt: new Date() },
    ];
    const normalizedOverrides = normalizeServiceFeeCountryOverrides(
      nextOverrides,
      activeCountries.map((item) => String(item?._id ?? '').trim())
    );

    settings.serviceFeeCountryOverrides = normalizedOverrides;
    await settings.save();

    await Country.updateOne(
      { _id: countryId, isActive: { $ne: false } },
      {
        $set: {
          useGlobalBasePrice: false,
          basePrice: amount,
        },
      }
    );

    return res.json({
      success: true,
      message: `${country.name} service fee updated successfully.`,
      overrides: formatServiceFeeCountryOverrideRows(normalizedOverrides, activeCountries),
    });
  } catch (err) {
    console.error('[control] upsertServiceFeeCountryOverride error:', err);
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   DELETE /api/admin/service-fee-overrides/:countryId
 * @desc    Remove one single-country service-fee override and fall back to global fee
 * @access  Admin
 */
const removeServiceFeeCountryOverride = async (req, res) => {
  try {
    const countryId = String(req.params?.countryId ?? '').trim();
    if (!mongoose.Types.ObjectId.isValid(countryId)) {
      return res.status(400).json({ success: false, message: 'Invalid country id.' });
    }

    const country = await Country.findOne({ _id: countryId, isActive: { $ne: false } }).select('_id name basePrice');
    if (!country) {
      return res.status(404).json({ success: false, message: 'Country not found.' });
    }

    const settings = await getOrCreateSettings();
    const { activeCountries, overrides } = await hydrateServiceFeeCountryOverrides(settings);
    const nextOverrides = overrides.filter((item) => item.countryId !== countryId);
    if (nextOverrides.length === overrides.length) {
      return res.status(404).json({ success: false, message: 'Service fee override not found.' });
    }

    settings.serviceFeeCountryOverrides = nextOverrides;
    await settings.save();

    const globalBasePrice = Number(settings?.globalBasePrice);
    const fallbackBasePrice =
      Number.isFinite(globalBasePrice) && globalBasePrice >= 0
        ? globalBasePrice
        : Number(country?.basePrice || 0);

    await Country.updateOne(
      { _id: countryId, isActive: { $ne: false } },
      {
        $set: {
          useGlobalBasePrice: true,
          basePrice: fallbackBasePrice,
        },
      }
    );

    return res.json({
      success: true,
      message: `${country.name} now uses the default all-countries service fee again.`,
      overrides: formatServiceFeeCountryOverrideRows(nextOverrides, activeCountries),
    });
  } catch (err) {
    console.error('[control] removeServiceFeeCountryOverride error:', err);
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   GET /api/admin/government-fee-overrides
 * @desc    Fetch all active per-country government-fee overrides
 * @access  Admin
 */
const getGovernmentFeeCountryOverrides = async (_req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const activeCountries = await Country.find({ isActive: { $ne: false } }).select('_id name').lean();
    const activeCountryIds = activeCountries.map((c) => String(c._id).trim()).filter(Boolean);
    const overrides = normalizeServiceFeeCountryOverrides(settings && settings.governmentFeeCountryOverrides, activeCountryIds);
    return res.json({ success: true, overrides: formatServiceFeeCountryOverrideRows(overrides, activeCountries) });
  } catch (err) {
    console.error('[control] getGovernmentFeeCountryOverrides error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   PUT /api/admin/government-fee-overrides/:countryId
 * @access  Admin
 */
const upsertGovernmentFeeCountryOverride = async (req, res) => {
  try {
    const countryId = String(req.params && req.params.countryId ? req.params.countryId : '').trim();
    const amount = Number(req.body && req.body.amount);
    if (!mongoose.Types.ObjectId.isValid(countryId))
      return res.status(400).json({ success: false, message: 'Invalid country id.' });
    if (!Number.isFinite(amount) || amount <= 0)
      return res.status(400).json({ success: false, message: 'Government fee must be a positive number.' });
    const country = await Country.findOne({ _id: countryId, isActive: { $ne: false } }).select('_id name governmentFee');
    if (!country) return res.status(404).json({ success: false, message: 'Country not found.' });
    const settings = await getOrCreateSettings();
    const activeCountries = await Country.find({ isActive: { $ne: false } }).select('_id name').lean();
    const activeCountryIds = activeCountries.map((c) => String(c._id).trim()).filter(Boolean);
    const existing = normalizeServiceFeeCountryOverrides(settings && settings.governmentFeeCountryOverrides, activeCountryIds);
    const nextOverrides = existing.filter((item) => item.countryId !== countryId).concat([{ countryId, amount, updatedAt: new Date() }]);
    settings.governmentFeeCountryOverrides = normalizeServiceFeeCountryOverrides(nextOverrides, activeCountryIds);
    await settings.save();
    await Country.updateOne({ _id: countryId, isActive: { $ne: false } }, { $set: { useGlobalGovernmentFee: false, governmentFee: amount } });
    return res.json({ success: true, message: country.name + ' government fee updated successfully.', overrides: formatServiceFeeCountryOverrideRows(settings.governmentFeeCountryOverrides, activeCountries) });
  } catch (err) {
    console.error('[control] upsertGovernmentFeeCountryOverride error:', err);
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   DELETE /api/admin/government-fee-overrides/:countryId
 * @access  Admin
 */
const removeGovernmentFeeCountryOverride = async (req, res) => {
  try {
    const countryId = String(req.params && req.params.countryId ? req.params.countryId : '').trim();
    if (!mongoose.Types.ObjectId.isValid(countryId))
      return res.status(400).json({ success: false, message: 'Invalid country id.' });
    const country = await Country.findOne({ _id: countryId, isActive: { $ne: false } }).select('_id name governmentFee');
    if (!country) return res.status(404).json({ success: false, message: 'Country not found.' });
    const settings = await getOrCreateSettings();
    const activeCountries = await Country.find({ isActive: { $ne: false } }).select('_id name').lean();
    const activeCountryIds = activeCountries.map((c) => String(c._id).trim()).filter(Boolean);
    const existing = normalizeServiceFeeCountryOverrides(settings && settings.governmentFeeCountryOverrides, activeCountryIds);
    const nextOverrides = existing.filter((item) => item.countryId !== countryId);
    if (nextOverrides.length === existing.length)
      return res.status(404).json({ success: false, message: 'Government fee override not found.' });
    settings.governmentFeeCountryOverrides = nextOverrides;
    await settings.save();
    const globalGovernmentFee = Number(settings && settings.globalGovernmentFee);
    const fallback = Number.isFinite(globalGovernmentFee) && globalGovernmentFee >= 0 ? globalGovernmentFee : Number((country && country.governmentFee) || 0);
    await Country.updateOne({ _id: countryId, isActive: { $ne: false } }, { $set: { useGlobalGovernmentFee: true, governmentFee: fallback } });
    return res.json({ success: true, message: country.name + ' now uses the default all-countries government fee again.', overrides: formatServiceFeeCountryOverrideRows(nextOverrides, activeCountries) });
  } catch (err) {
    console.error('[control] removeGovernmentFeeCountryOverride error:', err);
    return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};



/**
 * @route   POST /api/admin/control/base-price
 * @desc    Set the universal `globalBasePrice` and flip every country's
 *          `useGlobalBasePrice=true`.
 * @access  Admin
 * @body    { basePrice: number }
 */
const updateGlobalBasePrice = async (req, res) => {
  const parsedBasePrice = Number(req.body?.basePrice);
  console.log('[control] updateGlobalBasePrice:', {
    basePrice: req.body?.basePrice,
    admin: req.user?.id || '(none)',
  });
  if (!Number.isFinite(parsedBasePrice) || parsedBasePrice < 0) {
    return res.status(400).json({
      success: false,
      message: 'Service Fee must be a valid number greater than or equal to 0.',
    });
  }
  try {
    const scope = await resolveControlCountryScope(req.body || {});
    const settings = await getOrCreateSettings();
    settings.globalBasePrice = parsedBasePrice;
    settings.globalBasePriceVisibility = {
      applyToAllActiveCountries: scope.applyToAllActiveCountries,
      selectedCountries: scope.selectedCountries,
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalBasePrice: true, basePrice: parsedBasePrice } }
    );
    await applyServiceFeeCountryOverrides(settings);
    res.json({
      success: true,
      globalBasePrice: parsedBasePrice,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Service Fee updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalBasePrice error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/government-fee
 * @desc    Set the universal `globalGovernmentFee` and flip every country's
 *          `useGlobalGovernmentFee=true`.
 * @access  Admin
 * @body    { governmentFee: number }
 */
const updateGlobalGovernmentFee = async (req, res) => {
  const parsedGovernmentFee = Number(req.body?.governmentFee);
  console.log('[control] updateGlobalGovernmentFee:', {
    governmentFee: req.body?.governmentFee,
    admin: req.user?.id || '(none)',
  });
  if (!Number.isFinite(parsedGovernmentFee) || parsedGovernmentFee < 0) {
    return res.status(400).json({
      success: false,
      message: 'Government Fee must be a valid number greater than or equal to 0.',
    });
  }
  try {
    const scope = await resolveControlCountryScope(req.body || {});
    const settings = await getOrCreateSettings();
    settings.globalGovernmentFee = parsedGovernmentFee;
    settings.globalGovernmentFeeVisibility = {
      applyToAllActiveCountries: scope.applyToAllActiveCountries,
      selectedCountries: scope.selectedCountries,
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalGovernmentFee: true, governmentFee: parsedGovernmentFee } }
    );
    res.json({
      success: true,
      globalGovernmentFee: parsedGovernmentFee,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Government Fee updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalGovernmentFee error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   PUT /api/admin/fees/bulk-update
 * @desc    Update service or government fees for all/single/some countries
 * @access  Admin
 * @body    { feeType: "serviceFee"|"governmentFee", scope: "all"|"single"|"some", countryIds?: string[], amount: number }
 */
const updateFeesBulk = async (req, res) => {
  const feeType = String(req.body?.feeType ?? '').trim();
  const amount = Number(req.body?.amount);

  if (!['serviceFee', 'governmentFee'].includes(feeType)) {
    return res.status(400).json({ success: false, message: 'feeType is required.' });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'amount must be a positive number.' });
  }

  try {
    const scope = await resolveFeeBulkScope(req.body || {});
    const settings = await getOrCreateSettings();
    const now = new Date();
    const scopeMessage =
      scope.scope === 'all'
        ? 'all countries'
        : scope.scope === 'single'
          ? 'selected country'
          : 'selected countries';

    if (feeType === 'serviceFee') {
      settings.serviceFeeScopeValues = {
        all: Number.isFinite(Number(settings?.serviceFeeScopeValues?.all))
          ? Number(settings.serviceFeeScopeValues.all)
          : null,
        single: Number.isFinite(Number(settings?.serviceFeeScopeValues?.single))
          ? Number(settings.serviceFeeScopeValues.single)
          : null,
        some: Number.isFinite(Number(settings?.serviceFeeScopeValues?.some))
          ? Number(settings.serviceFeeScopeValues.some)
          : null,
        [scope.scope]: amount,
      };
      settings.serviceFeeScopeTargets = {
        singleCountryId:
          scope.scope === 'single'
            ? String(scope.countryIds[0] || '')
            : String(settings?.serviceFeeScopeTargets?.singleCountryId || ''),
        someCountryIds:
          scope.scope === 'some'
            ? [...scope.countryIds]
            : normalizeControlSelectedCountries(settings?.serviceFeeScopeTargets?.someCountryIds),
      };

      if (scope.scope === 'all') {
        settings.globalBasePrice = amount;
        settings.globalBasePriceVisibility = {
          applyToAllActiveCountries: true,
          selectedCountries: [],
        };
        await settings.save();
        const result = await Country.updateMany(
          { _id: { $in: scope.targetIds } },
          { $set: { useGlobalBasePrice: true, basePrice: amount } }
        );
        await applyServiceFeeCountryOverrides(settings);
        return res.json({
          success: true,
          message: `Service fee updated successfully for ${scopeMessage}`,
          updatedCount: result.modifiedCount ?? result.nModified ?? 0,
        });
      }

      const result = await Country.updateMany(
        { _id: { $in: scope.targetIds } },
        { $set: { useGlobalBasePrice: false, basePrice: amount } }
      );
      settings.globalBasePriceVisibility = {
        applyToAllActiveCountries: false,
        selectedCountries: scope.countryIds,
      };
      await settings.save();
      await applyServiceFeeCountryOverrides(settings);
      return res.json({
        success: true,
        message: `Service fee updated successfully for ${scopeMessage}`,
        updatedCount: result.modifiedCount ?? result.nModified ?? 0,
      });
    }

    settings.governmentFeeScopeValues = {
      all: Number.isFinite(Number(settings?.governmentFeeScopeValues?.all))
        ? Number(settings.governmentFeeScopeValues.all)
        : null,
      single: Number.isFinite(Number(settings?.governmentFeeScopeValues?.single))
        ? Number(settings.governmentFeeScopeValues.single)
        : null,
      some: Number.isFinite(Number(settings?.governmentFeeScopeValues?.some))
        ? Number(settings.governmentFeeScopeValues.some)
        : null,
      [scope.scope]: amount,
    };
    settings.governmentFeeScopeTargets = {
      singleCountryId:
        scope.scope === 'single'
          ? String(scope.countryIds[0] || '')
          : String(settings?.governmentFeeScopeTargets?.singleCountryId || ''),
      someCountryIds:
        scope.scope === 'some'
          ? [...scope.countryIds]
          : normalizeControlSelectedCountries(settings?.governmentFeeScopeTargets?.someCountryIds),
    };

    if (scope.scope === 'all') {
      settings.globalGovernmentFee = amount;
      settings.globalGovernmentFeeVisibility = {
        applyToAllActiveCountries: true,
        selectedCountries: [],
      };
      await settings.save();
      const result = await Country.updateMany(
        { _id: { $in: scope.targetIds } },
        {
          $set: {
            useGlobalGovernmentFee: true,
            governmentFee: amount,
            'feeManager.currency': 'INR',
            'feeManager.amount': amount,
            'feeManager.exchangeRate': 1,
            'feeManager.forexFeePercent': 0,
            'feeManager.finalGovernmentFeeInINR': amount,
            'feeManager.updatedAt': now,
          },
        }
      );
      return res.json({
        success: true,
        message: `Government fee updated successfully for ${scopeMessage}`,
        updatedCount: result.modifiedCount ?? result.nModified ?? 0,
      });
    }

    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      {
        $set: {
          useGlobalGovernmentFee: false,
          governmentFee: amount,
          'feeManager.currency': 'INR',
          'feeManager.amount': amount,
          'feeManager.exchangeRate': 1,
          'feeManager.forexFeePercent': 0,
          'feeManager.finalGovernmentFeeInINR': amount,
          'feeManager.updatedAt': now,
        },
      }
    );
    settings.globalGovernmentFeeVisibility = {
      applyToAllActiveCountries: false,
      selectedCountries: scope.countryIds,
    };
    await settings.save();
    return res.json({
      success: true,
      message: `Government fee updated successfully for ${scopeMessage}`,
      updatedCount: result.modifiedCount ?? result.nModified ?? 0,
    });
  } catch (err) {
    console.error('[control] updateFeesBulk error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   PUT /api/admin/fees/save-all
 * @desc    Save all fee scope configs in one request
 * @access  Admin
 * @body    {
 *            feeType: "serviceFee"|"governmentFee",
 *            allCountries: { amount: number },
 *            singleCountry?: { countryId?: string, amount?: number },
 *            someCountries?: { countryIds?: string[], amount?: number }
 *          }
 */
const saveAllFeeConfigs = async (req, res) => {
  const feeType = String(req.body?.feeType ?? '').trim();
  if (!['serviceFee', 'governmentFee'].includes(feeType)) {
    return res.status(400).json({ success: false, message: 'feeType is required.' });
  }

  try {
    const activeCountries = await Country.find({ isActive: { $ne: false } }, '_id').lean();
    const activeCountryIds = activeCountries
      .map((country) => String(country?._id ?? '').trim())
      .filter(Boolean);
    const activeCountryIdSet = new Set(activeCountryIds);

    const allCountries = req.body?.allCountries || {};
    const singleCountry = req.body?.singleCountry || {};
    const someCountries = req.body?.someCountries || {};

    const allAmount = parsePositiveFeeAmount(allCountries.amount, 'All Countries amount');

    const singleCountryId = String(singleCountry.countryId ?? '').trim();
    const singleHasAnyValue =
      singleCountryId ||
      String(singleCountry.amount ?? '').trim();
    const singleAmount = singleHasAnyValue
      ? parsePositiveFeeAmount(singleCountry.amount, 'Single Country amount')
      : null;
    if (singleHasAnyValue && !activeCountryIdSet.has(singleCountryId)) {
      const err = new Error('Please select one active country for Single Country.');
      err.statusCode = 400;
      throw err;
    }

    const someCountryIds = normalizeControlSelectedCountries(someCountries.countryIds).filter((id) =>
      activeCountryIdSet.has(id)
    );
    const someHasAnyValue =
      someCountryIds.length > 0 ||
      String(someCountries.amount ?? '').trim();
    const someAmount = someHasAnyValue
      ? parsePositiveFeeAmount(someCountries.amount, 'Some Countries amount')
      : null;
    if (someHasAnyValue && someCountryIds.length === 0) {
      const err = new Error('Please select at least one active country for Some Countries.');
      err.statusCode = 400;
      throw err;
    }

    const settings = await getOrCreateSettings();
    const now = new Date();

    if (feeType === 'serviceFee') {
      settings.globalBasePrice = allAmount;
      settings.globalBasePriceVisibility = {
        applyToAllActiveCountries: true,
        selectedCountries: [],
      };
      settings.serviceFeeScopeValues = {
        all: allAmount,
        single: singleHasAnyValue ? singleAmount : null,
        some: someHasAnyValue ? someAmount : null,
      };
      settings.serviceFeeScopeTargets = {
        singleCountryId: singleHasAnyValue ? singleCountryId : '',
        someCountryIds: someHasAnyValue ? someCountryIds : [],
      };
      await settings.save();

      await Country.updateMany(
        { _id: { $in: activeCountryIds } },
        { $set: { useGlobalBasePrice: true, basePrice: allAmount } }
      );

      if (singleHasAnyValue) {
        await Country.updateOne(
          { _id: singleCountryId },
          { $set: { useGlobalBasePrice: false, basePrice: singleAmount } }
        );
      }

      if (someHasAnyValue) {
        await Country.updateMany(
          { _id: { $in: someCountryIds } },
          { $set: { useGlobalBasePrice: false, basePrice: someAmount } }
        );
      }

      await applyServiceFeeCountryOverrides(settings);

      return res.json({
        success: true,
        message: 'All fee changes saved successfully',
      });
    }

    settings.globalGovernmentFee = allAmount;
    settings.globalGovernmentFeeVisibility = {
      applyToAllActiveCountries: true,
      selectedCountries: [],
    };
    settings.governmentFeeScopeValues = {
      all: allAmount,
      single: singleHasAnyValue ? singleAmount : null,
      some: someHasAnyValue ? someAmount : null,
    };
    settings.governmentFeeScopeTargets = {
      singleCountryId: singleHasAnyValue ? singleCountryId : '',
      someCountryIds: someHasAnyValue ? someCountryIds : [],
    };
    await settings.save();

    await Country.updateMany(
      { _id: { $in: activeCountryIds } },
      {
        $set: {
          useGlobalGovernmentFee: true,
          governmentFee: allAmount,
          'feeManager.currency': 'INR',
          'feeManager.amount': allAmount,
          'feeManager.exchangeRate': 1,
          'feeManager.forexFeePercent': 0,
          'feeManager.finalGovernmentFeeInINR': allAmount,
          'feeManager.updatedAt': now,
        },
      }
    );

    if (singleHasAnyValue) {
      await Country.updateOne(
        { _id: singleCountryId },
        {
          $set: {
            useGlobalGovernmentFee: false,
            governmentFee: singleAmount,
            'feeManager.currency': 'INR',
            'feeManager.amount': singleAmount,
            'feeManager.exchangeRate': 1,
            'feeManager.forexFeePercent': 0,
            'feeManager.finalGovernmentFeeInINR': singleAmount,
            'feeManager.updatedAt': now,
          },
        }
      );
    }

    if (someHasAnyValue) {
      await Country.updateMany(
        { _id: { $in: someCountryIds } },
        {
          $set: {
            useGlobalGovernmentFee: false,
            governmentFee: someAmount,
            'feeManager.currency': 'INR',
            'feeManager.amount': someAmount,
            'feeManager.exchangeRate': 1,
            'feeManager.forexFeePercent': 0,
            'feeManager.finalGovernmentFeeInINR': someAmount,
            'feeManager.updatedAt': now,
          },
        }
      );
    }

    return res.json({
      success: true,
      message: 'All fee changes saved successfully',
    });
  } catch (err) {
    console.error('[control] saveAllFeeConfigs error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/visa-type
 * @desc    Set the universal `globalVisaType` and force every country to use it by
 *          flipping `useGlobalVisaType=true` everywhere. The admin can re-introduce
 *          per-country overrides later via Country Manager → Edit Country.
 * @access  Admin
 * @body    { visaType: string }
 */
const updateGlobalVisaType = async (req, res) => {
  if (req.body?.allCountries || req.body?.singleCountry || req.body?.someCountries) {
    try {
      const activeCountries = await Country.find({ isActive: { $ne: false } }, '_id').lean();
      const activeCountryIds = activeCountries
        .map((country) => String(country?._id ?? '').trim())
        .filter(Boolean);
      const activeCountryIdSet = new Set(activeCountryIds);

      const allCountries = req.body?.allCountries || {};
      const singleCountry = req.body?.singleCountry || {};
      const singleCountryOverrides = Array.isArray(req.body?.singleCountryOverrides)
        ? req.body.singleCountryOverrides
        : [];
      const someCountries = req.body?.someCountries || {};

      const allVisaType = String(allCountries.visaType ?? '').trim();
      if (!allVisaType) {
        return res.status(400).json({ success: false, message: 'All Countries visa type is required.' });
      }

      const parsedSingleCountryOverrides = normalizeVisaTypeSingleCountryOverrides(
        singleCountryOverrides,
        activeCountryIds
      );
      const legacySingleCountryId = String(singleCountry.countryId ?? '').trim();
      const legacySingleVisaType = String(singleCountry.visaType ?? '').trim();
      const legacySingleHasAnyValue = Boolean(legacySingleCountryId || legacySingleVisaType);
      if (legacySingleHasAnyValue && !activeCountryIdSet.has(legacySingleCountryId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select one active country for Single Country.',
        });
      }
      if (legacySingleHasAnyValue && !legacySingleVisaType) {
        return res.status(400).json({
          success: false,
          message: 'Single Country visa type is required.',
        });
      }
      if (legacySingleHasAnyValue && !parsedSingleCountryOverrides.some((item) => item.countryId === legacySingleCountryId)) {
        parsedSingleCountryOverrides.push({
          countryId: legacySingleCountryId,
          visaType: legacySingleVisaType,
        });
      }

      const someCountryIds = normalizeControlSelectedCountries(someCountries.countryIds).filter((id) =>
        activeCountryIdSet.has(id)
      );
      const someVisaType = String(someCountries.visaType ?? '').trim();
      const someHasAnyValue = Boolean(someCountryIds.length > 0 || someVisaType);
      if (someHasAnyValue && someCountryIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one active country for Some Countries.',
        });
      }
      if (someHasAnyValue && !someVisaType) {
        return res.status(400).json({
          success: false,
          message: 'Some Countries visa type is required.',
        });
      }

      const settings = await getOrCreateSettings();
      settings.globalVisaType = allVisaType;
      settings.visaTypeScopeValues = {
        all: allVisaType,
        single: parsedSingleCountryOverrides[0]?.visaType || '',
        some: someHasAnyValue ? someVisaType : '',
      };
      settings.visaTypeScopeTargets = {
        singleCountryId: parsedSingleCountryOverrides[0]?.countryId || '',
        someCountryIds: someHasAnyValue ? someCountryIds : [],
      };
      settings.visaTypeSingleCountryOverrides = parsedSingleCountryOverrides;
      await settings.save();

      await Country.updateMany(
        { _id: { $in: activeCountryIds } },
        { $set: { useGlobalVisaType: true, visaType: allVisaType } }
      );

      if (someHasAnyValue) {
        await Country.updateMany(
          { _id: { $in: someCountryIds } },
          { $set: { useGlobalVisaType: false, visaType: someVisaType } }
        );
      }

      for (const override of parsedSingleCountryOverrides) {
        await Country.updateOne(
          { _id: override.countryId },
          { $set: { useGlobalVisaType: false, visaType: override.visaType } }
        );
      }

      return res.json({
        success: true,
        message: 'All visa type changes saved successfully',
      });
    } catch (err) {
      console.error('[control] saveAllVisaTypeConfigs error:', err);
      return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
    }
  }

  const visaType = String(req.body?.visaType ?? '').trim();
  console.log('[control] updateGlobalVisaType:', { visaType, admin: req.user?.id || '(none)' });
  if (!visaType) {
    return res.status(400).json({
      success: false,
      message: 'Visa Type is required - pick a value or type your own.',
    });
  }
  try {
    const scope = await resolveControlCountryScope(req.body || {});
    const settings = await getOrCreateSettings();
    const previousAllVisaType = String(settings?.visaTypeScopeValues?.all ?? settings?.globalVisaType ?? '').trim();
    settings.globalVisaType = visaType;
    settings.visaTypeScopeValues = {
      all: scope.applyToAllActiveCountries ? visaType : previousAllVisaType,
      single: String(settings?.visaTypeScopeValues?.single ?? '').trim(),
      some: String(settings?.visaTypeScopeValues?.some ?? '').trim(),
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalVisaType: true, visaType } }
    );
    res.json({
      success: true,
      globalVisaType: visaType,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Visa Type updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalVisaType error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};
/**
 * @route   POST /api/admin/control/validity
 * @desc    Mirror of `updateGlobalVisaType` but for `globalValidity`.
 * @access  Admin
 * @body    { validity: string }
 */
const updateGlobalValidity = async (req, res) => {
  if (req.body?.allCountries || req.body?.singleCountry || req.body?.someCountries) {
    try {
      const activeCountries = await Country.find({ isActive: { $ne: false } }, '_id').lean();
      const activeCountryIds = activeCountries
        .map((country) => String(country?._id ?? '').trim())
        .filter(Boolean);
      const activeCountryIdSet = new Set(activeCountryIds);

      const allCountries = req.body?.allCountries || {};
      const singleCountry = req.body?.singleCountry || {};
      const singleCountryOverrides = Array.isArray(req.body?.singleCountryOverrides)
        ? req.body.singleCountryOverrides
        : [];
      const someCountries = req.body?.someCountries || {};

      const allValidity = String(allCountries.validity ?? '').trim();
      if (!allValidity) {
        return res.status(400).json({ success: false, message: 'All Countries validity is required.' });
      }

      const parsedSingleCountryOverrides = normalizeValiditySingleCountryOverrides(
        singleCountryOverrides,
        activeCountryIds
      );
      const legacySingleCountryId = String(singleCountry.countryId ?? '').trim();
      const legacySingleValidity = String(singleCountry.validity ?? '').trim();
      const legacySingleHasAnyValue = Boolean(legacySingleCountryId || legacySingleValidity);
      if (legacySingleHasAnyValue && !activeCountryIdSet.has(legacySingleCountryId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select one active country for Single Country.',
        });
      }
      if (legacySingleHasAnyValue && !legacySingleValidity) {
        return res.status(400).json({
          success: false,
          message: 'Single Country validity is required.',
        });
      }
      if (
        legacySingleHasAnyValue &&
        !parsedSingleCountryOverrides.some((item) => item.countryId === legacySingleCountryId)
      ) {
        parsedSingleCountryOverrides.push({
          countryId: legacySingleCountryId,
          validity: legacySingleValidity,
        });
      }

      const someCountryIds = normalizeControlSelectedCountries(someCountries.countryIds).filter((id) =>
        activeCountryIdSet.has(id)
      );
      const someValidity = String(someCountries.validity ?? '').trim();
      const someHasAnyValue = Boolean(someCountryIds.length > 0 || someValidity);
      if (someHasAnyValue && someCountryIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one active country for Some Countries.',
        });
      }
      if (someHasAnyValue && !someValidity) {
        return res.status(400).json({
          success: false,
          message: 'Some Countries validity is required.',
        });
      }

      const settings = await getOrCreateSettings();
      settings.globalValidity = allValidity;
      settings.validityScopeValues = {
        all: allValidity,
        single: parsedSingleCountryOverrides[0]?.validity || '',
        some: someHasAnyValue ? someValidity : '',
      };
      settings.validityScopeTargets = {
        singleCountryId: parsedSingleCountryOverrides[0]?.countryId || '',
        someCountryIds: someHasAnyValue ? someCountryIds : [],
      };
      settings.validitySingleCountryOverrides = parsedSingleCountryOverrides;
      await settings.save();

      await Country.updateMany(
        { _id: { $in: activeCountryIds } },
        { $set: { useGlobalValidity: true, validity: allValidity } }
      );

      if (someHasAnyValue) {
        await Country.updateMany(
          { _id: { $in: someCountryIds } },
          { $set: { useGlobalValidity: false, validity: someValidity } }
        );
      }

      for (const override of parsedSingleCountryOverrides) {
        await Country.updateOne(
          { _id: override.countryId },
          { $set: { useGlobalValidity: false, validity: override.validity } }
        );
      }

      return res.json({
        success: true,
        message: 'All validity changes saved successfully',
      });
    } catch (err) {
      console.error('[control] saveAllValidityConfigs error:', err);
      return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
    }
  }

  const validity = String(req.body?.validity ?? '').trim();
  console.log('[control] updateGlobalValidity:', { validity, admin: req.user?.id || '(none)' });
  if (!validity) {
    return res.status(400).json({
      success: false,
      message: 'Validity is required — pick a value or type your own.',
    });
  }
  try {
    const settings = await getOrCreateSettings();
    const scope = await resolveControlCountryScope(req.body || {});
    const previousAllValidity = String(settings?.validityScopeValues?.all ?? settings?.globalValidity ?? '').trim();
    settings.globalValidity = validity;
    settings.validityScopeValues = {
      all: scope.applyToAllActiveCountries ? validity : previousAllValidity,
      single: String(settings?.validityScopeValues?.single ?? '').trim(),
      some: String(settings?.validityScopeValues?.some ?? '').trim(),
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalValidity: true, validity } }
    );
    res.json({
      success: true,
      globalValidity: validity,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Validity updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalValidity error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/length-of-stay
 * @desc    Set the universal `globalLengthOfStay` and flip every country's
 *          `useGlobalLengthOfStay=true`.
 * @access  Admin
 * @body    { lengthOfStay: string }
 */
const updateGlobalLengthOfStay = async (req, res) => {
  if (req.body?.allCountries || req.body?.singleCountry || req.body?.someCountries) {
    try {
      const activeCountries = await Country.find({ isActive: { $ne: false } }, '_id').lean();
      const activeCountryIds = activeCountries
        .map((country) => String(country?._id ?? '').trim())
        .filter(Boolean);
      const activeCountryIdSet = new Set(activeCountryIds);

      const allCountries = req.body?.allCountries || {};
      const singleCountry = req.body?.singleCountry || {};
      const singleCountryOverrides = Array.isArray(req.body?.singleCountryOverrides)
        ? req.body.singleCountryOverrides
        : [];
      const someCountries = req.body?.someCountries || {};

      const allLengthOfStay = String(allCountries.lengthOfStay ?? '').trim();
      if (!allLengthOfStay) {
        return res.status(400).json({ success: false, message: 'All Countries length of stay is required.' });
      }

      const parsedSingleCountryOverrides = normalizeLengthOfStaySingleCountryOverrides(
        singleCountryOverrides,
        activeCountryIds
      );
      const legacySingleCountryId = String(singleCountry.countryId ?? '').trim();
      const legacySingleLengthOfStay = String(singleCountry.lengthOfStay ?? '').trim();
      const legacySingleHasAnyValue = Boolean(legacySingleCountryId || legacySingleLengthOfStay);
      if (legacySingleHasAnyValue && !activeCountryIdSet.has(legacySingleCountryId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select one active country for Single Country.',
        });
      }
      if (legacySingleHasAnyValue && !legacySingleLengthOfStay) {
        return res.status(400).json({
          success: false,
          message: 'Single Country length of stay is required.',
        });
      }
      if (
        legacySingleHasAnyValue &&
        !parsedSingleCountryOverrides.some((item) => item.countryId === legacySingleCountryId)
      ) {
        parsedSingleCountryOverrides.push({
          countryId: legacySingleCountryId,
          lengthOfStay: legacySingleLengthOfStay,
        });
      }

      const someCountryIds = normalizeControlSelectedCountries(someCountries.countryIds).filter((id) =>
        activeCountryIdSet.has(id)
      );
      const someLengthOfStay = String(someCountries.lengthOfStay ?? '').trim();
      const someHasAnyValue = Boolean(someCountryIds.length > 0 || someLengthOfStay);
      if (someHasAnyValue && someCountryIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one active country for Some Countries.',
        });
      }
      if (someHasAnyValue && !someLengthOfStay) {
        return res.status(400).json({
          success: false,
          message: 'Some Countries length of stay is required.',
        });
      }

      const settings = await getOrCreateSettings();
      settings.globalLengthOfStay = allLengthOfStay;
      settings.lengthOfStayScopeValues = {
        all: allLengthOfStay,
        single: parsedSingleCountryOverrides[0]?.lengthOfStay || '',
        some: someHasAnyValue ? someLengthOfStay : '',
      };
      settings.lengthOfStayScopeTargets = {
        singleCountryId: parsedSingleCountryOverrides[0]?.countryId || '',
        someCountryIds: someHasAnyValue ? someCountryIds : [],
      };
      settings.lengthOfStaySingleCountryOverrides = parsedSingleCountryOverrides;
      await settings.save();

      await Country.updateMany(
        { _id: { $in: activeCountryIds } },
        { $set: { useGlobalLengthOfStay: true, lengthOfStay: allLengthOfStay } }
      );

      if (someHasAnyValue) {
        await Country.updateMany(
          { _id: { $in: someCountryIds } },
          { $set: { useGlobalLengthOfStay: false, lengthOfStay: someLengthOfStay } }
        );
      }

      for (const override of parsedSingleCountryOverrides) {
        await Country.updateOne(
          { _id: override.countryId },
          { $set: { useGlobalLengthOfStay: false, lengthOfStay: override.lengthOfStay } }
        );
      }

      return res.json({
        success: true,
        message: 'All length of stay changes saved successfully',
      });
    } catch (err) {
      console.error('[control] saveAllLengthOfStayConfigs error:', err);
      return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
    }
  }

  const lengthOfStay = String(req.body?.lengthOfStay ?? '').trim();
  if (!lengthOfStay) {
    return res.status(400).json({
      success: false,
      message: 'Length of Stay is required - pick a value or type your own.',
    });
  }
  try {
    const scope = await resolveControlCountryScope(req.body || {});
    const settings = await getOrCreateSettings();
    const previousAllLengthOfStay = String(
      settings?.lengthOfStayScopeValues?.all ?? settings?.globalLengthOfStay ?? ''
    ).trim();
    settings.globalLengthOfStay = lengthOfStay;
    settings.lengthOfStayScopeValues = {
      all: scope.applyToAllActiveCountries ? lengthOfStay : previousAllLengthOfStay,
      single: String(settings?.lengthOfStayScopeValues?.single ?? '').trim(),
      some: String(settings?.lengthOfStayScopeValues?.some ?? '').trim(),
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalLengthOfStay: true, lengthOfStay } }
    );
    res.json({
      success: true,
      globalLengthOfStay: lengthOfStay,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Length of Stay updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalLengthOfStay error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};
/**
 * @route   POST /api/admin/control/entry-type
 * @desc    Set the universal `globalEntryType` and flip every country's
 *          `useGlobalEntryType=true`.
 * @access  Admin
 * @body    { entryType: string }
 */
const updateGlobalEntryType = async (req, res) => {
  if (req.body?.allCountries || req.body?.singleCountry || req.body?.someCountries) {
    try {
      const activeCountries = await Country.find({ isActive: { $ne: false } }, '_id').lean();
      const activeCountryIds = activeCountries
        .map((country) => String(country?._id ?? '').trim())
        .filter(Boolean);
      const activeCountryIdSet = new Set(activeCountryIds);

      const allCountries = req.body?.allCountries || {};
      const singleCountry = req.body?.singleCountry || {};
      const singleCountryOverrides = Array.isArray(req.body?.singleCountryOverrides)
        ? req.body.singleCountryOverrides
        : [];
      const someCountries = req.body?.someCountries || {};

      const allEntryType = String(allCountries.entryType ?? '').trim();
      if (!allEntryType) {
        return res.status(400).json({ success: false, message: 'All Countries entry type is required.' });
      }

      const parsedSingleCountryOverrides = normalizeEntryTypeSingleCountryOverrides(
        singleCountryOverrides,
        activeCountryIds
      );
      const legacySingleCountryId = String(singleCountry.countryId ?? '').trim();
      const legacySingleEntryType = String(singleCountry.entryType ?? '').trim();
      const legacySingleHasAnyValue = Boolean(legacySingleCountryId || legacySingleEntryType);
      if (legacySingleHasAnyValue && !activeCountryIdSet.has(legacySingleCountryId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select one active country for Single Country.',
        });
      }
      if (legacySingleHasAnyValue && !legacySingleEntryType) {
        return res.status(400).json({
          success: false,
          message: 'Single Country entry type is required.',
        });
      }
      if (
        legacySingleHasAnyValue &&
        !parsedSingleCountryOverrides.some((item) => item.countryId === legacySingleCountryId)
      ) {
        parsedSingleCountryOverrides.push({
          countryId: legacySingleCountryId,
          entryType: legacySingleEntryType,
        });
      }

      const someCountryIds = normalizeControlSelectedCountries(someCountries.countryIds).filter((id) =>
        activeCountryIdSet.has(id)
      );
      const someEntryType = String(someCountries.entryType ?? '').trim();
      const someHasAnyValue = Boolean(someCountryIds.length > 0 || someEntryType);
      if (someHasAnyValue && someCountryIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one active country for Some Countries.',
        });
      }
      if (someHasAnyValue && !someEntryType) {
        return res.status(400).json({
          success: false,
          message: 'Some Countries entry type is required.',
        });
      }

      const settings = await getOrCreateSettings();
      settings.globalEntryType = allEntryType;
      settings.entryTypeScopeValues = {
        all: allEntryType,
        single: parsedSingleCountryOverrides[0]?.entryType || '',
        some: someHasAnyValue ? someEntryType : '',
      };
      settings.entryTypeScopeTargets = {
        singleCountryId: parsedSingleCountryOverrides[0]?.countryId || '',
        someCountryIds: someHasAnyValue ? someCountryIds : [],
      };
      settings.entryTypeSingleCountryOverrides = parsedSingleCountryOverrides;
      settings.globalEntryTypeVisibility = {
        applyToAllActiveCountries: true,
        selectedCountries: [],
      };
      await settings.save();

      await Country.updateMany(
        { _id: { $in: activeCountryIds } },
        { $set: { useGlobalEntryType: true, entryType: allEntryType } }
      );

      if (someHasAnyValue) {
        await Country.updateMany(
          { _id: { $in: someCountryIds } },
          { $set: { useGlobalEntryType: false, entryType: someEntryType } }
        );
      }

      for (const override of parsedSingleCountryOverrides) {
        await Country.updateOne(
          { _id: override.countryId },
          { $set: { useGlobalEntryType: false, entryType: override.entryType } }
        );
      }

      return res.json({
        success: true,
        message: 'All entry changes saved successfully',
      });
    } catch (err) {
      console.error('[control] saveAllEntryTypeConfigs error:', err);
      return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
    }
  }

  const entryType = String(req.body?.entryType ?? '').trim();
  if (!entryType) {
    return res.status(400).json({
      success: false,
      message: 'Entry is required - pick a value or type your own.',
    });
  }
  try {
    const scope = await resolveControlCountryScope(req.body || {});
    const settings = await getOrCreateSettings();
    settings.globalEntryType = entryType;
    const previousAllEntryType = String(settings?.entryTypeScopeValues?.all ?? settings?.globalEntryType ?? '').trim();
    settings.entryTypeScopeValues = {
      all: scope.applyToAllActiveCountries ? entryType : previousAllEntryType,
      single: String(settings?.entryTypeScopeValues?.single ?? '').trim(),
      some: String(settings?.entryTypeScopeValues?.some ?? '').trim(),
    };
    settings.globalEntryTypeVisibility = {
      applyToAllActiveCountries: scope.applyToAllActiveCountries,
      selectedCountries: scope.selectedCountries,
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalEntryType: true, entryType } }
    );
    res.json({
      success: true,
      globalEntryType: entryType,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Entry updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalEntryType error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/processing-days
 * @desc    Set the universal `globalProcessingDays` and flip every country's
 *          `useGlobalProcessingDays=true`. Mirrors the Visa Type / Validity flow.
 * @access  Admin
 * @body    { processingDays: string }
 */
const updateGlobalProcessingDays = async (req, res) => {
  if (req.body?.allCountries || req.body?.singleCountry || req.body?.someCountries) {
    try {
      const activeCountries = await Country.find({ isActive: { $ne: false } }, '_id').lean();
      const activeCountryIds = activeCountries
        .map((country) => String(country?._id ?? '').trim())
        .filter(Boolean);
      const activeCountryIdSet = new Set(activeCountryIds);

      const allCountries = req.body?.allCountries || {};
      const singleCountry = req.body?.singleCountry || {};
      const singleCountryOverrides = Array.isArray(req.body?.singleCountryOverrides)
        ? req.body.singleCountryOverrides
        : [];
      const someCountries = req.body?.someCountries || {};

      const allProcessingDays = String(allCountries.processingDays ?? '').trim();
      if (!allProcessingDays) {
        return res.status(400).json({ success: false, message: 'All Countries processing days is required.' });
      }

      const parsedSingleCountryOverrides = normalizeProcessingDaysSingleCountryOverrides(
        singleCountryOverrides,
        activeCountryIds
      );
      const legacySingleCountryId = String(singleCountry.countryId ?? '').trim();
      const legacySingleProcessingDays = String(singleCountry.processingDays ?? '').trim();
      const legacySingleHasAnyValue = Boolean(legacySingleCountryId || legacySingleProcessingDays);
      if (legacySingleHasAnyValue && !activeCountryIdSet.has(legacySingleCountryId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select one active country for Single Country.',
        });
      }
      if (legacySingleHasAnyValue && !legacySingleProcessingDays) {
        return res.status(400).json({
          success: false,
          message: 'Single Country processing days is required.',
        });
      }
      if (
        legacySingleHasAnyValue &&
        !parsedSingleCountryOverrides.some((item) => item.countryId === legacySingleCountryId)
      ) {
        parsedSingleCountryOverrides.push({
          countryId: legacySingleCountryId,
          processingDays: legacySingleProcessingDays,
        });
      }

      const someCountryIds = normalizeControlSelectedCountries(someCountries.countryIds).filter((id) =>
        activeCountryIdSet.has(id)
      );
      const someProcessingDays = String(someCountries.processingDays ?? '').trim();
      const someHasAnyValue = Boolean(someCountryIds.length > 0 || someProcessingDays);
      if (someHasAnyValue && someCountryIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Please select at least one active country for Some Countries.',
        });
      }
      if (someHasAnyValue && !someProcessingDays) {
        return res.status(400).json({
          success: false,
          message: 'Some Countries processing days is required.',
        });
      }

      const settings = await getOrCreateSettings();
      settings.globalProcessingDays = allProcessingDays;
      settings.processingDaysScopeValues = {
        all: allProcessingDays,
        single: parsedSingleCountryOverrides[0]?.processingDays || '',
        some: someHasAnyValue ? someProcessingDays : '',
      };
      settings.processingDaysScopeTargets = {
        singleCountryId: parsedSingleCountryOverrides[0]?.countryId || '',
        someCountryIds: someHasAnyValue ? someCountryIds : [],
      };
      settings.processingDaysSingleCountryOverrides = parsedSingleCountryOverrides;
      settings.globalProcessingDaysVisibility = {
        applyToAllActiveCountries: true,
        selectedCountries: [],
      };
      await settings.save();

      await Country.updateMany(
        { _id: { $in: activeCountryIds } },
        { $set: { useGlobalProcessingDays: true, processingDays: allProcessingDays } }
      );

      if (someHasAnyValue) {
        await Country.updateMany(
          { _id: { $in: someCountryIds } },
          { $set: { useGlobalProcessingDays: false, processingDays: someProcessingDays } }
        );
      }

      for (const override of parsedSingleCountryOverrides) {
        await Country.updateOne(
          { _id: override.countryId },
          { $set: { useGlobalProcessingDays: false, processingDays: override.processingDays } }
        );
      }

      return res.json({
        success: true,
        message: 'All processing days changes saved successfully',
      });
    } catch (err) {
      console.error('[control] saveAllProcessingDaysConfigs error:', err);
      return res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
    }
  }

  const processingDays = String(req.body?.processingDays ?? '').trim();
  console.log('[control] updateGlobalProcessingDays:', {
    processingDays,
    admin: req.user?.id || '(none)',
  });
  if (!processingDays) {
    return res.status(400).json({
      success: false,
      message: 'Processing Days is required - pick a value or type your own.',
    });
  }
  try {
    const scope = await resolveControlCountryScope(req.body || {});
    const settings = await getOrCreateSettings();
    settings.globalProcessingDays = processingDays;
    const previousAllProcessingDays = String(
      settings?.processingDaysScopeValues?.all ?? settings?.globalProcessingDays ?? ''
    ).trim();
    settings.processingDaysScopeValues = {
      all: scope.applyToAllActiveCountries ? processingDays : previousAllProcessingDays,
      single: String(settings?.processingDaysScopeValues?.single ?? '').trim(),
      some: String(settings?.processingDaysScopeValues?.some ?? '').trim(),
    };
    settings.globalProcessingDaysVisibility = {
      applyToAllActiveCountries: scope.applyToAllActiveCountries,
      selectedCountries: scope.selectedCountries,
    };
    await settings.save();
    const result = await Country.updateMany(
      { _id: { $in: scope.targetIds } },
      { $set: { useGlobalProcessingDays: true, processingDays } }
    );
    res.json({
      success: true,
      globalProcessingDays: processingDays,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: `Processing Days updated for ${scope.applyToAllActiveCountries ? 'all active countries' : 'selected countries'}.`,
    });
  } catch (err) {
    console.error('[control] updateGlobalProcessingDays error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/display-toggles
 * @desc    Persist the three universal "show on client" toggles. Each key is
 *          optional — only provided keys are written, so the admin UI can flip a
 *          single switch without re-sending the others.
 * @access  Admin
 * @body    { showVisaType?: boolean, showValidity?: boolean, showLengthOfStay?: boolean, showEntryType?: boolean, showProcessingDays?: boolean }
 */
const updateCountryDisplayToggles = async (req, res) => {
  const incoming = req.body || {};
  const changed = {};
  if (typeof incoming.showVisaType === 'boolean') changed.showVisaType = incoming.showVisaType;
  if (typeof incoming.showValidity === 'boolean') changed.showValidity = incoming.showValidity;
  if (typeof incoming.showLengthOfStay === 'boolean') changed.showLengthOfStay = incoming.showLengthOfStay;
  if (typeof incoming.showEntryType === 'boolean') changed.showEntryType = incoming.showEntryType;
  if (typeof incoming.showProcessingDays === 'boolean')
    changed.showProcessingDays = incoming.showProcessingDays;
  if (typeof incoming.showRequiredDocuments === 'boolean')
    changed.showRequiredDocuments = incoming.showRequiredDocuments;
  if (typeof incoming.showVisaRequirements === 'boolean')
    changed.showVisaRequirements = incoming.showVisaRequirements;
  if (typeof incoming.showHowItWorks === 'boolean')
    changed.showHowItWorks = incoming.showHowItWorks;
  if (typeof incoming.showWhyBookNow === 'boolean')
    changed.showWhyBookNow = incoming.showWhyBookNow;
  if (typeof incoming.showDestinationDocuments === 'boolean')
    changed.showDestinationDocuments = incoming.showDestinationDocuments;
  if (typeof incoming.showDestinationRequiredDocs === 'boolean')
    changed.showDestinationRequiredDocs = incoming.showDestinationRequiredDocs;
  if (typeof incoming.showDestinationOptionalDocs === 'boolean')
    changed.showDestinationOptionalDocs = incoming.showDestinationOptionalDocs;
  if (typeof incoming.showWhatsIncluded === 'boolean')
    changed.showWhatsIncluded = incoming.showWhatsIncluded;
  if (typeof incoming.showFaqs === 'boolean')
    changed.showFaqs = incoming.showFaqs;
  if (typeof incoming.maintenanceModeEnabled === 'boolean')
    changed.maintenanceModeEnabled = incoming.maintenanceModeEnabled;
  if (Object.keys(changed).length === 0) {
    return res.status(400).json({
      success: false,
      message:
        'Provide at least one display toggle to update.',
    });
  }
  console.log('[control] updateCountryDisplayToggles:', changed);
  try {
    const settings = await getOrCreateSettings();
    Object.assign(settings, changed);
    await settings.save();
    res.json({
      success: true,
      display: resolveDisplayToggles(settings),
      message: 'Display toggles updated.',
    });
  } catch (err) {
    console.error('[control] updateCountryDisplayToggles error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/required-documents
 * @desc    Set the universal `globalRequiredDocuments` list (array of doc keys)
 *          and flip every country's `useGlobalRequiredDocuments=true`.
 *          Unknown keys (not in the built-in catalog or `customDocuments`)
 *          are silently dropped to prevent typos from leaking through.
 * @access  Admin
 * @body    { requiredDocuments: string[] | { key:string, showInAllActiveCountries?:boolean, selectedCountries?:string[] }[] }
 */
const updateGlobalRequiredDocuments = async (req, res) => {
  const incoming = Array.isArray(req.body?.requiredDocuments) ? req.body.requiredDocuments : null;
  if (!incoming) {
    return res.status(400).json({
      success: false,
      message: 'requiredDocuments must be an array of document keys.',
    });
  }
  try {
    const settings = await getOrCreateSettings();
    const activeCatalog = buildDocumentCatalog(settings);
    const activeKeys = new Set(activeCatalog.map((d) => d.key));
    const cleaned = [];
    const seen = new Set();
    for (const raw of incoming) {
      const key = String(typeof raw === 'string' ? raw : raw?.key ?? '').trim();
      if (!key || seen.has(key)) continue;
      if (!activeKeys.has(key)) continue;
      seen.add(key);
      cleaned.push({
        key,
        showInAllActiveCountries: typeof raw === 'object' && raw ? raw.showInAllActiveCountries !== false : true,
        selectedCountries:
          typeof raw === 'object' && raw && Array.isArray(raw.selectedCountries)
            ? raw.selectedCountries.map((value) => String(value ?? '').trim()).filter(Boolean)
            : [],
      });
    }
    settings.globalRequiredDocuments = cleaned;
    await settings.save();
    // Same pattern as visa type / validity / processing days: physically write
    // the resolved list onto every Country doc so MongoDB reflects the
    // universal update (not just the resolve-at-read merge).
    const result = await Country.updateMany(
      {},
      { $set: { useGlobalRequiredDocuments: true, requiredDocuments: cleaned.map((item) => item.key) } }
    );
    console.log('[control] updateGlobalRequiredDocuments:', {
      count: cleaned.length,
      admin: req.user?.id || '(none)',
    });
    res.json({
      success: true,
      globalRequiredDocuments: cleaned.map((item) => item.key),
      globalRequiredDocumentEntries: cleaned,
      matched: result.matchedCount ?? result.n ?? 0,
      modified: result.modifiedCount ?? result.nModified ?? 0,
      message: cleaned.length
        ? `Required Documents set on all countries (${cleaned.length} item${cleaned.length === 1 ? '' : 's'}).`
        : 'Required Documents cleared — countries will fall back to their stored override.',
    });
  } catch (err) {
    console.error('[control] updateGlobalRequiredDocuments error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/optional-documents
 * @desc    Set universal optional documents with per-country visibility.
 * @access  Admin
 * @body    { optionalDocuments: string[] | { key:string, showInAllActiveCountries?:boolean, selectedCountries?:string[] }[] }
 */
const updateGlobalOptionalDocuments = async (req, res) => {
  const incoming = Array.isArray(req.body?.optionalDocuments) ? req.body.optionalDocuments : null;
  if (!incoming) {
    return res.status(400).json({
      success: false,
      message: 'optionalDocuments must be an array of document keys.',
    });
  }
  try {
    const settings = await getOrCreateSettings();
    const activeCatalog = buildDocumentCatalog(settings);
    const activeKeys = new Set(activeCatalog.map((d) => d.key));
    const cleaned = [];
    const seen = new Set();
    for (const raw of incoming) {
      const key = String(typeof raw === 'string' ? raw : raw?.key ?? '').trim();
      if (!key || seen.has(key)) continue;
      if (!activeKeys.has(key)) continue;
      seen.add(key);
      cleaned.push({
        key,
        showInAllActiveCountries: typeof raw === 'object' && raw ? raw.showInAllActiveCountries !== false : true,
        selectedCountries:
          typeof raw === 'object' && raw && Array.isArray(raw.selectedCountries)
            ? raw.selectedCountries.map((value) => String(value ?? '').trim()).filter(Boolean)
            : [],
      });
    }
    settings.globalOptionalDocuments = cleaned;
    settings.globalOptionalDocumentsConfigured = true;
    await settings.save();
    console.log('[control] updateGlobalOptionalDocuments:', {
      count: cleaned.length,
      admin: req.user?.id || '(none)',
    });
    res.json({
      success: true,
      globalOptionalDocuments: cleaned.map((item) => item.key),
      globalOptionalDocumentEntries: cleaned,
      message: cleaned.length
        ? `Optional Documents updated (${cleaned.length} item${cleaned.length === 1 ? '' : 's'}).`
        : 'Optional Documents cleared.',
    });
  } catch (err) {
    console.error('[control] updateGlobalOptionalDocuments error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/document-section-copy
 * @desc    Update the public headings/descriptions for required and optional document sections.
 * @access  Admin
 */
const updateDocumentSectionCopy = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const next = {
      requiredDocumentsHeading:
        String(req.body?.requiredDocumentsHeading ?? settings.requiredDocumentsHeading ?? '').trim() ||
        'Documents Required',
      requiredDocumentsDescription:
        String(req.body?.requiredDocumentsDescription ?? settings.requiredDocumentsDescription ?? '').trim() ||
        'These are the country documents required for this application.',
      optionalDocumentsHeading:
        String(req.body?.optionalDocumentsHeading ?? settings.optionalDocumentsHeading ?? '').trim() ||
        'Optional Documents',
      optionalDocumentsDescription:
        String(req.body?.optionalDocumentsDescription ?? settings.optionalDocumentsDescription ?? '').trim() ||
        'You can also attach other documents in the same Drive link.',
    };
    Object.assign(settings, next);
    await settings.save();
    res.json({
      success: true,
      documentSectionCopy: resolveDocumentSectionCopy(settings),
      message: 'Document section copy updated.',
    });
  } catch (err) {
    console.error('[control] updateDocumentSectionCopy error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

/**
 * @route   POST /api/admin/control/custom-documents
 * @desc    Manage the document catalog metadata used by admin + public pages.
 *          Supports:
 *            - `add`: create a new custom document type
 *            - `save`: update built-in/custom metadata (label, description, icon)
 *            - `remove`: remove a custom document type
 *          Built-in keys cannot be removed. Removing a custom key also strips
 *          it from `globalRequiredDocuments` and every country's
 *          `requiredDocuments` so we never leave dangling references.
 * @access  Admin
 * @body    { action: 'add'|'save'|'remove', label?: string, description?: string, icon?: string, key?: string }
 */
const manageCustomDocuments = async (req, res) => {
  const action = String(req.body?.action ?? '').toLowerCase();
  if (!['add', 'save', 'remove', 'update-visibility'].includes(action)) {
    return res.status(400).json({
      success: false,
      message: 'action must be one of "add", "save", "remove", or "update-visibility".',
    });
  }
  try {
    const settings = await getOrCreateSettings();
    if (action === 'update-visibility') {
      const activeKeys = Array.isArray(req.body?.activeKeys)
        ? req.body.activeKeys.map((k) => String(k ?? '').trim()).filter(Boolean)
        : [];

      const allPossibleKeys = new Set([
        ...BUILT_IN_DOCUMENT_KEYS,
        ...(settings.customDocuments || []).map((d) => d.key)
      ]);

      const nextOverrides = Array.isArray(settings.documentCatalogOverrides)
        ? [...settings.documentCatalogOverrides]
        : [];

      for (const key of allPossibleKeys) {
        const isActive = activeKeys.includes(key);
        const idx = nextOverrides.findIndex((d) => String(d?.key ?? '').trim() === key);

        if (isActive) {
          if (idx >= 0) {
            nextOverrides[idx].deleted = false;
          } else {
            nextOverrides.push({ key, deleted: false });
          }
        } else {
          if (idx >= 0) {
            nextOverrides[idx].deleted = true;
          } else {
            nextOverrides.push({ key, deleted: true });
          }
          settings.globalRequiredDocuments = sanitizeGlobalRequiredDocumentEntries(settings.globalRequiredDocuments)
            .filter((entry) => entry.key !== key);
          settings.globalOptionalDocuments = sanitizeGlobalOptionalDocumentEntries(settings.globalOptionalDocuments)
            .filter((entry) => entry.key !== key);
        }
      }

      settings.documentCatalogOverrides = nextOverrides;
      settings.markModified('documentCatalogOverrides');
      await settings.save();

      const inactiveKeys = [...allPossibleKeys].filter((k) => !activeKeys.includes(k));
      if (inactiveKeys.length > 0) {
        await Country.updateMany({}, { $pull: { requiredDocuments: { $in: inactiveKeys } } });
      }

      console.log('[control] manageCustomDocuments update-visibility:', { activeCount: activeKeys.length });
      return res.json({
        success: true,
        customDocuments: settings.customDocuments,
        documentCatalog: buildDocumentCatalog(settings, true),
        message: 'Document catalog visibility updated successfully.',
      });
    }

    if (action === 'add') {
      const label = String(req.body?.label ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      const icon = sanitizeRemixIconClass(req.body?.icon);
      if (!label) {
        return res.status(400).json({ success: false, message: 'label is required.' });
      }
      const key = customDocumentKey(label);
      if (!key) {
        return res.status(400).json({
          success: false,
          message: 'label must contain at least one alphanumeric character.',
        });
      }
      if (BUILT_IN_DOCUMENT_KEYS.has(key)) {
        const nextOverrides = Array.isArray(settings.documentCatalogOverrides)
          ? [...settings.documentCatalogOverrides]
          : [];
        const idx = nextOverrides.findIndex((d) => String(d?.key ?? '').trim() === key);
        if (idx >= 0 && nextOverrides[idx].deleted) {
          nextOverrides[idx] = { key, label, description, icon, deleted: false };
          settings.documentCatalogOverrides = nextOverrides;
          settings.markModified('documentCatalogOverrides');
          await settings.save();
          return res.json({
            success: true,
            customDocuments: settings.customDocuments,
            documentCatalog: buildDocumentCatalog(settings, true),
            message: `"${label}" (built-in document) has been restored.`,
          });
        }
        return res.status(409).json({
          success: false,
          message: 'A built-in document already uses that label — choose another.',
        });
      }
      const existing = (settings.customDocuments || []).find(
        (d) => String(d.key ?? '').trim() === key
      );
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'A custom document with that label already exists.',
        });
      }
      settings.customDocuments = [...(settings.customDocuments || []), { key, label, description, icon }];
      await settings.save();
      console.log('[control] manageCustomDocuments add:', { key, label, description, icon });
      return res.json({
        success: true,
        customDocuments: settings.customDocuments,
        documentCatalog: buildDocumentCatalog(settings, true),
        message: `"${label}" added to the document catalog.`,
      });
    }

    if (action === 'save') {
      const key = String(req.body?.key ?? '').trim();
      const label = String(req.body?.label ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      const icon = sanitizeRemixIconClass(req.body?.icon);
      if (!key) {
        return res.status(400).json({ success: false, message: 'key is required for save.' });
      }
      if (!label) {
        return res.status(400).json({ success: false, message: 'label is required for save.' });
      }

      if (BUILT_IN_DOCUMENT_KEYS.has(key)) {
        const nextOverrides = Array.isArray(settings.documentCatalogOverrides)
          ? [...settings.documentCatalogOverrides]
          : [];
        const idx = nextOverrides.findIndex((d) => String(d?.key ?? '').trim() === key);
        const payload = { key, label, description, icon };
        if (idx >= 0) nextOverrides[idx] = payload;
        else nextOverrides.push(payload);
        settings.documentCatalogOverrides = nextOverrides;
        settings.markModified('documentCatalogOverrides');
      } else {
        const nextCustoms = Array.isArray(settings.customDocuments) ? [...settings.customDocuments] : [];
        const idx = nextCustoms.findIndex((d) => String(d?.key ?? '').trim() === key);
        if (idx < 0) {
          return res.status(404).json({ success: false, message: 'Custom document not found.' });
        }
        nextCustoms[idx] = { ...nextCustoms[idx], key, label, description, icon };
        settings.customDocuments = nextCustoms;
      }

      await settings.save();
      console.log('[control] manageCustomDocuments save:', { key, label, description, icon });
      return res.json({
        success: true,
        customDocuments: settings.customDocuments,
        documentCatalog: buildDocumentCatalog(settings, true),
        message: `"${label}" saved.`,
      });
    }

    // action === 'remove'
    const key = String(req.body?.key ?? '').trim();
    if (!key) {
      return res.status(400).json({ success: false, message: 'key is required for remove.' });
    }
    if (BUILT_IN_DOCUMENT_KEYS.has(key)) {
      const nextOverrides = Array.isArray(settings.documentCatalogOverrides)
        ? [...settings.documentCatalogOverrides]
        : [];
      const idx = nextOverrides.findIndex((d) => String(d?.key ?? '').trim() === key);
      const payload = { key, deleted: true };
      if (idx >= 0) nextOverrides[idx] = payload;
      else nextOverrides.push(payload);
      settings.documentCatalogOverrides = nextOverrides;
      settings.markModified('documentCatalogOverrides');
    } else {
      settings.customDocuments = (settings.customDocuments || []).filter(
        (d) => String(d.key ?? '').trim() !== key
      );
    }
    settings.globalRequiredDocuments = sanitizeGlobalRequiredDocumentEntries(settings.globalRequiredDocuments)
      .filter((entry) => entry.key !== key);
    settings.globalOptionalDocuments = sanitizeGlobalOptionalDocumentEntries(settings.globalOptionalDocuments)
      .filter((entry) => entry.key !== key);
    await settings.save();
    // Strip the deleted key from every per-country requiredDocuments override so
    // applicants don't see stale entries referring to a doc that no longer exists.
    await Country.updateMany({}, { $pull: { requiredDocuments: key } });
    console.log('[control] manageCustomDocuments remove:', { key });
    return res.json({
      success: true,
      customDocuments: settings.customDocuments,
      documentCatalog: buildDocumentCatalog(settings, true),
      message: 'Document removed from the catalog and every country.',
    });
  } catch (err) {
    console.error('[control] manageCustomDocuments error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
};

module.exports = {
  getCountries,
  getCountryBySlug,
  getPopularCountries,
  trackCountryVisit,
  addCountry,
  updateCountry,
  deleteCountry,
  uploadCountryImage,
  refreshUnsplashCountryImages,
  getGlobalCountryDefaults,
  getServiceFeeCountryOverrides,
  upsertServiceFeeCountryOverride,
  removeServiceFeeCountryOverride,
  getGovernmentFeeCountryOverrides,
  upsertGovernmentFeeCountryOverride,
  removeGovernmentFeeCountryOverride,
  updateGlobalBasePrice,
  updateGlobalGovernmentFee,
  updateFeesBulk,
  saveAllFeeConfigs,
  updateGlobalVisaType,
  updateGlobalValidity,
  updateGlobalLengthOfStay,
  updateGlobalEntryType,
  updateGlobalProcessingDays,
  updateGlobalRequiredDocuments,
  updateGlobalOptionalDocuments,
  updateDocumentSectionCopy,
  manageCustomDocuments,
  updateCountryDisplayToggles,
  bulkUpdateCountryVisibility,
  resetCountryPopularity,
  resetAllCountryPopularity,
};
