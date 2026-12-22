const crypto = require('crypto');
const nodemailer = require('nodemailer');
const OtpCode = require('../models/OtpCode');
const OtpTracker = require('../models/OtpTracker');
const Settings = require('../models/Settings');
const sendEmail = require('./sendEmail');
const { buildUnifiedOtpEmail } = require('./otpEmailTemplate');

// Fallback baseline of authorized Administrator emails
const DEFAULT_ADMIN_EMAILS = [
  'yashrajsingh28359@gmail.com',
  'gauravajm@gmail.com',
  'merakimovies@gmail.com',
  'tech.visaandvoyage@gmail.com',
];

const OTP_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN || 30);
const MAX_ADMIN_FAILED_ATTEMPTS = 3;
const OTP_LOCKOUT_MS = 24 * 60 * 60 * 1000; // 24 hours lock
const OTP_EXPIRY_MINUTES = 2; // Exactly 2 minutes validity

// In-memory fallback stores
const otpStore = new Map();
const lockStore = new Map();

const isDbConnected = () => {
  try {
    const mongoose = require('mongoose');
    return Boolean(mongoose && mongoose.connection && mongoose.connection.readyState === 1);
  } catch {
    return false;
  }
};

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const getStoreKey = (email, purpose = 'admin:login') => `${purpose}:${normalizeEmail(email)}`;

const hashOtp = (otp) => {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
};

const generateOtp = (length = 4) => {
  const max = 10 ** length;
  const num = crypto.randomInt(0, max);
  return String(num).padStart(length, '0');
};

const getTodayDateStr = () => {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(now.getTime() + istOffset);
  return istDate.toISOString().slice(0, 10);
};

