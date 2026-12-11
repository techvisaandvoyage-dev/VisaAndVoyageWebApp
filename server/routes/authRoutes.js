const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { getOtpConfig, checkPhone, sendOtp, verifyOtp } = require('../controllers/authOtpController');

const sendOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many OTP requests. Please try again later.' },
});

const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
});

router.get('/otp-config', getOtpConfig);
router.post('/check-phone', verifyOtpLimiter, checkPhone);
router.post('/send-otp', sendOtpLimiter, sendOtp);
router.post('/verify-otp', verifyOtpLimiter, verifyOtp);

module.exports = router;
