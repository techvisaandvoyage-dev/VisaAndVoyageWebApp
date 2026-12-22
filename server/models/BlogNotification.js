const mongoose = require('mongoose');

const TYPES = ['comment_reply', 'comment_like', 'comment_mention'];

const blogNotificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: TYPES, required: true },
    blog: { type: mongoose.Schema.Types.ObjectId, ref: 'BlogPost', required: true },
    /** The new reply, mentioned comment, or liked comment */
    comment: { type: mongoose.Schema.Types.ObjectId, ref: 'BlogComment', required: true },
    /** Parent comment when applicable */
    parentComment: { type: mongoose.Schema.Types.ObjectId, ref: 'BlogComment', default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

blogNotificationSchema.index({ user: 1, read: 1, createdAt: -1 });
blogNotificationSchema.index({ user: 1, type: 1, actor: 1, comment: 1 });

module.exports = mongoose.model('BlogNotification', blogNotificationSchema);