const formatLockUntil = (date) => {
  const d = new Date(date);
  return (
    d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
};

/**
 * Get dynamic list of allowed admin emails from Settings or env or defaults
 */
const getAllowedAdminEmails = async () => {
  if (isDbConnected()) {
    try {
      const settings = await Settings.findOne({ singleton: 'global' }).select('authorizedAdminEmails').lean();
      if (settings && Array.isArray(settings.authorizedAdminEmails) && settings.authorizedAdminEmails.length > 0) {
        const dbEmails = settings.authorizedAdminEmails
          .map((e) => String(e).trim().toLowerCase())
          .filter(Boolean);
        if (dbEmails.length > 0) {
          return Array.from(new Set(dbEmails));
        }
      }
    } catch (err) {
      console.warn('[AdminAuth] Error fetching authorizedAdminEmails from db:', err.message);
    }
  }

  const envList = (process.env.ALLOWED_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return envList.length > 0 ? Array.from(new Set(envList)) : DEFAULT_ADMIN_EMAILS;
};

/**
 * Check if email is in the authorized admin whitelist and not suspended
 */
const isEmailAuthorized = async (email) => {
  if (!email) return false;
  const clean = normalizeEmail(email);
  const allowed = await getAllowedAdminEmails();
  if (!allowed.includes(clean)) return false;

  if (isDbConnected()) {
    try {
      const Admin = require('../models/Admin');
      const adminDoc = await Admin.findOne({ email: clean }).select('status').lean();
      if (adminDoc && adminDoc.status === 'suspended') {
        return false;
      }
    } catch {
      // ignore fallback
    }
  }
  return true;
};

/**
 * Check if administrator account is locked out after 3 wrong OTP attempts
 */
const checkUserLockout = async (email, purpose = 'admin:login') => {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) return;

  const lockKey = `admin:${cleanEmail}`;
  const now = Date.now();
  let lockUntil = null;

  // 1. Check in-memory store
  const mem = lockStore.get(lockKey);
  if (mem && mem.lockUntil) {
    lockUntil = new Date(mem.lockUntil);
  }

  // 2. Check DB OtpTracker if connected
  if (isDbConnected()) {
    try {
      const dbRecord = await OtpTracker.findOne({
        email: cleanEmail,
        adminLockUntil: { $gt: new Date(now) },
      }).sort({ adminLockUntil: -1 });

      if (dbRecord && dbRecord.adminLockUntil) {
        lockUntil = dbRecord.adminLockUntil;
        lockStore.set(lockKey, {
          failedAttempts: dbRecord.adminFailedAttempts || MAX_ADMIN_FAILED_ATTEMPTS,
          lockUntil: new Date(lockUntil).getTime(),
        });
      }
    } catch (dbErr) {
      console.warn('[OtpTracker] Admin lock check error:', dbErr.message);
    }
  }

  if (lockUntil && new Date(lockUntil).getTime() > now) {
    const lockTimeStr = formatLockUntil(lockUntil);
    const err = new Error(
      `Too many failed attempts. Admin OTP login is locked for 24 hours. Try again after ${lockTimeStr}.`
    );
    err.status = 429;
    err.isLocked = true;
    err.lockUntil = lockUntil;
    err.remainingAttempts = 0;
    throw err;
  }

  // Auto-unlock after lockUntil has passed
  if (lockUntil && new Date(lockUntil).getTime() <= now) {
    await resetFailedAttempts(cleanEmail, purpose);
  }
};

/**
 * Record a failed attempt. Locks out if 3 attempts are reached.
 */
const recordFailedAttempt = async (email, purpose = 'admin:login') => {
  const cleanEmail = normalizeEmail(email);
  const lockKey = `admin:${cleanEmail}`;
  const now = Date.now();
  const dateStr = getTodayDateStr();

  let failedAttempts = 0;
  const mem = lockStore.get(lockKey);
  if (mem && typeof mem.failedAttempts === 'number') {
    failedAttempts = mem.failedAttempts;
  } else if (isDbConnected()) {
    try {
      const tracker = await OtpTracker.findOne({ email: cleanEmail, date: dateStr });
      if (tracker && typeof tracker.adminFailedAttempts === 'number') {
        failedAttempts = tracker.adminFailedAttempts;
      }
    } catch (_) {}
  }

  failedAttempts += 1;

  if (failedAttempts >= MAX_ADMIN_FAILED_ATTEMPTS) {
    const lockUntil = new Date(now + OTP_LOCKOUT_MS);
    lockStore.set(lockKey, {
      failedAttempts,
      lockUntil: lockUntil.getTime(),
    });

    if (isDbConnected()) {
      try {
        await OtpTracker.findOneAndUpdate(
          { email: cleanEmail, date: dateStr },
          { $set: { adminFailedAttempts: failedAttempts, adminLockUntil: lockUntil } },
          { upsert: true, returnDocument: 'after' }
        );
      } catch (dbErr) {
        console.warn('[OtpTracker] Admin lock update error:', dbErr.message);
      }
    }

    const lockTimeStr = formatLockUntil(lockUntil);
    const err = new Error(
      `Too many failed attempts. Admin OTP login is locked for 24 hours. Try again after ${lockTimeStr}.`
    );
    err.status = 429;
    err.isLocked = true;
    err.lockUntil = lockUntil;
    err.remainingAttempts = 0;
    throw err;
  } else {
    lockStore.set(lockKey, {
      failedAttempts,
      lockUntil: null,
    });

    if (isDbConnected()) {
      try {
        await OtpTracker.findOneAndUpdate(
          { email: cleanEmail, date: dateStr },
          { $set: { adminFailedAttempts: failedAttempts } },
          { upsert: true, returnDocument: 'after' }
        );
      } catch (dbErr) {
        console.warn('[OtpTracker] Admin failed attempt increment error:', dbErr.message);
      }
    }

    const remaining = MAX_ADMIN_FAILED_ATTEMPTS - failedAttempts;
    const err = new Error(
      `Invalid OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before 24-hour lockout.`
    );
    err.status = 400;
    err.remainingAttempts = remaining;
    throw err;
  }
};

/**
 * Reset failed attempts upon successful login
 */
const resetFailedAttempts = async (email, _purpose = 'admin:login') => {
  const cleanEmail = normalizeEmail(email);
  const lockKey = `admin:${cleanEmail}`;
  lockStore.delete(lockKey);

  if (isDbConnected()) {
    try {
      const dateStr = getTodayDateStr();
      await OtpTracker.findOneAndUpdate(
        { email: cleanEmail, date: dateStr },
        { $set: { adminFailedAttempts: 0, adminLockUntil: null } }
      );
    } catch (_) {}
  }
};

const saveOtp = async (email, otp, expiryMinutes = OTP_EXPIRY_MINUTES, purpose = 'admin:login') => {
  const key = getStoreKey(email, purpose);
  const record = {
    otpHash: hashOtp(otp),
    expiresAt: Date.now() + expiryMinutes * 60 * 1000,
    lastSentAt: Date.now(),
  };
  otpStore.set(key, record);

  if (isDbConnected()) {
    try {
      await OtpCode.findOneAndUpdate(
        { email: normalizeEmail(email), purpose },
        {
          $set: {
            otpHash: record.otpHash,
            expiresAt: new Date(record.expiresAt),
            lastSentAt: new Date(record.lastSentAt),
          },
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
    } catch (err) {
      console.warn('[OtpCode] DB save warning:', err.message);
    }
  }
};

const getStoredOtpRecord = async (email, purpose, key) => {
  if (isDbConnected()) {
    try {
      const record = await OtpCode.findOne({
        email: normalizeEmail(email),
        purpose,
      }).lean();
      if (record) {
        return {
          otpHash: record.otpHash,
          expiresAt: new Date(record.expiresAt).getTime(),
          lastSentAt: new Date(record.lastSentAt).getTime(),
          source: 'database',
        };
      }
    } catch (_) {}
  }
  const mem = otpStore.get(key);
  return mem ? { ...mem, source: 'memory' } : null;
};

const deleteStoredOtp = async (email, purpose, key) => {
  otpStore.delete(key);
  if (isDbConnected()) {
    try {
      await OtpCode.deleteOne({ email: normalizeEmail(email), purpose });
    } catch (_) {}
  }
};

const getRemainingCooldownForOtp = async (email, purpose, key) => {
  const record = await getStoredOtpRecord(email, purpose, key);
  if (!record?.lastSentAt) return 0;
  const elapsedMs = Date.now() - record.lastSentAt;
  const cooldownMs = OTP_COOLDOWN_SECONDS * 1000;
  return elapsedMs < cooldownMs ? Math.ceil((cooldownMs - elapsedMs) / 1000) : 0;
};

/**
 * Dispatch OTP email with unified Visavo OTP template & website logo
 */
const dispatchEmail = async ({ toEmail, otp, purpose }) => {
  const { html, text, subject: baseSubject, attachments } = await buildUnifiedOtpEmail({
    otp,
    purpose,
    brandName: 'Visavo',
    expiryMinutes: OTP_EXPIRY_MINUTES,
    useInlineCid: true,
  });
  const subject = `${otp} is your ${baseSubject.replace(/^Visavo\s*-\s*/i, '')} - Visavo`;

  try {
    const sent = await sendEmail({
      email: toEmail,
      fromName: 'Visavo',
      subject,
      message: text,
      html,
      attachments,
    });
    if (sent) {
      console.log(`[Admin OTP] Email dispatched to ${toEmail}`);
      return true;
    }
  } catch (emailErr) {
    console.warn('[Admin OTP] Email dispatch failed:', emailErr.message);
  }

  return false;
};

/**
 * Send Admin OTP
 */
const sendOtp = async ({ email, purpose = 'admin:login' }) => {
  const toEmail = normalizeEmail(email);
  if (!toEmail) {
    const err = new Error('Admin email address is required.');
    err.status = 400;
    throw err;
  }

  // 1. Lockout check
  await checkUserLockout(toEmail, purpose);

  // 2. Cooldown check
  const key = getStoreKey(toEmail, purpose);
  const remainingCooldown = await getRemainingCooldownForOtp(toEmail, purpose, key);
  if (remainingCooldown > 0) {
    const err = new Error(`Please wait ${remainingCooldown}s before requesting a new OTP.`);
    err.status = 429;
    err.cooldownRemaining = remainingCooldown;
    throw err;
  }

  // 3. Generate 4-digit OTP
  const otp = generateOtp(4);
  await saveOtp(toEmail, otp, OTP_EXPIRY_MINUTES, purpose);

  // Always log to terminal/console for dev & verification visibility
  console.log(`\n========================================`);
  console.log(`⚡ [ADMIN OTP DISPATCHED] Purpose: ${purpose}`);
  console.log(`Recipient: ${toEmail} | Code: ${otp}`);
  console.log(`Expires in: ${OTP_EXPIRY_MINUTES}m (120s) | Cooldown: ${OTP_COOLDOWN_SECONDS}s`);
  console.log(`========================================\n`);

  // 4. Dispatch Email
  await dispatchEmail({ toEmail, otp, purpose });

  return {
    success: true,
    message: `Verification code sent to ${toEmail}.`,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
    expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
  };
};

/**
 * Resend Admin OTP
 */
const resendOtp = async ({ email, purpose = 'admin:login' }) => {
  return sendOtp({ email, purpose });
};

/**
 * Verify OTP
 */
const verifyOtp = async ({ email, otp, purpose = 'admin:login', consume = true }) => {
  const cleanEmail = normalizeEmail(email);
  const cleanOtp = String(otp || '').trim().replace(/\D/g, '');

  if (!cleanEmail || !cleanOtp) {
    const err = new Error('Email and verification code are required.');
    err.status = 400;
    throw err;
  }

  // 1. Check lockout
  await checkUserLockout(cleanEmail, purpose);

  const key = getStoreKey(cleanEmail, purpose);
  const record = await getStoredOtpRecord(cleanEmail, purpose, key);

  if (!record) {
    const err = new Error('OTP not found or expired. Please request a new OTP.');
    err.status = 400;
    throw err;
  }

  // 2. Check expiration
  if (Date.now() > record.expiresAt) {
    await deleteStoredOtp(cleanEmail, purpose, key);
    const err = new Error('OTP has expired. Please request a new one.');
    err.status = 400;
    throw err;
  }

  // 3. Verify match
  const match = hashOtp(cleanOtp) === record.otpHash;
  if (!match) {
    await recordFailedAttempt(cleanEmail, purpose);
  }

  // Reset failed attempts upon successful verification
  await resetFailedAttempts(cleanEmail, purpose);

  if (consume) {
    await deleteStoredOtp(cleanEmail, purpose, key);
  }

  return true;
};

module.exports = {
  DEFAULT_ADMIN_EMAILS,
  getAllowedAdminEmails,
  isEmailAuthorized,
  checkUserLockout,
  sendOtp,
  resendOtp,
  verifyOtp,
  resetFailedAttempts,
};
