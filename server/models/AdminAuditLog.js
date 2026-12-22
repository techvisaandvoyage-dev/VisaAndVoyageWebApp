const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema(
  {
    actorEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    actorName: {
      type: String,
      default: '',
      trim: true,
    },
    actorRole: {
      type: String,
      default: 'super_admin',
      trim: true,
    },
    module: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    targetType: {
      type: String,
      default: '',
      trim: true,
    },
    targetId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['info', 'important', 'critical'],
      default: 'info',
    },
    requiredPermissions: {
      type: [String],
      default: [],
    },
    invalidateNamespaces: {
      type: [String],
      default: [],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ targetId: 1, createdAt: -1 });
adminAuditLogSchema.index({ module: 1, createdAt: -1 });

module.exports = mongoose.model('AdminAuditLog', adminAuditLogSchema);
