
const express = require('express');
const router = express.Router();
const { 
  signupUser, 
  verifyOtp, 
  verifyLoginOtp,
  sendLoginOtp,
  firebaseAuthLogin,
  firebaseGoogleLogin,
  checkIdentifierExists,
  checkLoginMethod,
  loginUser,
  getUserProfile,
  updateUserProfile,
  completeUserProfile,
  requestProfilePhoneOtp,
  verifyProfilePhoneOtp,
  requestProfileEmailOtp,
  verifyProfileEmailOtp,
  uploadProfileImage,
  removeProfileImage,
  resetPasswordRequest,
  requestForgotPasswordOtp,
  resetForgotPassword,
  changePassword,
  popupRequestOtp,
  popupVerifyOtp,
  popupCompleteSignup,
  deleteUserAccount,
  deleteAccountSendOtp,
  deleteAccountVerifyOtp,
  deleteAccountGenerateCaptcha,
  deleteAccountVerifyCaptcha
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../utils/uploadConfig');
const { uploadOptimizer, processFiles, saveDocumentsToDisk } = require('../utils/uploadOptimizer');
const {
  submitApplication,
  createCheckoutDraft,
  updateUserApplication,
  appendApplicationDocuments,
  getUserApplicationById,
  getUserApplications,
  downloadTravelerVisaFile,
} = require('../controllers/applicationController');
const { createOrder, verifyPayment, cancelPayment, failPayment, reconcilePayment, getMyTransactions, downloadApplicationReceipt } = require('../controllers/paymentController');

const handleDocumentUploadMiddleware = (req, res, next) => {
  uploadOptimizer.array('documents', 25)(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File size exceeds 300KB limit. Please upload a smaller file.',
      });
    }
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || 'Could not process upload.',
    });
  });
};

const rateLimit = require('express-rate-limit');

const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many OTP requests. Please wait a few minutes and try again.' },
});

const authVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' },
});

// Auth routes
router.post('/signup', otpSendLimiter, signupUser);
router.post('/verify-otp', authVerifyLimiter, verifyOtp);
router.post('/send-login-otp', otpSendLimiter, sendLoginOtp);
router.post('/verify-login-otp', authVerifyLimiter, verifyLoginOtp);
router.post('/firebase-auth', authVerifyLimiter, firebaseAuthLogin);
router.post('/firebase-google', authVerifyLimiter, firebaseGoogleLogin);
router.post('/check-identifier', authVerifyLimiter, checkIdentifierExists);
router.post('/check-login-method', authVerifyLimiter, checkLoginMethod);
router.post('/login', authVerifyLimiter, loginUser);
router.post('/forgot-password/request-otp', otpSendLimiter, requestForgotPasswordOtp);
router.post('/forgot-password/reset', authVerifyLimiter, resetForgotPassword);
router.post('/popup/request-otp', otpSendLimiter, popupRequestOtp);
router.post('/popup/verify-otp', authVerifyLimiter, popupVerifyOtp);
router.post('/popup/complete-signup', authVerifyLimiter, popupCompleteSignup);

// Profile routes
router.get('/profile', protect, getUserProfile);
router.put('/profile/update', protect, updateUserProfile);
router.put('/profile/complete', protect, completeUserProfile);
router.post('/profile/phone/request-otp', protect, otpSendLimiter, requestProfilePhoneOtp);
router.post('/profile/phone/verify-otp', protect, authVerifyLimiter, verifyProfilePhoneOtp);
router.post('/profile/email/request-otp', protect, otpSendLimiter, requestProfileEmailOtp);
router.post('/profile/email/verify-otp', protect, authVerifyLimiter, verifyProfileEmailOtp);
router.post('/profile/upload-image', protect, upload.single('profileImage'), uploadProfileImage);
router.delete('/profile/remove-image', protect, removeProfileImage);
router.post('/profile/reset-request', protect, otpSendLimiter, resetPasswordRequest);
router.put('/change-password', protect, authVerifyLimiter, changePassword);

// Delete Account routes
const deleteAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // limit each IP to 30 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

router.post('/profile/delete/send-otp', protect, deleteAccountLimiter, deleteAccountSendOtp);
router.post('/profile/delete/verify-otp', protect, deleteAccountLimiter, deleteAccountVerifyOtp);
router.get('/profile/delete/security-check', protect, deleteAccountGenerateCaptcha);
router.post('/profile/delete/verify-security-check', protect, deleteAccountVerifyCaptcha);
router.delete('/profile', protect, deleteAccountLimiter, deleteUserAccount);

// Application routes
router.post('/application', protect, uploadOptimizer.array('documents', 5), processFiles, submitApplication);
router.post('/application/checkout-draft', protect, createCheckoutDraft);
router.put('/applications/:id', protect, updateUserApplication);
router.post(
  '/applications/:id/documents',
  protect,
  handleDocumentUploadMiddleware,
  saveDocumentsToDisk,
  appendApplicationDocuments
);
router.get('/applications/:id/travelers/:travelerNo/visa-download', downloadTravelerVisaFile);
router.get('/applications/:id/receipt', protect, downloadApplicationReceipt);
router.get('/applications/:id', protect, getUserApplicationById);
router.get('/applications', protect, getUserApplications);

// Payment Routes
router.post('/payments/create-order', protect, createOrder);
router.post('/payments/verify', protect, verifyPayment);
router.post('/payments/reconcile', protect, reconcilePayment);
router.post('/payments/cancel', protect, cancelPayment);
router.post('/payments/fail', protect, failPayment);
router.get('/payments/my-transactions', protect, getMyTransactions);

module.exports = router;
