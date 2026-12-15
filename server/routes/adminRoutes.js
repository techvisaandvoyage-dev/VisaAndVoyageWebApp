const express = require('express');
const router = express.Router();
const { invalidateCache } = require('../middleware/cache');

// Automatically invalidate relevant public caches after any successful admin mutation
const ADMIN_MUTATION_CACHE_MAP = [
  { prefix: '/applications', namespaces: ['userApps', 'userTx'] },
  { prefix: '/countries', namespaces: ['countries', 'config'] },
  { prefix: '/visa', namespaces: ['countries', 'visaTypes'] },
  { prefix: '/settings', namespaces: ['config', 'countries'] },
  { prefix: '/auth-settings', namespaces: ['config'] },
  { prefix: '/fees', namespaces: ['config', 'countries'] },
  { prefix: '/service-fee-overrides', namespaces: ['config', 'countries'] },
  { prefix: '/government-fee-overrides', namespaces: ['config', 'countries'] },
  { prefix: '/fee-manager', namespaces: ['config', 'countries'] },
  { prefix: '/footer-social-icons', namespaces: ['footer', 'config'] },
  { prefix: '/footer-sections', namespaces: ['config'] },
  { prefix: '/pages', namespaces: ['pages'] },
  { prefix: '/blog', namespaces: ['blog'] },
  { prefix: '/comments', namespaces: ['blog'] },
];

router.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        const match = ADMIN_MUTATION_CACHE_MAP.find((item) => req.path.startsWith(item.prefix));
        if (match) {
          invalidateCache(...match.namespaces);
        }
      }
    });
  }
  next();
});
const { loginAdmin, changePassword } = require('../controllers/adminController');
const { getAllApplications, getApplicationById, updateApplicationByAdmin, updateApplicationStatus, updateTravelerStatus, uploadApprovedVisaFile, uploadTravelerApprovedVisaFile, sendTravelerVisaResultEmail, downloadApplicationDocument } = require('../controllers/applicationController');
const { getSettings, updateSettings, uploadSeoAssets, getFooterSections, updateFooterSections } = require('../controllers/settingsController');
const {
  getAuthSettings,
  updateSmsSettings,
  updateWhatsappSettings,
  updateEmailSettings,
  updatePrioritySettings,
  updateTestingSettings,
  updateAuthControls,
  updateCountryCodeSettings,
} = require('../controllers/authSettingsController');
const { getAllTransactions } = require('../controllers/paymentController');
const {
  getCountries,
  addCountry,
  updateCountry,
  deleteCountry,
  uploadCountryImage,
  refreshUnsplashCountryImages,
  bulkUpdateCountryVisibility,
  resetCountryPopularity,
  resetAllCountryPopularity,
  updateFeesBulk,
  saveAllFeeConfigs,
  getServiceFeeCountryOverrides,
  upsertServiceFeeCountryOverride,
  removeServiceFeeCountryOverride,
  getGovernmentFeeCountryOverrides,
  upsertGovernmentFeeCountryOverride,
  removeGovernmentFeeCountryOverride,
} = require('../controllers/countryController');
const {
  createStaticPage,
  deleteStaticPage,
  getAdminPageById,
  getAdminPages,
  toggleStaticPageStatus,
  updateStaticPage,
  uploadStaticPageImage,
} = require('../controllers/staticPageController');
const blogAdmin = require('../controllers/blogAdminController');
const { listCategoriesAdmin } = require('../controllers/blogCategoryController');
const {
  getFeeManagerRows,
  convertFeeManagerValues,
  updateFeeManagerRow,
  bulkUpdateFeeManagerRows,
} = require('../controllers/feeManagerController');
const {
  getAdminFooterSocialIcons,
  createFooterSocialIcon,
  updateFooterSocialIcon,
  deleteFooterSocialIcon,
} = require('../controllers/footerSocialIconController');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const {
  createOrUpdateDefault,
  updateCountryOverride,
  getVisa,
  getAllVisasAdmin
} = require('../controllers/visaController');

