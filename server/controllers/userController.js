const User = require('../models/User');
const Otp = require('../models/Otp');
const Settings = require('../models/Settings');
const TravelerProfile = require('../models/TravelerProfile');
const Application = require('../models/Application');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Transaction = require('../models/Transaction');
const BlogNotification = require('../models/BlogNotification');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const svgCaptcha = require('svg-captcha');
const Captcha = require('../models/Captcha');
const sendEmail = require('../utils/sendEmail');
const { buildUnifiedOtpEmail } = require('../utils/otpEmailTemplate');
const { sendLoginOtpSms } = require('../services/smsService');
const { sendConfiguredOtp, verifyStoredOtp, loadOtpSettings } = require('../services/otpAuthService');
const { publicAuthControlsFromSettings } = require('./authSettingsController');
const { OAuth2Client } = require('google-auth-library');
const admin = require('firebase-admin');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const { getFirebaseAdminApp } = require('../utils/firebaseAdmin');
const { getAuth } = require('firebase-admin/auth');
const { mergeVisitorOnLogin } = require('../utils/visitorMerge');
const { validateEmailWithDomain } = require('../utils/emailDomainValidator');
const {
  findRecentDeletedAccountCooldown,
  buildRecentlyDeletedResponse,
} = require('../utils/accountDeletionCooldown');
const { emitCollabActivitySignal } = require('../utils/adminCollabHub');

const generateToken = (id) => {
  return jwt.sign({ id: String(id), role: 'user' }, process.env.JWT_SECRET, {
    expiresIn: '7d'
  });
};

/** Phone OTP is enabled unless ENABLE_PHONE_LOGIN_OTP=false in env. */
const isPhoneLoginOtpEnabled = () => process.env.ENABLE_PHONE_LOGIN_OTP !== 'false';

const EMAIL_OTP_CONFIG_HINT =
  'Could not send email. Configure SMTP in Admin → Settings, or set EMAIL_USER and EMAIL_PASS in server/.env (see server/.env.example).';



const hasUserPassword = (user) => Boolean(user?.password && (user.passwordManuallySet || !user.phone));

const splitName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
  };
};

const isProfileCompleteForUser = (user) => {
  const provider = user?.authProvider;
  const hasNames = Boolean(user?.firstName && user?.lastName);
  if (!hasNames) return false;
  if (provider === 'phoneOtp') return Boolean(user?.phone && user?.email);
  if (provider === 'emailOtp' || provider === 'google' || provider === 'facebook') return Boolean(user?.email);
  return Boolean(user?.email || user?.phone);
};

const normalizePhoneKeyList = (user) => {
  const list = Array.isArray(user?.linkedProviders) ? [...user.linkedProviders] : [];
  if (user?.authProvider && !list.includes(user.authProvider)) list.push(user.authProvider);
  if (user?.googleId && !list.includes('google')) list.push('google');
  if (user?.facebookId && !list.includes('facebook')) list.push('facebook');
  if (hasUserPassword(user) && !list.includes('password')) list.push('password');
  return list;
};

const addLinkedProvider = (user, provider) => {
  if (!user || !provider) return;
  const current = Array.isArray(user.linkedProviders) ? user.linkedProviders : [];
  if (!current.includes(provider)) {
    user.linkedProviders = [...current, provider];
  }
};

const verifyLegacyOtpWithAttemptLimit = async (identifier, otp, purpose) => {
  const inputOtp = String(otp || '').trim();
  const latestRecord = await Otp.findOne({ identifier, purpose }).sort({ createdAt: -1 });
  if (!latestRecord) {
    return { ok: false, status: 400, message: 'Invalid or expired OTP' };
  }
  if (String(latestRecord.otp || '').trim() !== inputOtp) {
    const nextAttempts = (latestRecord.attempts || 0) + 1;
    if (nextAttempts >= 5) {
      await Otp.deleteOne({ _id: latestRecord._id });
      return { ok: false, status: 429, message: 'Too many invalid OTP attempts. Please request a new OTP.' };
    }
    await Otp.updateOne({ _id: latestRecord._id }, { $inc: { attempts: 1 } });
    return { ok: false, status: 400, message: 'Invalid or expired OTP' };
  }
  return { ok: true, otpRecord: latestRecord };
};

const publicUserPayload = (user, sourceUser = user) => ({
  id: user._id,
  name: user.name,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  profileImage: user.profileImage,
  isVerified: user.isVerified,
  authProvider: user.authProvider,
  linkedProviders: normalizePhoneKeyList(sourceUser || user),
  profileCompleted: Boolean(user.profileCompleted || isProfileCompleteForUser(user)),
  hasPassword: hasUserPassword(sourceUser),
  createdAt: user.createdAt,
});

const normalizeFirebaseName = (decodedToken) =>
  String(decodedToken.name || decodedToken.email?.split('@')[0] || 'Google User').trim();

const generateOTP = () => {
  return String(crypto.randomInt(100000, 1000000));
};

/** Login OTP only — supports 4 (e.g. quick apply flow) or 6 (default). */
const generateLoginOtp = (length = 6) => {
  if (length === 4) {
    return String(crypto.randomInt(1000, 10000));
  }
  return String(crypto.randomInt(100000, 1000000));
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());

/** Last 10 digits for India mobile; used for DB storage and OTP lookup */
const normalizePhoneDigits = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.startsWith('+')) {
     if (s.startsWith('+91')) return s.slice(3).replace(/\D/g, '');
     return s.replace(/[^\d+]/g, '');
  }
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits || null;
};

/** Normalize login identifier — same @-first rule as signup (see parseSignupIdentifier). */
const normalizeLoginIdentifier = (rawId) => {
  const trimmed = String(rawId || '').trim();
  if (!trimmed) return { type: 'invalid', key: null };
  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    if (!isValidEmail(lower)) return { type: 'invalid', key: null };
    return { type: 'email', key: lower };
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10) return { type: 'invalid', key: null };
  const phoneKey = digits.slice(-10);
  return { type: 'phone', key: phoneKey };
};

const findUserForLoginOtp = async (type, key) => {
  if (type === 'email') {
    return User.findOne({ email: key });
  }
  return User.findOne({
    $or: [
      { phone: key },
      { phone: `91${key}` },
      { phone: `+91${key}` },
    ],
  });
};

const findUserByPhoneKey = (phoneKey) =>
  User.findOne({
    $or: [
      { phone: phoneKey },
      { phone: `91${phoneKey}` },
      { phone: `+91${phoneKey}` },
    ],
  });

/** @returns {{ kind: 'email', key: string, email: string } | { kind: 'phone', key: string, phoneKey: string } | { kind: 'invalid' }} */
const parseSignupIdentifier = (rawId) => {
  const trimmed = String(rawId || '').trim();
  if (!trimmed) return { kind: 'invalid' };
  // Match client RegisterPage: @ present → email only (never treat as phone).
  if (trimmed.includes('@')) {
    const asEmail = trimmed.toLowerCase();
    if (!isValidEmail(asEmail)) return { kind: 'invalid' };
    return { kind: 'email', key: asEmail, email: asEmail };
  }
  const phoneKey = normalizePhoneDigits(trimmed);
  if (phoneKey && /^\d{10}$/.test(phoneKey)) {
    return { kind: 'phone', key: phoneKey, phoneKey };
  }
  return { kind: 'invalid' };
};

/**
 * @route   POST /api/users/signup
 * @desc    Register a new user and send OTP
 * @access  Public
 */
