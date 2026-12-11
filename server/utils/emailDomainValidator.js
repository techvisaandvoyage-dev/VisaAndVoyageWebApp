const dns = require('dns').promises;

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const DISPOSABLE_OR_RESERVED_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'invalid.com',
  'localhost',
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'getnada.com',
  'sharklasers.com',
  'dispostable.com',
]);

// Cache domain validation results to keep repeat checks ~0ms
const domainCache = new Map();
const VALID_TTL_MS = 15 * 60 * 1000;
const INVALID_TTL_MS = 2 * 60 * 1000;

const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error('DNS timeout'), { code: 'ETIMEOUT' })), ms)
    ),
  ]);

/**
 * Validates email format + verifies that the domain (Gmail, Yahoo, or any
 * custom business/company domain) can actually receive mail via DNS MX records.
 * @param {string} rawEmail
 * @returns {Promise<{ valid: boolean, email: string, reason?: string }>}
 */
const validateEmailWithDomain = async (rawEmail) => {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email || !BASIC_EMAIL_REGEX.test(email)) {
    return { valid: false, email, reason: 'Please enter a valid email address.' };
  }

  const atIndex = email.lastIndexOf('@');
  const domain = email.slice(atIndex + 1).trim();
  if (
    !domain ||
    domain.length > 253 ||
    domain.startsWith('.') ||
    domain.endsWith('.') ||
    domain.includes('..') ||
    DISPOSABLE_OR_RESERVED_DOMAINS.has(domain) ||
    /\.(local|internal|localhost|test|invalid|example)$/i.test(domain)
  ) {
    return { valid: false, email, reason: 'Please enter a valid email address.' };
  }

  const cached = domainCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.valid
      ? { valid: true, email }
      : { valid: false, email, reason: 'Please enter a valid email address.' };
  }

  try {
    const mxRecords = await withTimeout(dns.resolveMx(domain), 2500);
    const hasMx = Array.isArray(mxRecords) && mxRecords.some((r) => r && r.exchange);
    if (hasMx) {
      domainCache.set(domain, { valid: true, expiresAt: Date.now() + VALID_TTL_MS });
      return { valid: true, email };
    }
    domainCache.set(domain, { valid: false, expiresAt: Date.now() + INVALID_TTL_MS });
    return { valid: false, email, reason: 'Please enter a valid email address.' };
  } catch (err) {
    const code = String(err?.code || '');
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ENXDOMAIN') {
      domainCache.set(domain, { valid: false, expiresAt: Date.now() + INVALID_TTL_MS });
      return { valid: false, email, reason: 'Please enter a valid email address.' };
    }
    // Transient DNS/network timeout: don't block valid users during temporary DNS hiccups
    return { valid: true, email };
  }
};

module.exports = {
  validateEmailWithDomain,
};
