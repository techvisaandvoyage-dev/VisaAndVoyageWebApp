const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { cacheResponse, invalidateOnSuccess } = require('../middleware/cache');
const {
  sendAdminOtp,
  resendAdminOtp,
  verifyAdminOtp,
  getPublicAllowedAdminEmails,
  getAuthorizedAdminEmails,
  getRolesCatalog,
  sendAddAdminOtp,
  resendAddAdminOtp,
  addAuthorizedAdminEmail,
  updateAuthorizedAdminAccess,
  removeAuthorizedAdminEmail,
  saveCustomAdminPreset,
  deleteCustomAdminPreset,
  getAdminSession,
} = require('../controllers/adminAuthController');

const adminOtpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many admin OTP requests. Please try again later.' },
});

const adminOtpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many admin verification attempts. Please try again later.' },
});

// Public routes for Admin Login with OTP
router.post('/send-otp', adminOtpSendLimiter, sendAdminOtp);
router.post('/resend-otp', adminOtpSendLimiter, resendAdminOtp);
router.post('/verify-otp', adminOtpVerifyLimiter, verifyAdminOtp);
router.get('/allowed-emails', getPublicAllowedAdminEmails);

// Protected routes for Authorized Admin Email & RBAC Management
router.get('/roles-catalog', protect, requireAdmin, requirePermission('admins.manage'), cacheResponse({ namespace: 'adminTeam', ttl: 3600, l1Ttl: 300 }), getRolesCatalog);
router.get('/emails', protect, requireAdmin, requirePermission('admins.manage'), cacheResponse({ namespace: 'adminTeam', ttl: 120, l1Ttl: 15 }), getAuthorizedAdminEmails);
router.post('/emails/send-otp', protect, requireAdmin, requirePermission('admins.manage'), sendAddAdminOtp);
router.post('/emails/resend-otp', protect, requireAdmin, requirePermission('admins.manage'), resendAddAdminOtp);
router.post('/emails', protect, requireAdmin, requirePermission('admins.manage'), invalidateOnSuccess('adminTeam'), addAuthorizedAdminEmail);
router.patch('/emails', protect, requireAdmin, requirePermission('admins.manage'), invalidateOnSuccess('adminTeam'), updateAuthorizedAdminAccess);
router.delete('/emails', protect, requireAdmin, requirePermission('admins.manage'), invalidateOnSuccess('adminTeam'), removeAuthorizedAdminEmail);
router.post('/presets', protect, requireAdmin, requirePermission('admins.manage'), invalidateOnSuccess('adminTeam'), saveCustomAdminPreset);
router.delete('/presets/:key', protect, requireAdmin, requirePermission('admins.manage'), invalidateOnSuccess('adminTeam'), deleteCustomAdminPreset);

// Session check (allowed for any active admin so UI gets live permissions)
router.get('/me', protect, requireAdmin, getAdminSession);

module.exports = router;

