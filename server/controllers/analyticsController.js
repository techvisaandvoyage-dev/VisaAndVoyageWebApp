const Counter = require('../models/Counter');
const Visitor = require('../models/Visitor');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const Application = require('../models/Application');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Country = require('../models/Country');
const TravelerProfile = require('../models/TravelerProfile');
const { mergeVisitorOnLogin, allocateNextVisitorId } = require('../utils/visitorMerge');
const { resolveEffectiveApplicationStatus } = require('../utils/applicationStatus');

const resolveCountryName = async (rawCountry, pagePath) => {
  const clean = String(rawCountry || '').trim();
  if (clean && clean.toLowerCase() !== 'unknown') return clean;
  const match = String(pagePath || '').match(/^\/(?:destination|apply)\/([^/?#]+)/i);
  if (!match?.[1]) return '';
  const slug = decodeURIComponent(match[1]).trim().toLowerCase();
  if (!slug) return '';
  try {
    const doc = await Country.findOne({ slug }).select('name').lean();
    if (doc?.name) return String(doc.name).trim();
  } catch {
    // ignore lookup error and fallback to formatted slug
  }
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

// --- Client Endpoints ---

exports.initVisitor = async (req, res) => {
  try {
    const { device, browser, os, country, currentPage } = req.body;
    const [vId, resolvedCountry] = await Promise.all([
      allocateNextVisitorId(),
      resolveCountryName(country, currentPage),
    ]);

    const visitor = new Visitor({
      visitorId: vId,
      device: device || 'Unknown',
      browser: browser || 'Unknown',
      os: os || 'Unknown',
      country: resolvedCountry || 'Unknown',
      currentPage: currentPage || '/',
    });

    await visitor.save();
    res.status(200).json({ success: true, visitorId: vId });

    setImmediate(async () => {
      try {
        const googleSheetsService = require('../services/googleSheetsService');
        const spreadsheetId = process.env.SPREADSHEET_ID || '1llCFju33TnXTFwVQB8D5XDAcUQEeINXKyKgyoUCGh5o';
        if (spreadsheetId) {
          await googleSheetsService.upsertRow(
            { visitor: visitor.toObject(), user: {}, application: {}, transaction: {} },
            spreadsheetId
          );
        }
      } catch (sheetErr) {
        console.warn('[GoogleSheets] initVisitor sync skipped:', sheetErr?.message || sheetErr);
      }
    });
  } catch (error) {
    console.error("Error in initVisitor:", error);
    res.status(500).json({ success: false });
  }
};

exports.startSession = async (req, res) => {
  try {
    const { visitorId, sessionId, userId, touchOnly } = req.body;
    if (!visitorId || !sessionId) return res.status(400).json({ success: false });

    // Anonymous session: validate visitorId exists in DB (avoid resurrecting deleted/stale IDs)
    if (!userId) {
      const existingAnon = await Visitor.findOne({ visitorId }).select('_id visitorId userId').lean();
      if (!existingAnon) {
        const freshId = await allocateNextVisitorId();
        const freshVisitor = await Visitor.create({
          visitorId: freshId,
          sessionCount: 1,
          lastActiveAt: new Date(),
        });
        res.status(200).json({ success: true, visitorId: freshId });
        setImmediate(async () => {
          try {
            const googleSheetsService = require('../services/googleSheetsService');
            const spreadsheetId = process.env.SPREADSHEET_ID || '1llCFju33TnXTFwVQB8D5XDAcUQEeINXKyKgyoUCGh5o';
            if (spreadsheetId) {
              await googleSheetsService.upsertRow(
                { visitor: freshVisitor.toObject(), user: {}, application: {}, transaction: {} },
                spreadsheetId
              );
            }
          } catch (sheetErr) {
            console.warn('[GoogleSheets] startSession sync skipped:', sheetErr?.message || sheetErr);
          }
        });
        return;
      }

      res.status(200).json({ success: true, visitorId });
      setImmediate(async () => {
        try {
          const update = { $set: { lastActiveAt: new Date() } };
          if (!touchOnly) {
            update.$inc = { sessionCount: 1 };
          }
          await Visitor.updateOne({ visitorId }, update);
        } catch (err) {
          console.error("Background startSession error:", err);
        }
      });
      return;
    }

    const [existingVisitor, userDoc] = await Promise.all([
      Visitor.findOne({ visitorId }),
      User.findById(userId).lean(),
    ]);

    let resolvedVisitorId = visitorId;
    if (userDoc && (!existingVisitor || String(existingVisitor.userId || '') !== String(userId))) {
      resolvedVisitorId = await mergeVisitorOnLogin(visitorId, userDoc);
    } else if (existingVisitor) {
      existingVisitor.lastActiveAt = new Date();
      if (!touchOnly) existingVisitor.sessionCount = Number(existingVisitor.sessionCount || 0) + 1;
      await existingVisitor.save();
    } else {
      await Visitor.create({
        visitorId,
        sessionCount: 1,
        userId,
      });
    }

    res.status(200).json({ success: true, visitorId: resolvedVisitorId });
  } catch (error) {
    console.error("Error in startSession:", error);
    res.status(500).json({ success: false });
  }
};

exports.trackEvent = async (req, res) => {
  try {
    const { visitorId, sessionId, eventType, page, country, visaType, userId, applicationId, metadata, draftDetails } = req.body;
    
    if (!visitorId || !sessionId || !eventType) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    let effectiveVisitorId = visitorId;
    let visitor = await Visitor.findOne({ visitorId });

    if (userId) {
      const alreadyLinkedToThisUser = visitor && String(visitor.userId || '') === String(userId);
      if (!alreadyLinkedToThisUser) {
        const userDoc = await User.findById(userId).lean();
        if (userDoc) {
          effectiveVisitorId = await mergeVisitorOnLogin(visitorId, userDoc);
          visitor = await Visitor.findOne({ visitorId: effectiveVisitorId });
        }
      }
    }

    // Respond after cross-device identity resolution so client localStorage updates immediately
    res.status(200).json({ success: true, visitorId: effectiveVisitorId });

    setImmediate(async () => {
      try {

        const resolvedCountry = await resolveCountryName(country, page);

        const event = new AnalyticsEvent({
          visitorId: effectiveVisitorId,
          sessionId,
          eventType,
          page,
          country: resolvedCountry || country,
          visaType,
          userId: userId || visitor?.userId || null,
          applicationId,
          metadata,
        });
        await event.save();

        // Update Visitor details based on event
        let updateFields = { lastActiveAt: new Date(), currentPage: page || '/' };
        if (userId) updateFields.userId = userId;
        if (resolvedCountry) updateFields.country = resolvedCountry;
        
        const actualDraftDetails = draftDetails || metadata?.draftDetails;
        if (actualDraftDetails) {
          if (actualDraftDetails.travelDate) updateFields.draftTravelDate = new Date(actualDraftDetails.travelDate);
          if (actualDraftDetails.returnDate) updateFields.draftReturnDate = new Date(actualDraftDetails.returnDate);
          if (actualDraftDetails.travellerCount !== undefined) updateFields.draftTravellerCount = Number(actualDraftDetails.travellerCount);
          if (actualDraftDetails.nameEntered !== undefined) updateFields.draftNameEntered = actualDraftDetails.nameEntered;
        }
        
        const statusPriority = {
          'Abandoned': 0,
          'Active': 1,
          'Registered': 2,
          'Application Started': 3,
          'Document Pending': 4,
          'Payment Pending': 5,
          'Payment Completed': 6,
          'Submitted': 7,
          'Under Review': 8,
          'Rejected': 9,
          'Approved': 10
        };

        let newStatus = 'Active';
        if (eventType === 'registration_completed') newStatus = 'Registered';
        else if (eventType === 'start_application') newStatus = 'Application Started';
        else if (eventType === 'document_uploaded') newStatus = 'Payment Pending';
        else if (eventType === 'payment_started') newStatus = 'Payment Pending';
        else if (eventType === 'payment_completed') newStatus = 'Payment Completed';
        else if (eventType === 'application_submitted') newStatus = 'Submitted';
        else if (eventType === 'application_approved') newStatus = 'Approved';
        else if (eventType === 'application_rejected') newStatus = 'Rejected';

        if (!visitor) {
          visitor = new Visitor({
            visitorId: effectiveVisitorId,
            currentPage: page || '/',
            ...(userId ? { userId } : {}),
          });
          await visitor.save();
        }
        
        if (visitor) {
          const currentPriority = statusPriority[visitor.status] || 0;
          const newPriority = statusPriority[newStatus] || 0;
          if (newPriority > currentPriority) {
            updateFields.status = newStatus;
          }
          const updatedVisitor = await Visitor.findOneAndUpdate(
            { visitorId: effectiveVisitorId },
            { $set: updateFields },
            { returnDocument: 'after' }
          );

          if (
            updatedVisitor &&
            (Boolean(resolvedCountry) || ['draft_updated', 'country_selected', 'start_application', 'login_completed', 'registration_completed', 'payment_started', 'payment_completed'].includes(eventType))
          ) {
            const { invalidateCache } = require('../middleware/cache');
            invalidateCache('adminAnalytics').catch(() => {});
          }

          // Sync every meaningful visitor action (including browsing / page changes) to Google Sheets in background
          if (
            updatedVisitor &&
            ['page_view', 'draft_updated', 'country_selected', 'start_application', 'login_completed', 'registration_completed', 'payment_started', 'payment_completed'].includes(eventType)
          ) {
            try {
              const googleSheetsService = require('../services/googleSheetsService');
              let userObj = {};
              let appObj = {};
              let txObj = {};
              if (updatedVisitor.userId) {
                userObj = await User.findById(updatedVisitor.userId).lean() || {};
                appObj = await Application.findOne({ user: updatedVisitor.userId }).sort({ createdAt: -1 }).lean() || {};
                if (appObj?._id) {
                  txObj = await Transaction.findOne({ application: appObj._id }).sort({ createdAt: -1 }).lean() || {};
                }
              }
              await googleSheetsService.upsertRow(
                { visitor: updatedVisitor, user: userObj, application: appObj, transaction: txObj },
                process.env.SPREADSHEET_ID || '1llCFju33TnXTFwVQB8D5XDAcUQEeINXKyKgyoUCGh5o'
              );
            } catch (e) {
              console.error("Failed to sync visitor activity to Google Sheets:", e);
            }
          }
        }
      } catch (err) {
        console.error("Background trackEvent error:", err);
      }
    });
  } catch (error) {
    console.error("Error in trackEvent:", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false });
    }
  }
};

// --- Admin Endpoints ---

const getPeriodFilter = (period) => {
  if (period === 'All Time') return null;
  const now = new Date();
  let gte = new Date();
  switch(period) {
    case 'Today': gte.setHours(0,0,0,0); break;
    case '7 Days': gte.setDate(now.getDate() - 7); break;
    case '30 Days': gte.setDate(now.getDate() - 30); break;
    case '3 Months': gte.setMonth(now.getMonth() - 3); break;
    case '6 Months': gte.setMonth(now.getMonth() - 6); break;
    case '1 Year': gte.setFullYear(now.getFullYear() - 1); break;
    default: gte.setDate(now.getDate() - 30); // Default to 30 Days
  }
  return { $gte: gte };
};

const getApplicationAndUserPeriodStats = async (periodFilter) => {
  const createdFilter = periodFilter ? { createdAt: periodFilter } : {};
  const [realRegistrations, totalUsersAllTime, periodApps] = await Promise.all([
    User.countDocuments(createdFilter),
    User.countDocuments({}),
    Application.find(createdFilter).lean(),
  ]);

  let totalRevenue = 0;
  let paidCount = 0;
  let docsUploadedCount = 0;
  let submittedCount = 0;
  let pendingOrSubmittedCount = 0;
  let underReviewCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;

  for (const app of periodApps) {
    const payStatus = String(app.paymentStatus || '').toLowerCase();
    const isPaid = ['completed', 'paid', 'success'].includes(payStatus);
    if (isPaid) {
      paidCount += 1;
      totalRevenue += Number(app.fee || 0);
    }

    const docs = Array.isArray(app.travellerDocuments) ? app.travellerDocuments : [];
    const hasTravelerDocs = docs.some(
      (t) => t?.documents && Object.values(t.documents).some(Boolean)
    );
    const hasLegacyDocs =
      app.documents && typeof app.documents === 'object' && Object.values(app.documents).some(Boolean);
    if (hasTravelerDocs || hasLegacyDocs) {
      docsUploadedCount += 1;
    }

    const st = String(app.status || '').toLowerCase();
    const travelerStatuses = docs.map((t) => String(t?.status || '').toLowerCase());
    const anyApproved = st === 'approved' || travelerStatuses.includes('approved');
    const allRejected =
      st === 'rejected' ||
      (travelerStatuses.length > 0 && travelerStatuses.every((s) => s === 'rejected'));
    const anyReview =
      ['review', 'under_review'].includes(st) ||
      travelerStatuses.some((s) => ['review', 'under_review'].includes(s));

    if (anyApproved) {
      approvedCount += 1;
    } else if (allRejected) {
      rejectedCount += 1;
    } else {
      pendingOrSubmittedCount += 1;
    }

    if (isPaid || ['submitted', 'review', 'under_review', 'approved'].includes(st) || anyApproved) {
      submittedCount += 1;
    }

    if (anyReview || anyApproved || isPaid || st === 'submitted') {
      underReviewCount += 1;
    }
  }

  const periodStart = periodFilter?.$gte || null;

  const activeUserIdsInApps = new Set(
    periodApps
      .map((a) => (a?.user ? String(a.user) : null))
      .filter(Boolean)
  );

  let returningUsersInPeriod = 0;
  if (periodStart) {
    const activeRegisteredVisitors = await Visitor.find({
      lastActiveAt: periodFilter,
      userId: { $ne: null },
    })
      .select('userId')
      .lean();
    const combinedUserIds = new Set(activeUserIdsInApps);
    for (const v of activeRegisteredVisitors) {
      if (v?.userId) combinedUserIds.add(String(v.userId));
    }
    if (combinedUserIds.size > 0) {
      returningUsersInPeriod = await User.countDocuments({
        _id: { $in: Array.from(combinedUserIds) },
        createdAt: { $lt: periodStart },
      });
    }
  } else {
    // All Time: returning means existing users with repeat sessions or multiple apps
    returningUsersInPeriod = activeUserIdsInApps.size;
  }

  return {
    realRegistrations,
    totalUsersAllTime,
    returningUsersInPeriod,
    activeApplicantUsersCount: activeUserIdsInApps.size,
    totalAppsCreated: periodApps.length,
    totalRevenue,
    paidCount,
    docsUploadedCount,
    submittedCount,
    pendingOrSubmittedCount,
    underReviewCount,
    approvedCount,
    rejectedCount,
  };
};

exports.getOverview = async (req, res) => {
  try {
    const { period = '30 Days' } = req.query;
    const periodFilter = getPeriodFilter(period);
    const dateFilter = periodFilter ? { timestamp: periodFilter } : {};
    const firstVisitFilter = periodFilter ? { firstVisitAt: periodFilter } : {};
    const activeVisitFilter = periodFilter ? { lastActiveAt: periodFilter } : {};

    const [
      newVisitors,
      activeVisitors,
      guestVisitors,
      regEvents,
      startedEvents,
      submittedEvents,
      underReviewEvents,
      approvedEvents,
      rejectedEvents,
      dbStats,
    ] = await Promise.all([
      Visitor.countDocuments(firstVisitFilter),
      Visitor.countDocuments(activeVisitFilter),
      Visitor.countDocuments({ ...activeVisitFilter, userId: null }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'registration_completed' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'start_application' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_submitted' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_under_review' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_approved' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_rejected' }),
      getApplicationAndUserPeriodStats(periodFilter),
    ]);

    const totalVisitors = Math.max(activeVisitors, newVisitors);
    const registrations = Math.max(regEvents, dbStats.realRegistrations);
    const returningRegisteredUsers = dbStats.returningUsersInPeriod;
    const totalAppsCreated = dbStats.totalAppsCreated;
    const applicationsStarted = Math.max(startedEvents, totalAppsCreated);
    const pendingOrSubmitted = Math.max(submittedEvents, dbStats.pendingOrSubmittedCount);
    const submitted = Math.max(submittedEvents, dbStats.submittedCount);
    const underReview = Math.max(underReviewEvents, dbStats.underReviewCount);
    const approved = Math.max(approvedEvents, dbStats.approvedCount);
    const rejected = Math.max(rejectedEvents, dbStats.rejectedCount);
    const totalRevenue = dbStats.totalRevenue;

    // Business Rules Calcs
    const registrationRate = totalVisitors
      ? Math.min(100, (registrations / totalVisitors) * 100).toFixed(1)
      : 0;
    const applicationStartRate = totalVisitors
      ? ((totalAppsCreated / totalVisitors) * 100).toFixed(1)
      : 0;
    const approvalRate = totalAppsCreated
      ? Math.min(100, (approved / totalAppsCreated) * 100).toFixed(1)
      : 0;
    const completionRate = totalAppsCreated
      ? Math.min(100, (dbStats.paidCount / totalAppsCreated) * 100).toFixed(1)
      : 0;

    res.status(200).json({
      success: true,
      data: {
        totalVisitors,
        newVisitors,
        guestVisitors,
        returningRegisteredUsers,
        totalRegistrations: registrations,
        totalUsersAllTime: dbStats.totalUsersAllTime,
        activeApplicantUsersCount: dbStats.activeApplicantUsersCount,
        totalApplications: applicationsStarted,
        totalApplicationsCreated: totalAppsCreated,
        paidApplicationsCount: dbStats.paidCount,
        docsUploadedCount: dbStats.docsUploadedCount,
        underReviewApplications: underReview,
        totalRevenue,
        pendingApplications: pendingOrSubmitted,
        approvedApplications: approved,
        rejectedApplications: rejected,
        conversionRate: completionRate,
        registrationRate,
        applicationStartRate,
        approvalRate,
      }
    });
  } catch (error) {
    console.error("Error in overview:", error);
    res.status(500).json({ success: false });
  }
};

exports.getFunnel = async (req, res) => {
  try {
    const { period = '30 Days' } = req.query;
    const periodFilter = getPeriodFilter(period);
    const dateFilter = periodFilter ? { timestamp: periodFilter } : {};
    const activeVisitFilter = periodFilter ? { lastActiveAt: periodFilter } : {};

    const [
      activeVisitors,
      exploredVisitors,
      logins,
      regEvents,
      countrySelected,
      visaSelected,
      startAppEvents,
      nameEntered,
      travelerDetails,
      docUploadEvents,
      paymentSummary,
      paymentStarted,
      paymentCompletedEvents,
      submittedEvents,
      underReviewEvents,
      approvedEvents,
      rejectedEvents,
      dbStats,
    ] = await Promise.all([
      Visitor.countDocuments(activeVisitFilter),
      Visitor.countDocuments({
        ...activeVisitFilter,
        country: { $exists: true, $nin: ['', 'Unknown', 'Home', null] },
      }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'login_completed' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'registration_completed' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'country_selected' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'visa_selected' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'start_application' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'name_entered' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'traveler_details_completed' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'document_uploaded' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'payment_summary_viewed' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'payment_started' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'payment_completed' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_submitted' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_under_review' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_approved' }),
      AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_rejected' }),
      getApplicationAndUserPeriodStats(periodFilter),
    ]);

    const newSignups = Math.max(regEvents, dbStats.realRegistrations);

    const acquisitionFunnel = [
      {
        label: 'Active Visitors',
        sub: 'Unique visitors seen on site in this period',
        count: activeVisitors,
      },
      {
        label: 'Explored Destination',
        sub: 'Viewed a country or visa requirement',
        count: Math.min(activeVisitors, Math.max(exploredVisitors, countrySelected > 0 ? Math.min(activeVisitors, countrySelected) : 0)),
      },
      {
        label: 'New Signups (Visitor → User)',
        sub: 'Visitors who created a brand-new account in this period',
        count: newSignups,
      },
      {
        label: 'Returning Registered Members',
        sub: 'Users registered earlier who returned or applied again',
        count: dbStats.returningUsersInPeriod,
      },
    ];

    const orderFunnel = [
      {
        label: 'Applications Created',
        sub: 'Actual applications saved to database',
        count: dbStats.totalAppsCreated,
      },
      {
        label: 'Documents Uploaded',
        sub: 'Applications with passport or supporting files',
        count: dbStats.docsUploadedCount,
      },
      {
        label: 'Payment Completed',
        sub: 'Confirmed Razorpay / paid orders',
        count: dbStats.paidCount,
      },
      {
        label: 'In Review / Submitted',
        sub: 'Currently queued or under verification',
        count: dbStats.underReviewCount,
      },
      {
        label: 'Visa Approved',
        sub: 'Final visas approved & ready',
        count: dbStats.approvedCount,
      },
    ];

    const funnel = [
      { label: 'Visitors', count: activeVisitors },
      { label: 'Registration', count: newSignups },
      { label: 'Login', count: logins },
      { label: 'Country Selected', count: countrySelected },
      { label: 'Visa Selected', count: visaSelected },
      { label: 'Start Application', count: Math.max(startAppEvents, dbStats.totalAppsCreated) },
      { label: 'Name Entered', count: Math.max(nameEntered, dbStats.totalAppsCreated) },
      { label: 'Traveler Details', count: Math.max(travelerDetails, dbStats.totalAppsCreated) },
      { label: 'Document Upload', count: Math.max(docUploadEvents, dbStats.docsUploadedCount) },
      { label: 'Payment Summary', count: Math.max(paymentSummary, dbStats.paidCount) },
      { label: 'Payment Started', count: Math.max(paymentStarted, dbStats.paidCount) },
      { label: 'Payment Completed', count: Math.max(paymentCompletedEvents, dbStats.paidCount) },
      { label: 'Submitted', count: Math.max(submittedEvents, dbStats.submittedCount) },
      { label: 'Under Review', count: Math.max(underReviewEvents, dbStats.underReviewCount) },
      { label: 'Approved', count: Math.max(approvedEvents, dbStats.approvedCount) },
      { label: 'Rejected', count: Math.max(rejectedEvents, dbStats.rejectedCount) }
    ];

    res.status(200).json({
      success: true,
      funnel,
      acquisitionFunnel,
      orderFunnel,
      rejectedCount: dbStats.rejectedCount,
    });
  } catch (error) {
    console.error("Error in funnel:", error);
    res.status(500).json({ success: false });
  }
};

exports.getVisitors = async (req, res) => {
  try {
    const { period = '30 Days', country, status, visitorType, page = 1, limit = 50 } = req.query;
    const periodFilter = getPeriodFilter(period);
    const periodStart = periodFilter?.$gte || null;

    let filter = periodFilter ? { lastActiveAt: periodFilter } : {};
    if (country) filter.country = country;
    if (status) filter.status = status;
    if (visitorType === 'guest') {
      filter.userId = null;
    } else if (
      visitorType === 'registered' ||
      visitorType === 'new_signup' ||
      visitorType === 'returning_user'
    ) {
      filter.userId = { $ne: null };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const rawVisitors = await Visitor.find(filter)
      .populate('userId', 'name firstName lastName email phone createdAt accountId')
      .sort({ lastActiveAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const visitors = rawVisitors
      .map((v) => {
        const u = v.userId && typeof v.userId === 'object' ? v.userId : null;
        let resolvedType = 'guest';
        if (u) {
          const joinedAt = u.createdAt ? new Date(u.createdAt) : null;
          resolvedType =
            periodStart && joinedAt && joinedAt >= periodStart ? 'new_signup' : 'returning_user';
        }
        const displayName = u
          ? String(u.name || '').trim() ||
            [u.firstName, u.lastName].filter(Boolean).join(' ').trim() ||
            u.email ||
            'Registered User'
          : 'Guest Visitor';

        return {
          ...v,
          visitorType: resolvedType,
          displayName,
          userEmail: u?.email || '',
          accountId: u?.accountId || null,
        };
      })
      .filter((v) => {
        if (visitorType === 'new_signup') return v.visitorType === 'new_signup';
        if (visitorType === 'returning_user') return v.visitorType === 'returning_user';
        return true;
      });

    const total = await Visitor.countDocuments(filter);

    res.status(200).json({
      success: true,
      visitors,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    console.error("Error in getVisitors:", error);
    res.status(500).json({ success: false });
  }
};

exports.getVisitorDetails = async (req, res) => {
  try {
    const { visitorId } = req.params;
    const visitor = await Visitor.findOne({ visitorId }).populate('userId');
    if (!visitor) return res.status(404).json({ success: false, message: 'Visitor not found' });

    const events = await AnalyticsEvent.find({ visitorId }).sort({ timestamp: 1 });

    res.status(200).json({ success: true, visitor, events });
  } catch (error) {
    console.error("Error in getVisitorDetails:", error);
    res.status(500).json({ success: false });
  }
};

exports.getUnifiedApplications = async (req, res) => {
  try {
    const { page = 1, limit = 50, search = '', status = '' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // We want to combine visitors and applications.
    // The easiest way for admin table is to fetch all visitors and applications,
    // and merge them. For large datasets, this might be slow, but it's the requested architectural approach.
    
    // 1. Fetch Applications (populate user)
    let appQuery = {};
    if (status) appQuery.status = status;
    if (search) {
      appQuery.$or = [
        { applicationId: { $regex: search, $options: 'i' } },
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Fetch base applications matching query
    const applications = await Application.find(appQuery)
      .populate('user')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();
      
    const totalApps = await Application.countDocuments(appQuery);

    // Fetch corresponding visitors and transactions
    const unifiedData = await Promise.all(applications.map(async (app) => {
      let visitor = {};
      if (app.user) {
        visitor = await Visitor.findOne({ userId: app.user._id }).sort({ lastActiveAt: -1 }).lean() || {};
      }
      const Transaction = require('../models/Transaction');
      const transaction = await Transaction.findOne({ application: app._id }).sort({ createdAt: -1 }).lean() || {};
      
      return {
        visitor,
        application: app,
        user: app.user || {},
        transaction
      };
    }));

    // If no search/status provided, also append visitors without applications
    if (!search && !status && page == 1) {
      const allVisitorIdsWithApps = (await Application.find().select('user').lean())
        .map(a => a.user && a.user.toString()).filter(Boolean);
        
      const visitorsWithoutApps = await Visitor.find({ 
          userId: { $nin: allVisitorIdsWithApps } 
        })
        .populate('userId')
        .sort({ lastActiveAt: -1 })
        .limit(20) // Just show top 20 recent
        .lean();
        
      for (const v of visitorsWithoutApps) {
        unifiedData.push({
          visitor: v,
          application: {},
          user: v.userId || {},
          transaction: {}
        });
      }
    }

    res.status(200).json({ 
      success: true, 
      data: unifiedData,
      total: totalApps,
      page: parseInt(page),
      pages: Math.ceil(totalApps / limit) || 1
    });
  } catch (error) {
    console.error("Error in getUnifiedApplications:", error);
    res.status(500).json({ success: false });
  }
};

exports.getRegisteredUsers = async (req, res) => {
  try {
    let users = await User.find({})
      .select('accountId name firstName lastName email phone profileImage isVerified googleId firebaseUid authProvider isDeleted deletedAt deletedEmail deletedPhone deletedAuthProvider createdAt updatedAt')
      .sort({ createdAt: -1 })
      .lean();
    if (users.some((u) => !u.accountId)) {
      const updatedCount = await User.backfillMissingAccountIds().catch(() => 0);
      if (updatedCount > 0) {
        users = await User.find({})
          .select('accountId name firstName lastName email phone profileImage isVerified googleId firebaseUid authProvider isDeleted deletedAt deletedEmail deletedPhone deletedAuthProvider createdAt updatedAt')
          .sort({ createdAt: -1 })
          .lean();
      }
    }

    const [appStats, travelerStats] = await Promise.all([
      Application.aggregate([
        { $match: { user: { $ne: null } } },
        {
          $group: {
            _id: '$user',
            applicationsCount: { $sum: 1 },
            travelersFromApps: { $sum: { $ifNull: ['$travellerCount', 1] } },
            paidCount: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $in: ['$paymentStatus', ['completed', 'paid', 'success']] },
                      { $eq: ['$isPaid', true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            totalSpent: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $in: ['$paymentStatus', ['completed', 'paid', 'success']] },
                      { $eq: ['$isPaid', true] },
                    ],
                  },
                  { $ifNull: ['$fee', 0] },
                  0,
                ],
              },
            },
          },
        },
      ]),
      TravelerProfile.aggregate([
        { $match: { userId: { $ne: null } } },
        { $group: { _id: '$userId', travelersCount: { $sum: 1 } } },
      ]),
    ]);

    const appMap = new Map(appStats.map((item) => [String(item._id), item]));
    const travelerMap = new Map(travelerStats.map((item) => [String(item._id), item.travelersCount]));

    const enrichedUsers = users.map((u) => {
      const uid = String(u._id);
      const apps = appMap.get(uid) || {};
      const email = u.email || u.deletedEmail || '';
      const phone = u.phone || u.deletedPhone || '';
      const isDeleted = Boolean(u.isDeleted);
      const fullName =
        String(u.name || '').trim() ||
        [u.firstName, u.lastName].filter(Boolean).join(' ').trim() ||
        (isDeleted ? (email || phone || 'Deleted User') : 'Unnamed User');

      return {
        _id: u._id,
        accountId: u.accountId || null,
        name: fullName,
        email,
        phone,
        profileImage: u.profileImage || '',
        isVerified: Boolean(u.isVerified),
        isDeleted,
        deletedAt: u.deletedAt || null,
        authProvider: u.deletedAuthProvider || (u.googleId || u.firebaseUid ? 'Google / OAuth' : 'Email / OTP'),
        applicationsCount: apps.applicationsCount || 0,
        paidCount: apps.paidCount || 0,
        totalSpent: apps.totalSpent || 0,
        travelersCount: Math.max(apps.travelersFromApps || 0, travelerMap.get(uid) || 0),
        createdAt: u.createdAt,
      };
    });

    const deletedUsersCount = enrichedUsers.filter((u) => u.isDeleted).length;

    res.status(200).json({
      success: true,
      totalUsers: enrichedUsers.length,
      activeUsersCount: enrichedUsers.length - deletedUsersCount,
      deletedUsersCount,
      users: enrichedUsers,
    });
  } catch (error) {
    console.error('Error in getRegisteredUsers:', error);
    res.status(500).json({ success: false, message: 'Failed to load registered users' });
  }
};

const EVENT_LABELS = {
  visit_started: 'Visited Website',
  registration_completed: 'Completed Registration',
  login_completed: 'Signed In',
  country_selected: 'Selected Destination Country',
  visa_selected: 'Selected Visa Type',
  start_application: 'Started Visa Application',
  name_entered: 'Entered Applicant Name',
  traveler_details_completed: 'Completed Traveler Details',
  document_uploaded: 'Uploaded Documents',
  payment_summary_viewed: 'Viewed Payment Summary',
  payment_started: 'Initiated Payment',
  payment_completed: 'Completed Payment',
  application_submitted: 'Submitted Application',
  application_under_review: 'Application Under Review',
  application_approved: 'Visa Approved',
  application_rejected: 'Visa Rejected',
  draft_updated: 'Updated Application Draft',
};

exports.getRegisteredUserDetails = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const rawId = String(req.params.userId || '').trim();
    if (!rawId) {
      return res.status(400).json({ success: false, message: 'User ID is required' });
    }

    const userQuery = mongoose.Types.ObjectId.isValid(rawId)
      ? { _id: rawId }
      : Number.isFinite(Number(rawId))
      ? { accountId: Number(rawId) }
      : { $or: [{ email: rawId.toLowerCase() }, { deletedEmail: rawId.toLowerCase() }] };

    const user = await User.findOne(userQuery)
      .sort({ isDeleted: 1, createdAt: -1 })
      .select('-password -__v')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Registered user not found' });
    }

    const appOrClauses = [{ user: user._id }];
    const activeEmail = String(user.email || '').trim().toLowerCase();
    if (activeEmail && !user.isDeleted) {
      appOrClauses.push({
        email: activeEmail,
        $or: [{ user: null }, { user: { $exists: false } }],
      });
    }

    const [applications, travelerProfiles, visitors] = await Promise.all([
      Application.find({ $or: appOrClauses }).sort({ createdAt: -1 }).lean(),
      TravelerProfile.find({ userId: user._id }).sort({ updatedAt: -1 }).lean(),
      Visitor.find({ userId: user._id }).sort({ lastActiveAt: -1 }).lean(),
    ]);

    const visitorIds = visitors.map((v) => v.visitorId).filter(Boolean);
    const eventOrClauses = [{ userId: user._id }];
    if (visitorIds.length > 0) {
      eventOrClauses.push({ visitorId: { $in: visitorIds } });
    }

    const events = await AnalyticsEvent.find({ $or: eventOrClauses })
      .sort({ timestamp: -1 })
      .limit(200)
      .lean();

    // Build chronological unified journey timeline
    const journey = [];

    if (user.createdAt) {
      journey.push({
        id: `user-reg-${user._id}`,
        kind: 'milestone',
        category: 'account',
        title: 'Account Created',
        subtitle: `Registered via ${user.deletedAuthProvider || (user.googleId || user.firebaseUid ? 'Google / OAuth' : 'Email / OTP')}`,
        timestamp: user.createdAt,
      });
    }

    if (user.isDeleted && user.deletedAt) {
      journey.push({
        id: `user-deleted-${user._id}`,
        kind: 'milestone',
        category: 'account',
        title: 'Account Deleted by User',
        subtitle: 'User deleted their account. Profile & application history retained for audit.',
        timestamp: user.deletedAt,
      });
    }

    for (const v of visitors) {
      if (v.firstVisitAt) {
        journey.push({
          id: `visitor-first-${v.visitorId}`,
          kind: 'session',
          category: 'visit',
          title: `Website Visit (${v.visitorId})`,
          subtitle: `${v.device || 'Unknown'} · ${v.browser || 'Unknown'} · ${v.os || 'Unknown'}${
            v.country && v.country !== 'Unknown' ? ` · Browsed ${v.country}` : ''
          }`,
          timestamp: v.firstVisitAt,
        });
      }
    }

    for (const ev of events) {
      const label = EVENT_LABELS[ev.eventType] || String(ev.eventType || 'Activity').replace(/_/g, ' ');
      const metaParts = [];
      if (ev.country) metaParts.push(ev.country);
      if (ev.visaType) metaParts.push(ev.visaType);
      if (ev.applicationId) metaParts.push(`App #${ev.applicationId}`);
      if (ev.page) metaParts.push(ev.page);

      journey.push({
        id: `ev-${ev._id}`,
        kind: ev.eventType === 'draft_updated' ? 'activity' : 'event',
        category: ev.eventType?.includes('payment')
          ? 'payment'
          : ev.eventType?.includes('application') || ev.eventType?.includes('document')
          ? 'application'
          : 'visit',
        title: label,
        subtitle: metaParts.join(' · ') || 'Portal activity',
        timestamp: ev.timestamp || ev.createdAt,
      });
    }

    for (const app of applications) {
      const appNo = app.applicationId || app._id;
      const isPaid =
        app.isPaid === true ||
        ['completed', 'paid', 'success'].includes(String(app.paymentStatus || '').toLowerCase());

      if (app.createdAt) {
        journey.push({
          id: `app-created-${app._id}`,
          kind: 'milestone',
          category: 'application',
          title: `Application Created (#${appNo})`,
          subtitle: `${app.countryName || 'Visa'} · ${app.visaType || 'Visa'} · ${app.travellerCount || 1} traveler(s)`,
          timestamp: app.createdAt,
        });
      }

      if (isPaid) {
        journey.push({
          id: `app-paid-${app._id}`,
          kind: 'milestone',
          category: 'payment',
          title: `Payment Completed (#${appNo})`,
          subtitle: `₹${Number(app.fee || 0).toLocaleString('en-IN')} via ${app.paymentMethod || 'Razorpay'}${
            app.transactionId && app.transactionId !== 'pending' ? ` · ${app.transactionId}` : ''
          }`,
          timestamp: app.updatedAt || app.createdAt,
        });
      }

      if (Array.isArray(app.auditLog)) {
        app.auditLog.forEach((log, idx) => {
          if (!log?.timestamp && !log?.action) return;
          journey.push({
            id: `app-audit-${app._id}-${idx}`,
            kind: 'milestone',
            category: log.action === 'VISA_RESULT_EMAIL_SENT' ? 'email' : 'admin',
            title:
              log.action === 'VISA_RESULT_EMAIL_SENT'
                ? `Visa Result Email Sent (#${appNo})`
                : `${String(log.action || 'Update').replace(/_/g, ' ')} (#${appNo})`,
            subtitle: [log.fieldName, log.newStatus ? `Status: ${log.newStatus}` : '', log.adminName ? `By ${log.adminName}` : '']
              .filter(Boolean)
              .join(' · '),
            timestamp: log.timestamp || app.updatedAt || app.createdAt,
          });
        });
      }
    }

    journey.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

    const totalSpent = applications.reduce((sum, app) => {
      const isPaid =
        app.isPaid === true ||
        ['completed', 'paid', 'success'].includes(String(app.paymentStatus || '').toLowerCase());
      return isPaid ? sum + Number(app.fee || 0) : sum;
    }, 0);

    const totalTravelersFromApps = applications.reduce(
      (sum, app) => sum + Math.max(1, Number(app.travellerCount || 1)),
      0
    );

    const resolvedEmail = user.email || user.deletedEmail || '';
    const resolvedPhone = user.phone || user.deletedPhone || '';
    const fullName =
      String(user.name || '').trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      (user.isDeleted ? (resolvedEmail || resolvedPhone || 'Deleted User') : 'Unnamed User');

    res.status(200).json({
      success: true,
      user: {
        ...user,
        name: fullName,
        email: resolvedEmail,
        phone: resolvedPhone,
        isDeleted: Boolean(user.isDeleted),
        deletedAt: user.deletedAt || null,
        authProvider: user.deletedAuthProvider || (user.googleId || user.firebaseUid ? 'Google / OAuth' : 'Email / OTP'),
      },
      stats: {
        applicationsCount: applications.length,
        paidApplicationsCount: applications.filter(
          (a) => a.isPaid === true || ['completed', 'paid', 'success'].includes(String(a.paymentStatus || '').toLowerCase())
        ).length,
        totalTravelers: Math.max(totalTravelersFromApps, travelerProfiles.length),
        totalSpent,
        sessionsCount: visitors.reduce((s, v) => s + (Number(v.sessionCount) || 1), 0),
        eventsCount: events.length,
      },
      applications: applications.map((a) => ({
        ...a,
        status: resolveEffectiveApplicationStatus(a),
      })),
      travelerProfiles,
      visitors,
      journey,
    });
  } catch (error) {
    console.error('Error in getRegisteredUserDetails:', error);
    res.status(500).json({ success: false, message: 'Failed to load user details' });
  }
};

