const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { cacheResponse } = require('../middleware/cache');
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

router.get('/otp-config', cacheResponse({ namespace: 'config', ttl: 1800, l1Ttl: 60 }), getOtpConfig);
router.post('/check-phone', verifyOtpLimiter, checkPhone);
router.post('/send-otp', sendOtpLimiter, sendOtp);
router.post('/verify-otp', verifyOtpLimiter, verifyOtp);

module.exports = router;
