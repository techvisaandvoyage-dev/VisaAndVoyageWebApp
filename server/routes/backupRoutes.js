const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { loadSettingsDocument } = require('../utils/settingsDocument');
const { sendBackupEmail } = require('../services/backupSchedulerService');
const logger = require('../utils/logger');

const OBJECT_ID_HEX_REGEX = /^[0-9a-fA-F]{24}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

const VISAVO_REFERENCE_KEYS = new Set([
  '_id',
  'user',
  'blog',
  'comment',
  'parentComment',
  'mentions',
  'category',
  'attributedAuthor',
  'createdByAdmin',
  'reporter',
  'application',
  'traveler',
  'conversation',
  'sender',
  'country',
  'admin',
  'payment',
  'transaction',
  'visitor',
]);

const isObjectIdKey = (key) =>
  typeof key === 'string' && (VISAVO_REFERENCE_KEYS.has(key) || key.endsWith('Id'));

/**
 * Recursively restores MongoDB ObjectId and Date types lost during JSON serialization.
 */
const sanitizeDocForRestore = (value, currentKey = '') => {
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDocForRestore(item, currentKey));
  }

  if (typeof value === 'string') {
    if (isObjectIdKey(currentKey) && OBJECT_ID_HEX_REGEX.test(value)) {
      return new mongoose.Types.ObjectId(value);
    }
    if (ISO_DATE_REGEX.test(value)) {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return value;
  }

  if (typeof value === 'object') {
    if (value.$oid && OBJECT_ID_HEX_REGEX.test(value.$oid)) {
      return new mongoose.Types.ObjectId(value.$oid);
    }
    if (value.$date) {
      const parsed = new Date(value.$date);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }

    const result = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = sanitizeDocForRestore(v, k);
    }
    return result;
  }

  return value;
};

// All backup endpoints require authenticated admin access with system.backup permission
router.use(protect, requireAdmin, requirePermission('system.backup'));
router.use(require('../utils/adminAuditMiddleware').auditAdminMutations('/backup'));

/**
 * GET /api/admin/backup/status
 * Returns current backup schedule settings, last sent timestamp, and live collection counts.
 */
router.get('/status', async (_req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const freqDays = Number(settings.backupFrequencyDays) > 0 ? Number(settings.backupFrequencyDays) : 15;
    const lastSent = settings.lastBackupSentAt ? new Date(settings.lastBackupSentAt) : null;

    let nextBackupDueAt = null;
    let daysUntilNextBackup = 0;

    if (lastSent && !Number.isNaN(lastSent.getTime())) {
      nextBackupDueAt = new Date(lastSent.getTime() + freqDays * 24 * 60 * 60 * 1000);
      daysUntilNextBackup = Math.max(0, (nextBackupDueAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    }

    let collectionStats = [];
    let totalDocuments = 0;
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      const db = mongoose.connection.db;
      const infos = await db.listCollections().toArray();
      for (const info of infos) {
        if (!info?.name || info.name.startsWith('system.')) continue;
        const count = await db.collection(info.name).countDocuments();
        collectionStats.push({ name: info.name, count });
        totalDocuments += count;
      }
      collectionStats.sort((a, b) => a.name.localeCompare(b.name));
    }

    const effectiveBackupEmail = String(settings.backupEmail || process.env.BACKUP_EMAIL || '').trim();
    const suggestedEmails = Array.from(
      new Set(
        [
          settings.backupEmail,
          process.env.BACKUP_EMAIL,
          settings.smtpEmailUser,
          ...(Array.isArray(settings.authorizedAdminEmails) ? settings.authorizedAdminEmails : []),
        ]
          .map((e) => String(e || '').trim())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      )
    );

    res.json({
      success: true,
      backupEmail: settings.backupEmail || '',
      envBackupEmail: process.env.BACKUP_EMAIL || '',
      effectiveBackupEmail,
      suggestedEmails,
      backupFrequencyDays: freqDays,
      lastBackupSentAt: lastSent,
      nextBackupDueAt,
      daysUntilNextBackup: Number(daysUntilNextBackup.toFixed(1)),
      collectionStats,
      totalDocuments,
    });
  } catch (err) {
    logger.error('[Backup] Status error:', err);
    res.status(500).json({ success: false, message: 'Failed to load backup status' });
  }
});

