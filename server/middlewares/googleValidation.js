const crypto = require('crypto');

const verifyGoogleWebhookSecret = (req, res, next) => {
  const expectedSecret = String(process.env.GOOGLE_WEBHOOK_SECRET || '').trim();
  if (!expectedSecret) {
    return res.status(503).json({
      success: false,
      message: 'Google webhook is disabled until GOOGLE_WEBHOOK_SECRET is configured on the server.',
    });
  }

  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerSecret = String(req.headers['x-webhook-secret'] || '').trim();
  const bodySecret = String(req.body?.webhookSecret || '').trim();
  const providedSecret = headerSecret || bearerToken || bodySecret;

  if (!providedSecret) {
    return res.status(401).json({ success: false, message: 'Missing webhook authentication secret' });
  }

  const expectedBuf = Buffer.from(expectedSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return res.status(401).json({ success: false, message: 'Invalid webhook authentication secret' });
  }

  const configuredSpreadsheetId = String(process.env.SPREADSHEET_ID || '').trim();
  const incomingSpreadsheetId = String(req.body?.spreadsheetId || '').trim();
  if (configuredSpreadsheetId && incomingSpreadsheetId && incomingSpreadsheetId !== configuredSpreadsheetId) {
    return res.status(403).json({ success: false, message: 'Spreadsheet ID mismatch' });
  }

  return next();
};

const validateGoogleWebhook = (req, res, next) => {
  const {
    spreadsheetId,
    sheetName,
    rowNumber,
    applicationId,
    editedColumn,
    newValue,
    timestamp
  } = req.body;

  if (!spreadsheetId || !applicationId || !editedColumn || !timestamp || !rowNumber) {
    return res.status(400).json({
      success: false,
      message: 'Missing required webhook payload fields'
    });
  }

  // Validate editedColumn against allowed editable columns
  const allowedColumns = [
    'Admin Remark',
    'Interview Date',
    'Assigned Agent',
    'Priority',
    'Hotel',
    'Insurance',
    'Visa Category',
    'Action',
    'Notes'
  ];

  if (!allowedColumns.includes(editedColumn)) {
    return res.status(400).json({
      success: false,
      message: `Edits to column '${editedColumn}' are not supported or it is read-only.`
    });
  }

  if (editedColumn === 'Action') {
    const validActions = ['APPROVE', 'REJECT', 'HOLD', 'REQUEST_DOCUMENT', 'REQUEST_PAYMENT', ''];
    if (!validActions.includes(newValue)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Action value'
      });
    }
  }

  next();
};

module.exports = {
  verifyGoogleWebhookSecret,
  validateGoogleWebhook
};
