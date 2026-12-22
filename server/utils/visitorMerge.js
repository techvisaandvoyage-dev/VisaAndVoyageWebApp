const Visitor = require('../models/Visitor');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const Application = require('../models/Application');
const Transaction = require('../models/Transaction');
const Counter = require('../models/Counter');
const googleSheetsService = require('../services/googleSheetsService');

const allocateNextVisitorId = async () => {
  const counter = await Counter.findOneAndUpdate(
    { name: 'visitorId' },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  return `VIS${String(counter.value).padStart(3, '0')}`;
};

const VISITOR_STATUS_PRIORITY = {
  Abandoned: 0,
  Active: 1,
  Registered: 2,
  'Application Started': 3,
  'Document Pending': 4,
  'Payment Pending': 5,
  'Payment Completed': 6,
  Submitted: 7,
  'Under Review': 8,
  Rejected: 9,
  Approved: 10,
};

/**
 * Handles cross-device & multi-session visitor identity resolution upon user login/signup.
 * - If the user already has a canonical visitor record, any anonymous guest visitor from a new
 *   browser/device is merged into that canonical visitor ID (keeping all cross-device activity).
 * - If currentVisitorId already belongs to a DIFFERENT registered user (shared computer), we never
 *   overwrite the other user's record; instead we return the logging-in user's canonical ID or
 *   allocate a fresh VISxxx ID.
 */
const mergeVisitorOnLogin = async (currentVisitorId, user) => {
  if (!user || !user._id) return currentVisitorId;

  const userIdStr = String(user._id);
  const spreadsheetId = process.env.SPREADSHEET_ID || '1llCFju33TnXTFwVQB8D5XDAcUQEeINXKyKgyoUCGh5o';

  try {
    let resolvedVisitorId = currentVisitorId || '';
    let mergedFromTempVisitorId = '';

    const [existingVisitor, currentVisitorDoc] = await Promise.all([
      Visitor.findOne({ userId: user._id }).sort({ createdAt: 1 }),
      currentVisitorId ? Visitor.findOne({ visitorId: currentVisitorId }) : Promise.resolve(null),
    ]);

    const belongsToDifferentUser = Boolean(
      currentVisitorDoc?.userId && String(currentVisitorDoc.userId) !== userIdStr
    );

    if (belongsToDifferentUser) {
      // Shared browser/PC protection: never steal another user's visitorId
      if (existingVisitor) {
        resolvedVisitorId = existingVisitor.visitorId;
        existingVisitor.lastActiveAt = new Date();
        await existingVisitor.save();
      } else {
        const freshId = await allocateNextVisitorId();
        await Visitor.create({
          visitorId: freshId,
          userId: user._id,
          status: 'Registered',
          lastActiveAt: new Date(),
        });
        resolvedVisitorId = freshId;
      }
    } else if (existingVisitor && currentVisitorId && existingVisitor.visitorId !== currentVisitorId) {
      // Cross-device login: User logs in from a new browser/device that had a guest visitorId
      resolvedVisitorId = existingVisitor.visitorId;

      if (currentVisitorDoc) {
        if (currentVisitorDoc.country && currentVisitorDoc.country !== 'Unknown') {
          existingVisitor.country = currentVisitorDoc.country;
        }
        if (currentVisitorDoc.draftTravelDate) existingVisitor.draftTravelDate = currentVisitorDoc.draftTravelDate;
        if (currentVisitorDoc.draftReturnDate) existingVisitor.draftReturnDate = currentVisitorDoc.draftReturnDate;
        if (currentVisitorDoc.draftTravellerCount) existingVisitor.draftTravellerCount = currentVisitorDoc.draftTravellerCount;
        if (currentVisitorDoc.draftNameEntered) existingVisitor.draftNameEntered = currentVisitorDoc.draftNameEntered;
        if (currentVisitorDoc.currentPage) existingVisitor.currentPage = currentVisitorDoc.currentPage;
        if (currentVisitorDoc.device && currentVisitorDoc.device !== 'Unknown') existingVisitor.device = currentVisitorDoc.device;
        if (currentVisitorDoc.browser && currentVisitorDoc.browser !== 'Unknown') existingVisitor.browser = currentVisitorDoc.browser;
        if (currentVisitorDoc.os && currentVisitorDoc.os !== 'Unknown') existingVisitor.os = currentVisitorDoc.os;
        existingVisitor.sessionCount = Math.max(1, Number(existingVisitor.sessionCount || 0) + Number(currentVisitorDoc.sessionCount || 1));
        existingVisitor.lastActiveAt = new Date();

        const curP = VISITOR_STATUS_PRIORITY[existingVisitor.status] || 0;
        const guestP = VISITOR_STATUS_PRIORITY[currentVisitorDoc.status] || 0;
        const regP = VISITOR_STATUS_PRIORITY.Registered;
        const targetP = Math.max(curP, guestP, regP);
        const targetStatus = Object.keys(VISITOR_STATUS_PRIORITY).find((k) => VISITOR_STATUS_PRIORITY[k] === targetP);
        if (targetStatus) existingVisitor.status = targetStatus;

        await existingVisitor.save();

        await AnalyticsEvent.updateMany(
          { visitorId: currentVisitorId },
          { $set: { visitorId: resolvedVisitorId, userId: user._id } }
        );

        await Visitor.deleteOne({ visitorId: currentVisitorId });
        mergedFromTempVisitorId = currentVisitorId;
      }
    } else if (currentVisitorId) {
      if (currentVisitorDoc) {
        let changed = false;
        if (!currentVisitorDoc.userId) {
          currentVisitorDoc.userId = user._id;
          changed = true;
        }
        const curP = VISITOR_STATUS_PRIORITY[currentVisitorDoc.status] || 0;
        if (curP < VISITOR_STATUS_PRIORITY.Registered) {
          currentVisitorDoc.status = 'Registered';
          changed = true;
        }
        currentVisitorDoc.lastActiveAt = new Date();
        changed = true;
        if (changed) await currentVisitorDoc.save();
        await AnalyticsEvent.updateMany(
          { visitorId: currentVisitorId, userId: null },
          { $set: { userId: user._id } }
        );
      } else if (!existingVisitor) {
        await Visitor.create({
          visitorId: currentVisitorId,
          userId: user._id,
          status: 'Registered',
          lastActiveAt: new Date(),
        });
      } else {
        resolvedVisitorId = existingVisitor.visitorId;
      }
      if (!resolvedVisitorId) resolvedVisitorId = currentVisitorId;
    } else if (existingVisitor) {
      resolvedVisitorId = existingVisitor.visitorId;
    } else {
      const freshId = await allocateNextVisitorId();
      await Visitor.create({
        visitorId: freshId,
        userId: user._id,
        status: 'Registered',
        lastActiveAt: new Date(),
      });
      resolvedVisitorId = freshId;
    }

    if (resolvedVisitorId && spreadsheetId) {
      const canonicalVisitor = await Visitor.findOne({ visitorId: resolvedVisitorId }).lean();
      if (canonicalVisitor) {
        const latestApp = await Application.findOne({ user: user._id }).sort({ createdAt: -1 }).lean();
        const latestTx = latestApp
          ? await Transaction.findOne({ application: latestApp._id }).sort({ createdAt: -1 }).lean()
          : null;
        const payload = {
          visitor: canonicalVisitor,
          user,
          application: latestApp || {},
          transaction: latestTx || {},
        };
        if (mergedFromTempVisitorId) {
          await googleSheetsService
            .reconcileMergedVisitorInSheet(mergedFromTempVisitorId, resolvedVisitorId, payload, spreadsheetId)
            .catch((e) => console.error('[VisitorMerge] Sheet reconcile error:', e));
        } else {
          await googleSheetsService
            .upsertRow(payload, spreadsheetId)
            .catch((e) => console.error('[VisitorMerge] Sheet upsert error:', e));
        }
      }
    }

    return resolvedVisitorId;
  } catch (error) {
    console.error('Failed to merge visitor:', error);
    return currentVisitorId;
  }
};

module.exports = { mergeVisitorOnLogin, allocateNextVisitorId };