const signupUser = async (req, res) => {
  try {
    const { name: rawName, identifier: rawId, password } = req.body;
    const name = String(rawName || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }

    const parsed = parseSignupIdentifier(rawId);
    if (parsed.kind === 'invalid') {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address or a 10-digit mobile number',
      });
    }

    if (parsed.kind === 'email') {
      const { key: identifier, email } = parsed;
      const emailDomainCheck = await validateEmailWithDomain(email);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
      const userExists = await User.findOne({ email });

      if (userExists) {
        if (!userExists.isVerified) {
          await Otp.deleteMany({ identifier, purpose: 'signup' });
          const otp = generateOTP();
          await Otp.create({ identifier, otp, purpose: 'signup' });
          const { html, text, subject, attachments } = await buildUnifiedOtpEmail({
            otp,
            purpose: 'signup',
            brandName: 'Visavo',
            expiryMinutes: 10,
            useInlineCid: true,
          });
          const resent = await sendEmail({
            email,
            fromName: 'Visavo',
            subject,
            message: text,
            html,
            attachments,
          });
          if (!resent) {
            await Otp.deleteMany({ identifier, purpose: 'signup' });
            return res.status(503).json({
              success: false,
              message: EMAIL_OTP_CONFIG_HINT,
            });
          }
          return res.status(201).json({ success: true, message: 'OTP resent. Please verify your account.' });
        }
        const existingProviders = normalizePhoneKeyList(userExists);
        if (existingProviders.includes('google') && !hasUserPassword(userExists)) {
          return res.status(409).json({
            success: false,
            code: 'OAUTH_USE_GOOGLE',
            provider: 'google',
            message: 'This email is already registered with Google. Please sign in using "Continue with Google".',
          });
        }
        if (existingProviders.includes('facebook') && !hasUserPassword(userExists)) {
          return res.status(409).json({
            success: false,
            code: 'OAUTH_USE_FACEBOOK',
            provider: 'facebook',
            message: 'This email is already registered with Facebook. Please sign in using "Continue with Facebook".',
          });
        }
        return res.status(409).json({ success: false, message: 'An account with this email already exists. Please sign in instead.' });
      }

      const cooldown = await findRecentDeletedAccountCooldown({ email });
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }

      const user = await User.create({
        name,
        ...splitName(name),
        email,
        password,
        passwordManuallySet: true,
        authProvider: 'password',
        linkedProviders: ['password'],
        profileCompleted: true,
      });

      await Otp.deleteMany({ identifier, purpose: 'signup' });
      const otp = generateOTP();
      await Otp.create({ identifier, otp, purpose: 'signup' });

      const { html, text, subject, attachments } = await buildUnifiedOtpEmail({
        otp,
        purpose: 'signup',
        brandName: 'Visavo',
        expiryMinutes: 10,
        useInlineCid: true,
      });
      const signupSent = await sendEmail({
        email,
        fromName: 'Visavo',
        subject,
        message: text,
        html,
        attachments,
      });

      if (!signupSent) {
        await Otp.deleteMany({ identifier, purpose: 'signup' });
        await User.findByIdAndDelete(user._id);
        return res.status(503).json({
          success: false,
          message: EMAIL_OTP_CONFIG_HINT,
        });
      }

      return res.status(201).json({ success: true, message: 'OTP sent successfully. Please verify.' });
    }

    /* phone signup */
    const { key: identifier, phoneKey } = parsed;
    const userExists = await findUserByPhoneKey(phoneKey);

    if (userExists) {
      if (!userExists.isVerified) {
        await Otp.deleteMany({ identifier, purpose: 'signup' });
        const otp = generateOTP();
        await Otp.create({ identifier, otp, purpose: 'signup' });
        const smsResult = await sendLoginOtpSms(phoneKey, otp);
        if (smsResult.sent) {
          return res.status(201).json({ success: true, message: 'OTP resent. Please verify your account.' });
        }
        if (smsResult.skipped) {
          return res.status(201).json({
            success: true,
            message: 'OTP is ready.',
          });
        }
        await Otp.deleteMany({ identifier, purpose: 'signup' });
        return res.status(502).json({
          success: false,
          message: 'Could not send the verification code. Please try again.',
        });
      }
      return res.status(400).json({ success: false, message: 'An account with this phone number already exists' });
    }

    const cooldown = await findRecentDeletedAccountCooldown({ phone: phoneKey });
    if (cooldown) {
      return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
    }

    const user = await User.create({
      name,
      ...splitName(name),
      phone: phoneKey,
      ...(password ? { password, passwordManuallySet: true } : {}),
      authProvider: password ? 'password' : 'phoneOtp',
      linkedProviders: [password ? 'password' : 'phoneOtp'],
      profileCompleted: Boolean(password),
    });

    await Otp.deleteMany({ identifier, purpose: 'signup' });
    const otp = generateOTP();
    await Otp.create({ identifier, otp, purpose: 'signup' });

    const smsResult = await sendLoginOtpSms(phoneKey, otp);
    if (smsResult.sent) {
      return res.status(201).json({ success: true, message: 'OTP sent to your phone. Please verify.' });
    }
    if (smsResult.skipped) {
      return res.status(201).json({
        success: true,
        message: 'Account created. OTP is ready.',
      });
    }

    await Otp.deleteMany({ identifier, purpose: 'signup' });
    await User.findByIdAndDelete(user._id);
    return res.status(502).json({
      success: false,
      message: 'Could not send the verification code. Please try again.',
    });
  } catch (error) {
    console.error(error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/verify-otp
 * @desc    Verify OTP to activate account
 * @access  Public
 */
const verifyOtp = async (req, res) => {
  try {
    const { identifier: rawId, otp } = req.body;
    const parsed = parseSignupIdentifier(rawId);
    if (parsed.kind === 'invalid') {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address or a 10-digit mobile number',
      });
    }

    const identifier = parsed.key;
    const otpCheck = await verifyLegacyOtpWithAttemptLimit(identifier, otp, 'signup');
    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({ success: false, message: otpCheck.message });
    }
    const otpRecord = otpCheck.otpRecord;

    const user =
      parsed.kind === 'email'
        ? await User.findOne({ email: parsed.email })
        : await findUserByPhoneKey(parsed.phoneKey);
    if (!user) {
      const cooldown = await findRecentDeletedAccountCooldown(
        parsed.kind === 'email' ? { email: parsed.email } : { phone: parsed.phoneKey }
      );
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.isVerified = true;
    await user.save();
    await Otp.deleteOne({ _id: otpRecord._id });
    emitCollabActivitySignal({
      kind: 'new_user',
      targetId: String(user._id),
      summary: `New user verified (${user.name || user.email || user.phone || 'User'})`,
      requiredPermissions: ['users.view'],
      invalidateNamespaces: ['adminUsers', 'adminAnalytics'],
    });

    let resolvedVisitorId = req.body.visitorId;
    if (req.body.visitorId && user) {
      resolvedVisitorId = await mergeVisitorOnLogin(req.body.visitorId, user);
    }

    res.json({
      success: true,
      token: generateToken(user._id),
      visitorId: resolvedVisitorId,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/send-login-otp
 * @desc    Send OTP for passwordless login
 */
const sendLoginOtp = async (req, res) => {
  try {
    const { identifier: rawId, otpLength: rawLen } = req.body;
    let otpLength = parseInt(rawLen, 10);
    if (![4, 6].includes(otpLength)) otpLength = 6;

    const { type, key } = normalizeLoginIdentifier(rawId);

    if (type === 'invalid' || !key) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address or a 10-digit mobile number',
      });
    }

    if (type === 'email') {
      const emailDomainCheck = await validateEmailWithDomain(key);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
    }

    if (type === 'phone' && !isPhoneLoginOtpEnabled()) {
      return res.status(403).json({
        success: false,
        message: 'Phone OTP is disabled. Log in with email OTP or password.',
      });
    }

    const user = await findUserForLoginOtp(type, key);
    if (!user) {
      const cooldown = await findRecentDeletedAccountCooldown(
        type === 'email' ? { email: key } : { phone: key }
      );
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }
      return res.status(404).json({ success: false, message: "Account doesn't exist. Please sign up first." });
    }

    if (!user.isVerified) {
      return res.status(403).json({ success: false, message: 'Account not verified. Please complete signup first.' });
    }

    await Otp.deleteMany({ identifier: key, purpose: 'login' });

    const otp = generateLoginOtp(otpLength);
    await Otp.create({ identifier: key, otp, purpose: 'login' });

    // Always print OTP to the server terminal (set SUPPRESS_LOGIN_OTP_LOG=true to disable).
    if (process.env.SUPPRESS_LOGIN_OTP_LOG !== 'true') {
      console.log(
        `\n========== [Login OTP] COPY THIS CODE ==========\n  OTP: ${otp}  (${otpLength} digits)\n  Channel: ${type}  |  Identifier: ${key}\n==================================================\n`
      );
    }

    let smsResult = null;
    if (type === 'email') {
      const { html, text, subject, attachments } = await buildUnifiedOtpEmail({
        otp,
        purpose: 'login',
        brandName: 'Visavo',
        expiryMinutes: 10,
        useInlineCid: true,
      });
      const loginEmailSent = await sendEmail({
        email: key,
        fromName: 'Visavo',
        subject,
        message: text,
        html,
        attachments,
      });
      if (!loginEmailSent) {
        await Otp.deleteMany({ identifier: key, purpose: 'login' });
        return res.status(503).json({
          success: false,
          message: EMAIL_OTP_CONFIG_HINT,
        });
      }
    } else {
      smsResult = await sendLoginOtpSms(key, otp);
      if (smsResult.sent) {
        // delivered via SMS91
      } else if (smsResult.skipped) {
        // No SMS gateway: OTP is still valid (DB + server log). Do not block phone login.
      } else {
        return res.status(502).json({
          success: false,
          message: 'Could not send the login code. Please try again in a few minutes.',
        });
      }
    }

    const payload = {
      success: true,
      message:
        type === 'email'
          ? 'OTP sent to your email'
          : 'OTP sent to your registered number',
    };
    res.json(payload);
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/verify-login-otp
 * @desc    Verify OTP for passwordless login (existing users only)
 * @access  Public
 */
const verifyLoginOtp = async (req, res) => {
  try {
    const { identifier: rawId, otp } = req.body;
    const { type, key } = normalizeLoginIdentifier(rawId);

    if (type === 'invalid' || !key) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address or a 10-digit mobile number',
      });
    }

    if (type === 'email') {
      const emailDomainCheck = await validateEmailWithDomain(key);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
    }

    if (type === 'phone' && !isPhoneLoginOtpEnabled()) {
      return res.status(403).json({
        success: false,
        message: 'Phone OTP is disabled.',
      });
    }

    const otpCheck = await verifyLegacyOtpWithAttemptLimit(key, otp, 'login');
    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({ success: false, message: otpCheck.message });
    }
    const otpRecord = otpCheck.otpRecord;

    const user = await findUserForLoginOtp(type, key);
    if (!user) {
      const cooldown = await findRecentDeletedAccountCooldown(
        type === 'email' ? { email: key } : { phone: key }
      );
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }
      return res.status(404).json({ success: false, message: 'No account found with this identifier' });
    }

    if (!user.isVerified) {
      return res.status(403).json({ success: false, message: 'Account not verified. Please sign up again.' });
    }

    await Otp.deleteOne({ _id: otpRecord._id });

    if (type === 'phone' && key && /^\d{10}$/.test(String(key))) {
      user.phone = String(key);
    }
    addLinkedProvider(user, type === 'phone' ? 'phoneOtp' : 'emailOtp');
    if (user.isModified()) {
      await user.save();
    }

    let resolvedVisitorId = req.body.visitorId;
    if (req.body.visitorId && user) {
      resolvedVisitorId = await mergeVisitorOnLogin(req.body.visitorId, user);
    }

    const plainSafe = typeof user.toObject === 'function' ? user.toObject() : user;

    res.json({
      success: true,
      token: generateToken(user._id),
      visitorId: resolvedVisitorId,
      user: publicUserPayload(plainSafe, user),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Create or update app user from a verified Firebase Auth ID token (Google, Email/Password, etc.).
 */
const syncUserFromFirebaseToken = async (decodedToken, createIfMissing = true) => {
  const uid = String(decodedToken.uid || '').trim();
  const email = String(decodedToken.email || '').trim().toLowerCase();
  const signInProvider = String(decodedToken.firebase?.sign_in_provider || '');
  const isGoogle = signInProvider === 'google.com';
  const isFacebook = signInProvider === 'facebook.com';

  if (!uid || (!isFacebook && !isValidEmail(email))) {
    const err = new Error('Firebase account must include a valid email address');
    err.statusCode = 400;
    throw err;
  }

  const emailVerified = Boolean(decodedToken.email_verified);
  const isVerified = emailVerified || isGoogle || isFacebook;
  const displayName = normalizeFirebaseName(decodedToken);
  const nameParts = splitName(displayName);
  const authProvider = isGoogle ? 'google' : isFacebook ? 'facebook' : 'firebase';

  const phoneDigits = normalizePhoneDigits(decodedToken.phone_number);

  const lookup = [{ firebaseUid: uid }, { googleId: uid }, { facebookId: uid }];
  // Only allow email-based auto-linking when Firebase/Google guarantees email ownership
  if (isValidEmail(email) && (isGoogle || emailVerified)) {
    lookup.push({ email });
  }
  if (phoneDigits && /^\d{10}$/.test(phoneDigits)) {
    lookup.push({ phone: phoneDigits }, { phone: `91${phoneDigits}` }, { phone: `+91${phoneDigits}` });
  } else if (phoneDigits) {
    lookup.push({ phone: phoneDigits });
  }
  let user = await User.findOne({ $or: lookup });

  if (!user) {
    const cooldown = await findRecentDeletedAccountCooldown({
      email: isValidEmail(email) ? email : undefined,
      phone: phoneDigits || undefined,
      googleId: isGoogle ? uid : undefined,
      facebookId: isFacebook ? uid : undefined,
      firebaseUid: uid,
    });
    if (cooldown) {
      const err = new Error(cooldown.message);
      err.statusCode = 403;
      err.code = cooldown.code;
      err.retryAfterAt = cooldown.retryAfterAt;
      throw err;
    }
    if (!createIfMissing) {
      return { user: null, isNewUser: true, decodedToken };
    }
    user = await User.create({
      name: displayName,
      firstName: nameParts.firstName || undefined,
      lastName: nameParts.lastName || undefined,
      ...(isValidEmail(email) ? { email } : {}),
      firebaseUid: uid,
      ...(isGoogle ? { googleId: uid } : {}),
      ...(isFacebook ? { facebookId: uid } : {}),
      authProvider,
      linkedProviders: [authProvider],
      profileCompleted: false,
      profileImage:
        isGoogle || isFacebook ? String(decodedToken.picture || '').trim() : '',
      isVerified,
      ...(phoneDigits ? { phone: phoneDigits } : {}),
    });
    emitCollabActivitySignal({
      kind: 'new_user',
      targetId: String(user._id),
      summary: `New user registered (${displayName})`,
      requiredPermissions: ['users.view'],
      invalidateNamespaces: ['adminUsers', 'adminAnalytics'],
    });
    return { user, isNewUser: true };
  }

  // Pre-hijack protection: if an attacker started an unverified password signup for this email/phone,
  // wipe the unverified password before linking the verified social/Firebase identity.
  if (!user.isVerified && user.password) {
    user.password = undefined;
    user.passwordManuallySet = false;
  }

  user.firebaseUid = uid;
  if (isValidEmail(email) && !user.email) user.email = email;
  if (isGoogle) {
    user.googleId = uid;
    if (!user.profileImage && decodedToken.picture) {
      user.profileImage = String(decodedToken.picture || '').trim();
    }
  }
  if (isFacebook) {
    user.facebookId = uid;
    if (!user.profileImage && decodedToken.picture) {
      user.profileImage = String(decodedToken.picture || '').trim();
    }
  }
  if (isVerified) user.isVerified = true;
  if (!user.name) user.name = displayName;
  if (!user.firstName && nameParts.firstName) user.firstName = nameParts.firstName;
  if (!user.lastName && nameParts.lastName) user.lastName = nameParts.lastName;
  addLinkedProvider(user, authProvider);
  if (!user.authProvider) {
    user.authProvider = authProvider;
  }
  if (phoneDigits && !user.phone) user.phone = phoneDigits;
  if (!user.profileCompleted && isProfileCompleteForUser(user)) {
    user.profileCompleted = true;
  }
  if (user.isModified()) {
    await user.save();
  }
  return { user, isNewUser: false };
};

/**
 * @route   POST /api/users/firebase-auth
 * @route   POST /api/users/firebase-google (alias)
 * @desc    Log in or create account using any Firebase ID token (Google, Email/Password, …)
 * @access  Public
 */
const firebaseAuthLogin = async (req, res) => {
  console.log('[API] /firebase-auth hit');
  try {
    const { idToken, createIfMissing = true } = req.body;
    if (!idToken) {
      console.log('[API] /firebase-auth missing idToken');
      return res.status(400).json({ success: false, message: 'Firebase ID token is required' });
    }

    const firebaseApp = await getFirebaseAdminApp();
    const decodedToken = await getAuth(firebaseApp).verifyIdToken(idToken);
    const { user, isNewUser } = await syncUserFromFirebaseToken(decodedToken, createIfMissing);

    if (!user && !createIfMissing) {
      return res.json({
        success: true,
        isNewUser: true,
        user: null,
      });
    }

    const plainUser = typeof user.toObject === 'function' ? user.toObject() : user;

    let resolvedVisitorId = req.body.visitorId;
    if (req.body.visitorId && user) {
      resolvedVisitorId = await mergeVisitorOnLogin(req.body.visitorId, user);
    }

    res.json({
      success: true,
      token: generateToken(user._id),
      user: publicUserPayload(plainUser, user),
      isNewUser,
      visitorId: resolvedVisitorId,
    });
  } catch (error) {
    console.error('[Firebase Auth]', error);
    const msg = String(error.message || '');
    const notConfigured =
      msg.includes('not configured') ||
      msg.includes('service account') ||
      msg.includes('Firebase project ID') ||
      msg.includes('invalid') && msg.includes('JSON');
    const status =
      error.statusCode === 400 || error.statusCode === 403
        ? error.statusCode
        : notConfigured
        ? 503
        : 401;
    const message = error.message || 'Firebase log-in failed.';
    res.status(status).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      ...(error.retryAfterAt ? { retryAfterAt: error.retryAfterAt } : {}),
      message,
    });
  }
};

