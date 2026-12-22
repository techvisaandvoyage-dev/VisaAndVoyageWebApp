const express = require('express');
const router = express.Router();
const googleWebhookController = require('../controllers/googleWebhookController');
const { verifyGoogleWebhookSecret, validateGoogleWebhook } = require('../middlewares/googleValidation');

router.post('/webhook', verifyGoogleWebhookSecret, validateGoogleWebhook, googleWebhookController.handleWebhook);

module.exports = router;