// Storage for country banner images
const countryImagesDir = path.join(__dirname, '..', 'uploads', 'country-images');
if (!fs.existsSync(countryImagesDir)) fs.mkdirSync(countryImagesDir, { recursive: true });
const pageMediaDir = path.join(__dirname, '..', 'uploads', 'page-media');
if (!fs.existsSync(pageMediaDir)) fs.mkdirSync(pageMediaDir, { recursive: true });
const visaFilesDir = path.join(__dirname, '..', 'uploads', 'visa-files');
if (!fs.existsSync(visaFilesDir)) fs.mkdirSync(visaFilesDir, { recursive: true });

const countryImageStorage = multer.memoryStorage();
const pageMediaStorage = multer.memoryStorage();
const visaFileStorage = multer.memoryStorage();
const countryImageUpload = multer({
  storage: countryImageStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    /^image\//.test(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed'));
  },
});
const pageMediaUpload = multer({
  storage: pageMediaStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    /^image\//.test(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed'));
  },
});
const blogImageUpload = multer({
  storage: pageMediaStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    /^image\//.test(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed'));
  },
});
const visaFileUpload = multer({
  storage: visaFileStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimeTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
    ];
    allowedMimeTypes.includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Only PDF, PNG, JPG, JPEG, and WEBP files are allowed'));
  },
});
const seoAssetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    /^image\//.test(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed'));
  },
});
const { protect, requireAdmin } = require('../middleware/authMiddleware');

router.use('/auth', require('./adminAuthRoutes'));
router.post('/login', loginAdmin);
router.put('/change-password', protect, requireAdmin, changePassword);

router.get('/applications', protect, requireAdmin, getAllApplications);
router.get('/applications/download-document', protect, requireAdmin, downloadApplicationDocument);
router.get('/applications/:id', protect, requireAdmin, getApplicationById);
router.put('/applications/:id', protect, requireAdmin, updateApplicationByAdmin);
router.post('/applications/:id/visa-file', protect, requireAdmin, visaFileUpload.single('visaFile'), uploadApprovedVisaFile);
router.post('/applications/:id/travelers/:travelerNo/visa-file', protect, requireAdmin, visaFileUpload.single('visaFile'), uploadTravelerApprovedVisaFile);
router.post('/applications/:id/send-visa-mail', protect, requireAdmin, sendTravelerVisaResultEmail);
router.put('/applications/:id/status', protect, requireAdmin, updateApplicationStatus);
router.put('/applications/:id/travelers/:travelerNo/status', protect, requireAdmin, updateTravelerStatus);

// Admin Settings routes
router.get('/settings', protect, requireAdmin, getSettings);
router.put('/settings', protect, requireAdmin, updateSettings);
router.post(
  '/settings/seo-assets',
  protect,
  requireAdmin,
  seoAssetUpload.fields([{ name: 'favicon', maxCount: 1 }]),
  uploadSeoAssets
);
router.get('/auth-settings', protect, requireAdmin, getAuthSettings);
router.put('/auth-settings/sms', protect, requireAdmin, updateSmsSettings);
router.put('/auth-settings/whatsapp', protect, requireAdmin, updateWhatsappSettings);
router.put('/auth-settings/email', protect, requireAdmin, updateEmailSettings);
router.put('/auth-settings/priority', protect, requireAdmin, updatePrioritySettings);
router.put('/auth-settings/testing', protect, requireAdmin, updateTestingSettings);
router.put('/auth-settings/auth-controls', protect, requireAdmin, updateAuthControls);
router.put('/auth-settings/country-codes', protect, requireAdmin, updateCountryCodeSettings);

// Admin Transactions route
router.get('/transactions', protect, requireAdmin, getAllTransactions);
router.put('/fees/bulk-update', protect, requireAdmin, updateFeesBulk);
router.put('/fees/save-all', protect, requireAdmin, saveAllFeeConfigs);
router.get('/service-fee-overrides', protect, requireAdmin, getServiceFeeCountryOverrides);
router.put('/service-fee-overrides/:countryId', protect, requireAdmin, upsertServiceFeeCountryOverride);
router.delete('/service-fee-overrides/:countryId', protect, requireAdmin, removeServiceFeeCountryOverride);
router.get('/government-fee-overrides', protect, requireAdmin, getGovernmentFeeCountryOverrides);
router.put('/government-fee-overrides/:countryId', protect, requireAdmin, upsertGovernmentFeeCountryOverride);
router.delete('/government-fee-overrides/:countryId', protect, requireAdmin, removeGovernmentFeeCountryOverride);