/** @deprecated Use firebaseAuthLogin; kept for older clients */
const firebaseGoogleLogin = firebaseAuthLogin;

const checkIdentifierExists = async (req, res) => {
  try {
    const rawId = req.body?.identifier ?? req.body?.email ?? '';
    const trimmed = String(rawId || '').trim();
    const lower = trimmed.toLowerCase();

    if (isValidEmail(lower)) {
      const existing = await User.findOne({ email: lower, isVerified: true })
        .select('googleId facebookId authProvider linkedProviders password passwordManuallySet phone')
        .lean();
      if (!existing) {
        const cooldown = await findRecentDeletedAccountCooldown({ email: lower });
        if (cooldown) {
          return res.json({
            success: true,
            exists: true,
            recentlyDeleted: true,
            code: cooldown.code,
            retryAfterAt: cooldown.retryAfterAt,
            type: 'email',
            message: cooldown.message,
          });
        }
        return res.json({ success: true, exists: false });
      }
      const providers = normalizePhoneKeyList(existing);
      if (providers.includes('google') && !hasUserPassword(existing)) {
        return res.json({
          success: true,
          exists: true,
          type: 'email',
          provider: 'google',
          message: 'This email is already registered with Google. Please login.',
        });
      }
      return res.json({
        success: true,
        exists: true,
        type: 'email',
        message: 'This email already exists. Please login.',
      });
    }

    const phoneKey = normalizePhoneDigits(trimmed);
    if (phoneKey && /^\d{10}$/.test(phoneKey)) {
      const existing = await findUserByPhoneKey(phoneKey).select('isVerified').lean();
      if (existing && existing.isVerified) {
        return res.json({
          success: true,
          exists: true,
          type: 'phone',
          message: 'This mobile number already exists. Please login.',
        });
      }
      if (!existing) {
        const cooldown = await findRecentDeletedAccountCooldown({ phone: phoneKey });
        if (cooldown) {
          return res.json({
            success: true,
            exists: true,
            recentlyDeleted: true,
            code: cooldown.code,
            retryAfterAt: cooldown.retryAfterAt,
            type: 'phone',
            message: cooldown.message,
          });
        }
      }
    }

    return res.json({ success: true, exists: false });
  } catch {
    return res.json({ success: true, exists: false });
  }
};

