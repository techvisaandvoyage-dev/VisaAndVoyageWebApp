const crypto = require('crypto');

const formatProfessionalVisaFilename = (travelerName, countryName, filePathOrName = '') => {
  const cleanPart = (val, fallback) =>
    String(val || fallback)
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback;

  const cleanPath = String(filePathOrName || '').split('?')[0];
  const extMatch = cleanPath.match(/\.[a-zA-Z0-9]{2,5}$/);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.pdf';

  const tPart = cleanPart(travelerName, 'Traveler');
  const cPart = cleanPart(countryName, 'Country');
  return `Visa-Voyage-${tPart}-${cPart}-Visa${ext}`;
};

const signVisaDownloadToken = (applicationId, travelerNo) => {
  const secret = process.env.JWT_SECRET || 'visavo-visa-dl';
  return crypto
    .createHmac('sha256', secret)
    .update(`${String(applicationId)}:${Number(travelerNo)}`)
    .digest('hex')
    .slice(0, 24);
};

const escapeHtml = (value = '') =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatShortDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const resolvePublicUrl = (rawPath, apiOrigin) => {
  const s = String(rawPath || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const cleanOrigin = String(apiOrigin || '').replace(/\/+$/, '');
  if (!cleanOrigin) return s;
  return s.startsWith('/') ? `${cleanOrigin}${s}` : `${cleanOrigin}/${s}`;
};

const buildVisaResultEmail = ({ application, clientOrigin, apiOrigin, logoSrc = '', customNote = '' }) => {
  const countryName = String(application?.countryName || 'Visa').trim();
  const countryUpper = countryName.toUpperCase();
  const appIdShort = String(application?.applicationId || application?._id || '').trim();
  const visaType = String(application?.visaType || 'Tourist Visa').trim();

  const fromStr = formatShortDate(application?.travelDate);
  const toStr = formatShortDate(application?.returnDate);
  const travelRange = fromStr && toStr ? `${fromStr} – ${toStr}` : fromStr || 'Flexible';

  const applicantFullName =
    application?.user?.name ||
    [application?.firstName, application?.lastName].filter(Boolean).join(' ') ||
    (Array.isArray(application?.travelerNames) && application.travelerNames[0]) ||
    'Applicant';
  const applicantFirstName = String(applicantFullName).trim().split(/\s+/)[0] || 'Applicant';

  const travellerDocs = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const travelerNames = Array.isArray(application?.travelerNames) ? application.travelerNames : [];
  const totalCount = Math.max(
    Number(application?.travellerCount || 1),
    travellerDocs.length,
    travelerNames.length
  );

  const travelers = Array.from({ length: totalCount }, (_, idx) => {
    const tNo = idx + 1;
    const tDoc = travellerDocs.find((t) => Number(t.travelerNo) === tNo);
    const name = String(tDoc?.travelerName || travelerNames[idx] || `Traveler ${tNo}`).trim();
    const visaFilePath = String(tDoc?.visaFilePath || '').trim();
    const visaFileName = String(tDoc?.visaFileName || '').trim();
    const rawStatus = String(tDoc?.status || '').toLowerCase();
    const status = visaFilePath
      ? 'approved'
      : rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'review'
        ? rawStatus
        : 'review';
    const appMongoId = String(application?._id || appIdShort);
    const cleanApiOrigin = String(apiOrigin || '').replace(/\/+$/, '');
    const downloadUrl = visaFilePath
      ? cleanApiOrigin
        ? `${cleanApiOrigin}/api/users/applications/${encodeURIComponent(appMongoId)}/travelers/${tNo}/visa-download?sig=${signVisaDownloadToken(appMongoId, tNo)}`
        : resolvePublicUrl(visaFilePath, apiOrigin)
      : '';
    return { tNo, name, status, visaFilePath, visaFileName, downloadUrl };
  });

  const approvedCount = travelers.filter((t) => t.status === 'approved').length;
  const rejectedTravelers = travelers.filter((t) => t.status === 'rejected');
  const pendingCount = travelers.filter((t) => t.status !== 'approved' && t.status !== 'rejected').length;

  const summaryParts = [];
  if (approvedCount > 0) {
    summaryParts.push(`${approvedCount} of ${totalCount} ${totalCount === 1 ? 'visa' : 'visas'} approved.`);
  } else {
    summaryParts.push(`Your ${countryName} visa application has an update.`);
  }
  if (rejectedTravelers.length > 0) {
    summaryParts.push(
      `${rejectedTravelers.length} ${rejectedTravelers.length === 1 ? 'application was' : 'applications were'} not approved.`
    );
  }
  if (pendingCount > 0) {
    summaryParts.push(
      `${pendingCount} ${pendingCount === 1 ? 'application is' : 'applications are'} still under review.`
    );
  }
  const summaryLine = summaryParts.join(' ');

  const stampMain = `${approvedCount} OF ${totalCount}`;
  const stampSub = approvedCount > 0 ? 'APPROVED' : 'UPDATE';

  const cleanClientOrigin = String(clientOrigin || 'https://visavo.in').replace(/\/+$/, '');
  const detailsUrl = `${cleanClientOrigin}/dashboard/application/${encodeURIComponent(String(application?._id || appIdShort))}`;
  const supportUrl = `${cleanClientOrigin}/dashboard`;

  const fontSans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

  const travelerRowsHtml = travelers
    .map((t) => {
      let subtitle = 'Under review';
      let actionHtml =
        `<span style="display:inline-block;font-family:${fontSans};background:#eef1f8;border:1px solid #d4dcf0;color:#344579;font-size:12px;font-weight:600;letter-spacing:0.2px;padding:7px 14px;border-radius:999px;white-space:nowrap;line-height:1.2">Under Review</span>`;

      if (t.status === 'approved') {
        subtitle = t.visaFilePath ? 'Visa issued' : 'Approved';
        if (t.downloadUrl) {
          actionHtml = `<a href="${escapeHtml(t.downloadUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;font-family:${fontSans};background:#5f7a38;color:#ffffff;text-decoration:none;font-size:12.5px;font-weight:600;letter-spacing:0.2px;padding:9px 18px;border-radius:999px;white-space:nowrap;line-height:1.2">&#8595;&nbsp;Download Visa</a>`;
        } else {
          actionHtml =
            `<span style="display:inline-block;font-family:${fontSans};background:#e4efd8;border:1px solid #bfd7a4;color:#3d581e;font-size:12px;font-weight:600;letter-spacing:0.2px;padding:7px 14px;border-radius:999px;white-space:nowrap;line-height:1.2">&#10003;&nbsp;Approved</span>`;
        }
      } else if (t.status === 'rejected') {
        subtitle = 'No visa issued';
        actionHtml =
          `<span style="display:inline-block;font-family:${fontSans};background:#fae7e2;border:1px solid #ecc0b6;color:#a23a2a;font-size:12px;font-weight:600;letter-spacing:0.2px;padding:7px 15px;border-radius:999px;white-space:nowrap;line-height:1.2">&#10005;&nbsp;Rejected</span>`;
      }

      return `<tr>
        <td style="padding:13px 0;border-bottom:1px solid #d9cba9;font-family:${fontSans}">
          <div style="font-family:${fontSans};font-size:15px;font-weight:700;color:#2b2a22;line-height:1.3">${escapeHtml(t.name)}</div>
          <div style="font-family:${fontSans};font-size:12px;font-weight:500;color:#7a7560;padding-top:3px;line-height:1.3">${escapeHtml(subtitle)}</div>
        </td>
        <td align="right" valign="middle" style="padding:13px 0;border-bottom:1px solid #d9cba9;font-family:${fontSans}">${actionHtml}</td>
      </tr>`;
    })
    .join('');

  const rejectedCalloutHtml =
    rejectedTravelers.length > 0
      ? `<tr><td style="background:#f1e6d0;padding:18px 32px 0"><div style="background:#f8e6e1;border-left:4px solid #a23a2a;border-radius:12px;padding:14px 18px;font-size:14px;line-height:1.6;color:#5a2a22"><b>About ${escapeHtml(
          rejectedTravelers.map((t) => t.name).join(', ')
        )}’s application</b><br>Unfortunately this application was not approved. Our team can explain the next steps with you. <a href="${escapeHtml(
          supportUrl
        )}" style="color:#a23a2a;font-weight:700">Talk to support</a></div></td></tr>`
      : '';

  const resolvedNote = String(customNote || application?.adminEmailNote || '').trim();
  const customNoteHtml = resolvedNote
    ? `<tr><td style="background:#f1e6d0;padding:18px 32px 0"><div style="background:#ebdfc6;border-left:4px solid #5f7a38;border-radius:12px;padding:14px 18px;font-size:14px;line-height:1.6;color:#2b2a22"><div style="font-size:11px;letter-spacing:2px;font-weight:700;color:#5f7a38;padding-bottom:6px">NOTE FROM VISA TEAM</div><div>${escapeHtml(
        resolvedNote
      ).replace(/\r?\n/g, '<br>')}</div></div></td></tr>`
    : '';

  const barcodeStripes = [
    3, 3, 3, 2, 1, 3, 1, 1, 3, 2, 1, 1, 1, 3, 3, 2, 1, 1, 1, 1, 1, 2, 1, 3, 2, 3, 1, 2, 2, 3, 1, 1, 3, 2, 3, 1, 2, 2,
    1, 2, 1, 1, 1, 3, 1, 2, 3, 1, 1, 1, 1, 2, 1, 3, 3, 3, 3, 1, 1, 2, 2, 1, 2, 2, 1, 3, 1, 2,
  ]
    .map((w, i) =>
      i % 2 === 0
        ? `<td width="${w}" style="background:#2b2a22;font-size:0;line-height:0">&nbsp;</td>`
        : `<td width="${w}" style="font-size:0;line-height:0">&nbsp;</td>`
    )
    .join('');

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>Your visa update</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Fraunces:ital,wght@1,600&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#34431f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2b2a22">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;color:#34431f">${escapeHtml(summaryLine)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#34431f"><tr><td align="center" style="padding:36px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr><td align="center" style="padding:0 0 10px">${
  logoSrc
    ? `<span style="display:inline-block;background:#f1e6d0;padding:8px 20px;border-radius:14px"><img src="${escapeHtml(logoSrc)}" alt="Visa &amp; Voyage" style="height:38px;width:auto;display:block;border:0" /></span>`
    : `<span style="font-family:Fraunces,Georgia,serif;font-style:italic;font-size:28px;font-weight:600;color:#f1e6d0">Visa &amp; Voyage</span>`
}</td></tr>
<tr><td align="center" style="padding:0 0 26px;font-size:12px;letter-spacing:4px;color:#b9c79a">YOUR VISA RESULT</td></tr>

<tr><td style="background:#f1e6d0;border-radius:24px 24px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="background:#5f7a38;border-radius:24px 24px 0 0;padding:32px 32px 28px;color:#ffffff">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr><td align="center" style="border:3px double #f1e6d0;border-radius:50%;width:132px;height:132px;color:#f1e6d0"><div style="font-size:11px;letter-spacing:2px">${escapeHtml(countryUpper)}</div><div style="font-size:19px;font-weight:700;letter-spacing:1px;padding:3px 0">${escapeHtml(stampMain)}</div><div style="font-size:11px;letter-spacing:1px">${escapeHtml(stampSub)}</div></td></tr></table>
<div style="font-size:30px;font-weight:700;padding-top:18px;line-height:1.2">Your visa update, ${escapeHtml(applicantFirstName)}</div>
<div style="font-size:15px;color:#e1ead0;padding-top:8px;line-height:1.5">${escapeHtml(summaryLine)}</div>
</td></tr>

<tr><td style="padding:26px 32px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding-bottom:18px"><div style="font-size:11px;letter-spacing:2px;color:#8a8468">VISA TYPE</div><div style="font-size:18px;font-weight:600;padding-top:3px">${escapeHtml(visaType)}</div></td>
<td align="right" style="padding-bottom:18px"><div style="font-size:11px;letter-spacing:2px;color:#8a8468">APPLICATION</div><div style="font-size:18px;font-weight:600;padding-top:3px">#${escapeHtml(appIdShort)}</div></td></tr>
<tr><td><div style="font-size:11px;letter-spacing:2px;color:#8a8468">VALID FOR TRAVEL</div><div style="font-size:16px;font-weight:600;padding-top:3px">${escapeHtml(travelRange)}</div></td>
<td align="right"><div style="font-size:11px;letter-spacing:2px;color:#8a8468">TRAVELLERS</div><div style="font-size:16px;font-weight:600;padding-top:3px">${totalCount}</div></td></tr>
</table></td></tr>
</table></td></tr>

<tr><td style="background:#f1e6d0;font-size:0;line-height:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="14" style="background:#34431f;border-radius:0 14px 14px 0;height:28px;font-size:0">&nbsp;</td>
<td style="border-top:2px dashed #cdbd98;font-size:0">&nbsp;</td>
<td width="14" style="background:#34431f;border-radius:14px 0 0 14px;font-size:0">&nbsp;</td></tr></table></td></tr>

<tr><td style="background:#f1e6d0;padding:6px 32px 0"><div style="font-size:11px;letter-spacing:2px;color:#8a8468;padding-bottom:4px">TRAVELLER VISA STATUS</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${travelerRowsHtml}</table></td></tr>

<tr><td align="center" style="background:#f1e6d0;padding:22px 32px 4px"><table role="presentation" cellpadding="0" cellspacing="0" height="40"><tr>${barcodeStripes}</tr></table></td></tr>

<tr><td align="center" style="background:#f1e6d0;padding:22px 32px 8px"><a href="${escapeHtml(detailsUrl)}" style="display:inline-block;border:2px solid #5f7a38;color:#4f6a2c;text-decoration:none;font-size:14px;font-weight:600;padding:11px 24px;border-radius:12px">View application details</a></td></tr>

${rejectedCalloutHtml}

${customNoteHtml}

<tr><td style="background:#f1e6d0;padding:18px 32px 8px"><div style="background:#ebdfc6;border-radius:16px;padding:16px 20px"><div style="font-size:12px;letter-spacing:2px;font-weight:600;color:#7a7560;padding-bottom:6px">BEFORE YOU TRAVEL</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td valign="top" width="26" style="padding:6px 0;color:#5f7a38;font-weight:700">✓</td><td style="padding:6px 0;font-size:14px;color:#4a4736;line-height:1.5">Print a copy of each visa, or keep the PDF available offline.</td></tr><tr><td valign="top" width="26" style="padding:6px 0;color:#5f7a38;font-weight:700">✓</td><td style="padding:6px 0;font-size:14px;color:#4a4736;line-height:1.5">Make sure each passport is valid for the period required by ${escapeHtml(countryName)}.</td></tr><tr><td valign="top" width="26" style="padding:6px 0;color:#5f7a38;font-weight:700">✓</td><td style="padding:6px 0;font-size:14px;color:#4a4736;line-height:1.5">Carry the visa with your passport when you travel.</td></tr></table></div></td></tr>

<tr><td align="center" style="background:#e6dabe;border-radius:0 0 24px 24px;padding:18px 32px;font-size:12px;line-height:1.6;color:#6b6652">Approved traveller visa files are attached where issued. Need help? <a href="${escapeHtml(supportUrl)}" style="color:#4f6a2c;font-weight:600">View your dashboard</a></td></tr>
<tr><td align="center" style="padding:20px 8px 0;font-size:12px;color:#8fa06a">&copy; ${new Date().getFullYear()} Visa &amp; Voyage. All rights reserved.</td></tr>
</table></td></tr></table></body></html>`;

  const subject = `${countryName} Visa Update (#${appIdShort}) — ${approvedCount} of ${totalCount} Approved`;
  const noteTextBlock = resolvedNote ? `\n\nNote from Visa Team:\n${resolvedNote}` : '';
  const text = `Your ${countryName} visa update (#${appIdShort}): ${summaryLine}\n\n${travelers
    .map((t) => `- ${t.name}: ${t.status.toUpperCase()}${t.downloadUrl ? ` (${t.downloadUrl})` : ''}`)
    .join('\n')}${noteTextBlock}\n\nView details: ${detailsUrl}`;

  return { subject, html, text, travelers };
};

module.exports = { buildVisaResultEmail, signVisaDownloadToken, formatProfessionalVisaFilename };
