const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Admin = require('../models/Admin');
const { getCachedAdminAccessState } = require('../utils/adminAccessCache');
const { resolveAdminAccess, hasAnyPermission } = require('../utils/adminPermissions');

/**
 * Middleware to protect routes via JWT
 * Sets req.user from decoded token (id is always a string ObjectId hex)
 */
const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer')) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  }

  try {
    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authorized, no token' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const rawId = decoded.id ?? decoded.sub;
    const uid = rawId != null ? String(rawId) : '';
    if (!uid || !mongoose.Types.ObjectId.isValid(uid)) {
      return res.status(401).json({ success: false, message: 'Not authorized, invalid token payload' });
    }

    if (decoded.role !== 'admin') {
      const user = await User.findById(uid).select('isDeleted').lean();
      if (user?.isDeleted) {
        return res.status(401).json({
          success: false,
          code: 'ACCOUNT_DELETED',
          message: 'Your account has been deleted. Please register again.',
        });
      }
      if (!user) {
        return res.status(401).json({
          success: false,
          code: 'ACCOUNT_NOT_FOUND',
          message: 'Account not found. Please log in again.',
        });
      }
    }

    req.user = { ...decoded, id: uid };
    return next();
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Session expired. Please log in again.',
      });
    }
    console.error('protect middleware:', error);
    return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
  }
};

const ADMIN_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours

const requireAdmin = async (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }

  // Enforce strict 24-hour maximum admin session lifetime from token issue time (iat),
  // so even legacy tokens or stale sessions cannot perform reads/changes after 24 hours.
  const issuedAt = Number(req.user.iat);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(issuedAt) || nowSec - issuedAt >= ADMIN_SESSION_MAX_AGE_SECONDS) {
    return res.status(401).json({
      success: false,
      code: 'TOKEN_EXPIRED',
      message: 'Admin session expired after 24 hours. Please log in again.',
    });
  }

  try {
    const cleanEmail = String(req.user.email || '').trim().toLowerCase();
    if (mongoose.connection.readyState === 1) {
      let adminDoc = null;
      if (cleanEmail) {
        const cachedState = await getCachedAdminAccessState(cleanEmail);
        if (!cachedState.authorized) {
          return res.status(401).json({
            success: false,
            code: 'ADMIN_REVOKED',
            message: 'Your admin access has been revoked or suspended. Contact a Super Admin.',
          });
        }
        adminDoc = cachedState.adminDoc;
      } else if (mongoose.Types.ObjectId.isValid(req.user.id)) {
        adminDoc = await Admin.findById(req.user.id)
          .select('email name adminRole permissions status')
          .lean();
      }

      if (adminDoc && adminDoc.status === 'suspended') {
        return res.status(401).json({
          success: false,
          code: 'ADMIN_REVOKED',
          message: 'Your admin account has been suspended. Contact a Super Admin.',
        });
      }

      req.adminAccess = resolveAdminAccess(adminDoc, cleanEmail || adminDoc?.email || '');
      req.user.adminRole = req.adminAccess.adminRole;
      req.user.permissions = req.adminAccess.permissions;
      if (req.adminAccess.name) req.user.name = req.adminAccess.name;
    } else {
      req.adminAccess = resolveAdminAccess(
        {
          email: cleanEmail,
          adminRole: req.user.adminRole,
          permissions: req.user.permissions,
          name: req.user.name,
        },
        cleanEmail
      );
    }
  } catch (err) {
    console.error('requireAdmin RBAC resolution error:', err);
    return res.status(500).json({ success: false, message: 'Failed to verify administrator permissions' });
  }

  return next();
};

const requirePermission = (...requiredPerms) => {
  const flatPerms = requiredPerms.flat().filter(Boolean);
  return (req, res, next) => {
    const access = req.adminAccess || resolveAdminAccess(null, req.user?.email);
    if (hasAnyPermission(access, flatPerms)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      code: 'PERMISSION_DENIED',
      requiredPermissions: flatPerms,
      message: 'Access Denied: You do not have permission to perform this action.',
    });
  };
};

module.exports = { protect, requireAdmin, requirePermission };
