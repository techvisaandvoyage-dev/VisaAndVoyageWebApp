const Admin = require('../models/Admin');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { isEmailAuthorized } = require('../utils/adminOtpService');

const ADMIN_SESSION_TTL_SECONDS = 24 * 60 * 60; // 24 hours

// Helper to generate JWT (strict 24-hour expiration)
const generateToken = (id, email) => {
  return jwt.sign({ id: String(id), email: String(email || '').toLowerCase(), role: 'admin' }, process.env.JWT_SECRET, {
    expiresIn: ADMIN_SESSION_TTL_SECONDS
  });
};

/**
 * @route   POST /api/admin/login
 * @desc    Auth admin & get token
 * @access  Public
 */
const loginAdmin = async (req, res) => {
  try {
    const email = String(req.body.email || req.body.identifier || '').trim().toLowerCase();
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const authorized = await isEmailAuthorized(email);
    if (!authorized) {
      return res.status(403).json({ success: false, message: 'Access Denied: Not an authorized administrator' });
    }

    // Check for admin
    const admin = await Admin.findOne({ email });
    if (!admin || admin.status === 'suspended') {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = typeof admin.comparePassword === 'function'
      ? await admin.comparePassword(password)
      : await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000).toISOString();

    res.json({
      success: true,
      token: generateToken(admin._id, admin.email),
      expiresAt,
      expiresInSeconds: ADMIN_SESSION_TTL_SECONDS,
      admin: {
        id: admin._id,
        email: admin.email,
        role: 'admin'
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   PUT /api/admin/change-password
 * @desc    Change admin password
 * @access  Private (Admin)
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required' });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
    }

    // req.user is set by authMiddleware
    const admin = await Admin.findById(req.user.id);
    
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    // Verify current password
    const isMatch = typeof admin.comparePassword === 'function'
      ? await admin.comparePassword(currentPassword)
      : await bcrypt.compare(currentPassword, admin.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    const isSamePassword = await bcrypt.compare(newPassword, admin.password);
    if (isSamePassword) {
      return res.status(400).json({ success: false, message: 'New password must be different from current password' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    const passwordChangedAt = new Date();

    await Admin.updateOne(
      { _id: admin._id },
      {
        $set: {
          password: hashedPassword,
          passwordChangedAt,
        },
      }
    );

    const savedAdmin = await Admin.findById(admin._id).select('password passwordChangedAt');
    const savedMatchesNewPassword = savedAdmin
      ? await bcrypt.compare(newPassword, savedAdmin.password)
      : false;

    if (!savedMatchesNewPassword) {
      return res.status(500).json({ success: false, message: 'Password update could not be verified' });
    }

    res.json({
      success: true,
      message: 'Password updated successfully',
      passwordChangedAt: savedAdmin.passwordChangedAt,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  loginAdmin,
  changePassword
};
