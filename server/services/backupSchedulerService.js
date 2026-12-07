const mongoose = require('mongoose');
const zlib = require('zlib');
const logger = require('../utils/logger');
const sendEmail = require('../utils/sendEmail');
const { loadSettingsDocument } = require('../utils/settingsDocument');

const ONE_HOUR_MS = 60 * 60 * 1000;
const INITIAL_CHECK_DELAY_MS = 10 * 1000;
const GZIP_THRESHOLD_BYTES = 20 * 1024 * 1024; // 20 MB raw JSON -> gzip to stay under Resend's 40 MB Base64 limit

let schedulerInitialized = false;
let isBackupRunning = false;

/**
 * Exports every non-system MongoDB collection into a single portable JSON structure.
 */
const generateBackupPayload = async () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    throw new Error('MongoDB connection is not ready');
  }

  const db = mongoose.connection.db;
  const collectionInfos = await db.listCollections().toArray();
  const collections = {};
  const collectionStats = [];
  let totalDocuments = 0;

  for (const info of collectionInfos) {
    const name = info?.name;
    if (!name || name.startsWith('system.')) continue;

    const docs = await db.collection(name).find({}).toArray();
    collections[name] = docs;
    collectionStats.push({ name, count: docs.length });
    totalDocuments += docs.length;
  }

  collectionStats.sort((a, b) => a.name.localeCompare(b.name));

  const payload = {
    version: '1.0',
    source: 'visavo.in',
    database: db.databaseName,
    timestamp: new Date().toISOString(),
    collections,
  };

  return { payload, collectionStats, totalDocuments };
};

/**
 * Builds the backup HTML summary table for the email body.
 */
const buildBackupEmailHtml = ({ database, timestamp, collectionStats, totalDocuments, triggeredBy, compressed }) => {
  const rows = collectionStats
    .map(
      (c) =>
        `<tr>
          <td style="padding:6px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-size:13px;color:#0f172a;">${c.name}</td>
          <td style="padding:6px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:13px;color:#334155;">${c.count.toLocaleString()}</td>
        </tr>`
    )
    .join('');

  return `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
        <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;">Visavo Database Backup</h2>
        <p style="margin:0 0 16px;color:#475569;font-size:14px;">
          Automated ${triggeredBy === 'manual' ? '(Manual Trigger)' : '(Scheduled)'} MongoDB backup for <strong>visavo.in</strong>.
        </p>
        <div style="background:#f1f5f9;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#334155;">
          <div><strong>Database:</strong> ${database}</div>
          <div><strong>Timestamp (UTC):</strong> ${timestamp}</div>
          <div><strong>Collections:</strong> ${collectionStats.length}</div>
          <div><strong>Total Documents:</strong> ${totalDocuments.toLocaleString()}</div>
          <div><strong>Format:</strong> ${compressed ? 'Gzipped JSON (.json.gz)' : 'JSON (.json)'}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <thead>
            <tr style="background:#f8fafc;">
              <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #cbd5e1;font-size:12px;color:#475569;text-transform:uppercase;">Collection</th>
              <th style="padding:8px 12px;text-align:right;border-bottom:2px solid #cbd5e1;font-size:12px;color:#475569;text-transform:uppercase;">Documents</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <p style="margin:0;font-size:12px;color:#64748b;">
          To restore, open <strong>Admin → Settings → Database Backup</strong> and upload the attached JSON file.
        </p>
      </div>
    </div>
  `;
};

/**
 * Generates a full JSON backup and sends it via email (Resend / SMTP via sendEmail).
 * Updates Settings.lastBackupSentAt on success.
 */
