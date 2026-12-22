const express = require('express');
const router = express.Router();
const Testimonial = require('../models/Testimonial');
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const { cacheResponse, invalidateOnSuccess } = require('../middleware/cache');
const { uploadOptimizer, uploadToFirebase } = require('../utils/uploadOptimizer');
const { auditAdminMutations } = require('../utils/adminAuditMiddleware');
const { diffFlatObjects } = require('../utils/auditDiffBuilder');

const invalidateTestimonials = invalidateOnSuccess('testimonials');
router.use(auditAdminMutations('/testimonials'));

// @route   GET /api/testimonials
// @desc    Get all active testimonials
// @access  Public
router.get('/', cacheResponse({ namespace: 'testimonials', ttl: 3600, l1Ttl: 120 }), async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ isActive: true }).sort({ createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching testimonials' });
  }
});

// @route   GET /api/testimonials/all
// @desc    Get all testimonials (including inactive) for admin
// @access  Private/Admin
router.get('/all', protect, requireAdmin, requirePermission('testimonials.manage', 'frontend.branding'), async (req, res) => {
  try {
    const testimonials = await Testimonial.find().sort({ createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching testimonials' });
  }
});

// @route   POST /api/testimonials/upload-image
// @desc    Upload an image for a testimonial
// @access  Private/Admin
router.post('/upload-image', protect, requireAdmin, requirePermission('testimonials.manage'), uploadOptimizer.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    const filename = `testimonial-${Date.now()}.webp`;
    const firebaseUrl = await uploadToFirebase(req.file.buffer, filename, 'image/webp', {
      folder: 'testimonials',
      allowLocalFallback: true
    });
    res.json({ url: firebaseUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error uploading image' });
  }
});

const pickTestimonialFields = (body = {}) => {
  const payload = {};
  if (body.name !== undefined) payload.name = String(body.name || '').trim();
  if (body.country !== undefined) payload.country = String(body.country || '').trim();
  if (body.role !== undefined) payload.role = String(body.role || '').trim();
  if (body.comment !== undefined) payload.comment = String(body.comment || '').trim();
  if (body.image !== undefined) payload.image = String(body.image || '').trim();
  if (body.rating !== undefined) {
    const r = Number(body.rating);
    if (Number.isFinite(r)) payload.rating = Math.min(5, Math.max(1, r));
  }
  if (body.isActive !== undefined) payload.isActive = Boolean(body.isActive);
  return payload;
};

// @route   POST /api/testimonials
// @desc    Create a new testimonial
// @access  Private/Admin
router.post('/', protect, requireAdmin, requirePermission('testimonials.manage'), invalidateTestimonials, async (req, res) => {
  try {
    const newTestimonial = new Testimonial(pickTestimonialFields(req.body));
    const savedTestimonial = await newTestimonial.save();
    res.locals.auditMeta = {
      module: 'branding',
      sectionKey: 'testimonials',
      sectionLabel: 'Body → Testimonials',
      action: 'testimonial.created',
      summary: `Added testimonial by "${savedTestimonial.name || 'Customer'}"`,
      targetType: 'Testimonial',
      targetId: String(savedTestimonial._id),
      severity: 'info',
      requiredPermissions: ['testimonials.manage'],
      invalidateNamespaces: ['testimonials'],
      changes: [{ field: 'Testimonial', from: 'New', to: savedTestimonial.name || 'Added' }],
    };
    res.status(201).json(savedTestimonial);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: 'Error creating testimonial', error: err.message });
  }
});

// @route   PUT /api/testimonials/:id
// @desc    Update a testimonial
// @access  Private/Admin
router.put('/:id', protect, requireAdmin, requirePermission('testimonials.manage'), invalidateTestimonials, async (req, res) => {
  try {
    const beforeTestimonial = await Testimonial.findById(req.params.id).lean();
    const updatedTestimonial = await Testimonial.findByIdAndUpdate(
      req.params.id,
      pickTestimonialFields(req.body),
      { new: true, runValidators: true }
    );
    if (!updatedTestimonial) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }
    res.locals.auditMeta = {
      module: 'branding',
      sectionKey: 'testimonials',
      sectionLabel: 'Body → Testimonials',
      action: 'testimonial.updated',
      summary: `Updated testimonial by "${updatedTestimonial.name || 'Customer'}"`,
      targetType: 'Testimonial',
      targetId: String(updatedTestimonial._id),
      severity: 'info',
      requiredPermissions: ['testimonials.manage'],
      invalidateNamespaces: ['testimonials'],
      changes: diffFlatObjects(beforeTestimonial || {}, updatedTestimonial.toObject(), ['name', 'country', 'rating', 'isActive', 'comment']),
    };
    res.json(updatedTestimonial);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: 'Error updating testimonial', error: err.message });
  }
});

// @route   DELETE /api/testimonials/:id
// @desc    Delete a testimonial
// @access  Private/Admin
router.delete('/:id', protect, requireAdmin, requirePermission('testimonials.manage'), invalidateTestimonials, async (req, res) => {
  try {
    const testimonial = await Testimonial.findByIdAndDelete(req.params.id);
    if (!testimonial) {
      return res.status(404).json({ message: 'Testimonial not found' });
    }
    res.locals.auditMeta = {
      module: 'branding',
      sectionKey: 'testimonials',
      sectionLabel: 'Body → Testimonials',
      action: 'testimonial.deleted',
      summary: `Removed testimonial by "${testimonial.name || 'Customer'}"`,
      targetType: 'Testimonial',
      targetId: String(testimonial._id),
      severity: 'important',
      requiredPermissions: ['testimonials.manage'],
      invalidateNamespaces: ['testimonials'],
      changes: [{ field: 'Testimonial', from: testimonial.name || 'Entry', to: 'Deleted' }],
    };
    res.json({ message: 'Testimonial removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error deleting testimonial' });
  }
});

module.exports = router;
