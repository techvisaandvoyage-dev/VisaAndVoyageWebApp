const crypto = require('crypto');

const PROTECTED_UPLOAD_PREFIXES = ['/uploads/documents/', '/uploads/visa-files/'];
const DEFAULT_UPLOAD_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const getSigningSecret = () => {
  const secret = String(process.env.JWT_SECRET || '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET is required for upload URL signing');
  }
  return secret;
};

const stripQueryAndNormalize = (rawPath) => {
  const trimmed = String(rawPath || '').trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return null;
  }
  const clean = trimmed.split('?')[0].split('#')[0];
  return clean.startsWith('/') ? clean : `/${clean}`;
};

const isProtectedUploadPath = (rawPath) => {
  const normalized = stripQueryAndNormalize(rawPath);
  if (!normalized) return false;
  return PROTECTED_UPLOAD_PREFIXES.some((prefix) => normalized.startsWith(prefix));
};

const computeUploadHmac = (cleanPath, exp) => {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`upload:${cleanPath}:${exp}`)
    .digest('hex')
    .slice(0, 32);
};

/**
 * Attaches an HMAC signature & expiration to local `/uploads/documents/*` or `/uploads/visa-files/*` paths.
 * Remote URLs (e.g. Firebase Storage) and public assets are returned unchanged.
 */
const signProtectedUploadPath = (rawPath, ttlSeconds = DEFAULT_UPLOAD_TTL_SECONDS) => {
  if (!rawPath || typeof rawPath !== 'string') return rawPath;
  if (!isProtectedUploadPath(rawPath)) return rawPath;

  const cleanPath = stripQueryAndNormalize(rawPath);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = computeUploadHmac(cleanPath, exp);
  return `${cleanPath}?exp=${exp}&sig=${sig}`;
};

/**
 * Verifies an incoming request to `/uploads/documents/*` or `/uploads/visa-files/*`.
 */
const verifyProtectedUploadRequest = (cleanPath, query = {}) => {
  const normalized = stripQueryAndNormalize(cleanPath);
  if (!normalized || !isProtectedUploadPath(normalized)) return false;

  const exp = Number(query.exp);
  const providedSig = String(query.sig || '').trim();
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000) || !providedSig) {
    return false;
  }

  const expectedSig = computeUploadHmac(normalized, exp);
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

/**
 * Recursively signs protected upload paths inside serialized Application objects.
 */
const signApplicationUploadUrls = (appObj) => {
  if (!appObj || typeof appObj !== 'object') return appObj;

  if (typeof appObj.visaFilePath === 'string') {
    appObj.visaFilePath = signProtectedUploadPath(appObj.visaFilePath);
  }
  if (Array.isArray(appObj.documents)) {
    appObj.documents = appObj.documents.map((p) => (typeof p === 'string' ? signProtectedUploadPath(p) : p));
  }
  if (Array.isArray(appObj.travellerDocuments)) {
    appObj.travellerDocuments = appObj.travellerDocuments.map((td) => {
      if (!td || typeof td !== 'object') return td;
      const next = { ...td };
      if (typeof next.visaFilePath === 'string') {
        next.visaFilePath = signProtectedUploadPath(next.visaFilePath);
      }
      if (Array.isArray(next.otherDocuments)) {
        next.otherDocuments = next.otherDocuments.map((p) =>
          typeof p === 'string' ? signProtectedUploadPath(p) : p
        );
      }
      if (next.documents && typeof next.documents === 'object') {
        const signedDocs = {};
        for (const [k, v] of Object.entries(next.documents)) {
          signedDocs[k] = typeof v === 'string' ? signProtectedUploadPath(v) : v;
        }
        next.documents = signedDocs;
      }
      if (next.documentDetails && typeof next.documentDetails === 'object') {
        const signedDetails = {};
        for (const [k, detail] of Object.entries(next.documentDetails)) {
          signedDetails[k] =
            detail && typeof detail === 'object' && typeof detail.url === 'string'
              ? { ...detail, url: signProtectedUploadPath(detail.url) }
              : detail;
        }
        next.documentDetails = signedDetails;
      }
      if (Array.isArray(next.documentHistory)) {
        next.documentHistory = next.documentHistory.map((entry) =>
          entry && typeof entry === 'object' && typeof entry.url === 'string'
            ? { ...entry, url: signProtectedUploadPath(entry.url) }
            : entry
        );
      }
      return next;
    });
  }

  return appObj;
};

module.exports = {
  isProtectedUploadPath,
  signProtectedUploadPath,
  verifyProtectedUploadRequest,
  signApplicationUploadUrls,
};
