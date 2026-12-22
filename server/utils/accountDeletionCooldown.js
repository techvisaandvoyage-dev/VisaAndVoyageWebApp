const User = require('../models/User');

const ACCOUNT_REREGISTRATION_COOLDOWN_HOURS = 48;
const ACCOUNT_REREGISTRATION_COOLDOWN_MS = ACCOUNT_REREGISTRATION_COOLDOWN_HOURS * 60 * 60 * 1000;

const normalizePhoneLast10 = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.slice(-10);
};

const formatRemainingCooldown = (remainingMs) => {
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours} hour${hours === 1 ? '' : 's'}`;
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
};

/**
 * Checks whether an email, phone, or OAuth identity belongs to a user account
 * that was deleted within the last 48 hours.
 * Callers should check for an active (non-deleted) User first.
 */
const findRecentDeletedAccountCooldown = async ({
  email,
  phone,
  googleId,
  facebookId,
  firebaseUid,
} = {}) => {
  const clauses = [];
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone10 = normalizePhoneLast10(phone);
  const cleanGoogleId = String(googleId || '').trim();
  const cleanFacebookId = String(facebookId || '').trim();
  const cleanFirebaseUid = String(firebaseUid || '').trim();

  if (cleanEmail) {
    clauses.push({ deletedEmail: cleanEmail });
  }
  if (cleanPhone10) {
    clauses.push({
      deletedPhone: {
        $in: [cleanPhone10, `91${cleanPhone10}`, `+91${cleanPhone10}`],
      },
    });
  }
  if (cleanGoogleId) clauses.push({ deletedGoogleId: cleanGoogleId });
  if (cleanFacebookId) clauses.push({ deletedFacebookId: cleanFacebookId });
  if (cleanFirebaseUid) clauses.push({ deletedFirebaseUid: cleanFirebaseUid });

  if (clauses.length === 0) return null;

  const cutoffDate = new Date(Date.now() - ACCOUNT_REREGISTRATION_COOLDOWN_MS);
  const recentDeleted = await User.findOne({
    isDeleted: true,
    deletedAt: { $gt: cutoffDate },
    $or: clauses,
  })
    .sort({ deletedAt: -1 })
    .select('deletedAt deletedEmail deletedPhone')
    .lean();

  if (!recentDeleted || !recentDeleted.deletedAt) return null;

  const deletedMs = new Date(recentDeleted.deletedAt).getTime();
  const retryAfterMs = deletedMs + ACCOUNT_REREGISTRATION_COOLDOWN_MS;
  const remainingMs = retryAfterMs - Date.now();
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return null;

  const waitText = formatRemainingCooldown(remainingMs);
  const hasEmailMatch = Boolean(cleanEmail && recentDeleted.deletedEmail === cleanEmail);
  const hasPhoneMatch = Boolean(
    cleanPhone10 &&
      normalizePhoneLast10(recentDeleted.deletedPhone) === cleanPhone10
  );

  let subjectPhrase = 'this email or mobile number';
  if (hasEmailMatch && !hasPhoneMatch && !cleanPhone10) {
    subjectPhrase = 'this email address';
  } else if (hasPhoneMatch && !hasEmailMatch && !cleanEmail) {
    subjectPhrase = 'this mobile number';
  }

  return {
    blocked: true,
    code: 'ACCOUNT_RECENTLY_DELETED',
    deletedAt: recentDeleted.deletedAt,
    retryAfterAt: new Date(retryAfterMs),
    remainingMs,
    waitText,
    message: `The account created with ${subjectPhrase} was recently deleted. You can create a new account after ${ACCOUNT_REREGISTRATION_COOLDOWN_HOURS} hours (${waitText} remaining).`,
  };
};

const buildRecentlyDeletedResponse = (cooldown) => ({
  success: false,
  code: cooldown.code,
  recentlyDeleted: true,
  message: cooldown.message,
  deletedAt: cooldown.deletedAt,
  retryAfterAt: cooldown.retryAfterAt,
});

module.exports = {
  ACCOUNT_REREGISTRATION_COOLDOWN_HOURS,
  ACCOUNT_REREGISTRATION_COOLDOWN_MS,
  findRecentDeletedAccountCooldown,
  buildRecentlyDeletedResponse,
};