router.get('/fee-manager', protect, requireAdmin, getFeeManagerRows);
router.post('/fee-manager/convert', protect, requireAdmin, convertFeeManagerValues);
router.put('/fee-manager/bulk', protect, requireAdmin, bulkUpdateFeeManagerRows);
router.put('/fee-manager/:countryId', protect, requireAdmin, updateFeeManagerRow);

router.get('/footer-social-icons', protect, requireAdmin, getAdminFooterSocialIcons);
router.post('/footer-social-icons', protect, requireAdmin, createFooterSocialIcon);
router.put('/footer-social-icons/:id', protect, requireAdmin, updateFooterSocialIcon);
router.delete('/footer-social-icons/:id', protect, requireAdmin, deleteFooterSocialIcon);
router.get('/footer-sections', protect, requireAdmin, getFooterSections);
router.put('/footer-sections', protect, requireAdmin, updateFooterSections);

// Country management (admin only)
router.get('/countries-list', protect, requireAdmin, getCountries);
router.post('/countries/visibility', protect, requireAdmin, bulkUpdateCountryVisibility);
router.post('/countries/reset-popularity', protect, requireAdmin, resetAllCountryPopularity);
router.post('/countries/:id/reset-popularity', protect, requireAdmin, resetCountryPopularity);
router.post('/countries/upload-image', protect, requireAdmin, countryImageUpload.single('image'), uploadCountryImage);
router.post('/countries/refresh-unsplash-images', protect, requireAdmin, refreshUnsplashCountryImages);
router.post('/countries', protect, requireAdmin, addCountry);
router.put('/countries/:id', protect, requireAdmin, updateCountry);
router.delete('/countries/:id', protect, requireAdmin, deleteCountry);

// Visa Details Management (Architecture v2)
router.get('/visa', protect, requireAdmin, getAllVisasAdmin);
router.post('/visa/default', protect, requireAdmin, createOrUpdateDefault);
router.get('/visa/:countryId', protect, requireAdmin, getVisa);
router.put('/visa/:countryId', protect, requireAdmin, updateCountryOverride);

// Static pages CMS
router.get('/pages', protect, requireAdmin, getAdminPages);
router.get('/pages/:id', protect, requireAdmin, getAdminPageById);
router.post('/pages/upload-image', protect, requireAdmin, pageMediaUpload.single('image'), uploadStaticPageImage);
router.post('/pages', protect, requireAdmin, createStaticPage);
router.put('/pages/:id', protect, requireAdmin, updateStaticPage);
router.patch('/pages/:id/toggle-status', protect, requireAdmin, toggleStaticPageStatus);
router.delete('/pages/:id', protect, requireAdmin, deleteStaticPage);

// Visa blog CMS
router.post('/blog/upload-image', protect, requireAdmin, blogImageUpload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file provided.' });
  }
  try {
    const { uploadBlogImageToFirebase } = require('../utils/uploadOptimizer');
    const path = require('path');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const filename = `blog-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    const firebaseUrl = await uploadBlogImageToFirebase(req.file.buffer, filename, req.file.mimetype);
    res.json({ success: true, url: firebaseUrl });
  } catch (error) {
    console.error('blogUploadImage error:', error);
    res.status(500).json({ success: false, message: error.message || 'Error uploading image' });
  }
});
router.get('/blog-categories', protect, requireAdmin, listCategoriesAdmin);
router.get('/blogs', protect, requireAdmin, blogAdmin.listAdminBlogs);
router.get('/comments', protect, requireAdmin, blogAdmin.listAdminComments);
router.delete('/comments/:id', protect, requireAdmin, blogAdmin.adminDeleteComment);
router.patch('/blog/:id/publish', protect, requireAdmin, blogAdmin.togglePublishBlog);
router.patch('/blog/:id/feature', protect, requireAdmin, blogAdmin.toggleFeatureBlog);
router.patch('/comments/:id/pin', protect, requireAdmin, blogAdmin.togglePinComment);
router.get('/blog-reports', protect, requireAdmin, blogAdmin.listReports);
router.patch('/blog-reports/:id', protect, requireAdmin, blogAdmin.updateReport);

module.exports = router;