const checkLoginMethod = async (req, res) => {
  try {
    const rawId = req.body?.identifier ?? req.body?.email ?? '';
    const trimmed = String(rawId || '').trim();
    const lower = trimmed.toLowerCase();

    let user = null;
    if (isValidEmail(lower)) {
      user = await User.findOne({ email: lower }).select('password passwordManuallySet phone googleId facebookId authProvider linkedProviders isVerified').lean();
    } else {
      const phoneKey = normalizePhoneDigits(trimmed);
      if (phoneKey && /^\d{10}$/.test(phoneKey)) {
        user = await findUserByPhoneKey(phoneKey).select('password passwordManuallySet phone googleId facebookId authProvider linkedProviders isVerified').lean();
      }
    }

    if (!user) {
      const cooldown = await findRecentDeletedAccountCooldown(
        isValidEmail(lower) ? { email: lower } : { phone: normalizePhoneDigits(trimmed) }
      );
      if (cooldown) {
        return res.json({
          success: true,
          hasPassword: true,
          provider: null,
          recentlyDeleted: true,
          code: cooldown.code,
          retryAfterAt: cooldown.retryAfterAt,
          message: cooldown.message,
        });
      }
      return res.json({ success: true, hasPassword: true, provider: null });
    }
    if (!user.isVerified || user.password) {
      return res.json({ success: true, hasPassword: true, provider: null });
    }

    const providers = normalizePhoneKeyList(user);
    if (providers.includes('google') || user.googleId) {
      return res.json({ success: true, hasPassword: false, provider: 'google' });
    }
    if (providers.includes('facebook') || user.facebookId) {
      return res.json({ success: true, hasPassword: false, provider: 'facebook' });
    }

    return res.json({ success: true, hasPassword: true, provider: null });
  } catch (error) {
    return res.json({ success: true, hasPassword: true, provider: null });
  }
};

/**
 * @route   POST /api/users/login
 * @desc    Standard Password login
 */
