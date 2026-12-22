const express = require('express');
const router = express.Router();
const googleSheetsController = require('../controllers/googleSheetsController');
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');

router.post('/export', protect, requireAdmin, requirePermission('applications.view', 'applications.manage'), googleSheetsController.exportToGoogleSheet);
router.get('/preview', protect, requireAdmin, requirePermission('applications.view', 'applications.manage'), googleSheetsController.previewGoogleSheet);
router.post('/sync', protect, requireAdmin, requirePermission('applications.view', 'applications.manage'), googleSheetsController.syncGoogleSheet);

module.exports = router;
