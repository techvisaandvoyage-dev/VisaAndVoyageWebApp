const express = require('express');
const router = express.Router();
const { protect, requireAdmin } = require('../middleware/authMiddleware');
const { cacheResponse, invalidateOnSuccess } = require('../middleware/cache');
const {
  getAllVisaTypes,
  getActiveVisaTypes,
  createVisaType,
  updateVisaType,
  deleteVisaType,
} = require('../controllers/visaTypeController');

// Public/User route
router.get('/active', cacheResponse({ namespace: 'visaTypes', ttl: 3600, l1Ttl: 120 }), getActiveVisaTypes);

// Admin routes
const invalidateVisaCache = invalidateOnSuccess('visaTypes', 'countries');
router.get('/', protect, requireAdmin, getAllVisaTypes);
router.post('/', protect, requireAdmin, invalidateVisaCache, createVisaType);
router.patch('/:id', protect, requireAdmin, invalidateVisaCache, updateVisaType);
router.delete('/:id', protect, requireAdmin, invalidateVisaCache, deleteVisaType);

module.exports = router;
