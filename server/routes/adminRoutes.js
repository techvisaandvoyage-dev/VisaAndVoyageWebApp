const express = require('express');
const router = express.Router();
const { cacheResponse, invalidateCache } = require('../middleware/cache');
const { auditAdminMutations } = require('../utils/adminAuditMiddleware');

// Automatically invalidate relevant public + admin caches after any successful admin mutation
const ADMIN_MUTATION_CACHE_MAP = [
  { prefix: '/applications', namespaces: ['userApps', 'userTx', 'userNotifFeed', 'adminApps', 'adminTx', 'adminAnalytics', 'adminUsers'] },
  { prefix: '/countries', namespaces: ['countries', 'config', 'adminCountries', 'adminFees'] },
  { prefix: '/visa', namespaces: ['countries', 'visaTypes', 'adminCountries', 'adminFees'] },
  { prefix: '/settings', namespaces: ['config', 'countries', 'adminSettings', 'adminFees'] },
  { prefix: '/auth-settings', namespaces: ['config', 'adminSettings'] },
  { prefix: '/fees', namespaces: ['config', 'countries', 'adminFees', 'adminCountries'] },
  { prefix: '/service-fee-overrides', namespaces: ['config', 'countries', 'adminFees', 'adminCountries'] },
  { prefix: '/government-fee-overrides', namespaces: ['config', 'countries', 'adminFees', 'adminCountries'] },
  { prefix: '/fee-manager', namespaces: ['config', 'countries', 'adminFees', 'adminCountries'] },
  { prefix: '/footer-social-icons', namespaces: ['footer', 'config', 'adminFooter'] },
  { prefix: '/footer-sections', namespaces: ['config', 'adminFooter', 'adminSettings'] },
  { prefix: '/pages', namespaces: ['pages', 'adminPages'] },
  { prefix: '/blog', namespaces: ['blog', 'adminBlogs'] },
  { prefix: '/comments', namespaces: ['blog', 'adminBlogs'] },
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
router.use(auditAdminMutations('/admin'));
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
const { getAllTransactions, refundAndCancelApplication } = require('../controllers/paymentController');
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
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');

const rateLimit = require('express-rate-limit');
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many admin login attempts. Please try again later.' },
});

const adminAppsCache = cacheResponse({ namespace: 'adminApps', ttl: 60, l1Ttl: 10 });
const adminSettingsCache = cacheResponse({ namespace: 'adminSettings', ttl: 300, l1Ttl: 30, perUser: true });
const adminTxCache = cacheResponse({ namespace: 'adminTx', ttl: 60, l1Ttl: 10 });
const adminFeesCache = cacheResponse({ namespace: 'adminFees', ttl: 300, l1Ttl: 30 });
const adminCountriesCache = cacheResponse({ namespace: 'adminCountries', ttl: 300, l1Ttl: 30 });
const adminFooterCache = cacheResponse({ namespace: 'adminFooter', ttl: 300, l1Ttl: 30 });
const adminPagesCache = cacheResponse({ namespace: 'adminPages', ttl: 300, l1Ttl: 30 });
const adminBlogsCache = cacheResponse({ namespace: 'adminBlogs', ttl: 120, l1Ttl: 15 });

router.use('/auth', require('./adminAuthRoutes'));
router.post('/login', adminLoginLimiter, loginAdmin);
router.put('/change-password', protect, requireAdmin, requirePermission('admins.manage'), changePassword);

router.get('/applications', protect, requireAdmin, requirePermission('applications.view', 'applications.manage', 'applications.refund', 'analytics.view', 'users.view'), adminAppsCache, getAllApplications);
router.get('/applications/download-document', protect, requireAdmin, requirePermission('applications.view', 'applications.manage', 'applications.refund', 'users.view'), downloadApplicationDocument);
router.get('/applications/:id', protect, requireAdmin, requirePermission('applications.view', 'applications.manage', 'applications.refund', 'users.view'), adminAppsCache, getApplicationById);
router.put('/applications/:id', protect, requireAdmin, requirePermission('applications.manage'), updateApplicationByAdmin);
router.post('/applications/:id/visa-file', protect, requireAdmin, requirePermission('applications.manage'), visaFileUpload.single('visaFile'), uploadApprovedVisaFile);
router.post('/applications/:id/travelers/:travelerNo/visa-file', protect, requireAdmin, requirePermission('applications.manage'), visaFileUpload.single('visaFile'), uploadTravelerApprovedVisaFile);
router.post('/applications/:id/send-visa-mail', protect, requireAdmin, requirePermission('applications.manage'), sendTravelerVisaResultEmail);
router.put('/applications/:id/status', protect, requireAdmin, requirePermission('applications.manage'), updateApplicationStatus);
router.put('/applications/:id/travelers/:travelerNo/status', protect, requireAdmin, requirePermission('applications.manage'), updateTravelerStatus);
router.post('/applications/:id/cancel-refund', protect, requireAdmin, requirePermission('applications.refund'), refundAndCancelApplication);

