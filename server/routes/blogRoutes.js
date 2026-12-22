const express = require('express');
const router = express.Router();
const { protect, requireAdmin, requirePermission } = require('../middleware/authMiddleware');
const optionalAuth = require('../middleware/optionalAuth');
const requireUser = require('../middleware/requireUser');
const { cacheResponse, invalidateOnSuccess, invalidateUserOnSuccess } = require('../middleware/cache');
const { auditAdminMutations } = require('../utils/adminAuditMiddleware');
const {
  commentCreateLimiter,
  likeLimiter,
  blogReadLimiter,
  blogWriteLimiter,
} = require('../middlewares/blogRateLimit');

const catCtrl = require('../controllers/blogCategoryController');
const postCtrl = require('../controllers/blogPostController');
const cmtCtrl = require('../controllers/blogCommentController');
const likeCtrl = require('../controllers/blogLikeController');
const extra = require('../controllers/blogEngagementController');

const blogCache = cacheResponse({ namespace: 'blog', ttl: 900, l1Ttl: 60 });
const invalidateBlogCache = invalidateOnSuccess('blog', 'adminBlogs');
router.use(auditAdminMutations('/blog'));

router.get('/categories', blogReadLimiter, blogCache, catCtrl.listCategoriesPublic);
router.post('/categories', protect, requireAdmin, requirePermission('blogs.manage'), blogWriteLimiter, invalidateBlogCache, catCtrl.createCategory);
router.put('/categories/:id', protect, requireAdmin, requirePermission('blogs.manage'), blogWriteLimiter, invalidateBlogCache, catCtrl.updateCategory);
router.delete('/categories/:id', protect, requireAdmin, requirePermission('blogs.manage'), blogWriteLimiter, invalidateBlogCache, catCtrl.deleteCategory);
router.patch(
  '/categories/reorder',
  protect,
  requireAdmin,
  requirePermission('blogs.manage'),
  blogWriteLimiter,
  invalidateBlogCache,
  catCtrl.reorderCategories
);

router.get('/me/bookmarks', protect, requireUser, extra.listBookmarks);
router.post('/me/bookmarks/:blogId', protect, requireUser, likeLimiter, extra.addBookmark);
router.delete('/me/bookmarks/:blogId', protect, requireUser, extra.removeBookmark);

router.get('/me/notifications', protect, requireUser, cacheResponse({ namespace: 'userBlogNotif', ttl: 120, l1Ttl: 20, perUser: true }), extra.listNotifications);
router.patch('/me/notifications/read', protect, requireUser, invalidateUserOnSuccess('userBlogNotif', 'userNotifFeed'), extra.markNotificationsRead);

router.get('/', blogReadLimiter, blogCache, postCtrl.listBlogs);
router.post('/', protect, requireAdmin, requirePermission('blogs.manage'), blogWriteLimiter, invalidateBlogCache, postCtrl.createBlog);

router.get('/:slug/related', blogReadLimiter, blogCache, postCtrl.getRelated);
router.get('/:slug/share', blogReadLimiter, blogCache, extra.shareMeta);
router.post('/:slug/report', protect, requireUser, commentCreateLimiter, extra.createReport);

router.post('/:id/like', protect, requireUser, likeLimiter, likeCtrl.toggleBlogLike);
router.get('/:id/comments', optionalAuth, blogReadLimiter, cmtCtrl.getComments);
router.post('/:id/comments', protect, requireUser, commentCreateLimiter, cmtCtrl.createComment);

router.put('/:id', protect, requireAdmin, requirePermission('blogs.manage'), blogWriteLimiter, invalidateBlogCache, postCtrl.updateBlog);
router.delete('/:id', protect, requireAdmin, requirePermission('blogs.manage'), blogWriteLimiter, invalidateBlogCache, postCtrl.deleteBlog);

router.get('/:slug', optionalAuth, blogReadLimiter, cacheResponse({ namespace: 'blog', ttl: 900, l1Ttl: 60, skipIfAuthenticated: true }), postCtrl.getBlogBySlug);

module.exports = router;
