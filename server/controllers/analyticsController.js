const Counter = require('../models/Counter');
const Visitor = require('../models/Visitor');
const AnalyticsEvent = require('../models/AnalyticsEvent');
const Application = require('../models/Application'); // For revenue, etc. if needed
const User = require('../models/User');
const TravelerProfile = require('../models/TravelerProfile');

// --- Client Endpoints ---

exports.initVisitor = async (req, res) => {
  try {
    const { device, browser, os, country } = req.body;
    
    let counter = await Counter.findOne({ name: 'visitorId' });
    if (!counter) {
      counter = new Counter({ name: 'visitorId', value: 0 });
    }
    counter.value += 1;
    await counter.save();

    const vId = `VIS${String(counter.value).padStart(3, '0')}`;
    
    const visitor = new Visitor({
      visitorId: vId,
      device: device || 'Unknown',
      browser: browser || 'Unknown',
      os: os || 'Unknown',
      country: country || 'Unknown',
    });
    
    await visitor.save();
    res.status(200).json({ success: true, visitorId: vId });
  } catch (error) {
    console.error("Error in initVisitor:", error);
    res.status(500).json({ success: false });
  }
};

exports.startSession = async (req, res) => {
  try {
    const { visitorId, sessionId } = req.body;
    if (!visitorId || !sessionId) return res.status(400).json({ success: false });
    
    let visitor = await Visitor.findOne({ visitorId });
    if (!visitor) {
      visitor = new Visitor({ visitorId, sessionCount: 1 });
      await visitor.save();
    } else {
      visitor.lastActiveAt = new Date();
      visitor.sessionCount += 1;
      await visitor.save();
    }
    
    res.status(200).json({ success: true });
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

    const event = new AnalyticsEvent({
      visitorId,
      sessionId,
      eventType,
      page,
      country,
      visaType,
      userId,
      applicationId,
      metadata,
    });
    await event.save();

    // Update Visitor details based on event
    let updateFields = { lastActiveAt: new Date(), currentPage: page || '/' };
    if (userId) updateFields.userId = userId;
    if (country) updateFields.country = country;
    
    const actualDraftDetails = draftDetails || metadata?.draftDetails;
    if (actualDraftDetails) {
      if (actualDraftDetails.travelDate) updateFields.draftTravelDate = new Date(actualDraftDetails.travelDate);
      if (actualDraftDetails.returnDate) updateFields.draftReturnDate = new Date(actualDraftDetails.returnDate);
      if (actualDraftDetails.travellerCount !== undefined) updateFields.draftTravellerCount = Number(actualDraftDetails.travellerCount);
      if (actualDraftDetails.nameEntered !== undefined) updateFields.draftNameEntered = actualDraftDetails.nameEntered;
    }
    
    // Status resolution logic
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
    else if (eventType === 'document_uploaded') newStatus = 'Payment Pending'; // Or similar
    else if (eventType === 'payment_started') newStatus = 'Payment Pending';
    else if (eventType === 'payment_completed') newStatus = 'Payment Completed';
    else if (eventType === 'application_submitted') newStatus = 'Submitted';
    else if (eventType === 'application_approved') newStatus = 'Approved';
    else if (eventType === 'application_rejected') newStatus = 'Rejected';

    let visitor = await Visitor.findOne({ visitorId });
    if (!visitor) {
      visitor = new Visitor({ visitorId, currentPage: page || '/' });
      await visitor.save();
    }
    
    if (visitor) {
      const currentPriority = statusPriority[visitor.status] || 0;
      const newPriority = statusPriority[newStatus] || 0;
      if (newPriority > currentPriority) {
        updateFields.status = newStatus;
      }
      const updatedVisitor = await Visitor.findOneAndUpdate(
        { visitorId },
        { $set: updateFields },
        { new: true }
      );

      // Sync to Google Sheets instantly on important events to keep draft live
      if (updatedVisitor && (['draft_updated', 'country_selected', 'start_application', 'login_completed', 'registration_completed'].includes(eventType))) {
        try {
          const googleSheetsService = require('../services/googleSheetsService');
          // We look up the User in case they are already registered
          let userObj = {};
          if (updatedVisitor.userId) {
             const User = require('../models/User');
             userObj = await User.findById(updatedVisitor.userId) || {};
          }
          await googleSheetsService.upsertRow(
            { visitor: updatedVisitor, user: userObj, application: {}, transaction: {} },
            process.env.SPREADSHEET_ID || '1llCFju33TnXTFwVQB8D5XDAcUQEeINXKyKgyoUCGh5o'
          );
        } catch(e) {
          console.error("Failed to sync draft to Google Sheets:", e);
        }
      }
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error in trackEvent:", error);
    res.status(500).json({ success: false });
  }
};

// --- Admin Endpoints ---

const getPeriodFilter = (period) => {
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

exports.getOverview = async (req, res) => {
  try {
    const { period = '30 Days' } = req.query;
    const dateFilter = { timestamp: getPeriodFilter(period) };
    const visitorDateFilter = { firstVisitAt: getPeriodFilter(period) };

    const totalVisitors = await Visitor.countDocuments(visitorDateFilter);
    const registrations = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'registration_completed' });
    const applicationsStarted = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'start_application' });
    const submitted = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_submitted' });
    const underReview = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_under_review' }); // Or derive from app model
    const approved = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_approved' });
    const rejected = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_rejected' });

    // Assuming we track payments via application model for total revenue or event metadata
    const payments = await Application.find({ 
      createdAt: getPeriodFilter(period),
      paymentStatus: { $in: ['completed', 'paid', 'success'] }
    });
    
    const totalRevenue = payments.reduce((sum, p) => sum + (p.fee || 0), 0);

    // Business Rules Calcs
    const registrationRate = totalVisitors ? ((registrations / totalVisitors) * 100).toFixed(1) : 0;
    const applicationStartRate = totalVisitors ? ((applicationsStarted / totalVisitors) * 100).toFixed(1) : 0;
    
    // Approval Rate = Submitted / Under Review (as per user constraint)
    const approvalRate = underReview ? ((submitted / underReview) * 100).toFixed(1) : (submitted ? 100 : 0); 
    const completionRate = applicationsStarted ? ((submitted / applicationsStarted) * 100).toFixed(1) : 0;

    res.status(200).json({
      success: true,
      data: {
        totalVisitors,
        totalRegistrations: registrations,
        totalApplications: applicationsStarted,
        totalRevenue,
        pendingApplications: submitted,
        approvedApplications: approved,
        rejectedApplications: rejected,
        conversionRate: completionRate, // Treated completion as conversion here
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
    const dateFilter = { timestamp: getPeriodFilter(period) };
    const visitorDateFilter = { firstVisitAt: getPeriodFilter(period) };

    const visitors = await Visitor.countDocuments(visitorDateFilter);
    const registrations = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'registration_completed' });
    const logins = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'login_completed' });
    const countrySelected = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'country_selected' });
    const visaSelected = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'visa_selected' });
    const startApp = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'start_application' });
    const nameEntered = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'name_entered' });
    const travelerDetails = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'traveler_details_completed' });
    const docUpload = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'document_uploaded' });
    const paymentSummary = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'payment_summary_viewed' });
    const paymentStarted = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'payment_started' });
    const paymentCompleted = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'payment_completed' });
    const submitted = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_submitted' });
    const underReview = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_under_review' });
    const approved = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_approved' });
    const rejected = await AnalyticsEvent.countDocuments({ ...dateFilter, eventType: 'application_rejected' });

    const funnel = [
      { label: 'Visitors', count: visitors },
      { label: 'Registration', count: registrations },
      { label: 'Login', count: logins },
      { label: 'Country Selected', count: countrySelected },
      { label: 'Visa Selected', count: visaSelected },
      { label: 'Start Application', count: startApp },
      { label: 'Name Entered', count: nameEntered },
      { label: 'Traveler Details', count: travelerDetails },
      { label: 'Document Upload', count: docUpload },
      { label: 'Payment Summary', count: paymentSummary },
      { label: 'Payment Started', count: paymentStarted },
      { label: 'Payment Completed', count: paymentCompleted },
      { label: 'Submitted', count: submitted },
      { label: 'Under Review', count: underReview },
      { label: 'Approved', count: approved },
      { label: 'Rejected', count: rejected }
    ];

    res.status(200).json({ success: true, funnel });
  } catch (error) {
    console.error("Error in funnel:", error);
    res.status(500).json({ success: false });
  }
};