const sendBackupEmail = async ({ toEmail, triggeredBy = 'scheduler' } = {}) => {
  const settings = await loadSettingsDocument();
  const recipient = String(toEmail || settings?.backupEmail || process.env.BACKUP_EMAIL || '').trim();

  if (!recipient) {
    return {
      ok: false,
      reason: 'NO_RECIPIENT',
      message: 'No backup recipient email configured in Settings or BACKUP_EMAIL env.',
    };
  }

  const { payload, collectionStats, totalDocuments } = await generateBackupPayload();
  const jsonString = JSON.stringify(payload, null, 2);
  const rawBuffer = Buffer.from(jsonString, 'utf8');
  const dateTag = new Date().toISOString().slice(0, 10);

  let attachmentBuffer = rawBuffer;
  let filename = `visavo-backup-${dateTag}.json`;
  let compressed = false;

  if (rawBuffer.byteLength > GZIP_THRESHOLD_BYTES) {
    attachmentBuffer = zlib.gzipSync(rawBuffer);
    filename = `visavo-backup-${dateTag}.json.gz`;
    compressed = true;
  }

  const subject = `[Visavo Backup] Database Snapshot — ${dateTag} (${totalDocuments.toLocaleString()} docs)`;
  const textMessage = `Visavo.in database backup (${payload.database}) generated at ${payload.timestamp}. Collections: ${collectionStats.length}, Total documents: ${totalDocuments}.`;
  const html = buildBackupEmailHtml({
    database: payload.database,
    timestamp: payload.timestamp,
    collectionStats,
    totalDocuments,
    triggeredBy,
    compressed,
  });

  const sent = await sendEmail({
    email: recipient,
    subject,
    message: textMessage,
    html,
    fromName: 'Visavo Backup',
    attachments: [
      {
        filename,
        content: attachmentBuffer,
      },
    ],
  });

  if (!sent) {
    return {
      ok: false,
      reason: 'EMAIL_SEND_FAILED',
      message: 'Failed to send backup email. Check RESEND_API_KEY or SMTP settings.',
    };
  }

  const sentAt = new Date();
  settings.lastBackupSentAt = sentAt;
  if (!String(settings.backupEmail || '').trim() && recipient) {
    settings.backupEmail = recipient;
  }
  await settings.save();

  logger.startup(`[Backup] Email backup sent to ${recipient} (${filename}, ${rawBuffer.byteLength} bytes raw).`);

  return {
    ok: true,
    sentTo: recipient,
    filename,
    compressed,
    sizeBytes: attachmentBuffer.byteLength,
    rawSizeBytes: rawBuffer.byteLength,
    totalDocuments,
    collectionsCount: collectionStats.length,
    lastBackupSentAt: sentAt,
  };
};

/**
 * Checks whether backupFrequencyDays (default 15) have elapsed since lastBackupSentAt
 * and triggers an automated backup email if due.
 */
const checkAndRunScheduledBackup = async () => {
  if (isBackupRunning) return { skipped: true, reason: 'ALREADY_RUNNING' };
  if (mongoose.connection.readyState !== 1) return { skipped: true, reason: 'DB_NOT_READY' };

  isBackupRunning = true;
  try {
    const settings = await loadSettingsDocument();
    const recipient = String(settings?.backupEmail || process.env.BACKUP_EMAIL || '').trim();
    if (!recipient) {
      return { skipped: true, reason: 'NO_RECIPIENT' };
    }

    const freqDays = Number(settings?.backupFrequencyDays) > 0 ? Number(settings.backupFrequencyDays) : 15;
    const lastSent = settings?.lastBackupSentAt ? new Date(settings.lastBackupSentAt) : null;

    if (lastSent && !Number.isNaN(lastSent.getTime())) {
      const daysPassed = (Date.now() - lastSent.getTime()) / (1000 * 60 * 60 * 24);
      if (daysPassed < freqDays) {
        return { skipped: true, reason: 'NOT_DUE', daysPassed, freqDays };
      }
    }

    return await sendBackupEmail({ toEmail: recipient, triggeredBy: 'scheduler' });
  } catch (err) {
    logger.error('[Backup] Scheduled backup check failed:', err);
    return { ok: false, error: err.message };
  } finally {
    isBackupRunning = false;
  }
};

/**
 * Initializes the 15-day backup email polling scheduler.
 * Runs an initial check 10 seconds after startup and re-checks every 1 hour.
 */
const initBackupScheduler = () => {
  if (schedulerInitialized) return;
  schedulerInitialized = true;

  setTimeout(() => {
    checkAndRunScheduledBackup().catch((err) => {
      logger.error('[Backup] Initial backup check error:', err);
    });
  }, INITIAL_CHECK_DELAY_MS);

  setInterval(() => {
    checkAndRunScheduledBackup().catch((err) => {
      logger.error('[Backup] Periodic backup check error:', err);
    });
  }, ONE_HOUR_MS);

  logger.startup('15-day automated database backup scheduler initialized (hourly check).');
};

module.exports = {
  generateBackupPayload,
  sendBackupEmail,
  checkAndRunScheduledBackup,
  initBackupScheduler,
};