// Admin Settings routes
router.get('/settings', protect, requireAdmin, adminSettingsCache, getSettings);
router.put('/settings', protect, requireAdmin, requirePermission('frontend.branding', 'fees.manage', 'visa_info.edit', 'seo.manage', 'system.maintenance', 'chat.manage', 'blogs.manage'), updateSettings);
router.post(
  '/settings/seo-assets',
  protect,
  requireAdmin,
  requirePermission('seo.manage', 'frontend.branding'),
  seoAssetUpload.fields([{ name: 'favicon', maxCount: 1 }]),
  uploadSeoAssets
);
router.get('/auth-settings', protect, requireAdmin, requirePermission('auth_controls.manage', 'frontend.branding'), adminSettingsCache, getAuthSettings);
router.put('/auth-settings/sms', protect, requireAdmin, requirePermission('auth_controls.manage'), updateSmsSettings);
router.put('/auth-settings/whatsapp', protect, requireAdmin, requirePermission('auth_controls.manage'), updateWhatsappSettings);
router.put('/auth-settings/email', protect, requireAdmin, requirePermission('auth_controls.manage'), updateEmailSettings);
router.put('/auth-settings/priority', protect, requireAdmin, requirePermission('auth_controls.manage'), updatePrioritySettings);
router.put('/auth-settings/testing', protect, requireAdmin, requirePermission('auth_controls.manage'), updateTestingSettings);
router.put('/auth-settings/auth-controls', protect, requireAdmin, requirePermission('auth_controls.manage', 'frontend.branding'), updateAuthControls);
router.put('/auth-settings/country-codes', protect, requireAdmin, requirePermission('auth_controls.manage', 'frontend.branding'), updateCountryCodeSettings);

// Admin Transactions route
router.get('/transactions', protect, requireAdmin, requirePermission('applications.view', 'applications.manage', 'applications.refund', 'analytics.view'), adminTxCache, getAllTransactions);
router.put('/fees/bulk-update', protect, requireAdmin, requirePermission('fees.manage'), updateFeesBulk);
router.put('/fees/save-all', protect, requireAdmin, requirePermission('fees.manage'), saveAllFeeConfigs);
router.get('/service-fee-overrides', protect, requireAdmin, requirePermission('fees.view', 'fees.manage'), adminFeesCache, getServiceFeeCountryOverrides);
router.put('/service-fee-overrides/:countryId', protect, requireAdmin, requirePermission('fees.manage'), upsertServiceFeeCountryOverride);
router.delete('/service-fee-overrides/:countryId', protect, requireAdmin, requirePermission('fees.manage'), removeServiceFeeCountryOverride);
router.get('/government-fee-overrides', protect, requireAdmin, requirePermission('fees.view', 'fees.manage'), adminFeesCache, getGovernmentFeeCountryOverrides);
router.put('/government-fee-overrides/:countryId', protect, requireAdmin, requirePermission('fees.manage'), upsertGovernmentFeeCountryOverride);
router.delete('/government-fee-overrides/:countryId', protect, requireAdmin, requirePermission('fees.manage'), removeGovernmentFeeCountryOverride);

router.get('/fee-manager', protect, requireAdmin, requirePermission('fees.view', 'fees.manage'), adminFeesCache, getFeeManagerRows);
router.post('/fee-manager/convert', protect, requireAdmin, requirePermission('fees.manage'), convertFeeManagerValues);
router.put('/fee-manager/bulk', protect, requireAdmin, requirePermission('fees.manage'), bulkUpdateFeeManagerRows);
router.put('/fee-manager/:countryId', protect, requireAdmin, requirePermission('fees.manage'), updateFeeManagerRow);

router.get('/footer-social-icons', protect, requireAdmin, requirePermission('frontend.branding', 'frontend.pages'), adminFooterCache, getAdminFooterSocialIcons);
router.post('/footer-social-icons', protect, requireAdmin, requirePermission('frontend.branding'), createFooterSocialIcon);
router.put('/footer-social-icons/:id', protect, requireAdmin, requirePermission('frontend.branding'), updateFooterSocialIcon);
router.delete('/footer-social-icons/:id', protect, requireAdmin, requirePermission('frontend.branding'), deleteFooterSocialIcon);
router.get('/footer-sections', protect, requireAdmin, requirePermission('frontend.branding', 'frontend.pages'), adminFooterCache, getFooterSections);
router.put('/footer-sections', protect, requireAdmin, requirePermission('frontend.branding'), updateFooterSections);

