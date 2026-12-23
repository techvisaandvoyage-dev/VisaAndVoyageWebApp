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
  const secret = String(process.env.JWT_SECRET || '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET is required to sign visa download tokens');
  }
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

const getMapOrObjValue = (container, key) => {
  if (!container || !key) return '';
  if (container instanceof Map) return String(container.get(key) || '').trim();
  if (typeof container.get === 'function') return String(container.get(key) || '').trim();
  if (typeof container === 'object') return String(container[key] || '').trim();
  return '';
};

const normalizeRequiredDocKey = (item) => {
  let keyStr = '';
  if (typeof item === 'string') keyStr = item.trim();
  else if (item && typeof item === 'object') keyStr = String(item.key || item.name || item.id || '').trim();
  else keyStr = String(item || '').trim();
  if (!keyStr) return '';
  if (keyStr.toLowerCase() === 'front page of passport' || keyStr.toLowerCase() === 'passport') {
    return 'passport';
  }
  return keyStr;
};

const formatInr = (val) => {
  const num = Number(val || 0);
  if (!Number.isFinite(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

const buildRefundSummaryEmailBlock = ({ application, travelers = [], fontSans }) => {
  const refundAmt = Number(application?.refundAmount || 0);
  const paymentStatus = String(application?.paymentStatus || '').toLowerCase();
  const hasRefund = refundAmt > 0 || ['refunded', 'partial_refund', 'refund_pending'].includes(paymentStatus);
  if (!hasRefund) return '';

  const paidAmt = Number(application?.totalAmount ?? application?.fee ?? 0);
  const displayRefund = refundAmt > 0 ? refundAmt : (paymentStatus === 'refunded' ? paidAmt : 0);
  const isPartial = paymentStatus === 'partial_refund' || (paidAmt > 0 && displayRefund > 0 && displayRefund < paidAmt);
  const rawTravDocs = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const allRefundIds = Array.from(
    new Set([
      ...rawTravDocs.map((t) => String(t?.refundId || '').trim()),
      String(application?.refundId || '').trim(),
    ].filter(Boolean))
  );
  const rawRefundMethod = String(application?.refundMethod || '').trim().toLowerCase();
  const hasRazorpayRefund = rawRefundMethod === 'razorpay' || allRefundIds.some((rid) => /^rfnd_/i.test(rid));
  const hasManualRefund = rawRefundMethod === 'manual' || allRefundIds.some((rid) => /^manual-/i.test(rid));
  const methodLabel =
    hasRazorpayRefund && hasManualRefund
      ? 'Razorpay & Manual / Bank Transfer'
      : hasRazorpayRefund
        ? 'Razorpay (5–7 business days)'
        : hasManualRefund
          ? 'Manual / Bank Transfer'
          : 'Original Payment Method';
  const badgeText =
    paymentStatus === 'refund_pending' ? 'REFUND PENDING' : isPartial ? 'PARTIAL REFUND' : 'FULL REFUND';
  const paymentTxnId = String(application?.transactionId || application?.paymentIntentId || '').trim();
  const refundComponentsLabel = String(application?.refundComponents?.label || '').trim();
  const refundedOn = formatShortDate(application?.refundedAt || new Date());

  const totalCount = Math.max(1, travelers.length || Number(application?.travellerCount || 1));
  const refundedTravelers = travelers.filter((t) => Number(t.refundAmount || 0) > 0);
  const approvedCount = travelers.filter((t) => t.status === 'approved').length;
  const rejectedCount = travelers.filter((t) => t.status === 'rejected').length;
  const cancelledCount = travelers.filter((t) => t.status === 'cancelled').length;
  const submittedCount = travelers.filter((t) => t.status === 'submitted').length;
  const docPendingCount = travelers.filter((t) => t.status === 'doc_pending').length;
  const reviewCount = travelers.filter((t) => t.status === 'review').length;

  const statusBreakdownParts = [];
  if (approvedCount > 0) statusBreakdownParts.push(`${approvedCount} Approved`);
  if (rejectedCount > 0) statusBreakdownParts.push(`${rejectedCount} Rejected`);
  if (cancelledCount > 0) statusBreakdownParts.push(`${cancelledCount} Cancelled`);
  if (submittedCount > 0) statusBreakdownParts.push(`${submittedCount} Submitted`);
  if (reviewCount > 0) statusBreakdownParts.push(`${reviewCount} Under Review`);
  if (docPendingCount > 0) statusBreakdownParts.push(`${docPendingCount} Docs Pending`);

  const govtFeePaid = Number(application?.governmentFeeTotal || 0);
  const serviceFeePaid = Number(application?.serviceFeeTotal || 0);
  const gstPaid = Number(application?.gstAmount || 0);
  const gstRateVal = Number(application?.gstRate ?? 18);
  const hasFeeBreakdown = govtFeePaid + serviceFeePaid + gstPaid > 0;

  const hasExplicitComp = Boolean(refundComponentsLabel);
  const showFeeBreakdownLines = hasFeeBreakdown;
  const compGovt = hasExplicitComp ? Boolean(application?.refundComponents?.govtFee) : govtFeePaid > 0;
  const compService = hasExplicitComp ? Boolean(application?.refundComponents?.serviceFee) : serviceFeePaid > 0;
  const compGst = hasExplicitComp ? Boolean(application?.refundComponents?.gst) : gstPaid > 0;
  const activeRefundKeys = [
    compGovt && govtFeePaid > 0 ? 'govt' : null,
    compService && serviceFeePaid > 0 ? 'service' : null,
    compGst && gstPaid > 0 ? 'gst' : null,
  ].filter(Boolean);
  const selectedPool =
    (compGovt ? govtFeePaid : 0) + (compService ? serviceFeePaid : 0) + (compGst ? gstPaid : 0);

  let refundedGovtAmt = 0;
  let refundedServiceAmt = 0;
  let refundedGstAmt = 0;
  const storedGovtAmt = Number(application?.refundComponents?.govtFeeAmount || 0);
  const storedServiceAmt = Number(application?.refundComponents?.serviceFeeAmount || 0);
  const storedGstAmt = Number(application?.refundComponents?.gstAmount || 0);
  const storedSum = storedGovtAmt + storedServiceAmt + storedGstAmt;
  if (showFeeBreakdownLines && storedSum > 0 && Math.abs(storedSum - displayRefund) <= 1) {
    refundedGovtAmt = storedGovtAmt;
    refundedServiceAmt = storedServiceAmt;
    refundedGstAmt = storedGstAmt;
  } else if (showFeeBreakdownLines && selectedPool > 0 && activeRefundKeys.length > 0) {
    const scale = displayRefund / selectedPool;
    let assignedSum = 0;
    activeRefundKeys.forEach((key, idx) => {
      const isLast = idx === activeRefundKeys.length - 1;
      const baseVal = key === 'govt' ? govtFeePaid : key === 'service' ? serviceFeePaid : gstPaid;
      const val = isLast
        ? Math.max(0, Math.round((displayRefund - assignedSum) * 100) / 100)
        : Math.round(baseVal * scale * 100) / 100;
      assignedSum += val;
      if (key === 'govt') refundedGovtAmt = val;
      else if (key === 'service') refundedServiceAmt = val;
      else refundedGstAmt = val;
    });
  }

  let narrativeSummary = '';
  if (isPartial) {
    const travInfo =
      refundedTravelers.length > 0
        ? ` for ${refundedTravelers.length} of ${totalCount} ${totalCount === 1 ? 'traveler' : 'travelers'} (${refundedTravelers
            .map((t) => t.name)
            .join(', ')})`
        : '';
    narrativeSummary = `Out of ${formatInr(paidAmt)} total payment, ${formatInr(displayRefund)} has been refunded${travInfo}.`;
  } else {
    narrativeSummary = `Full refund of ${formatInr(displayRefund)} out of ${formatInr(paidAmt)} total payment has been processed for ${
      totalCount === 1 ? '1 traveler' : `all ${totalCount} travelers`
    }.`;
  }

  const ledgerRow = (label, value, { strong = false, accent = false, mono = false, sub = '' } = {}) => {
    const lblColor = strong || accent ? '#2b2a22' : '#6c6853';
    const valColor = accent ? '#3d581e' : '#2b2a22';
    const fw = accent ? '800' : strong ? '700' : '500';
    const lblFw = strong || accent ? '700' : '400';
    const valFont = mono ? "ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace" : fontSans;
    const valSize = mono ? '12px' : '13px';
    return `<tr>
      <td style="padding:3px 0;font-family:${fontSans};font-size:13px;font-weight:${lblFw};color:${lblColor};line-height:1.45">${escapeHtml(label)}${
        sub ? `<span style="color:#858068;font-size:12px"> &middot; ${escapeHtml(sub)}</span>` : ''
      }</td>
      <td align="right" style="padding:3px 0 3px 12px;font-family:${valFont};font-size:${valSize};font-weight:${fw};color:${valColor};line-height:1.45;word-break:break-word">${escapeHtml(value)}</td>
    </tr>`;
  };

  const travelerRefundRows =
    refundedTravelers.length > 0
      ? travelers.map((t) => {
          const stSub =
            t.status === 'approved'
              ? 'Approved'
              : t.status === 'rejected'
                ? 'Rejected'
                : t.status === 'cancelled'
                  ? 'Cancelled'
                  : t.status === 'submitted'
                    ? 'Submitted'
                    : '';
          return ledgerRow(t.name, formatInr(t.refundAmount || 0), { sub: stSub });
        })
      : [ledgerRow('Refund amount', formatInr(displayRefund))];

  const refundComponentRows = [];
  if (showFeeBreakdownLines && activeRefundKeys.length > 0) {
    if (compGovt && govtFeePaid > 0) refundComponentRows.push(ledgerRow('Government Fee', formatInr(refundedGovtAmt)));
    if (compService && serviceFeePaid > 0) refundComponentRows.push(ledgerRow('Service Fee', formatInr(refundedServiceAmt)));
    if (compGst && gstPaid > 0) refundComponentRows.push(ledgerRow(`GST (${gstRateVal}%)`, formatInr(refundedGstAmt)));
  }

  const detailRows = [ledgerRow('Method', methodLabel)];
  if (refundedOn) detailRows.push(ledgerRow('Refunded on', refundedOn));
  if (allRefundIds.length > 0) {
    detailRows.push(ledgerRow(allRefundIds.length > 1 ? 'Refund IDs' : 'Refund ID', allRefundIds.join(', '), { mono: true }));
  }
  if (hasRazorpayRefund && paymentTxnId) detailRows.push(ledgerRow('Payment Transaction ID', paymentTxnId, { mono: true }));
  if (refundComponentsLabel) detailRows.push(ledgerRow('Fee components', refundComponentsLabel));
  if (statusBreakdownParts.length > 0) detailRows.push(ledgerRow('Traveler status', statusBreakdownParts.join(' · ')));

  return `<tr><td style="background:#f1e6d0;padding:14px 32px 6px">
    <div style="background:#ebdfc6;border:1px solid #d4c49f;border-radius:16px;padding:18px 20px;font-family:${fontSans}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="font-size:11px;letter-spacing:2px;font-weight:700;color:#5f7a38">REFUND SUMMARY</td>
          <td align="right"><span style="display:inline-block;background:#e4efd8;border:1px solid #bfd7a4;color:#3d581e;font-size:10px;font-weight:700;letter-spacing:0.8px;padding:4px 10px;border-radius:999px">${badgeText}</span></td>
        </tr>
      </table>
      <div style="font-size:13px;line-height:1.5;color:#4a4736;padding-top:8px">${escapeHtml(narrativeSummary)}</div>

      <div style="padding-top:14px;font-size:12.5px;font-weight:700;color:#2b2a22">Refund breakdown${
        refundedTravelers.length > 0 ? ` (${refundedTravelers.length} of ${totalCount} refunded)` : ''
      }</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:4px">
        ${travelerRefundRows.join('')}
        <tr><td colspan="2" style="padding-top:8px;border-top:1px solid #d4c49f"></td></tr>
        ${refundComponentRows.join('')}
        ${ledgerRow('Total Refund', formatInr(displayRefund), { accent: true })}
      </table>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid #d4c49f;font-size:12.5px;font-weight:700;color:#2b2a22">Refund details</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:4px">
        ${detailRows.join('')}
      </table>
    </div>
  </td></tr>`;
};

const buildVisaResultEmail = ({
  application,
  clientOrigin,
  apiOrigin,
  logoSrc = '',
  customNote = '',
  uploadSettings = { enableFileUpload: true, enableGDriveUpload: true },
}) => {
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
  const explicitCount = Number(application?.travellerCount || 0);
  const totalCount =
    Number.isFinite(explicitCount) && explicitCount > 0
      ? explicitCount
      : Math.max(1, travellerDocs.length, travelerNames.length);

  const rootDocuments = Array.isArray(application?.documents) ? application.documents.filter(Boolean) : [];
  const rootDriveLink = String(application?.gdriveLink || '').trim();
  const rawReqDocs = Array.isArray(application?.requiredDocuments) && application.requiredDocuments.length
    ? application.requiredDocuments
    : ['passport'];
  const normalizedReqKeys = Array.from(new Set(rawReqDocs.map(normalizeRequiredDocKey).filter(Boolean)));
  const effectiveReqKeys = uploadSettings?.enableFileUpload === false
    ? ['passport']
    : normalizedReqKeys.includes('passport')
      ? normalizedReqKeys
      : ['passport', ...normalizedReqKeys];
  const requiresDriveLink = uploadSettings?.enableGDriveUpload !== false;

  const travelers = Array.from({ length: totalCount }, (_, idx) => {
    const tNo = idx + 1;
    const tDoc = travellerDocs.find((t) => Number(t.travelerNo) === tNo);
    const name = String(tDoc?.travelerName || travelerNames[idx] || `Traveler ${tNo}`).trim();
    const visaFilePath = String(tDoc?.visaFilePath || '').trim();
    const visaFileName = String(tDoc?.visaFileName || '').trim();
    const rawStatus = String(tDoc?.status || '').trim().toLowerCase();

    const hasPassport = Boolean(
      getMapOrObjValue(tDoc?.documents, 'passport') ||
      String(tDoc?.passportUrl || tDoc?.passportFile || '').trim() ||
      rootDocuments.some((p) => new RegExp(`(?:^|/)traveler-${tNo}_passport`, 'i').test(String(p)))
    );
    const hasAllRequiredFiles = effectiveReqKeys.every((key) => {
      if (key === 'passport') return hasPassport;
      return Boolean(
        getMapOrObjValue(tDoc?.documents, key) ||
        rootDocuments.some((p) => new RegExp(`(?:^|/)traveler-${tNo}_${key}`, 'i').test(String(p)))
      );
    });
    const hasDriveLink = Boolean(String(tDoc?.gdriveLink || '').trim() || rootDriveLink);
    const isMissingDocs = !hasAllRequiredFiles || (requiresDriveLink && !hasDriveLink);

    let status;
    if (visaFilePath || rawStatus === 'approved') {
      status = 'approved';
    } else if (rawStatus === 'rejected') {
      status = 'rejected';
    } else if (rawStatus === 'cancelled') {
      status = 'cancelled';
    } else if (rawStatus === 'submitted') {
      status = 'submitted';
    } else if (!hasPassport || (isMissingDocs && !['review', 'under_review'].includes(rawStatus))) {
      status = 'doc_pending';
    } else {
      status = 'review';
    }

    const appMongoId = String(application?._id || appIdShort);
    const cleanApiOrigin = String(apiOrigin || '').replace(/\/+$/, '');
    const downloadUrl = visaFilePath
      ? cleanApiOrigin
        ? `${cleanApiOrigin}/api/users/applications/${encodeURIComponent(appMongoId)}/travelers/${tNo}/visa-download?sig=${signVisaDownloadToken(appMongoId, tNo)}`
        : resolvePublicUrl(visaFilePath, apiOrigin)
      : '';
    const travelerRefundAmt = Number(tDoc?.refundAmount || 0);
    return { tNo, name, status, visaFilePath, visaFileName, downloadUrl, refundAmount: travelerRefundAmt };
  });

  const approvedCount = travelers.filter((t) => t.status === 'approved').length;
  const rejectedTravelers = travelers.filter((t) => t.status === 'rejected');
  const submittedCount = travelers.filter((t) => t.status === 'submitted').length;
  const docPendingCount = travelers.filter((t) => t.status === 'doc_pending').length;
  const reviewCount = travelers.filter((t) => t.status === 'review').length;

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
  if (submittedCount > 0) {
    summaryParts.push(
      `${submittedCount} ${submittedCount === 1 ? 'application has' : 'applications have'} been submitted to the embassy.`
    );
  }
  if (docPendingCount > 0) {
    summaryParts.push(
      `${docPendingCount} ${docPendingCount === 1 ? 'traveller needs' : 'travellers need'} to upload documents.`
    );
  }
  if (reviewCount > 0) {
    summaryParts.push(
      `${reviewCount} ${reviewCount === 1 ? 'application is' : 'applications are'} still under review.`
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
        subtitle = t.refundAmount > 0 ? `Refunded ${formatInr(t.refundAmount)}` : 'No visa issued';
        actionHtml =
          `<span style="display:inline-block;font-family:${fontSans};background:#fae7e2;border:1px solid #ecc0b6;color:#a23a2a;font-size:12px;font-weight:600;letter-spacing:0.2px;padding:7px 15px;border-radius:999px;white-space:nowrap;line-height:1.2">&#10005;&nbsp;Rejected</span>`;
      } else if (t.status === 'cancelled') {
        subtitle = t.refundAmount > 0 ? `Refunded ${formatInr(t.refundAmount)}` : 'Application cancelled';
        actionHtml =
          `<span style="display:inline-block;font-family:${fontSans};background:#eceae4;border:1px solid #d1cdc2;color:#575346;font-size:12px;font-weight:600;letter-spacing:0.2px;padding:7px 15px;border-radius:999px;white-space:nowrap;line-height:1.2">Cancelled</span>`;
      } else if (t.status === 'submitted') {
        subtitle = 'Submitted for processing';
        actionHtml =
          `<span style="display:inline-block;font-family:${fontSans};background:#f5f3ff;border:1px solid #ddd6fe;color:#6d28d9;font-size:12px;font-weight:600;letter-spacing:0.2px;padding:7px 14px;border-radius:999px;white-space:nowrap;line-height:1.2">Submitted</span>`;
      } else if (t.status === 'doc_pending') {
        subtitle = 'Documents pending upload';
        actionHtml =
          `<a href="${escapeHtml(detailsUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;font-family:${fontSans};background:#fef3c7;border:1px solid #f0c969;color:#92400e;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:0.2px;padding:8px 15px;border-radius:999px;white-space:nowrap;line-height:1.2">&#8593;&nbsp;Upload Doc</a>`;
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

  const refundSummaryHtml = buildRefundSummaryEmailBlock({ application, travelers, fontSans });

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

${refundSummaryHtml}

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
    .map((t) => {
      const label = t.status === 'doc_pending' ? 'UPLOAD DOC' : t.status.toUpperCase();
      return `- ${t.name}: ${label}${t.downloadUrl ? ` (${t.downloadUrl})` : ''}`;
    })
    .join('\n')}${noteTextBlock}\n\nView details: ${detailsUrl}`;

  return { subject, html, text, travelers };
};

/**
 * Build branded Visa & Voyage olive/cream boarding-pass email specifically for
 * Refund / Cancellation / Rejection updates (always includes Refund Summary block).
 */
const buildRefundStatusEmail = ({
  application,
  clientOrigin,
  apiOrigin,
  logoSrc = '',
  customNote = '',
  uploadSettings = { enableFileUpload: true, enableGDriveUpload: true },
  refundAmount = 0,
  refundAction = 'none',
  scope = 'all',
  targetTravelerNos = [],
}) => {
  const base = buildVisaResultEmail({
    application,
    clientOrigin,
    apiOrigin,
    logoSrc,
    customNote: customNote || application?.refundReason || application?.adminRemark || '',
    uploadSettings,
  });

  const countryName = String(application?.countryName || 'Visa').trim();
  const countryUpper = countryName.toUpperCase();
  const appIdShort = String(application?.applicationId || application?._id || '').trim();
  const applicantFullName =
    application?.user?.name ||
    [application?.firstName, application?.lastName].filter(Boolean).join(' ') ||
    (Array.isArray(application?.travelerNames) && application.travelerNames[0]) ||
    'Applicant';
  const applicantFirstName = String(applicantFullName).trim().split(/\s+/)[0] || 'Applicant';

  const effectiveRefundAmt = Number(refundAmount || application?.refundAmount || 0);
  const paidAmt = Number(application?.totalAmount ?? application?.fee ?? 0);
  const hasMoneyRefund = effectiveRefundAmt > 0;
  const approvedCount = base.travelers.filter((t) => t.status === 'approved').length;
  const rejectedCount = base.travelers.filter((t) => t.status === 'rejected').length;
  const cancelledCount = base.travelers.filter((t) => t.status === 'cancelled').length;
  const submittedCount = base.travelers.filter((t) => t.status === 'submitted').length;
  const docPendingCount = base.travelers.filter((t) => t.status === 'doc_pending').length;
  const reviewCount = base.travelers.filter((t) => t.status === 'review').length;
  const refundedTravelerCount = base.travelers.filter((t) => Number(t.refundAmount || 0) > 0).length;
  const totalCount = base.travelers.length;

  let headerEyebrow = 'REFUND & STATUS UPDATE';
  let stampMain = hasMoneyRefund ? formatInr(effectiveRefundAmt) : refundAction === 'rejected' ? 'REJECTED' : 'CANCELLED';
  let stampSub = hasMoneyRefund ? 'REFUNDED' : 'UPDATE';
  let heroTitle = hasMoneyRefund
    ? `Your refund update, ${applicantFirstName}`
    : `Your visa update, ${applicantFirstName}`;

  if (approvedCount > 0 && hasMoneyRefund) {
    stampMain = `${approvedCount} OF ${totalCount}`;
    stampSub = 'APPROVED';
    heroTitle = `Visa & refund update, ${applicantFirstName}`;
  }

  const summaryBits = [];
  if (hasMoneyRefund) {
    const methodText =
      String(application?.refundMethod || '').toLowerCase() === 'razorpay'
        ? 'via Razorpay'
        : 'via Manual / Bank Transfer';
    if (paidAmt > 0 && effectiveRefundAmt < paidAmt) {
      const travText =
        refundedTravelerCount > 0
          ? ` for ${refundedTravelerCount} of ${totalCount} ${totalCount === 1 ? 'traveler' : 'travelers'}`
          : '';
      summaryBits.push(
        `Out of ${formatInr(paidAmt)} paid, ${formatInr(effectiveRefundAmt)} refunded${travText} ${methodText}.`
      );
    } else {
      summaryBits.push(
        `Full refund of ${formatInr(effectiveRefundAmt)} out of ${formatInr(paidAmt || effectiveRefundAmt)} initiated ${methodText}.`
      );
    }
  }
  const statusCountsText = [];
  if (approvedCount > 0) statusCountsText.push(`${approvedCount} approved`);
  if (rejectedCount > 0) statusCountsText.push(`${rejectedCount} rejected`);
  if (cancelledCount > 0) statusCountsText.push(`${cancelledCount} cancelled`);
  if (submittedCount > 0) statusCountsText.push(`${submittedCount} submitted`);
  if (reviewCount > 0) statusCountsText.push(`${reviewCount} under review`);
  if (docPendingCount > 0) statusCountsText.push(`${docPendingCount} pending documents`);
  if (statusCountsText.length > 0) {
    summaryBits.push(`Traveler status: ${statusCountsText.join(' · ')}.`);
  } else if (refundAction === 'rejected') {
    summaryBits.push('Application marked as Rejected.');
  } else if (refundAction === 'cancelled') {
    summaryBits.push('Application marked as Cancelled.');
  }
  const heroSummary = summaryBits.join(' ') || `There is an update on your ${countryName} visa application.`;

  const html = base.html
    .replace('YOUR VISA RESULT', headerEyebrow)
    .replace(
      /<div style="font-size:19px;font-weight:700;letter-spacing:1px;padding:3px 0">[^<]*<\/div><div style="font-size:11px;letter-spacing:1px">[^<]*<\/div>/,
      `<div style="font-size:19px;font-weight:700;letter-spacing:1px;padding:3px 0">${escapeHtml(stampMain)}</div><div style="font-size:11px;letter-spacing:1px">${escapeHtml(stampSub)}</div>`
    )
    .replace(
      /<div style="font-size:30px;font-weight:700;padding-top:18px;line-height:1.2">[^<]*<\/div>/,
      `<div style="font-size:30px;font-weight:700;padding-top:18px;line-height:1.2">${escapeHtml(heroTitle)}</div>`
    )
    .replace(
      /<div style="font-size:15px;color:#e1ead0;padding-top:8px;line-height:1.5">[^<]*<\/div>/,
      `<div style="font-size:15px;color:#e1ead0;padding-top:8px;line-height:1.5">${escapeHtml(heroSummary)}</div>`
    );

  const subject = hasMoneyRefund
    ? `${countryName} Refund Update (#${appIdShort}) — ${formatInr(effectiveRefundAmt)} Initiated`
    : `${countryName} Application Update (#${appIdShort}) — ${refundAction === 'rejected' ? 'Rejected' : 'Cancelled'}`;

  const refundTextLine = hasMoneyRefund
    ? `\nRefund Summary:\n- Total Paid: ${formatInr(paidAmt)}\n- Refunded Amount: ${formatInr(effectiveRefundAmt)}${
        paidAmt > effectiveRefundAmt ? `\n- Net Paid: ${formatInr(Math.max(0, paidAmt - effectiveRefundAmt))}` : ''
      }\n- Method: ${
        String(application?.refundMethod || '').toLowerCase() === 'razorpay' ? 'Razorpay' : 'Manual / Bank Transfer'
      }${application?.refundId ? `\n- Refund ID: ${application.refundId}` : ''}\n`
    : '';

  const text = `${heroSummary}\n${refundTextLine}\n${base.text}`;

  return { subject, html, text, travelers: base.travelers };
};

/**
 * Build branded Visa & Voyage olive/cream boarding-pass email when a user's
 * checkout payment is cancelled/dismissed or fails at the gateway.
 */
const buildPaymentAttemptFailedEmail = ({
  application,
  clientOrigin,
  logoSrc = '',
  outcome = 'failed', // 'failed' | 'cancelled'
  reason = '',
  orderId = '',
  paymentId = '',
}) => {
  const isCancelled = outcome === 'cancelled';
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

  const explicitCount = Number(application?.travellerCount || 0);
  const travellerDocs = Array.isArray(application?.travellerDocuments) ? application.travellerDocuments : [];
  const travelerNames = Array.isArray(application?.travelerNames) ? application.travelerNames : [];
  const totalCount =
    Number.isFinite(explicitCount) && explicitCount > 0
      ? explicitCount
      : Math.max(1, travellerDocs.length, travelerNames.length);

  const dueAmt = Number(application?.totalAmount ?? application?.fee ?? 0);
  const govtFeeDue = Number(application?.governmentFeeTotal || 0);
  const serviceFeeDue = Number(application?.serviceFeeTotal || 0);
  const gstDue = Number(application?.gstAmount || 0);
  const gstRateVal = Number(application?.gstRate ?? 18);
  const hasFeeBreakdown = govtFeeDue + serviceFeeDue + gstDue > 0;

  const cleanReason = String(reason || application?.lastPaymentAttempt?.reason || '').trim();
  const cleanOrderId = String(orderId || application?.lastPaymentAttempt?.orderId || '').trim();
  const cleanPaymentId = String(paymentId || application?.lastPaymentAttempt?.paymentId || '').trim();
  const attemptDate = formatShortDate(application?.lastPaymentAttempt?.attemptedAt || new Date());

  const cleanClientOrigin = String(clientOrigin || 'https://visavo.in').replace(/\/+$/, '');
  const appMongoId = String(application?._id || appIdShort);
  const retryUrl = `${cleanClientOrigin}/dashboard/application/${encodeURIComponent(appMongoId)}#pay`;
  const detailsUrl = `${cleanClientOrigin}/dashboard/application/${encodeURIComponent(appMongoId)}`;
  const fontSans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

  const headerEyebrow = isCancelled ? 'PAYMENT INCOMPLETE' : 'PAYMENT UNSUCCESSFUL';
  const stampMain = 'PAYMENT';
  const stampSub = isCancelled ? 'CANCELLED' : 'FAILED';
  const heroTitle = isCancelled
    ? `Complete your booking, ${applicantFirstName}`
    : `Payment unsuccessful, ${applicantFirstName}`;
  const heroSummary = isCancelled
    ? `Your ${countryName} visa checkout was closed before payment was completed. Your application details are safely saved — complete payment anytime to submit for processing.`
    : `Your ${countryName} visa payment could not be completed. No booking confirmation has been issued yet. Your application is saved and ready whenever you'd like to retry.`;

  const statusPillBg = isCancelled ? '#fef3c7' : '#fee2e2';
  const statusPillBorder = isCancelled ? '#fcd34d' : '#fca5a5';
  const statusPillText = isCancelled ? '#92400e' : '#991b1b';
  const statusBadgeLabel = isCancelled ? 'CHECKOUT CANCELLED' : 'PAYMENT FAILED';

  const ledgerRow = (label, value, { strong = false, accent = false, mono = false } = {}) => {
    const lblColor = strong || accent ? '#2b2a22' : '#6c6853';
    const valColor = accent ? '#5f7a38' : '#2b2a22';
    const fw = accent ? '800' : strong ? '700' : '500';
    const lblFw = strong || accent ? '700' : '400';
    const valFont = mono ? "ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace" : fontSans;
    const valSize = mono ? '12px' : '13px';
    return `<tr>
      <td style="padding:3px 0;font-family:${fontSans};font-size:13px;font-weight:${lblFw};color:${lblColor};line-height:1.45">${escapeHtml(label)}</td>
      <td align="right" style="padding:3px 0 3px 12px;font-family:${valFont};font-size:${valSize};font-weight:${fw};color:${valColor};line-height:1.45;word-break:break-word">${escapeHtml(value)}</td>
    </tr>`;
  };

  const amountRows = [];
  if (hasFeeBreakdown) {
    if (govtFeeDue > 0) amountRows.push(ledgerRow('Government Fee', formatInr(govtFeeDue)));
    if (serviceFeeDue > 0) amountRows.push(ledgerRow('Service Fee', formatInr(serviceFeeDue)));
    if (gstDue > 0) amountRows.push(ledgerRow(`GST (${gstRateVal}%)`, formatInr(gstDue)));
  }

  const attemptRows = [
    ledgerRow('Attempt Status', isCancelled ? 'Cancelled at Checkout' : 'Payment Failed'),
  ];
  if (attemptDate) attemptRows.push(ledgerRow('Date', attemptDate));
  if (cleanReason) attemptRows.push(ledgerRow('Reason', cleanReason));
  if (cleanOrderId) attemptRows.push(ledgerRow('Order Reference', cleanOrderId, { mono: true }));
  if (cleanPaymentId) attemptRows.push(ledgerRow('Payment Attempt ID', cleanPaymentId, { mono: true }));

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escapeHtml(
    isCancelled ? 'Payment Incomplete' : 'Payment Unsuccessful'
  )}</title></head>
<body style="margin:0;padding:0;background:#34431f;font-family:${fontSans};color:#2b2a22">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;color:#34431f">${escapeHtml(heroSummary)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#34431f"><tr><td align="center" style="padding:36px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr><td align="center" style="padding:0 0 10px">${
    logoSrc
      ? `<span style="display:inline-block;background:#f1e6d0;padding:8px 20px;border-radius:14px"><img src="${escapeHtml(logoSrc)}" alt="Visa &amp; Voyage" style="height:38px;width:auto;display:block;border:0" /></span>`
      : `<span style="font-family:Georgia,serif;font-style:italic;font-size:28px;font-weight:600;color:#f1e6d0">Visa &amp; Voyage</span>`
  }</td></tr>
<tr><td align="center" style="padding:0 0 26px;font-size:12px;letter-spacing:4px;color:#b9c79a">${headerEyebrow}</td></tr>

<tr><td style="background:#f1e6d0;border-radius:24px 24px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="background:#5f7a38;border-radius:24px 24px 0 0;padding:32px 32px 28px;color:#ffffff">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr><td align="center" style="border:3px double #f1e6d0;border-radius:50%;width:132px;height:132px;color:#f1e6d0"><div style="font-size:11px;letter-spacing:2px">${escapeHtml(countryUpper)}</div><div style="font-size:18px;font-weight:700;letter-spacing:1px;padding:3px 0">${stampMain}</div><div style="font-size:11px;letter-spacing:1px">${stampSub}</div></td></tr></table>
<div style="font-size:28px;font-weight:700;padding-top:18px;line-height:1.2">${escapeHtml(heroTitle)}</div>
<div style="font-size:15px;color:#e1ead0;padding-top:8px;line-height:1.5">${escapeHtml(heroSummary)}</div>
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

<tr><td style="background:#f1e6d0;padding:14px 32px 6px">
  <div style="background:#ebdfc6;border:1px solid #d4c49f;border-radius:16px;padding:18px 20px;font-family:${fontSans}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="font-size:11px;letter-spacing:2px;font-weight:700;color:#5f7a38">PAYMENT ATTEMPT SUMMARY</td>
        <td align="right"><span style="display:inline-block;background:${statusPillBg};border:1px solid ${statusPillBorder};color:${statusPillText};font-size:10px;font-weight:700;letter-spacing:0.8px;padding:4px 10px;border-radius:999px">${statusBadgeLabel}</span></td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">
      ${amountRows.join('')}
      ${hasFeeBreakdown ? '<tr><td colspan="2" style="padding-top:6px;border-top:1px solid #d4c49f"></td></tr>' : ''}
      ${ledgerRow(`Amount Due (${totalCount} ${totalCount === 1 ? 'traveler' : 'travelers'})`, formatInr(dueAmt), { accent: true })}
    </table>
    <div style="margin-top:12px;padding-top:10px;border-top:1px solid #d4c49f;font-size:12.5px;font-weight:700;color:#2b2a22">Attempt details</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:4px">
      ${attemptRows.join('')}
    </table>
  </div>
</td></tr>

<tr><td style="background:#f1e6d0;padding:14px 32px 4px">
  <div style="background:#ebdfc6;border-left:4px solid #5f7a38;border-radius:12px;padding:12px 16px;font-size:13px;line-height:1.55;color:#4a4736">
    <strong style="color:#2b2a22">If any amount was debited:</strong> Don't worry — unsuccessful transactions are automatically reversed by Razorpay / your bank within <strong>5–7 business days</strong>.
  </div>
</td></tr>

<tr><td align="center" style="background:#f1e6d0;padding:22px 32px 10px">
  <a href="${escapeHtml(retryUrl)}" style="display:inline-block;background:#5f7a38;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:14px 28px;border-radius:12px;margin:0 4px 8px">${isCancelled ? 'Complete Payment' : 'Retry Payment'} (${escapeHtml(formatInr(dueAmt))})</a>
  <a href="${escapeHtml(detailsUrl)}" style="display:inline-block;border:2px solid #5f7a38;color:#4f6a2c;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:12px;margin:0 4px 8px">View Application</a>
</td></tr>

<tr><td align="center" style="background:#e6dabe;border-radius:0 0 24px 24px;padding:18px 32px;font-size:12px;line-height:1.6;color:#6b6652">Your visa draft is safely saved. Need help? <a href="${escapeHtml(detailsUrl)}" style="color:#4f6a2c;font-weight:600">Open your dashboard</a></td></tr>
<tr><td align="center" style="padding:20px 8px 0;font-size:12px;color:#8fa06a">&copy; ${new Date().getFullYear()} Visa &amp; Voyage. All rights reserved.</td></tr>
</table></td></tr></table></body></html>`;

  const subject = isCancelled
    ? `Complete your ${countryName} Visa Payment (#${appIdShort}) — Checkout Cancelled`
    : `Payment Unsuccessful for ${countryName} Visa (#${appIdShort}) — Retry Payment`;

  const text = `${heroTitle}\n${heroSummary}\n\nAmount Due: ${formatInr(dueAmt)}\nStatus: ${statusBadgeLabel}${
    cleanReason ? `\nReason: ${cleanReason}` : ''
  }${cleanOrderId ? `\nOrder Reference: ${cleanOrderId}` : ''}\n\nRetry or complete payment: ${retryUrl}`;

  return { subject, html, text };
};

module.exports = {
  buildVisaResultEmail,
  buildRefundStatusEmail,
  buildPaymentAttemptFailedEmail,
  signVisaDownloadToken,
  formatProfessionalVisaFilename,
};