const loginUser = async (req, res) => {
  try {
    const { identifier: rawId, password } = req.body;
    const trimmed = String(rawId || '').trim();
    const lower = trimmed.toLowerCase();

    if (typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required',
      });
    }

    let user;
    if (isValidEmail(lower)) {
      user = await User.findOne({ email: lower });
    } else {
      const phoneKey = normalizePhoneDigits(trimmed);
      if (!phoneKey || !/^\d{10}$/.test(phoneKey)) {
        return res.status(400).json({
          success: false,
          message: 'Please login with your registered email or 10-digit mobile number',
        });
      }
      user = await findUserByPhoneKey(phoneKey);
    }

    if (!user) {
      const cooldown = await findRecentDeletedAccountCooldown(
        isValidEmail(lower) ? { email: lower } : { phone: normalizePhoneDigits(trimmed) }
      );
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }
      return res.status(404).json({
        success: false,
        message: isValidEmail(lower)
          ? 'This email is not registered. Please sign up first.'
          : 'This mobile number is not registered. Please sign up first.',
      });
    }

    if (!user.password) {
      const providers = normalizePhoneKeyList(user);
      if (providers.includes('google') || user.googleId) {
        return res.status(401).json({
          success: false,
          code: 'OAUTH_USE_GOOGLE',
          provider: 'google',
          message: 'This email is already registered with Google. Please click "Continue with Google" to sign in.',
        });
      }
      if (providers.includes('facebook') || user.facebookId) {
        return res.status(401).json({
          success: false,
          code: 'OAUTH_USE_FACEBOOK',
          provider: 'facebook',
          message: 'This email is already registered with Facebook. Please click "Continue with Facebook" to sign in.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'OTP_NO_PASSWORD',
        message: 'This account uses OTP login and has no password set yet. Please sign in with OTP or use Forgot Password to create one.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.isVerified) {
      return res.status(403).json({ success: false, message: 'Account not verified. Please request OTP.' });
    }

    let resolvedVisitorId = req.body.visitorId;
    if (req.body.visitorId && user) {
      resolvedVisitorId = await mergeVisitorOnLogin(req.body.visitorId, user);
    }

    const plainUser = typeof user.toObject === 'function' ? user.toObject() : user;

    res.json({
      success: true,
      token: generateToken(user._id),
      user: publicUserPayload(plainUser, user),
      visitorId: resolvedVisitorId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Forgot Password and Reset remain similar but use identifier...
// For brevity, skipping them or keeping them email-focused unless requested

/**
 * @route   GET /api/users/profile
 * @desc    Get user profile data
 * @access  Private
 */
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const { password, ...safeUser } = user.toObject();
    res.json({
      success: true,
      user: {
        ...safeUser,
        profileCompleted: Boolean(user.profileCompleted || isProfileCompleteForUser(user)),
        hasPassword: hasUserPassword(user),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   PUT /api/users/profile/update
 * @desc    Update user profile data
 * @access  Private
 */
const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Extract allowed fields
    const { name, firstName, lastName, age, gender, passportNumber, phone: rawPhone, email: rawEmail } = req.body;

    if (name) user.name = name;
    if (firstName !== undefined) user.firstName = String(firstName || '').trim();
    if (lastName !== undefined) user.lastName = String(lastName || '').trim();
    if (firstName !== undefined || lastName !== undefined) {
      user.name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.name;
    }
    if (age !== undefined) {
      if (age === null) user.age = undefined;
      else user.age = age;
    }
    if (gender) user.gender = gender;
    if (passportNumber !== undefined) user.passportNumber = passportNumber;

    if (rawEmail !== undefined) {
      const em = String(rawEmail || '').trim().toLowerCase();
      if (!em) {
        return res.status(400).json({ success: false, message: 'Email cannot be empty' });
      }
      if (!isValidEmail(em)) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
      const emailDomainCheck = await validateEmailWithDomain(em);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
      const taken = await User.findOne({ email: em, _id: { $ne: user._id } });
      if (taken) {
        return res.status(400).json({ success: false, message: 'This email is already registered' });
      }
      user.email = em;
    }

    if (rawPhone !== undefined) {
      const trimmed = String(rawPhone || '').trim();
      if (!trimmed) {
        user.set('phone', undefined);
      } else {
        const normalized = normalizePhoneDigits(trimmed);
        if (!normalized || normalized.length !== 10) {
          return res.status(400).json({ success: false, message: 'Enter a valid 10-digit mobile number' });
        }
        const taken = await User.findOne({
          _id: { $ne: user._id },
          $or: [{ phone: normalized }, { phone: `91${normalized}` }, { phone: `+91${normalized}` }],
        });
        if (taken) {
          return res.status(400).json({ success: false, message: 'This phone number is already registered' });
        }
        user.phone = normalized;
      }
    }

    user.profileCompleted = isProfileCompleteForUser(user);
    const updatedUser = await user.save();
    
    // Return sanitized user
    const { password, ...safeUser } = updatedUser._doc;
    res.json({ success: true, user: { ...safeUser, hasPassword: hasUserPassword(updatedUser) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error updating profile' });
  }
};

/**
 * @route   PUT /api/users/profile/complete
 * @desc    Complete register-page onboarding profile details
 * @access  Private
 */
const completeUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const provider = String(req.body.provider || user.authProvider || '').trim();
    const firstName = String(req.body.firstName || '').trim();
    const lastName = String(req.body.lastName || '').trim();
    const rawEmail = req.body.email !== undefined ? String(req.body.email || '').trim().toLowerCase() : undefined;

    if (!firstName) {
      return res.status(400).json({ success: false, message: 'First name is required' });
    }
    if (!lastName) {
      return res.status(400).json({ success: false, message: 'Last name is required' });
    }

    if (provider === 'phoneOtp' || rawEmail !== undefined) {
      if (!rawEmail || !isValidEmail(rawEmail)) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
      const emailDomainCheck = await validateEmailWithDomain(rawEmail);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
      const emailTaken = await User.findOne({ email: rawEmail, _id: { $ne: user._id } });
      if (emailTaken) {
        return res.status(400).json({ success: false, message: 'This email is already registered' });
      }
      user.email = rawEmail;
    }

    if ((provider === 'google' || provider === 'facebook' || provider === 'emailOtp') && !user.email) {
      return res.status(400).json({ success: false, message: 'Email is required for this account' });
    }

    user.firstName = firstName;
    user.lastName = lastName;
    user.name = `${firstName} ${lastName}`.trim();
    if (provider) user.authProvider = provider;
    user.profileCompleted = isProfileCompleteForUser(user);

    const updatedUser = await user.save();
    emitCollabActivitySignal({
      kind: 'user_updated',
      targetId: String(updatedUser._id),
      summary: `User updated profile (${updatedUser.name || updatedUser.email || updatedUser.phone || updatedUser._id})`,
      requiredPermissions: ['users.view', 'applications.view', 'analytics.view'],
      invalidateNamespaces: ['adminUsers', 'adminApps', 'adminAnalytics'],
    });
    const { password, ...safeUser } = updatedUser.toObject();
    res.json({
      success: true,
      user: {
        ...safeUser,
        profileCompleted: Boolean(updatedUser.profileCompleted),
        hasPassword: hasUserPassword(updatedUser),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error completing profile' });
  }
};

/**
 * @route   POST /api/users/profile/phone/request-otp
 * @desc    Send OTP before adding or changing profile phone
 * @access  Private
 */
const requestProfilePhoneOtp = async (req, res) => {
  try {
    const phoneKey = normalizePhoneDigits(req.body.phone);
    if (!phoneKey || phoneKey.length !== 10) {
      return res.status(400).json({ success: false, message: 'Enter a valid 10-digit mobile number' });
    }

    const taken = await User.findOne({
      _id: { $ne: req.user.id },
      $or: [{ phone: phoneKey }, { phone: `91${phoneKey}` }, { phone: `+91${phoneKey}` }],
    });
    if (taken) {
      return res.status(400).json({ success: false, message: 'This phone number is already registered' });
    }

    const result = await sendConfiguredOtp({
      rawIdentifier: phoneKey,
      requestedChannel: req.body.channel || 'auto',
      purpose: 'profile-phone',
    });

    res.json({
      success: true,
      channel: result.channel,
      otpLength: result.otpLength,
      message: `OTP sent via ${result.channel}`,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to send OTP',
      waitSeconds: error.waitSeconds,
    });
  }
};

/**
 * @route   POST /api/users/profile/phone/verify-otp
 * @desc    Verify OTP and save profile phone
 * @access  Private
 */
const verifyProfilePhoneOtp = async (req, res) => {
  try {
    const phoneKey = normalizePhoneDigits(req.body.phone);
    if (!phoneKey || phoneKey.length !== 10) {
      return res.status(400).json({ success: false, message: 'Enter a valid 10-digit mobile number' });
    }

    await verifyStoredOtp({
      rawIdentifier: phoneKey,
      otp: req.body.otp,
      purpose: 'profile-phone',
      consume: true,
    });

    const taken = await User.findOne({
      _id: { $ne: req.user.id },
      $or: [{ phone: phoneKey }, { phone: `91${phoneKey}` }, { phone: `+91${phoneKey}` }],
    });
    if (taken) {
      return res.status(400).json({ success: false, message: 'This phone number is already registered' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.phone = phoneKey;
    addLinkedProvider(user, 'phoneOtp');
    const updatedUser = await user.save();
    const { password, ...safeUser } = updatedUser._doc;
    res.json({ success: true, user: { ...safeUser, hasPassword: hasUserPassword(updatedUser) } });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'OTP verification failed',
    });
  }
};

/**
 * @route   POST /api/users/profile/email/request-otp
 * @desc    Send OTP before adding or changing profile email
 * @access  Private
 */
const requestProfileEmailOtp = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Enter valid email' });
    }
    const emailDomainCheck = await validateEmailWithDomain(email);
    if (!emailDomainCheck.valid) {
      return res.status(400).json({ success: false, message: 'Enter valid email' });
    }

    const taken = await User.findOne({ email, _id: { $ne: req.user.id } }).select('_id').lean();
    if (taken) {
      return res.status(400).json({ success: false, message: 'This email is already registered to another account' });
    }

    const result = await sendConfiguredOtp({
      rawIdentifier: email,
      requestedChannel: 'email',
      purpose: 'profile-email',
    });

    res.json({
      success: true,
      channel: result.channel,
      otpLength: result.otpLength,
      message: `OTP sent to ${email}`,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to send OTP',
      waitSeconds: error.waitSeconds,
    });
  }
};

/**
 * @route   POST /api/users/profile/email/verify-otp
 * @desc    Verify OTP and save profile email
 * @access  Private
 */
const verifyProfileEmailOtp = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Enter valid email' });
    }
    const emailDomainCheck = await validateEmailWithDomain(email);
    if (!emailDomainCheck.valid) {
      return res.status(400).json({ success: false, message: 'Enter valid email' });
    }

    await verifyStoredOtp({
      rawIdentifier: email,
      otp: req.body.otp,
      purpose: 'profile-email',
      consume: true,
    });

    const taken = await User.findOne({ email, _id: { $ne: req.user.id } }).select('_id').lean();
    if (taken) {
      return res.status(400).json({ success: false, message: 'This email is already registered to another account' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.email = email;
    user.isVerified = true;
    addLinkedProvider(user, 'emailOtp');
    user.profileCompleted = isProfileCompleteForUser(user);
    const updatedUser = await user.save();
    const plainUser = typeof updatedUser.toObject === 'function' ? updatedUser.toObject() : updatedUser;
    res.json({ success: true, user: publicUserPayload(plainUser, updatedUser) });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'OTP verification failed',
    });
  }
};

/**
 * @route   PUT /api/users/change-password
 * @desc    Change user password
 * @access  Private
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!hasUserPassword(user)) {
      user.password = newPassword;
      user.passwordManuallySet = true;
      await user.save();
      return res.json({ success: true, message: 'Password created successfully' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    user.passwordManuallySet = true;
    await user.save();

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error(error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Server error changing password' });
  }
};

/**
 * @route   POST /api/users/profile/upload-image
 * @desc    Upload profile image
 * @access  Private
 */
const uploadProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a file' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      // Delete uploaded file if user not found
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const profilesDir = path.join(__dirname, '..', 'uploads', 'profiles');
    if (!fs.existsSync(profilesDir)) {
      fs.mkdirSync(profilesDir, { recursive: true });
    }

    // Compress and convert uploaded image to webp
    const filename = `profile-${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;
    
    const buffer = await sharp(req.file.buffer)
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const { uploadToFirebase } = require('../utils/uploadOptimizer');
    const firebaseUrl = await uploadToFirebase(buffer, filename, 'image/webp', {
      allowLocalFallback: true,
    });

    // Save new image path relative to server root
    user.profileImage = firebaseUrl;
    await user.save();

    res.json({ success: true, profileImage: firebaseUrl });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error uploading image' });
  }
};

/**
 * @route   DELETE /api/users/profile/remove-image
 * @desc    Remove profile image
 * @access  Private
 */
const removeProfileImage = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const existingUrl = String(user.profileImage || '');
    if (existingUrl.startsWith('/uploads/')) {
      const localPath = path.join(__dirname, '..', existingUrl.replace(/^\/+/, ''));
      fs.promises.unlink(localPath).catch(() => {});
    }

    user.profileImage = '';
    await user.save();

    res.json({ success: true, profileImage: '' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error removing image' });
  }
};

/**
 * @route   POST /api/users/profile/reset-request
 * @desc    Trigger reset password OTP for logged-in user
 * @access  Private
 */
const resetPasswordRequest = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const otp = generateOTP();
    await Otp.deleteMany({ identifier: user.email, purpose: 'password_reset' });
    await Otp.create({ identifier: user.email, otp, purpose: 'password_reset' });
    const { html, text, subject, attachments } = await buildUnifiedOtpEmail({
      otp,
      purpose: 'password_reset',
      brandName: 'Visavo',
      expiryMinutes: 10,
      useInlineCid: true,
    });
    const resetSent = await sendEmail({
      email: user.email,
      fromName: 'Visavo',
      subject,
      message: text,
      html,
      attachments,
    });

    if (!resetSent) {
      await Otp.deleteMany({ identifier: user.email, purpose: 'password_reset' });
      return res.status(503).json({
        success: false,
        message: EMAIL_OTP_CONFIG_HINT,
      });
    }

    res.json({ success: true, message: 'OTP sent to your registered email' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/forgot-password/request-otp
 * @desc    Send password reset OTP to email or SMS to phone (public)
 * @access  Public
 */
const requestForgotPasswordOtp = async (req, res) => {
  try {
    const raw = req.body.identifier ?? req.body.email ?? '';
    const { type, key } = normalizeLoginIdentifier(raw);

    if (type === 'invalid' || !key) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address or a 10-digit mobile number',
      });
    }

    if (type === 'email') {
      const emailDomainCheck = await validateEmailWithDomain(key);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
    }

    if (type === 'phone' && !isPhoneLoginOtpEnabled()) {
      return res.status(403).json({
        success: false,
        message: 'Phone reset is disabled. Use your registered email.',
      });
    }

    const user = await findUserForLoginOtp(type, key);
    if (!user) {
      const cooldown = await findRecentDeletedAccountCooldown(
        type === 'email' ? { email: key } : { phone: key }
      );
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }
      const msg =
        type === 'phone'
          ? 'No account found for this phone number.'
          : 'No account found with this email';
      return res.status(404).json({ success: false, message: msg });
    }

    const otp = generateOTP();
    await Otp.deleteMany({ identifier: key, purpose: 'password_reset' });
    await Otp.create({ identifier: key, otp, purpose: 'password_reset' });

    if (type === 'email') {
      const { html, text, subject, attachments } = await buildUnifiedOtpEmail({
        otp,
        purpose: 'password_reset',
        brandName: 'Visavo',
        expiryMinutes: 10,
        useInlineCid: true,
      });
      const forgotSent = await sendEmail({
        email: key,
        fromName: 'Visavo',
        subject,
        message: text,
        html,
        attachments,
      });

      if (!forgotSent) {
        await Otp.deleteMany({ identifier: key, purpose: 'password_reset' });
        return res.status(503).json({
          success: false,
          message: EMAIL_OTP_CONFIG_HINT,
        });
      }

      return res.json({ success: true, message: 'Password reset OTP sent to your email' });
    }

    let smsResult = await sendLoginOtpSms(key, otp);
    if (smsResult.sent) {
      return res.json({ success: true, message: 'Password reset OTP sent to your phone' });
    }
    if (smsResult.skipped) {
      if (process.env.SUPPRESS_LOGIN_OTP_LOG !== 'true') {
        console.log(
          `\n========== [Forgot password OTP] SMS not configured ==========\n  OTP: ${otp}\n  Phone key: ${key}\n==================================================\n`
        );
      }
      return res.json({
        success: true,
        message: 'Password reset OTP sent to your phone',
      });
    }

    await Otp.deleteMany({ identifier: key, purpose: 'password_reset' });
    return res.status(502).json({
      success: false,
      message: 'Could not send the reset code. Please try again in a few minutes.',
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/forgot-password/reset
 * @desc    Verify OTP and reset password (public)
 * @access  Public
 */
const resetForgotPassword = async (req, res) => {
  try {
    const raw = req.body.identifier ?? req.body.email ?? '';
    const { type, key } = normalizeLoginIdentifier(raw);
    const { otp, newPassword } = req.body;

    if (type === 'invalid' || !key) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address or a 10-digit mobile number',
      });
    }

    if (type === 'email') {
      const emailDomainCheck = await validateEmailWithDomain(key);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
    }

    if (type === 'phone' && !isPhoneLoginOtpEnabled()) {
      return res.status(403).json({ success: false, message: 'Phone reset is disabled.' });
    }

    if (!otp || String(otp).length !== 6) {
      return res.status(400).json({ success: false, message: 'Invalid OTP' });
    }
    if (!newPassword) {
      return res.status(400).json({ success: false, message: 'New password is required' });
    }

    const otpCheck = await verifyLegacyOtpWithAttemptLimit(key, otp, 'password_reset');
    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({ success: false, message: otpCheck.message });
    }

    const user = await findUserForLoginOtp(type, key);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.password = newPassword;
    user.passwordManuallySet = true;
    addLinkedProvider(user, 'password');
    if (type === 'phone' && key && /^\d{10}$/.test(String(key))) {
      user.phone = String(key);
    }
    await user.save();
    await Otp.deleteMany({ identifier: key, purpose: 'password_reset' });

    return res.json({ success: true, message: 'Password reset successful. Please login.' });
  } catch (error) {
    console.error(error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/popup/request-otp
 */
const popupRequestOtp = async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ success: false, message: 'Phone number is required' });
    
    const phoneKey = normalizePhoneDigits(phone);
    if (!phoneKey || phoneKey.length !== 10) {
      return res.status(400).json({ success: false, message: 'Invalid phone number' });
    }

    const activeUser = await findUserByPhoneKey(phoneKey);
    if (!activeUser) {
      const cooldown = await findRecentDeletedAccountCooldown({ phone: phoneKey });
      if (cooldown) {
        return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
      }
    }

    await Otp.deleteMany({ identifier: phoneKey, purpose: 'popup-auth' });
    const otp = generateOTP();
    await Otp.create({ identifier: phoneKey, otp, purpose: 'popup-auth' });

    const smsResult = await sendLoginOtpSms(phoneKey, otp);
    if (!smsResult.sent && !smsResult.skipped) {
      await Otp.deleteMany({ identifier: phoneKey, purpose: 'popup-auth' });
      return res.status(502).json({ success: false, message: 'Could not send OTP to your mobile number' });
    }
    return res.json({ success: true, message: 'OTP sent to your mobile number' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/popup/verify-otp
 */
const popupVerifyOtp = async (req, res) => {
  try {
    const { phone, otp } = req.body;
    const phoneKey = normalizePhoneDigits(phone);
    
    const otpCheck = await verifyLegacyOtpWithAttemptLimit(phoneKey, otp, 'popup-auth');
    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({ success: false, message: otpCheck.message });
    }
    const otpRecord = otpCheck.otpRecord;

    const user = await findUserByPhoneKey(phoneKey);
    if (user) {
      // Existing user -> Login directly
      await Otp.deleteOne({ _id: otpRecord._id });
      user.isVerified = true;
      user.phone = phoneKey;
      addLinkedProvider(user, 'phoneOtp');
      if (user.isModified()) {
        await user.save();
      }
      let resolvedVisitorId = req.body.visitorId;
      if (req.body.visitorId && user) {
        resolvedVisitorId = await mergeVisitorOnLogin(req.body.visitorId, user);
      }
      const plainSafe = typeof user.toObject === 'function' ? user.toObject() : user;
      return res.json({
        success: true,
        userExists: true,
        token: generateToken(user._id),
        visitorId: resolvedVisitorId,
        user: publicUserPayload(plainSafe, user),
      });
    }

    const cooldown = await findRecentDeletedAccountCooldown({ phone: phoneKey });
    if (cooldown) {
      return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
    }

    // New user -> return success, let frontend go to Page 2
    return res.json({ success: true, userExists: false, message: 'Move to details page' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/popup/complete-signup
 */
const popupCompleteSignup = async (req, res) => {
  try {
    const { phone, otp, firstName, lastName, email } = req.body;
    const phoneKey = normalizePhoneDigits(phone);
    
    const otpRecord = await Otp.findOne({ identifier: phoneKey, otp: String(otp), purpose: 'popup-auth' });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'Session expired, please request OTP again' });
    }

    const existingUser = await findUserByPhoneKey(phoneKey);
    if (existingUser) {
       return res.status(400).json({ success: false, message: 'User already exists' });
    }

    if (email) {
      const emailDomainCheck = await validateEmailWithDomain(email);
      if (!emailDomainCheck.valid) {
        return res.status(400).json({ success: false, message: 'Enter valid email' });
      }
      const emailTaken = await User.findOne({ email: email.toLowerCase() });
      if (emailTaken) {
         return res.status(400).json({ success: false, message: 'Email already in use' });
      }
    }

    const cooldown = await findRecentDeletedAccountCooldown({
      phone: phoneKey,
      email: email ? email.toLowerCase() : undefined,
    });
    if (cooldown) {
      return res.status(403).json(buildRecentlyDeletedResponse(cooldown));
    }

    const user = await User.create({
      name: `${firstName || ''} ${lastName || ''}`.trim() || 'User',
      phone: phoneKey,
      email: email ? email.toLowerCase() : undefined,
      authProvider: 'phoneOtp',
      linkedProviders: ['phoneOtp'],
      isVerified: true
    });
    emitCollabActivitySignal({
      kind: 'new_user',
      targetId: String(user._id),
      summary: `New user registered (${user.name})`,
      requiredPermissions: ['users.view'],
      invalidateNamespaces: ['adminUsers', 'adminAnalytics'],
    });

    await Otp.deleteOne({ _id: otpRecord._id });

    let resolvedVisitorId = req.body.visitorId;
    if (req.body.visitorId && user) {
      resolvedVisitorId = await mergeVisitorOnLogin(req.body.visitorId, user);
    }

    const plainSafe = typeof user.toObject === 'function' ? user.toObject() : user;
    return res.json({
      success: true,
      token: generateToken(user._id),
      visitorId: resolvedVisitorId,
      user: publicUserPayload(plainSafe, user),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const resolveDeleteAccountTarget = (user, rawInput) => {
  const input = String(rawInput || '').trim();
  if (!user || !input) return null;

  if (input.includes('@')) {
    const userEmail = String(user.email || '').trim().toLowerCase();
    if (!userEmail || userEmail !== input.toLowerCase()) {
      return { error: 'This email address is not linked to your account.', field: 'identifier' };
    }
    return { kind: 'email', target: userEmail, channel: 'email' };
  }

  const inputDigits = input.replace(/\D/g, '');
  const userDigits = String(user.phone || '').replace(/\D/g, '');
  const matchesPhone = Boolean(
    userDigits &&
      inputDigits &&
      (userDigits === inputDigits ||
        (userDigits.length >= 10 && inputDigits.length >= 10 && userDigits.slice(-10) === inputDigits.slice(-10)))
  );
  if (!matchesPhone) {
    return { error: 'This phone number is not linked to your account.', field: 'identifier' };
  }
  return { kind: 'phone', target: String(user.phone).trim(), channel: 'whatsapp' };
};

/**
 * @route   POST /api/users/profile/delete/send-otp
 * @desc    Send OTP to verify phone number or email for account deletion
 * @access  Private
 */
const deleteAccountSendOtp = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const rawIdentifier = String(req.body?.identifier || req.body?.email || req.body?.phone || '').trim();

    if (!rawIdentifier) {
      return res.status(400).json({ success: false, message: 'Please enter your registered mobile number or email.', field: 'identifier' });
    }

    const user = await User.findById(userId);
    const resolved = resolveDeleteAccountTarget(user, rawIdentifier);
    if (!resolved || resolved.error) {
      return res.status(400).json({
        success: false,
        message: resolved?.error || 'Account verification details did not match.',
        field: resolved?.field || 'identifier',
      });
    }

    const settings = await loadOtpSettings();
    const authControls = publicAuthControlsFromSettings(settings);
    if (resolved.kind === 'phone' && !authControls.phoneOtpEnabled) {
      return res.status(400).json({ success: false, message: 'WhatsApp OTP verification is currently disabled.', field: 'identifier' });
    }
    if (resolved.kind === 'email' && !authControls.emailOtpEnabled) {
      return res.status(400).json({ success: false, message: 'Email OTP verification is currently disabled.', field: 'identifier' });
    }

    // Invalidate previous unused CAPTCHAs for this user so every new OTP requires a fresh CAPTCHA
    await Captcha.deleteMany({ userId });

    const otpRes = await sendConfiguredOtp({
      rawIdentifier: resolved.target,
      requestedChannel: resolved.channel,
      purpose: 'delete_account',
      overrideLength: 4,
    });

    res.json({
      success: true,
      channel: otpRes?.channel || resolved.channel,
      message: resolved.kind === 'email' ? 'OTP sent successfully to your email.' : 'OTP sent successfully via WhatsApp.',
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('[deleteAccountSendOtp]', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/profile/delete/verify-otp
 * @desc    Verify OTP for account deletion
 * @access  Private
 */
const deleteAccountVerifyOtp = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const rawIdentifier = String(req.body?.identifier || req.body?.email || req.body?.phone || '').trim();
    const { otp } = req.body || {};

    const user = await User.findById(userId);
    const resolved = resolveDeleteAccountTarget(user, rawIdentifier);
    if (!resolved || resolved.error) {
      return res.status(400).json({ success: false, message: 'Invalid request' });
    }

    await verifyStoredOtp({
      rawIdentifier: resolved.target,
      otp,
      purpose: 'delete_account',
      consume: true,
    });

    const deleteToken = jwt.sign(
      { userId: String(userId), action: 'delete_account' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    res.json({ success: true, deleteToken });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('[deleteAccountVerifyOtp]', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const buildIndustrySecurityCaptchaSvg = async () => {
  const { resolveSiteTheme, mixHex } = require('../utils/siteLogoResolver');
  const theme = await resolveSiteTheme().catch(() => ({
    bg: '#EEDFC7',
    surfaceBg: '#D9CCB4',
    ink: '#2D2B22',
    muted: '#6E6A59',
    accent: '#607938',
  }));

  const captcha = svgCaptcha.create({
    size: 6,
    ignoreChars: '0o1iIlO',
    noise: 3,
    color: false,
    width: 240,
    height: 58,
    fontSize: 44,
  });

  const glyphPalette = [
    theme.ink,
    theme.accent,
    mixHex(theme.ink, theme.accent, 0.55),
    theme.ink,
    mixHex(theme.accent, theme.ink, 0.65),
    theme.ink,
  ];
  const noiseStrokeA = mixHex(theme.ink, theme.bg, 0.24);
  const noiseStrokeB = mixHex(theme.accent, theme.bg, 0.42);
  const gridDotColor = mixHex(theme.ink, theme.bg, 0.16);

  let glyphIdx = 0;
  let styledSvg = String(captcha.data || '')
    .replace(/<svg([^>]*)>/i, (_m, attrs) => {
      const cleaned = attrs.replace(/\s*(width|height)="[^"]*"/gi, '');
      return `<svg${cleaned} viewBox="0 0 240 58" preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;display:block">`;
    })
    .replace(/<path\s+d="([^"]+)"\s+stroke="[^"]*"\s+fill="none"\s*\/>/gi, (_m, d, offset) => {
      const strokeColor = offset % 2 === 0 ? noiseStrokeA : noiseStrokeB;
      return `<path d="${d}" stroke="${strokeColor}" stroke-width="1.25" stroke-opacity="0.65" fill="none"/>`;
    })
    .replace(/<path\s+fill="[^"]*"\s+d="([^"]+)"\s*\/>/gi, (_m, d) => {
      const fill = glyphPalette[glyphIdx % glyphPalette.length];
      glyphIdx += 1;
      return `<path fill="${fill}" d="${d}"/>`;
    });

  // Add subtle security dot-matrix + wave underlay for OCR resistance while staying crisp to human eyes
  const dots = [];
  for (let x = 14; x < 236; x += 22) {
    for (let y = 10; y < 54; y += 16) {
      const jx = x + ((x * 7 + y) % 5) - 2;
      const jy = y + ((y * 5 + x) % 5) - 2;
      dots.push(`<circle cx="${jx}" cy="${jy}" r="1.05" fill="${gridDotColor}"/>`);
    }
  }
  const securityUnderlay = `<g aria-hidden="true">${dots.join('')}<line x1="0" y1="16" x2="240" y2="42" stroke="${gridDotColor}" stroke-width="0.9"/><line x1="0" y1="44" x2="240" y2="14" stroke="${gridDotColor}" stroke-width="0.9"/></g>`;
  styledSvg = styledSvg.replace(/(<svg[^>]*>)/i, `$1${securityUnderlay}`);

  return { text: captcha.text, image: styledSvg };
};

/**
 * @route   GET /api/users/profile/delete/security-check
 * @desc    Generate theme-matched security CAPTCHA for account deletion
 * @access  Private
 */
const deleteAccountGenerateCaptcha = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || null;
    if (userId) {
      await Captcha.deleteMany({ userId });
    }

    const { text, image } = await buildIndustrySecurityCaptchaSvg();
    const captchaId = crypto.randomBytes(16).toString('hex');

    await Captcha.create({
      captchaId,
      userId,
      text,
    });

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.json({ success: true, captchaId, image });
  } catch (error) {
    console.error('[deleteAccountGenerateCaptcha]', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/profile/delete/verify-security-check
 * @desc    Verify CAPTCHA without consuming it (for intermediate validation)
 * @access  Private
 */
const deleteAccountVerifyCaptcha = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || null;
    const { captchaId, captchaText } = req.body;
    if (!captchaId || !captchaText) {
      return res.status(400).json({ success: false, message: 'CAPTCHA is required', field: 'captcha' });
    }
    const captchaRecord = await Captcha.findOne({ captchaId });
    const ownerMismatch = Boolean(
      captchaRecord?.userId && userId && String(captchaRecord.userId) !== String(userId)
    );
    if (
      !captchaRecord ||
      ownerMismatch ||
      captchaRecord.text.toLowerCase() !== String(captchaText).trim().toLowerCase()
    ) {
      if (captchaRecord) await Captcha.deleteOne({ _id: captchaRecord._id });
      return res.status(400).json({ success: false, message: 'Invalid CAPTCHA. Please try again.', field: 'captcha' });
    }
    res.json({ success: true, message: 'CAPTCHA verified' });
  } catch (error) {
    console.error('[deleteAccountVerifyCaptcha]', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   DELETE /api/users/profile
 * @desc    Delete user account and profile data
 * @access  Private
 */
const deleteUserAccount = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { deleteToken, captchaId, captchaText } = req.body;
    
    // Validate CAPTCHA
    if (!captchaId || !captchaText) {
      return res.status(400).json({ success: false, message: 'CAPTCHA is required', field: 'captcha' });
    }
    const captchaRecord = await Captcha.findOne({ captchaId });
    if (!captchaRecord || captchaRecord.text.toLowerCase() !== captchaText.toLowerCase()) {
      return res.status(400).json({ success: false, message: 'Invalid CAPTCHA. Please try again.', field: 'captcha' });
    }

    // Validate deleteToken unless both WhatsApp OTP and Email OTP controls are disabled
    const settings = await loadOtpSettings();
    const authControls = publicAuthControlsFromSettings(settings);
    const requiresOtp = Boolean(authControls.phoneOtpEnabled || authControls.emailOtpEnabled);

    if (requiresOtp) {
      if (!deleteToken) {
        return res.status(400).json({ success: false, message: 'Verification required' });
      }
      try {
        const decoded = jwt.verify(deleteToken, process.env.JWT_SECRET);
        if (decoded.action !== 'delete_account' || decoded.userId !== String(userId)) {
          throw new Error('Invalid token');
        }
      } catch (err) {
        return res.status(400).json({ success: false, message: 'Verification expired or invalid' });
      }
    }

    // 1. Find the user
    const user = await User.findById(userId);
    if (!user || user.isDeleted) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // After validation, delete the captcha
    await Captcha.deleteOne({ captchaId });

    // 2. Delete associated OTPs (by email and phone)
    const identifiers = [];
    if (user.email) identifiers.push(user.email);
    if (user.phone) identifiers.push(user.phone);
    if (identifiers.length > 0) {
      await Otp.deleteMany({ identifier: { $in: identifiers } });
    }

    // 3. Delete saved quick-fill TravelerProfile documents
    await TravelerProfile.deleteMany({ userId: userId });

    // 4. Keep Application documents linked to userId for admin & financial audit retention

    // 5. Hide associated Support Chats from the user
    if (user.email) {
      await Conversation.updateMany(
        { $or: [{ userId: userId }, { userEmail: user.email }] },
        { $set: { hiddenFromUser: true } }
      );
    } else {
      await Conversation.updateMany(
        { userId: userId },
        { $set: { hiddenFromUser: true } }
      );
    }

    // 6. Industry-standard soft delete:
    // Archive contact & provider info for audit logs, keep Account ID & applications linked,
    // and unset live unique auth fields so the same email/phone/OAuth can register a fresh account cleanly.
    const providerLabel = user.googleId || user.firebaseUid
      ? 'Google / OAuth'
      : user.facebookId
      ? 'Facebook'
      : user.authProvider || 'Email / OTP';

    await User.updateOne(
      { _id: userId },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedEmail: user.email || '',
          deletedPhone: user.phone || '',
          deletedGoogleId: user.googleId || '',
          deletedFacebookId: user.facebookId || '',
          deletedFirebaseUid: user.firebaseUid || '',
          deletedAuthProvider: providerLabel,
          isVerified: false,
        },
        $unset: {
          email: 1,
          phone: 1,
          googleId: 1,
          facebookId: 1,
          firebaseUid: 1,
          username: 1,
          passportNumber: 1,
          password: 1,
        },
      }
    );

    // Non-blocking Google Sheets sync so Account Status updates to "Deleted Account"
    setImmediate(async () => {
      try {
        const spreadsheetId = process.env.SPREADSHEET_ID || '1llCFju33TnXTFwVQB8D5XDAcUQEeINXKyKgyoUCGh5o';
        if (!spreadsheetId) return;
        const googleSheetsService = require('../services/googleSheetsService');
        const Application = require('../models/Application');
        const Visitor = require('../models/Visitor');
        const Transaction = require('../models/Transaction');
        const deletedUserDoc = await User.findById(userId).lean();
        if (!deletedUserDoc) return;
        const userApps = await Application.find({ user: userId }).lean();
        const visitor = await Visitor.findOne({ userId }).sort({ lastActiveAt: -1 }).lean();
        if (userApps.length > 0) {
          for (const appDoc of userApps) {
            const tx = await Transaction.findOne({ application: appDoc._id }).sort({ createdAt: -1 }).lean();
            await googleSheetsService.upsertRow(
              { visitor: visitor || {}, application: appDoc, user: deletedUserDoc, transaction: tx || {} },
              spreadsheetId
            );
          }
        } else if (visitor) {
          await googleSheetsService.upsertRow(
            { visitor, application: {}, user: deletedUserDoc, transaction: {} },
            spreadsheetId
          );
        }
      } catch (sheetErr) {
        console.warn('[deleteUserAccount] Google Sheets sync skipped:', sheetErr?.message || sheetErr);
      }
    });

    emitCollabActivitySignal({
      kind: 'user_updated',
      targetId: String(userId),
      summary: 'User deleted their account',
      requiredPermissions: ['users.view', 'applications.view', 'analytics.view'],
      invalidateNamespaces: ['adminUsers', 'adminApps', 'adminAnalytics'],
    });

    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error('[deleteUserAccount]', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const getUserNotificationsFeed = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }
    const email = String(req.user?.email || '').trim().toLowerCase();

    const [blogNotifications, applications, transactions, convo] = await Promise.all([
      BlogNotification.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate({ path: 'actor', select: 'name username profileImage' })
        .populate({ path: 'blog', select: 'title slug' })
        .populate({ path: 'comment', select: 'content parentComment createdAt' })
        .populate({ path: 'parentComment', select: '_id content' })
        .lean()
        .catch(() => []),
      Application.find({ user: userId })
        .sort({ updatedAt: -1 })
        .limit(8)
        .select('applicationId countryName flagEmoji visaType status paymentStatus paidAt createdAt updatedAt adminRemark travelers.visaStatus')
        .lean()
        .catch(() => []),
      Transaction.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('application', 'applicationId countryName flagEmoji visaType')
        .lean()
        .catch(() => []),
      Conversation.findOne({
        hiddenFromUser: { $ne: true },
        $or: [{ userId }, ...(email ? [{ userEmail: email }] : [])],
      })
        .sort({ updatedAt: -1 })
        .select('_id ticketId status updatedAt')
        .lean()
        .catch(() => null),
    ]);

    let conversation = null;
    if (convo?._id) {
      const msgs = await Message.find({ conversationId: convo._id, senderType: 'admin' })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('_id senderType text createdAt')
        .lean()
        .catch(() => []);
      conversation = {
        id: String(convo._id),
        ticketId: convo.ticketId || `TKT-${String(convo._id).slice(-6).toUpperCase()}`,
        status: convo.status,
        messages: msgs.reverse().map((m) => ({
          id: String(m._id),
          sender: m.senderType,
          text: m.text,
          createdAt: m.createdAt,
        })),
      };
    }

    res.json({
      success: true,
      blogNotifications,
      applications,
      transactions,
      conversation,
    });
  } catch (error) {
    console.error('Error fetching notifications feed:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  popupRequestOtp,
  popupVerifyOtp,
  popupCompleteSignup,
  signupUser,
  verifyOtp,
  verifyLoginOtp,
  sendLoginOtp,
  firebaseAuthLogin,
  firebaseGoogleLogin,
  checkIdentifierExists,
  checkLoginMethod,
  loginUser,
  getUserProfile,
  updateUserProfile,
  completeUserProfile,
  requestProfilePhoneOtp,
  verifyProfilePhoneOtp,
  requestProfileEmailOtp,
  verifyProfileEmailOtp,
  uploadProfileImage,
  removeProfileImage,
  resetPasswordRequest,
  requestForgotPasswordOtp,
  resetForgotPassword,
  changePassword,
  deleteUserAccount,
  deleteAccountSendOtp,
  deleteAccountVerifyOtp,
  deleteAccountGenerateCaptcha,
  deleteAccountVerifyCaptcha,
  getUserNotificationsFeed
};
