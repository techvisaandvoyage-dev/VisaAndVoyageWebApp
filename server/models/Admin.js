const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const AdminSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  name: {
    type: String,
    trim: true,
    default: ''
  },
  adminRole: {
    type: String,
    trim: true,
    default: 'super_admin'
  },
  permissions: {
    type: [String],
    default: ['*']
  },
  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active'
  },
  addedBy: {
    type: String,
    trim: true,
    lowercase: true,
    default: ''
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  seenActivity: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({
      appsSince: null,
      usersSince: null,
      appUpdates: {},
      sectionUpdates: {},
    }),
  },
  password: {
    type: String,
    required: false,
    default: () => bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10)
  },
  passwordChangedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

AdminSchema.pre('save', async function hashAdminPassword() {
  if (!this.isModified('password') || !this.password) return;
  if (String(this.password).startsWith('$2')) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

AdminSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('Admin', AdminSchema);