exports.getVisitors = async (req, res) => {
  try {
    const { period = '30 Days', country, status, page = 1, limit = 50 } = req.query;
    
    let filter = { firstVisitAt: getPeriodFilter(period) };
    if (country) filter.country = country;
    if (status) filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const visitors = await Visitor.find(filter)
      .populate('userId', 'firstName lastName email phone')
      .sort({ lastActiveAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
      
    const total = await Visitor.countDocuments(filter);

    res.status(200).json({ success: true, visitors, total, page: parseInt(page), pages: Math.ceil(total / limit) });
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
    const users = await User.find({})
      .select('accountId name firstName lastName email phone isVerified googleId firebaseUid createdAt updatedAt')
      .sort({ createdAt: -1 })
      .lean();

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
      const fullName =
        String(u.name || '').trim() ||
        [u.firstName, u.lastName].filter(Boolean).join(' ').trim() ||
        'Unnamed User';

      return {
        _id: u._id,
        accountId: u.accountId || null,
        name: fullName,
        email: u.email || '',
        phone: u.phone || '',
        isVerified: Boolean(u.isVerified),
        authProvider: u.googleId || u.firebaseUid ? 'Google / OAuth' : 'Email / OTP',
        applicationsCount: apps.applicationsCount || 0,
        paidCount: apps.paidCount || 0,
        totalSpent: apps.totalSpent || 0,
        travelersCount: Math.max(apps.travelersFromApps || 0, travelerMap.get(uid) || 0),
        createdAt: u.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      totalUsers: enrichedUsers.length,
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
      : { email: rawId.toLowerCase() };

    const user = await User.findOne(userQuery)
      .select('-password -__v')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Registered user not found' });
    }

    const appOrClauses = [{ user: user._id }];
    if (user.email) {
      appOrClauses.push({ email: String(user.email).trim().toLowerCase() });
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
        subtitle: `Registered via ${user.googleId || user.firebaseUid ? 'Google / OAuth' : 'Email / OTP'}`,
        timestamp: user.createdAt,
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

    const fullName =
      String(user.name || '').trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      'Unnamed User';

    res.status(200).json({
      success: true,
      user: {
        ...user,
        name: fullName,
        authProvider: user.googleId || user.firebaseUid ? 'Google / OAuth' : 'Email / OTP',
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
      applications,
      travelerProfiles,
      visitors,
      journey,
    });
  } catch (error) {
    console.error('Error in getRegisteredUserDetails:', error);
    res.status(500).json({ success: false, message: 'Failed to load user details' });
  }
};