// Country management (admin only)
router.get('/countries-list', protect, requireAdmin, requirePermission('countries.view', 'countries.manage', 'fees.view', 'fees.manage', 'visa_info.edit', 'applications.view', 'frontend.branding', 'seo.manage'), adminCountriesCache, getCountries);
router.post('/countries/visibility', protect, requireAdmin, requirePermission('countries.manage'), bulkUpdateCountryVisibility);
router.post('/countries/reset-popularity', protect, requireAdmin, requirePermission('countries.manage'), resetAllCountryPopularity);
router.post('/countries/:id/reset-popularity', protect, requireAdmin, requirePermission('countries.manage'), resetCountryPopularity);
router.post('/countries/upload-image', protect, requireAdmin, requirePermission('countries.manage', 'visa_info.edit'), countryImageUpload.single('image'), uploadCountryImage);
router.post('/countries/refresh-unsplash-images', protect, requireAdmin, requirePermission('countries.manage'), refreshUnsplashCountryImages);
router.post('/countries', protect, requireAdmin, requirePermission('countries.manage'), addCountry);
router.put('/countries/:id', protect, requireAdmin, requirePermission('countries.manage', 'visa_info.edit', 'fees.manage'), updateCountry);
router.delete('/countries/:id', protect, requireAdmin, requirePermission('countries.manage'), deleteCountry);

// Visa Details Management (Architecture v2)
router.get('/visa', protect, requireAdmin, requirePermission('countries.view', 'countries.manage', 'visa_info.edit', 'fees.view', 'fees.manage'), adminCountriesCache, getAllVisasAdmin);
router.post('/visa/default', protect, requireAdmin, requirePermission('visa_info.edit', 'fees.manage'), createOrUpdateDefault);
router.get('/visa/:countryId', protect, requireAdmin, requirePermission('countries.view', 'countries.manage', 'visa_info.edit', 'fees.view', 'fees.manage'), adminCountriesCache, getVisa);
router.put('/visa/:countryId', protect, requireAdmin, requirePermission('visa_info.edit', 'countries.manage', 'fees.manage'), updateCountryOverride);

// Static pages CMS
router.get('/pages', protect, requireAdmin, requirePermission('frontend.pages', 'frontend.branding'), adminPagesCache, getAdminPages);
router.get('/pages/:id', protect, requireAdmin, requirePermission('frontend.pages', 'frontend.branding'), adminPagesCache, getAdminPageById);
router.post('/pages/upload-image', protect, requireAdmin, requirePermission('frontend.pages'), pageMediaUpload.single('image'), uploadStaticPageImage);
router.post('/pages', protect, requireAdmin, requirePermission('frontend.pages'), createStaticPage);
router.put('/pages/:id', protect, requireAdmin, requirePermission('frontend.pages'), updateStaticPage);
router.patch('/pages/:id/toggle-status', protect, requireAdmin, requirePermission('frontend.pages'), toggleStaticPageStatus);
router.delete('/pages/:id', protect, requireAdmin, requirePermission('frontend.pages'), deleteStaticPage);

// Visa blog CMS
router.post('/blog/upload-image', protect, requireAdmin, requirePermission('blogs.manage'), blogImageUpload.single('image'), async (req, res) => {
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
router.get('/blog-categories', protect, requireAdmin, requirePermission('blogs.manage'), adminBlogsCache, listCategoriesAdmin);
router.get('/blogs', protect, requireAdmin, requirePermission('blogs.manage'), adminBlogsCache, blogAdmin.listAdminBlogs);
router.get('/comments', protect, requireAdmin, requirePermission('blogs.manage'), adminBlogsCache, blogAdmin.listAdminComments);
router.delete('/comments/:id', protect, requireAdmin, requirePermission('blogs.manage'), blogAdmin.adminDeleteComment);
router.patch('/blog/:id/publish', protect, requireAdmin, requirePermission('blogs.manage'), blogAdmin.togglePublishBlog);
router.patch('/blog/:id/feature', protect, requireAdmin, requirePermission('blogs.manage'), blogAdmin.toggleFeatureBlog);
router.patch('/comments/:id/pin', protect, requireAdmin, requirePermission('blogs.manage'), blogAdmin.togglePinComment);
router.get('/blog-reports', protect, requireAdmin, requirePermission('blogs.manage'), adminBlogsCache, blogAdmin.listReports);
router.patch('/blog-reports/:id', protect, requireAdmin, requirePermission('blogs.manage'), blogAdmin.updateReport);

module.exports = router;
