const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  guestSessionId: {
    type: String,
    default: ""
  },
  userName: {
    type: String,
    required: true
  },
  userEmail: {
    type: String,
    required: true
  },
  userPhone: {
    type: String,
    default: ""
  },
  ticketId: {
    type: String,
    default: ""
  },
  subject: {
    type: String,
    default: "Support Inquiry"
  },
  closedAt: {
    type: Date,
    default: null
  },
  lastMessage: {
    type: String,
    default: ""
  },
  unreadCount: {
    type: Number,
    default: 0
  },
  active: {
    type: Boolean,
    default: true
  },
  adminTyping: {
    type: Boolean,
    default: false
  },
  adminTypingAt: {
    type: Date,
    default: null
  },
  hiddenFromUser: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['AI_PENDING', 'HUMAN_PENDING', 'HUMAN_CONNECTED', 'RESOLVED'],
    default: 'AI_PENDING'
  },
  messageCount: {
    type: Number,
    default: 0
  },
  consecutiveFailures: {
    type: Number,
    default: 0
  },
  escalationReason: {
    type: String,
    default: ""
  },
  userSelectedCategory: {
    type: String,
    default: ""
  },
  humanRequested: {
    type: Boolean,
    default: false
  },
  selectedApplicationId: {
    type: String,
    default: null
  },
  pendingQuestion: {
    type: String,
    default: ""
  }
}, {
  timestamps: true
});

conversationSchema.index({ updatedAt: -1 });
conversationSchema.index({ userId: 1, hiddenFromUser: 1, updatedAt: -1 });
conversationSchema.index({ guestSessionId: 1, hiddenFromUser: 1, updatedAt: -1 });
conversationSchema.index({ userEmail: 1, hiddenFromUser: 1, updatedAt: -1 });
conversationSchema.index({ unreadCount: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
