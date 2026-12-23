const crypto = require('crypto');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const sendEmail = require('./sendEmail');
const { loadSettingsDocument } = require('./settingsDocument');
const { resolveSiteLogoPng } = require('./siteLogoResolver');

const signReceiptDownloadToken = (applicationId) => {
  const secret = String(process.env.JWT_SECRET || '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET is required to sign receipt download tokens');
  }
  return crypto
    .createHmac('sha256', secret)
    .update(`receipt:${String(applicationId)}`)
    .digest('hex')
    .slice(0, 24);
};

const getSiteLogoPngBase64 = async () => {
  try {
    const buf = await resolveSiteLogoPng();
    return buf ? buf.toString('base64') : '';
  } catch {
    return '';
  }
};

const DEFAULT_THEME = {
  bg: '#EEDFC7',
  surfaceBg: '#D9CCB4',
  ink: '#2D2B22',
  muted: '#6E6A59',
  accent: '#607938',
  buttonText: '#FFFFFF',
};

const normalizeHex = (hex, fallback) => {
  const s = String(hex || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : fallback;
};

const parseHexBytes = (hex, fallback = '#000000') => {
  const clean = normalizeHex(hex, fallback).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
};

const hexToPdfRgb = (hex, fallback) => {
  const { r, g, b } = parseHexBytes(hex, fallback);
  return rgb(r / 255, g / 255, b / 255);
};

const mixHex = (hexA, hexB, weightA = 0.5) => {
  const a = parseHexBytes(hexA, '#EEDFC7');
  const b = parseHexBytes(hexB, '#D9CCB4');
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(a.r * w + b.r * (1 - w));
  const g = Math.round(a.g * w + b.g * (1 - w));
  const bl = Math.round(a.b * w + b.b * (1 - w));
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

const resolveReceiptTheme = async () => {
  try {
    const settings = await loadSettingsDocument();
    const ft = settings?.frontendTheme || {};
    return {
      bg: normalizeHex(ft.bg, DEFAULT_THEME.bg),
      surfaceBg: normalizeHex(ft.surfaceBg, DEFAULT_THEME.surfaceBg),
      ink: normalizeHex(ft.ink, DEFAULT_THEME.ink),
      muted: normalizeHex(ft.muted, DEFAULT_THEME.muted),
      accent: normalizeHex(ft.accent, DEFAULT_THEME.accent),
      buttonText: normalizeHex(ft.buttonText, DEFAULT_THEME.buttonText),
    };
  } catch {
    return { ...DEFAULT_THEME };
  }
};

const formatInrAscii = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN')}`;
const formatInrHtml = (n) => `&#8377;${Number(n || 0).toLocaleString('en-IN')}`;

const formatReceiptDate = (value) => {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getTravelerNamesList = (application) => {
  const count = Math.max(1, Number(application?.travellerCount || 1));
  const docs = Array.isArray(application?.travellerDocuments)
    ? application.travellerDocuments
    : [];
  const names = [];
  for (let i = 1; i <= count; i += 1) {
    const entry = docs.find((t) => Number(t?.travelerNo) === i);
    const name = String(entry?.travelerName || '').trim();
    if (name) {
      names.push(name);
    } else if (i === 1) {
      const primary = `${String(application?.firstName || '').trim()} ${String(application?.lastName || '').trim()}`.trim();
      names.push(primary || `Traveler ${i}`);
    } else {
      names.push(`Traveler ${i}`);
    }
  }
  return names;
};

const buildReceiptData = (application, transaction, user) => {
  const appId = String(application?.applicationId || application?._id || '');
  const txnId = String(
    transaction?.razorpayPaymentId ||
      transaction?.paymentId ||
      application?.transactionId ||
      'N/A'
  ).trim();
  const orderId = String(transaction?.razorpayOrderId || '').trim();
  const travellerCount = Math.max(1, Number(application?.travellerCount || 1));
  const totalAmount = Number(application?.totalAmount ?? application?.fee ?? transaction?.amount ?? 0);
  const govFee = Number(application?.governmentFeeTotal || 0);
  const serviceFee = Number(application?.serviceFeeTotal ?? application?.serviceFee ?? 0);
  const gstAmount = Number(application?.gstAmount ?? application?.taxes ?? 0);
  const discountAmount = Number(application?.discountAmount || 0);
  const applicantName =
    `${String(application?.firstName || '').trim()} ${String(application?.lastName || '').trim()}`.trim() ||
    String(user?.name || '').trim() ||
    'Valued Applicant';
  const applicantEmail = String(application?.email || user?.email || '').trim();
  const paidDate = formatReceiptDate(transaction?.createdAt || application?.updatedAt || new Date());

  return {
    receiptNo: `RCPT-${appId}`,
    appId,
    txnId,
    orderId,
    paidDate,
    applicantName,
    applicantEmail,
    countryName: String(application?.countryName || 'Visa Application'),
    visaType: String(application?.visaType || 'Standard Visa'),
    appliedOn: formatReceiptDate(application?.createdAt),
    travelDate: formatReceiptDate(application?.travelDate),
    returnDate: application?.returnDate ? formatReceiptDate(application.returnDate) : 'Not specified',
    travellerCount,
    travelerNames: getTravelerNamesList(application),
    paymentMethod: String(application?.paymentMethod || 'Razorpay'),
    govFee,
    serviceFee,
    gstAmount,
    discountAmount,
    couponCode: String(application?.couponCode || '').trim(),
    totalAmount,
  };
};

const amountToIndianWords = (amount) => {
  const n = Math.round(Number(amount) || 0);
  if (n <= 0) return 'Zero rupees only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seven' + 'ty', 'Eighty', 'Ninety'];
  const twoDigits = (num) => {
    if (num < 20) return ones[num];
    const t = Math.floor(num / 10);
    const o = num % 10;
    return o ? `${tens[t]}-${ones[o].toLowerCase()}` : tens[t];
  };
  const threeDigits = (num) => {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    if (!h) return twoDigits(rem);
    if (!rem) return `${ones[h]} hundred`;
    return `${ones[h]} hundred ${twoDigits(rem).toLowerCase()}`;
  };
  let parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${twoDigits(crore)} crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} thousand`);
  if (rest) parts.push(threeDigits(rest));
  const joined = parts.join(' ').trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1).toLowerCase()} rupees only`;
};

/**
 * Generates a clean modern white A4 PDF receipt using the active Admin theme accent color.
 */
const buildReceiptPdfBuffer = async (application, transaction = null, user = null, themeOverride = null) => {
  const theme = themeOverride || (await resolveReceiptTheme());
  const d = buildReceiptData(application, transaction, user);
  const phone = String(application?.phone || user?.phone || '').trim();
  const nationality = String(application?.nationality || '').trim();
  const logoPngBase64 = await getSiteLogoPngBase64();

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const white = rgb(1, 1, 1);
  const black = rgb(0.08, 0.1, 0.14);
  const muted = rgb(0.42, 0.45, 0.51);
  const borderLight = rgb(0.89, 0.91, 0.94);
  const borderDark = rgb(0.15, 0.17, 0.21);
  const accentColor = hexToPdfRgb(theme.accent, DEFAULT_THEME.accent);
  const accentTint = hexToPdfRgb(mixHex(theme.accent, '#FFFFFF', 0.14), '#EEF3E6');

  // Clean white page
  page.drawRectangle({ x: 0, y: 0, width: 595.28, height: 841.89, color: white });

  const leftX = 48;
  const rightX = 547;

  // Top Left: Website Logo (same size as previous brand header)
  if (logoPngBase64) {
    const logoImg = await pdfDoc.embedPng(Buffer.from(logoPngBase64, 'base64'));
    const dims = logoImg.scaleToFit(170, 30);
    page.drawImage(logoImg, {
      x: leftX,
      y: 760 + (28 - dims.height) / 2,
      width: dims.width,
      height: dims.height,
    });
  } else {
    page.drawRectangle({ x: leftX, y: 760, width: 28, height: 28, color: black });
    page.drawText('V', { x: leftX + 8.5, y: 768, size: 15, font: fontBold, color: white });
    page.drawText('Visa & Voyage', { x: leftX + 38, y: 774, size: 15, font: fontBold, color: black });
    page.drawText('Visa & Travel Services', { x: leftX + 38, y: 761, size: 8.5, font: fontRegular, color: muted });
  }

  // Top Right: Receipt # & Paid Date
  const rcptLabel = `Receipt ${d.receiptNo}`;
  const rcptW = fontBold.widthOfTextAtSize(rcptLabel, 9.5);
  page.drawText(rcptLabel, { x: rightX - rcptW, y: 774, size: 9.5, font: fontBold, color: black });
  const paidLabel = `Paid ${d.paidDate}`;
  const paidW = fontRegular.widthOfTextAtSize(paidLabel, 9);
  page.drawText(paidLabel, { x: rightX - paidW, y: 761, size: 9, font: fontRegular, color: muted });

  // Hero Amount Paid + Paid Pill
  let y = 716;
  page.drawText('Amount paid', { x: leftX, y, size: 10, font: fontRegular, color: muted });
  y -= 28;
  const heroAmt = formatInrAscii(d.totalAmount);
  page.drawText(heroAmt, { x: leftX, y, size: 28, font: fontBold, color: black });
  const heroAmtW = fontBold.widthOfTextAtSize(heroAmt, 28);
  const pillX = leftX + heroAmtW + 16;
  page.drawRectangle({ x: pillX, y: y + 5, width: 46, height: 18, color: accentTint });
  page.drawText('Paid', { x: pillX + 12, y: y + 10, size: 9.5, font: fontBold, color: accentColor });

  // Divider
  y -= 24;
  page.drawLine({ start: { x: leftX, y }, end: { x: rightX, y }, thickness: 0.75, color: borderLight });

  // 3-Column Meta Row: Billed to | Trip | Reference
  y -= 22;
  const col1X = leftX;
  const col2X = 225;
  const col3X = 405;

  page.drawText('Billed to', { x: col1X, y, size: 8.5, font: fontRegular, color: muted });
  page.drawText('Trip', { x: col2X, y, size: 8.5, font: fontRegular, color: muted });
  page.drawText('Reference', { x: col3X, y, size: 8.5, font: fontRegular, color: muted });

  y -= 15;
  page.drawText(d.applicantName, { x: col1X, y, size: 10, font: fontBold, color: black });
  page.drawText(`${d.countryName} (${d.visaType})`, { x: col2X, y, size: 10, font: fontBold, color: black });
  page.drawText(`App ID ${d.appId}`, { x: col3X, y, size: 10, font: fontBold, color: black });

  y -= 14;
  if (d.applicantEmail) {
    page.drawText(d.applicantEmail, { x: col1X, y, size: 8.8, font: fontRegular, color: muted });
  }
  page.drawText(`${d.travelDate} - ${d.returnDate}`, { x: col2X, y, size: 8.8, font: fontRegular, color: muted });
  page.drawText(`Applied ${d.appliedOn}`, { x: col3X, y, size: 8.8, font: fontRegular, color: muted });

  y -= 13;
  if (phone) {
    page.drawText(phone, { x: col1X, y, size: 8.8, font: fontRegular, color: muted });
  } else if (nationality) {
    page.drawText(nationality, { x: col1X, y, size: 8.8, font: fontRegular, color: muted });
  }
  page.drawText(`${d.travellerCount} ${d.travellerCount === 1 ? 'traveller' : 'travellers'}`, { x: col2X, y, size: 8.8, font: fontRegular, color: muted });
  page.drawText(`Txn ${d.txnId.slice(0, 22)}`, { x: col3X, y, size: 8.5, font: fontRegular, color: muted });

  // Divider
  y -= 22;
  page.drawLine({ start: { x: leftX, y }, end: { x: rightX, y }, thickness: 0.75, color: borderLight });

  // Travellers 3-Column Grid
  y -= 20;
  page.drawText('Travellers', { x: leftX, y, size: 8.5, font: fontRegular, color: muted });
  y -= 16;
  const travCols = [leftX, 225, 405];
  d.travelerNames.forEach((name, idx) => {
    const colIdx = idx % 3;
    if (idx > 0 && colIdx === 0) y -= 16;
    page.drawText(`${idx + 1}. ${name}`.slice(0, 26), {
      x: travCols[colIdx],
      y,
      size: 9.2,
      font: fontRegular,
      color: black,
    });
  });

  // Divider
  y -= 24;
  page.drawLine({ start: { x: leftX, y }, end: { x: rightX, y }, thickness: 0.75, color: borderLight });

  // Description | Amount Table
  y -= 22;
  page.drawText('Description', { x: leftX, y, size: 8.5, font: fontRegular, color: muted });
  const amtHdrW = fontRegular.widthOfTextAtSize('Amount', 8.5);
  page.drawText('Amount', { x: rightX - amtHdrW, y, size: 8.5, font: fontRegular, color: muted });

  y -= 10;
  page.drawLine({ start: { x: leftX, y }, end: { x: rightX, y }, thickness: 0.75, color: borderLight });

  const items = [];
  if (d.govFee > 0) {
    items.push({
      title: 'Government Visa Fee',
      sub: `${formatInrAscii(Math.round(d.govFee / d.travellerCount))} x ${d.travellerCount} ${d.travellerCount === 1 ? 'traveller' : 'travellers'}`,
      total: formatInrAscii(d.govFee),
    });
  }
  if (d.serviceFee > 0) {
    items.push({
      title: 'Visa & Voyage Service Fee',
      sub: `${formatInrAscii(Math.round(d.serviceFee / d.travellerCount))} x ${d.travellerCount} ${d.travellerCount === 1 ? 'traveller' : 'travellers'}`,
      total: formatInrAscii(d.serviceFee),
    });
  }
  if (items.length === 0) {
    items.push({
      title: `${d.countryName} (${d.visaType})`,
      sub: `${formatInrAscii(Math.round(d.totalAmount / d.travellerCount))} x ${d.travellerCount} ${d.travellerCount === 1 ? 'traveller' : 'travellers'}`,
      total: formatInrAscii(d.totalAmount),
    });
  }

  for (const item of items) {
    y -= 20;
    page.drawText(item.title, { x: leftX, y, size: 10, font: fontBold, color: black });
    const totW = fontBold.widthOfTextAtSize(item.total, 10);
    page.drawText(item.total, { x: rightX - totW, y, size: 10, font: fontBold, color: black });
    y -= 13;
    page.drawText(item.sub, { x: leftX, y, size: 8.5, font: fontRegular, color: muted });
    y -= 14;
    page.drawLine({ start: { x: leftX, y }, end: { x: rightX, y }, thickness: 0.75, color: borderLight });
  }

  // Right-Aligned Totals
  const subTotal = d.govFee + d.serviceFee > 0 ? d.govFee + d.serviceFee : d.totalAmount;
  const subStr = formatInrAscii(subTotal);
  y -= 18;
  page.drawText('Subtotal', { x: 365, y, size: 9, font: fontRegular, color: muted });
  page.drawText(subStr, { x: rightX - fontRegular.widthOfTextAtSize(subStr, 9), y, size: 9, font: fontRegular, color: black });

  if (d.gstAmount > 0) {
    y -= 16;
    const gstStr = formatInrAscii(d.gstAmount);
    page.drawText('Taxes & GST', { x: 365, y, size: 9, font: fontRegular, color: muted });
    page.drawText(gstStr, { x: rightX - fontRegular.widthOfTextAtSize(gstStr, 9), y, size: 9, font: fontRegular, color: black });
  }
  if (d.discountAmount > 0) {
    y -= 16;
    const discStr = `- ${formatInrAscii(d.discountAmount)}`;
    page.drawText(`Discount${d.couponCode ? ` (${d.couponCode})` : ''}`, { x: 365, y, size: 9, font: fontRegular, color: accentColor });
    page.drawText(discStr, { x: rightX - fontRegular.widthOfTextAtSize(discStr, 9), y, size: 9, font: fontRegular, color: accentColor });
  }

  y -= 12;
  page.drawLine({ start: { x: 365, y }, end: { x: rightX, y }, thickness: 0.9, color: borderDark });

  y -= 18;
  page.drawText(amountToIndianWords(d.totalAmount), { x: leftX, y, size: 8.5, font: fontRegular, color: muted });
  page.drawText('Total paid', { x: 365, y, size: 10.5, font: fontBold, color: black });
  const grandStr = formatInrAscii(d.totalAmount);
  page.drawText(grandStr, {
    x: rightX - fontBold.widthOfTextAtSize(grandStr, 12.5),
    y,
    size: 12.5,
    font: fontBold,
    color: accentColor,
  });

  // Clean Footer
  page.drawLine({ start: { x: leftX, y: 68 }, end: { x: rightX, y: 68 }, thickness: 0.6, color: borderLight });
  const footRight = 'Visa & Voyage  ·  visavo.in';
  page.drawText(footRight, {
    x: rightX - fontRegular.widthOfTextAtSize(footRight, 8.5),
    y: 50,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
};

/**
 * Generates a Boarding Pass style HTML receipt email using the active Admin theme.
 */
const buildReceiptEmailHtml = (
  application,
  transaction = null,
  user = null,
  theme = DEFAULT_THEME,
  logoSrc = 'cid:visavo-logo',
  apiOrigin = ''
) => {
  const t = theme || DEFAULT_THEME;
  const d = buildReceiptData(application, transaction, user);

  const outerBg = t.surfaceBg;
  const cardBg = t.bg;
  const pillBg = mixHex('#FFFFFF', t.bg, 0.35);
  const borderCol = mixHex(t.ink, t.bg, 0.18);
  const accentDark = mixHex(t.accent, '#000000', 0.82);
  const accentSoft = mixHex(t.buttonText, t.accent, 0.72);
  const clientBaseUrl = String(process.env.CLIENT_URL || 'https://visavo.in').replace(/\/+$/, '');
  const appUrl = `${clientBaseUrl}/dashboard/application/${encodeURIComponent(String(application?._id || d.appId))}`;
  const resolvedApiOrigin = String(
    apiOrigin ||
      process.env.PUBLIC_API_URL ||
      process.env.BACKEND_URL ||
      (process.env.NODE_ENV === 'production' ? 'https://api.visavo.in' : 'http://localhost:5000')
  ).replace(/\/+$/, '');
  const appDbId = String(application?._id || '').trim();
  let downloadReceiptUrl = appUrl;
  if (appDbId && process.env.JWT_SECRET) {
    try {
      const sig = signReceiptDownloadToken(appDbId);
      downloadReceiptUrl = `${resolvedApiOrigin}/api/users/applications/${encodeURIComponent(appDbId)}/receipt-download?sig=${sig}`;
    } catch {
      downloadReceiptUrl = appUrl;
    }
  }
  const toCode = String(application?.countryIso || d.countryName || 'VISA')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'VIS';

  const travelerPillsHtml = d.travelerNames
    .map(
      (name) =>
        `<span style="display:inline-block;background:${pillBg};border:1px solid ${borderCol};border-radius:999px;padding:5px 14px;font-size:13px;font-weight:500;color:${t.ink};margin:0 6px 6px 0">${name}</span>`
    )
    .join('');

  const feeRowsHtml = [];
  if (d.govFee > 0) {
    feeRowsHtml.push(
      `<tr><td style="padding:8px 0;color:${t.muted}">Government fee${d.travellerCount > 1 ? ` (x${d.travellerCount})` : ''}</td><td align="right" style="font-weight:600;color:${t.ink}">${formatInrHtml(d.govFee)}</td></tr>`
    );
  }
  if (d.serviceFee > 0) {
    feeRowsHtml.push(
      `<tr><td style="padding:8px 0;color:${t.muted}">Service fee${d.travellerCount > 1 ? ` (x${d.travellerCount})` : ''}</td><td align="right" style="font-weight:600;color:${t.ink}">${formatInrHtml(d.serviceFee)}</td></tr>`
    );
  }
  if (d.gstAmount > 0) {
    feeRowsHtml.push(
      `<tr><td style="padding:8px 0;color:${t.muted}">Taxes &amp; GST</td><td align="right" style="font-weight:600;color:${t.ink}">${formatInrHtml(d.gstAmount)}</td></tr>`
    );
  }
  if (d.discountAmount > 0) {
    feeRowsHtml.push(
      `<tr><td style="padding:8px 0;color:${t.accent}">Discount${d.couponCode ? ` (${d.couponCode})` : ''}</td><td align="right" style="font-weight:600;color:${t.accent}">-${formatInrHtml(d.discountAmount)}</td></tr>`
    );
  }
  if (feeRowsHtml.length === 0) {
    feeRowsHtml.push(
      `<tr><td style="padding:8px 0;color:${t.muted}">${d.countryName} &mdash; ${d.visaType}</td><td align="right" style="font-weight:600;color:${t.ink}">${formatInrHtml(d.totalAmount)}</td></tr>`
    );
  }

  const barcodeWidths = [2,2,3,1,1,1,2,1,1,1,1,3,3,1,1,1,3,1,1,2,1,3,1,2,1,2,2,3,1,1,2,2,1,2,2,1,1,1,1,3,3,2,3,3,2,2,1,2,1,1,2,3,2,3,2,1,1,3,1,2,1,3,3,1,1,2,2,2];
  const barcodeCells = barcodeWidths
    .map((w, idx) =>
      idx % 2 === 0
        ? `<td width="${w}" style="background:${t.ink};font-size:0;line-height:0">&nbsp;</td>`
        : `<td width="${w}" style="font-size:0;line-height:0">&nbsp;</td>`
    )
    .join('');

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>Your Visa Pass</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Fraunces:ital,wght@1,600&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${outerBg};font-family:Outfit,'Segoe UI',Helvetica,Arial,sans-serif;color:${t.ink}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;color:${outerBg}">Payment received ${formatInrHtml(d.totalAmount)} · ${d.countryName} visa · Application ${d.appId} is now under review.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${outerBg}"><tr><td align="center" style="padding:36px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">

<tr><td align="center" style="padding:0 0 8px">${
  logoSrc
    ? `<img src="${logoSrc}" alt="Visa &amp; Voyage" height="64" style="display:block;margin:0 auto;height:64px;width:auto;border:0">`
    : `<span style="font-family:Fraunces,Georgia,serif;font-style:italic;font-size:28px;font-weight:600;color:${t.ink}">Visa &amp; Voyage</span>`
}</td></tr>
<tr><td align="center" style="padding:0 0 24px;font-size:12px;letter-spacing:4px;font-weight:600;color:${t.muted}">YOUR VISA PASS IS CONFIRMED</td></tr>

<tr><td style="background:${cardBg};border-radius:24px 24px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="background:${t.accent};border-radius:24px 24px 0 0;padding:26px 32px 24px;color:${t.buttonText}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="bottom"><div style="font-size:11px;letter-spacing:2px;color:${accentSoft}">FROM</div><div style="font-size:40px;font-weight:700;line-height:1.1">IND</div><div style="font-size:12px;color:${accentSoft}">India</div></td>
<td align="center" style="font-size:26px;color:${cardBg};padding:0 8px">&#9992;</td>
<td align="right" valign="bottom"><div style="font-size:11px;letter-spacing:2px;color:${accentSoft}">TO</div><div style="font-size:40px;font-weight:700;line-height:1.1">${toCode}</div><div style="font-size:12px;color:${accentSoft}">${d.countryName}</div></td>
</tr></table></td></tr>

<tr><td style="padding:26px 32px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding-bottom:18px"><div style="font-size:11px;letter-spacing:2px;color:${t.muted}">LEAD TRAVELLER</div><div style="font-size:19px;font-weight:600;padding-top:3px;color:${t.ink}">${d.applicantName}</div></td>
<td align="right" style="padding-bottom:18px"><div style="font-size:11px;letter-spacing:2px;color:${t.muted}">VISA TYPE</div><div style="font-size:19px;font-weight:600;padding-top:3px;color:${t.ink}">${d.visaType}</div></td></tr>
<tr><td><div style="font-size:11px;letter-spacing:2px;color:${t.muted}">TRAVEL DATES</div><div style="font-size:16px;font-weight:600;padding-top:3px;color:${t.ink}">${d.travelDate} &ndash; ${d.returnDate}</div></td>
<td align="right"><div style="font-size:11px;letter-spacing:2px;color:${t.muted}">APPLICATION</div><div style="font-size:16px;font-weight:600;padding-top:3px;color:${t.ink}">#${d.appId}</div></td></tr>
</table></td></tr>
<tr><td style="padding:14px 32px 22px">${travelerPillsHtml}</td></tr>
</table></td></tr>

<tr><td style="background:${cardBg};font-size:0;line-height:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="14" style="background:${outerBg};border-radius:0 14px 14px 0;height:28px;font-size:0">&nbsp;</td>
<td style="border-top:2px dashed ${borderCol};font-size:0">&nbsp;</td>
<td width="14" style="background:${outerBg};border-radius:14px 0 0 14px;font-size:0">&nbsp;</td></tr></table></td></tr>

<tr><td style="background:${cardBg};padding:6px 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">
${feeRowsHtml.join('')}
<tr><td style="padding:14px 0 6px;border-top:1px solid ${borderCol}"><div style="font-size:11px;letter-spacing:2px;color:${t.muted}">TOTAL PAID &middot; ${d.paymentMethod.toUpperCase()} &middot; ${d.paidDate.toUpperCase()}</div></td>
<td align="right" style="padding:10px 0 6px;border-top:1px solid ${borderCol};font-size:34px;font-weight:700;color:${accentDark}">${formatInrHtml(d.totalAmount)}</td></tr>
<tr><td colspan="2" style="padding:10px 0 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${pillBg};border:1px solid ${borderCol};border-radius:12px"><tr><td style="padding:12px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:12px">
<tr><td style="padding:3px 0;color:${t.muted}">Payment Status</td><td align="right" style="padding:3px 0;font-weight:700;color:${t.accent}">&#10003; Payment Successful</td></tr>
<tr><td style="padding:3px 0;color:${t.muted}">Transaction ID</td><td align="right" style="padding:3px 0;font-weight:600;font-family:'Courier New',monospace;color:${t.ink}">${d.txnId}</td></tr>
<tr><td style="padding:3px 0;color:${t.muted}">Receipt No</td><td align="right" style="padding:3px 0;font-weight:600;color:${t.ink}">${d.receiptNo}</td></tr>
<tr><td style="padding:3px 0;color:${t.muted}">Paid Via &amp; Date</td><td align="right" style="padding:3px 0;font-weight:600;color:${t.ink}">${d.paymentMethod} &middot; ${d.paidDate}</td></tr>
</table></td></tr></table></td></tr>
</table></td></tr>

<tr><td align="center" style="background:${cardBg};padding:14px 32px 6px"><table role="presentation" cellpadding="0" cellspacing="0" height="44"><tr>${barcodeCells}</tr></table>
<div style="font-family:'Courier New',monospace;font-size:12px;color:${t.muted};padding-top:8px;letter-spacing:1px">${d.receiptNo} &middot; ${d.txnId}</div></td></tr>

<tr><td style="background:${cardBg};padding:24px 32px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="center" width="33%" valign="top"><div style="width:28px;height:28px;line-height:28px;border-radius:50%;background:${t.accent};color:${t.buttonText};font-size:14px;font-weight:700;margin:0 auto">&#10003;</div><div style="font-size:12px;font-weight:600;padding-top:6px;color:${t.ink}">Payment</div></td>
<td align="center" width="33%" valign="top"><div style="width:24px;height:24px;line-height:24px;border-radius:50%;border:2px solid ${t.accent};color:${t.accent};font-size:12px;margin:0 auto">&#9679;</div><div style="font-size:12px;font-weight:600;padding-top:6px;color:${t.ink}">Under review</div></td>
<td align="center" width="33%" valign="top"><div style="width:24px;height:24px;line-height:24px;border-radius:50%;border:2px dashed ${borderCol};margin:0 auto">&nbsp;</div><div style="font-size:12px;color:${t.muted};padding-top:6px">Visa issued</div></td>
</tr></table></td></tr>

<tr><td align="center" style="background:${cardBg};padding:24px 32px 8px"><a href="${downloadReceiptUrl}" style="display:inline-block;background:${t.accent};color:${t.buttonText};text-decoration:none;font-size:15px;font-weight:600;padding:14px 26px;border-radius:12px;margin:0 4px 8px">Download receipt</a><a href="${appUrl}" style="display:inline-block;background:transparent;color:${accentDark};text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:12px;border:2px solid ${t.accent};margin:0 4px 8px">Track application</a></td></tr>

<tr><td align="center" style="background:${mixHex(t.surfaceBg, t.bg, 0.65)};border-radius:0 0 24px 24px;padding:18px 32px;font-size:12px;line-height:1.6;color:${t.muted}">Official PDF receipt attached. Need help? <a href="${appUrl}" style="color:${accentDark};font-weight:600">Chat with us</a> or write to support@visaandvoyage.com<br>Payments are encrypted and secure</td></tr>

<tr><td align="center" style="padding:20px 8px 0;font-size:12px;color:${t.muted}">&copy; ${new Date().getFullYear()} Visa &amp; Voyage. All rights reserved.</td></tr>
</table></td></tr></table></body></html>`;
};

/**
 * Sends a professional receipt email (with themed PDF attachment) via Resend, falling back to Nodemailer.
 */
const sendPaymentReceiptEmail = async ({ application, transaction = null, user = null, apiOrigin = '' }) => {
  const toEmail = String(application?.email || user?.email || '').trim();
  if (!toEmail) {
    console.warn('[Receipt Email] Skipped: no recipient email found for application', application?._id);
    return false;
  }

  const theme = await resolveReceiptTheme();
  const d = buildReceiptData(application, transaction, user);
  const subject = `Payment Receipt - ${d.countryName} Visa (${d.receiptNo})`;
  const logoPngBase64 = await getSiteLogoPngBase64();
  const logoSrc = logoPngBase64 ? 'cid:visavo-logo' : '';
  const html = buildReceiptEmailHtml(application, transaction, user, theme, logoSrc, apiOrigin);
  const pdfBuffer = await buildReceiptPdfBuffer(application, transaction, user, theme);
  const pdfFilename = `Visa-Voyage-Receipt-${d.appId}.pdf`;
  const pdfBase64 = pdfBuffer.toString('base64');
  const attachments = [{ filename: pdfFilename, content: pdfBase64 }];
  if (logoPngBase64) {
    attachments.push({
      filename: 'visa-voyage-logo.png',
      content: logoPngBase64,
      content_id: 'visavo-logo',
    });
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    try {
      const fromEmail = process.env.RESEND_FROM_EMAIL || 'Visa & Voyage <noreply@visavo.in>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          html,
          attachments,
        }),
        signal: AbortSignal.timeout(10000),
      });

      const resendData = await res.json().catch(() => ({}));
      if (res.ok) {
        console.log(`[Resend] Payment receipt sent to ${toEmail} (ID: ${resendData?.id})`);
        return true;
      }

      console.warn(`[Resend] Receipt email status ${res.status}:`, resendData);

      if (res.status === 403 && !fromEmail.includes('onboarding@resend.dev')) {
        const fallbackRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Visa & Voyage <onboarding@resend.dev>',
            to: [toEmail],
            subject,
            html,
            attachments,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (fallbackRes.ok) {
          console.log(`[Resend Fallback] Payment receipt sent to ${toEmail}`);
          return true;
        }
      }
    } catch (err) {
      console.warn('[Resend] Receipt email failed:', err.message);
    }
  }

  // Fallback to Nodemailer SMTP
  try {
    return await sendEmail({
      email: toEmail,
      subject,
      message: `Thank you for your payment of ${formatInrAscii(d.totalAmount)} for ${d.countryName} (${d.receiptNo}). Transaction ID: ${d.txnId}.`,
      html,
    });
  } catch (err) {
    console.error('[Receipt Email] SMTP fallback failed:', err.message);
    return false;
  }
};

module.exports = {
  signReceiptDownloadToken,
  buildReceiptPdfBuffer,
  buildReceiptEmailHtml,
  sendPaymentReceiptEmail,
};
