const sharp = require('sharp');
const {
  resolveSiteTheme,
  getBrandLogoEmailAttachment,
  mixHex,
} = require('./siteLogoResolver');

let cachedLockKey = '';
let cachedLockPng = null;

const getLockBadgePngBuffer = async (theme) => {
  const key = `${theme.accent}|${theme.surfaceBg}|${theme.ink}`;
  if (cachedLockKey === key && Buffer.isBuffer(cachedLockPng)) {
    return cachedLockPng;
  }
  try {
    const circleFill = theme.surfaceBg;
    const shackleStroke = mixHex(theme.ink, theme.surfaceBg, 0.32);
    const bodyMain = mixHex(theme.accent, '#FFFFFF', 0.56);
    const bodyLight = mixHex(theme.accent, '#FFFFFF', 0.38);
    const notchFill = theme.accent;
    const pillBorder = mixHex(theme.ink, theme.bg, 0.45);
    const dotFill = theme.ink;

    const lockSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 216 216" fill="none">
      <circle cx="108" cy="108" r="102" fill="${circleFill}"/>
      <path d="M78 96V72C78 55.4315 91.4315 42 108 42C124.569 42 138 55.4315 138 72V96" stroke="${shackleStroke}" stroke-width="11" stroke-linecap="round"/>
      <rect x="64" y="88" width="88" height="68" rx="14" fill="${bodyMain}"/>
      <rect x="64" y="88" width="52" height="68" rx="14" fill="${bodyLight}"/>
      <rect x="134" y="102" width="18" height="7" rx="3.5" fill="${notchFill}"/>
      <rect x="134" y="116" width="18" height="7" rx="3.5" fill="${notchFill}"/>
      <rect x="134" y="130" width="18" height="7" rx="3.5" fill="${notchFill}"/>
      <path d="M100 104L116 110V122C116 131.5 109.2 139.2 100 142C90.8 139.2 84 131.5 84 122V110L100 104Z" fill="#FFFFFF"/>
      <path d="M94 122.5L98.5 127L107 117.5" stroke="${notchFill}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="58" y="146" width="100" height="28" rx="14" fill="#FFFFFF" stroke="${pillBorder}" stroke-width="3.5"/>
      <circle cx="80" cy="160" r="4" fill="${dotFill}"/>
      <circle cx="98.5" cy="160" r="4" fill="${dotFill}"/>
      <circle cx="117.5" cy="160" r="4" fill="${dotFill}"/>
      <circle cx="136" cy="160" r="4" fill="${dotFill}"/>
    </svg>`;

    const pngBuf = await sharp(Buffer.from(lockSvg))
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toBuffer();
    cachedLockKey = key;
    cachedLockPng = pngBuf;
    return pngBuf;
  } catch {
    return null;
  }
};

const escapeHtml = (value = '') =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getPurposeMeta = (purpose = 'auth', explicitTitle = '', explicitSubtitle = '') => {
  const key = String(purpose || '').toLowerCase();
  const map = {
    delete_account: {
      title: 'Account Deletion OTP',
      subject: 'Account Deletion OTP',
      subtitle: "You're receiving this e-mail because you requested to verify your identity to delete your account.",
    },
    password_reset: {
      title: 'Password Reset OTP',
      subject: 'Password Reset OTP',
      subtitle: "You're receiving this e-mail because you requested a password reset for your account.",
    },
    'admin:login': {
      title: 'Admin Portal Login OTP',
      subject: 'Admin Portal Login OTP',
      subtitle: "You're receiving this e-mail because you requested to sign in to the Visavo Admin Portal.",
    },
    'admin:add-email': {
      title: 'Admin Access Authorization OTP',
      subject: 'Admin Access Authorization OTP',
      subtitle: "You're receiving this e-mail to confirm administrator authorization on the Visavo Admin Portal.",
    },
    signup: {
      title: 'Account Sign Up OTP',
      subject: 'Account Sign Up OTP',
      subtitle: "You're receiving this e-mail because you requested to verify your new Visavo account.",
    },
    'profile-email': {
      title: 'Email Verification OTP',
      subject: 'Email Verification OTP',
      subtitle: "You're receiving this e-mail because you requested to update your registered email address.",
    },
    login: {
      title: 'Account Login OTP',
      subject: 'Account Login OTP',
      subtitle: "You're receiving this e-mail because you requested to sign in to your Visavo account.",
    },
    auth: {
      title: 'Account Verification OTP',
      subject: 'Account Verification OTP',
      subtitle: "You're receiving this e-mail because you requested a verification code for your Visavo account.",
    },
  };
  const chosen = map[key] || map.auth;
  return {
    title: explicitTitle || chosen.title,
    subject: chosen.subject,
    subtitle: explicitSubtitle || chosen.subtitle,
  };
};

/**
 * Build unified OTP email styled dynamically with the active website frontendTheme
 * and active website logo (compact layout so logo + code + expiry + footer show immediately).
 */
const buildUnifiedOtpEmail = async ({
  otp,
  purpose = 'auth',
  title = '',
  subtitle = '',
  brandName = 'Visavo',
  expiryMinutes = 10,
  preheader = '',
  useInlineCid = true,
  publicLogoUrl = 'https://visavo.in/images/visa-voyage-logo.webp',
  settingsOverride = null,
} = {}) => {
  const cleanBrand = String(brandName || 'Visavo').trim() || 'Visavo';
  const normalizedBrand = /^yashrajtech$/i.test(cleanBrand) ? 'Visavo' : cleanBrand;
  const cleanOtp = String(otp || '').trim();
  const spacedOtp = cleanOtp.split('').join(' ');
  const meta = getPurposeMeta(purpose, title, subtitle);
  const resolvedTitle = meta.title;
  const resolvedSubtitle = meta.subtitle;
  const resolvedSubject = `${normalizedBrand} - ${meta.subject}`;
  const resolvedPreheader =
    preheader || `${cleanOtp} is your ${normalizedBrand} ${meta.title}.`;

  const theme = await resolveSiteTheme(settingsOverride);
  const attachments = [];
  let logoSrc = publicLogoUrl;
  let lockSrc = '';

  if (useInlineCid) {
    const [{ attachment: logoAttachment, logoSrc: cidLogoSrc }, lockBuf] = await Promise.all([
      getBrandLogoEmailAttachment(settingsOverride),
      getLockBadgePngBuffer(theme),
    ]);
    if (logoAttachment) {
      attachments.push(logoAttachment);
      logoSrc = cidLogoSrc;
    }
    if (lockBuf) {
      attachments.push({
        filename: 'otp-lock.png',
        content: lockBuf,
        cid: 'visavo-otp-lock',
        contentDisposition: 'inline',
      });
      lockSrc = 'cid:visavo-otp-lock';
    }
  }

  const fontSans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const clientOrigin = String(process.env.CLIENT_URL || process.env.FRONTEND_URL || 'https://visavo.in').replace(/\/+$/, '');
  const supportEmail = String(process.env.SUPPORT_EMAIL || 'support@visavo.in').trim();

  const headerLogoHtml = logoSrc
    ? `<span style="display:inline-block;background:${theme.logoPillBg};padding:7px 16px;border-radius:10px;line-height:1;">
        <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(normalizedBrand)}" height="34" style="height:34px;width:auto;max-width:190px;display:block;border:0;" />
      </span>`
    : `<span style="font-size:20px;font-weight:800;color:${theme.buttonText};letter-spacing:-0.3px;">${escapeHtml(normalizedBrand)}</span>`;

  const lockIllustrationHtml = lockSrc
    ? `<img src="${escapeHtml(lockSrc)}" alt="Security Verification" width="76" height="76" style="width:76px;height:76px;display:block;margin:0 auto 14px auto;border:0;" />`
    : `<div style="width:68px;height:68px;line-height:68px;margin:0 auto 14px auto;border-radius:50%;background:${theme.otpBoxBg};font-size:30px;text-align:center;">🔒</div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(resolvedTitle)} - ${escapeHtml(normalizedBrand)}</title>