/**
 * PUT /api/admin/backup/settings
 * Dedicated endpoint to save backupEmail and backupFrequencyDays reliably.
 */
router.put('/settings', async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const rawEmail = req.body?.backupEmail;
    const rawFreq = req.body?.backupFrequencyDays;

    if (rawEmail !== undefined) {
      const cleanEmail = String(rawEmail || '').trim();
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Invalid backup email address.' });
      }
      settings.backupEmail = cleanEmail;
    }

    if (rawFreq !== undefined) {
      const parsedDays = Number(rawFreq);
      if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        return res.status(400).json({ success: false, message: 'Frequency must be between 1 and 365 days.' });
      }
      settings.backupFrequencyDays = Math.floor(parsedDays);
    }

    await settings.save();

    return res.json({
      success: true,
      message: 'Backup schedule settings saved successfully.',
      backupEmail: settings.backupEmail || '',
      envBackupEmail: process.env.BACKUP_EMAIL || '',
      effectiveBackupEmail: String(settings.backupEmail || process.env.BACKUP_EMAIL || '').trim(),
      backupFrequencyDays: Number(settings.backupFrequencyDays) || 15,
      lastBackupSentAt: settings.lastBackupSentAt || null,
    });
  } catch (err) {
    logger.error('[Backup] Save settings error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to save backup settings' });
  }
});

/**
 * POST /api/admin/backup/send-email (and alias /email-single)
 * Immediately generates and emails the full JSON backup, updating lastBackupSentAt.
 */
const handleSendEmailBackup = async (req, res) => {
  try {
    const overrideEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const result = await sendBackupEmail({
      toEmail: overrideEmail || undefined,
      triggeredBy: 'manual',
    });

    if (!result.ok) {
      const status = result.reason === 'NO_RECIPIENT' ? 400 : 500;
      return res.status(status).json({ success: false, message: result.message, reason: result.reason });
    }

    return res.json({
      success: true,
      message: `Backup email sent to ${result.sentTo}`,
      ...result,
    });
  } catch (err) {
    logger.error('[Backup] Manual email error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to send backup email' });
  }
};

router.post('/send-email', handleSendEmailBackup);
router.post('/email-single', handleSendEmailBackup);

/**
 * POST /api/admin/backup/upload-restore
 * Restores all collections from an uploaded backup JSON object ({ backupData }).
 */
router.post('/upload-restore', express.json({ limit: '50mb' }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return res.status(503).json({ success: false, message: 'MongoDB connection is not ready' });
    }

    const backupData = req.body?.backupData;
    if (!backupData || !backupData.collections || typeof backupData.collections !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Invalid backup format. Expected JSON with a "collections" object.',
      });
    }

    const db = mongoose.connection.db;
    const restored = [];

    for (const [collectionName, docs] of Object.entries(backupData.collections)) {
      if (!collectionName || collectionName.startsWith('system.')) continue;
      if (!Array.isArray(docs)) continue;

      const collection = db.collection(collectionName);
      await collection.deleteMany({});

      if (docs.length > 0) {
        const sanitizedDocs = docs.map((doc) => sanitizeDocForRestore(doc));
        await collection.insertMany(sanitizedDocs, { ordered: false });
      }

      restored.push({ name: collectionName, count: docs.length });
    }

    logger.startup(`[Backup] Database restored by admin (${restored.length} collections).`);

    return res.json({
      success: true,
      message: `Restored ${restored.length} collection(s) successfully.`,
      restored,
    });
  } catch (err) {
    logger.error('[Backup] Restore error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to restore database' });
  }
});

module.exports = router;
