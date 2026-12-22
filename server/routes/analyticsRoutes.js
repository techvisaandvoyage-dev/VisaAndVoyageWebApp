const express = require('express');
const router = express.Router();
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { cacheResponse, invalidateOnSuccess } = require('../middleware/cache');
const {
  initVisitor,
  startSession,
  trackEvent,
  getOverview,
  getFunnel,
  getVisitors,
  getVisitorDetails,
  getUnifiedApplications,
  getRegisteredUsers,
  getRegisteredUserDetails
} = require('../controllers/analyticsController');

// --- Public / Client Endpoints ---
router.post('/visitor', invalidateOnSuccess('adminAnalytics'), initVisitor);
router.post('/session', invalidateOnSuccess('adminAnalytics'), startSession);
router.post('/event', trackEvent);

// --- Protected Admin Endpoints ---
const analyticsCache = cacheResponse({ namespace: 'adminAnalytics', ttl: 45, l1Ttl: 10 });
const adminUsersCache = cacheResponse({ namespace: 'adminUsers', ttl: 45, l1Ttl: 10 });

router.get('/admin/overview', protect, requireAdmin, requirePermission('analytics.view'), analyticsCache, getOverview);
router.get('/admin/funnel', protect, requireAdmin, requirePermission('analytics.view'), analyticsCache, getFunnel);
router.get('/admin/visitors', protect, requireAdmin, requirePermission('visitors.view', 'analytics.view'), analyticsCache, getVisitors);
router.get('/admin/visitors/:visitorId', protect, requireAdmin, requirePermission('visitors.view', 'analytics.view', 'users.view'), analyticsCache, getVisitorDetails);
router.get('/admin/applications-unified', protect, requireAdmin, requirePermission('analytics.view', 'applications.view'), analyticsCache, getUnifiedApplications);
router.get('/admin/registered-users', protect, requireAdmin, requirePermission('users.view', 'analytics.view'), adminUsersCache, getRegisteredUsers);
router.get('/admin/registered-users/:userId', protect, requireAdmin, requirePermission('users.view', 'applications.view'), adminUsersCache, getRegisteredUserDetails);

module.exports = router;