</head>
<body style="margin:0;padding:0;background-color:${theme.outerBg};font-family:${fontSans};color:${theme.ink};-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(resolvedPreheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${theme.outerBg};padding:20px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background-color:${theme.cardBg};border:1px solid ${theme.cardBorder};border-radius:16px;overflow:hidden;box-shadow:0 8px 26px rgba(15,23,42,0.08);">
          <!-- Top Header matching Website Theme Accent + Website Logo -->
          <tr>
            <td align="center" style="background-color:${theme.headerBg};padding:14px 20px;text-align:center;">
              ${headerLogoHtml}
            </td>
          </tr>

          <!-- Compact Centered Body -->
          <tr>
            <td align="center" style="padding:24px 28px 20px 28px;background-color:${theme.cardBg};text-align:center;">
              ${lockIllustrationHtml}

              <h1 style="margin:0 0 8px 0;font-family:${fontSans};font-size:22px;font-weight:700;color:${theme.ink};line-height:1.25;">
                ${escapeHtml(resolvedTitle)}
              </h1>

              <p style="margin:0 auto 18px auto;max-width:390px;font-family:${fontSans};font-size:14px;line-height:1.5;color:${theme.bodyInk};">
                ${escapeHtml(resolvedSubtitle)}
              </p>

              <!-- Themed Recessed OTP Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 16px auto;">
                <tr>
                  <td align="center" style="background-color:${theme.otpBoxBg};border:1px solid ${theme.otpBoxBorder};border-radius:10px;padding:15px 14px;text-align:center;">
                    <span style="display:inline-block;padding-left:8px;font-family:${fontSans};font-size:30px;font-weight:800;letter-spacing:8px;color:${theme.ink};line-height:1.2;">
                      ${escapeHtml(spacedOtp)}
                    </span>
                  </td>
                </tr>
              </table>

              <p style="margin:0 auto;max-width:400px;font-family:${fontSans};font-size:12.5px;line-height:1.5;color:${theme.muted};">
                If you did not request this, please disregard this email.<br/>
                The code will remain active for <strong style="color:${theme.ink};">${Number(expiryMinutes || 10)} ${Number(expiryMinutes || 10) === 1 ? 'minute' : 'minutes'}</strong>.
              </p>

              <div style="border-top:1px solid ${theme.dividerColor};margin:18px 0 14px 0;"></div>

              <p style="margin:0;font-family:${fontSans};font-size:12px;line-height:1.5;color:${theme.muted};">
                Need help? Visit <a href="${escapeHtml(clientOrigin)}" style="color:${theme.accent};text-decoration:underline;font-weight:600;">${escapeHtml(clientOrigin.replace(/^https?:\/\//i, ''))}</a>
                or email <a href="mailto:${escapeHtml(supportEmail)}" style="color:${theme.accent};text-decoration:underline;font-weight:600;">${escapeHtml(supportEmail)}</a>
              </p>
              <p style="margin:6px 0 0 0;font-family:${fontSans};font-size:11px;color:${theme.muted};">
                &copy; ${new Date().getFullYear()} ${escapeHtml(normalizedBrand)}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${normalizedBrand} - ${resolvedTitle}\n\n${resolvedSubtitle}\n\nOTP Code: ${cleanOtp}\n\nValid for ${expiryMinutes} minutes. If you did not request this, please disregard this email.`;

  return { html, text, subject: resolvedSubject, attachments, theme };
};

module.exports = {
  buildUnifiedOtpEmail,
  getLockBadgePngBuffer,
};
