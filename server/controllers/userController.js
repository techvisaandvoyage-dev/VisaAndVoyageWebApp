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
const { sendLoginOtpSms } = require('../services/smsService');
const { sendConfiguredOtp, verifyStoredOtp } = require('../services/otpAuthService');
const { OAuth2Client } = require('google-auth-library');
const admin = require('firebase-admin');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const { getFirebaseAdminApp } = require('../utils/firebaseAdmin');
const { getAuth } = require('firebase-admin/auth');
const { mergeVisitorOnLogin } = require('../utils/visitorMerge');
const { validateEmailWithDomain } = require('../utils/emailDomainValidator');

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

const buildOtpBoxes = (otp) =>
  String(otp || '')
    .split('')
    .map(
      (digit) => `
        <td style="padding: 0 5px;">
          <div style="width: 52px; height: 62px; line-height: 62px; text-align: center; border-radius: 12px; border: 2px solid #0252D5; background: #eff6ff; color: #0252D5; font-size: 32px; font-weight: 800; box-shadow: 0 4px 12px rgba(2, 82, 213, 0.12); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            ${digit}
          </div>
        </td>`
    )
    .join('');

const buildOtpEmailTemplate = ({
  preheader = 'Your Visa & Voyage verification code is inside.',
  title = 'Your OTP Code',
  subtitle = 'Use the code below to continue.',
  otp,
  note = 'This OTP is valid for 10 minutes only. Do not share it with anyone.',
  accentLabel = 'Visa & Voyage',
}) => `
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${preheader}
  </div>
  <div style="margin:0; padding:32px 12px; background:#f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#0f172a;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:24px; overflow:hidden; box-shadow:0 18px 45px rgba(15, 23, 42, 0.08);">
      
      <!-- Top Brand Accent Bar -->
      <tr>
        <td style="height: 5px; background: linear-gradient(90deg, #0252D5 0%, #38bdf8 50%, #d97706 100%); line-height: 5px; font-size: 5px;">&nbsp;</td>
      </tr>

      <tr>
        <td style="padding:32px 32px 20px 32px; background:#ffffff; text-align:center;">
          <div style="margin-bottom: 12px;">
            <img src="https://visavo.in/images/visa-voyage-logo.webp" alt="Visa &amp; Voyage" height="42" style="height: 42px; max-width: 200px; width: auto; border: 0; display: block; margin: 0 auto;" />
          </div>
          <div style="font-size: 22px; font-weight: 800; color: #0252D5; letter-spacing: -0.5px; margin: 0;">
            Visa &amp; <span style="color: #d97706;">Voyage</span>
          </div>
          <div style="font-size: 12px; font-weight: 600; color: #64748b; letter-spacing: 0.5px; text-transform: uppercase; margin-top: 3px;">
            Your Journey, Our Priority
          </div>

          <div style="margin-top: 16px;">
            <span style="display: inline-block; padding: 6px 16px; background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 9999px; color: #1d4ed8; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase;">
              🔒 Secure Verification
            </span>
          </div>
        </td>
      </tr>

      <tr>
        <td style="padding: 10px 36px 28px 36px; background-color: #ffffff; text-align: center;">
          <h1 style="margin:12px 0 8px 0; font-size:26px; font-weight: 700; line-height:1.2; color:#0f172a;">${title}</h1>
          <p style="margin:0 auto 20px auto; max-width:440px; font-size:14px; line-height:1.6; color:#475569;">
            ${subtitle}
          </p>

          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:20px auto 16px auto;">
            <tr>
              ${buildOtpBoxes(otp)}
            </tr>
          </table>

          <div style="margin: 16px 0 24px 0;">
            <span style="display:inline-block; padding:8px 16px; border-radius:10px; background:#f8fafc; color:#475569; font-size:12px; font-weight: 600; line-height:1.5; border:1px solid #e2e8f0;">
              ⏱️ ${note}
            </span>
          </div>

          <!-- Trust Badges Bar -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 24px; padding-top: 20px; border-top: 1px solid #f1f5f9;">
            <tr>
              <td align="center" width="33.33%" style="padding: 4px;">
                <div style="font-size: 12px; font-weight: 700; color: #0252D5;">🔒 Secure</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Encrypted OTP</div>
              </td>
              <td align="center" width="33.33%" style="padding: 4px; border-left: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0;">
                <div style="font-size: 12px; font-weight: 700; color: #d97706;">⚡ Fast</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Instant access</div>
              </td>
              <td align="center" width="33.33%" style="padding: 4px;">
                <div style="font-size: 12px; font-weight: 700; color: #0252D5;">🤝 Support</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 2px;">visavo.in/contact</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="padding:20px 32px 24px 32px; text-align:center; background:#f8fafc; color:#94a3b8; font-size:12px; line-height:1.6; border-top:1px solid #f1f5f9;">
          &copy; ${new Date().getFullYear()} <strong style="color: #0f172a;">Visa &amp; Voyage</strong> (<a href="https://visavo.in" style="color: #0252D5; text-decoration: none; font-weight: 600;">visavo.in</a>). All rights reserved.<br />
          If you did not request this verification code, please ignore this email.
        </td>
      </tr>
    </table>
  </div>
`;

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
          const resent = await sendEmail({
            email,
            subject: 'Visa & Voyage - Verify your account',
            html: buildOtpEmailTemplate({
              preheader: 'Your fresh Visa & Voyage verification code is ready.',
              title: 'Your OTP Code',
              subtitle: "Use the following One-Time Password (OTP) to verify your email and continue.",
              otp,
            }),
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

      const signupSent = await sendEmail({
        email,
        subject: 'Visa & Voyage - Verify your account',
        html: buildOtpEmailTemplate({
          preheader: 'Verify your Visa & Voyage account with this OTP.',
          title: 'Your OTP Code',
          subtitle: 'Use the following One-Time Password (OTP) to verify your email and continue.',
          otp,
        }),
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
          const payload = {
            success: true,
            message:
              'OTP is ready.',
          };
          if (process.env.LOGIN_OTP_DEV_REVEAL === 'true') {
            payload.devOtp = otp;
          }
          return res.status(201).json(payload);
        }
        await Otp.deleteMany({ identifier, purpose: 'signup' });
        return res.status(502).json({
          success: false,
          message: 'Could not send the verification code. Please try again.',
        });
      }
      return res.status(400).json({ success: false, message: 'An account with this phone number already exists' });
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
      const payload = {
        success: true,
        message:
          'Account created. OTP is ready.',
      };
      if (process.env.LOGIN_OTP_DEV_REVEAL === 'true') {
        payload.devOtp = otp;
      }
      return res.status(201).json(payload);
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
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.isVerified = true;
    await user.save();
    await Otp.deleteOne({ _id: otpRecord._id });

    res.json({
      success: true,
      token: generateToken(user._id),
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
      const loginEmailSent = await sendEmail({
        email: key,
        subject: 'Visa & Voyage - Login OTP',
        html: buildOtpEmailTemplate({
          preheader: 'Your Visa & Voyage login OTP is ready.',
          title: 'Your OTP Code',
          subtitle: 'Use the following One-Time Password (OTP) to log in to your account securely.',
          otp,
          note: `This ${otpLength}-digit OTP is valid for 10 minutes only. Do not share it with anyone.`,
        })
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
          : smsResult?.skipped
            ? 'OTP sent to your registered number'
            : 'OTP sent to your registered number',
    };
    /** Only reveal dev OTP when explicitly enabled. */
    const revealLoginOtp = process.env.LOGIN_OTP_DEV_REVEAL === 'true';
    if (revealLoginOtp) {
      payload.devOtp = otp;
    }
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

    const plainSafe = typeof user.toObject === 'function' ? user.toObject() : user;

    res.json({
      success: true,
      token: generateToken(user._id),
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
    const status = error.statusCode === 400 ? 400 : notConfigured ? 503 : 401;
    const message = error.message || 'Firebase log-in failed.';
    res.status(status).json({ success: false, message });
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

    if (!user || !user.isVerified || user.password) {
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
      ...(result.devOtp ? { devOtp: result.devOtp } : {}),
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
      ...(result.devOtp ? { devOtp: result.devOtp } : {}),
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
    const resetSent = await sendEmail({
      email: user.email,
      subject: 'Visa & Voyage - Password Reset OTP',
      html: `<p>Your password reset OTP is: <strong>${otp}</strong></p>`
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
      const forgotSent = await sendEmail({
        email: key,
        subject: 'Visa & Voyage - Password Reset OTP',
        html: buildOtpEmailTemplate({
          preheader: 'Use this OTP to reset your Visa & Voyage password.',
          title: 'Reset OTP Code',
          subtitle: 'Use the following One-Time Password (OTP) to reset your password and continue.',
          otp,
        })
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
      const payload = {
        success: true,
        message:
          'Password reset OTP sent to your phone',
      };
      if (process.env.LOGIN_OTP_DEV_REVEAL === 'true') {
        payload.devOtp = otp;
      }
      return res.json(payload);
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

    await Otp.deleteMany({ identifier: phoneKey, purpose: 'popup-auth' });
    const otp = generateOTP();
    await Otp.create({ identifier: phoneKey, otp, purpose: 'popup-auth' });

    const smsResult = await sendLoginOtpSms(phoneKey, otp);
    // TEMPORARY: Ignore SMS failure and always return success with devOtp
    const payload = { success: true, message: 'OTP generated (SMS skipped or failed)' };
    payload.devOtp = otp;
    return res.json(payload);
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
      const plainSafe = typeof user.toObject === 'function' ? user.toObject() : user;
      return res.json({
        success: true,
        userExists: true,
        token: generateToken(user._id),
        user: publicUserPayload(plainSafe, user),
      });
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

    const user = await User.create({
      name: `${firstName || ''} ${lastName || ''}`.trim() || 'User',
      phone: phoneKey,
      email: email ? email.toLowerCase() : undefined,
      authProvider: 'phoneOtp',
      linkedProviders: ['phoneOtp'],
      isVerified: true
    });

    await Otp.deleteOne({ _id: otpRecord._id });

    const plainSafe = typeof user.toObject === 'function' ? user.toObject() : user;
    return res.json({
      success: true,
      token: generateToken(user._id),
      user: publicUserPayload(plainSafe, user),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/profile/delete/send-otp
 * @desc    Send OTP to verify phone number for account deletion
 * @access  Private
 */
const deleteAccountSendOtp = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { phone } = req.body;
    
    const user = await User.findById(userId);
    if (!user || user.phone !== phone) {
      return res.status(400).json({ success: false, message: 'This phone number is not linked to your account.', field: 'phone' });
    }

    // Use the global configured OTP service, specifically forcing whatsapp and 4 digits
    await sendConfiguredOtp({
      rawIdentifier: phone,
      requestedChannel: 'whatsapp',
      purpose: 'delete_account',
      overrideLength: 4
    });

    res.json({ success: true, message: 'OTP sent successfully via WhatsApp.' });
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
    const { phone, otp } = req.body;

    const user = await User.findById(userId);
    if (!user || user.phone !== phone) {
      return res.status(400).json({ success: false, message: 'Invalid request' });
    }

    await verifyStoredOtp({
      rawIdentifier: phone,
      otp,
      purpose: 'delete_account',
      consume: true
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

/**
 * @route   GET /api/users/profile/delete/captcha
 * @desc    Generate CAPTCHA for account deletion
 * @access  Private
 */
const deleteAccountGenerateCaptcha = async (req, res) => {
  try {
    const captcha = svgCaptcha.create({
      size: 6,
      ignoreChars: '0o1i',
      noise: 2,
      color: true,
      background: '#f8fafc'
    });
    
    const captchaId = crypto.randomBytes(16).toString('hex');
    
    await Captcha.create({
      captchaId,
      text: captcha.text
    });

    res.json({ success: true, captchaId, image: captcha.data });
  } catch (error) {
    console.error('[deleteAccountGenerateCaptcha]', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   POST /api/users/profile/delete/verify-captcha
 * @desc    Verify CAPTCHA without consuming it (for intermediate validation)
 * @access  Private
 */
const deleteAccountVerifyCaptcha = async (req, res) => {
  try {
    const { captchaId, captchaText } = req.body;
    if (!captchaId || !captchaText) {
      return res.status(400).json({ success: false, message: 'CAPTCHA is required', field: 'captcha' });
    }
    const captchaRecord = await Captcha.findOne({ captchaId });
    if (!captchaRecord || captchaRecord.text.toLowerCase() !== captchaText.toLowerCase()) {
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

    // Validate deleteToken
    if (!deleteToken) {
      return res.status(400).json({ success: false, message: 'Verification required' });
    }
    let decoded;
    try {
      decoded = jwt.verify(deleteToken, process.env.JWT_SECRET);
      if (decoded.action !== 'delete_account' || decoded.userId !== String(userId)) {
        throw new Error('Invalid token');
      }
    } catch (err) {
      return res.status(400).json({ success: false, message: 'Verification expired or invalid' });
    }

    // 1. Find the user
    const user = await User.findById(userId);
    if (!user) {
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

    // 3. Delete associated TravelerProfile documents
    await TravelerProfile.deleteMany({ userId: userId });

    // 4. Disassociate Application documents
    await Application.updateMany({ user: userId }, { $unset: { user: 1 } });

    // 5. Hide associated Support Chats from the user
    await Conversation.updateMany(
      { $or: [{ userId: userId }, { userEmail: user.email }] },
      { $set: { hiddenFromUser: true } }
    );

    // 6. Delete the User document
    await User.findByIdAndDelete(userId);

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
        .limit(6)
        .populate({ path: 'blog', select: 'title slug' })
        .populate({ path: 'comment', select: 'content createdAt' })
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
