const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  accountId: {
    type: Number,
    unique: true,
    sparse: true
  },
  name: {
    type: String,
    default: '',
    trim: true
  },
  firstName: {
    type: String,
    trim: true
  },
  lastName: {
    type: String,
    trim: true
  },
  /** Optional handle for @mentions in blog comments (sparse, unique when set) */
  username: {
    type: String,
    sparse: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 32,
    match: [/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores'],
  },
  email: {
    type: String,
    sparse: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  phone: {
    type: String,
    sparse: true,
    unique: true,
    trim: true
  },
  age: {
    type: Number,
    min: 0
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other']
  },
  passportNumber: {
    type: String,
    sparse: true,
    unique: true,
    trim: true
  },
  profileImage: {
    type: String // Path to uploaded image
  },
  password: {
    type: String,
    validate: {
      validator: function(v) {
        if (!v) return true;
        // Skip strength validation for already hashed bcrypt strings
        if (typeof v === 'string' && v.startsWith('$2b$')) return true;
        
        // Strict Regex: Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char
        const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        return regex.test(v);
      },
      message: 'Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character.'
    }
  },
  passwordManuallySet: {
    type: Boolean,
    default: false
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  googleId: {
    type: String,
    sparse: true,
    unique: true
  },
  facebookId: {
    type: String,
    sparse: true,
    unique: true
  },
  firebaseUid: {
    type: String,
    sparse: true,
    unique: true,
    trim: true
  },
  authProvider: {
    type: String,
    enum: ['password', 'google', 'facebook', 'phoneOtp', 'emailOtp', 'firebase'],
  },
  linkedProviders: {
    type: [String],
    enum: ['password', 'google', 'facebook', 'phoneOtp', 'emailOtp', 'firebase'],
    default: [],
  },
  profileCompleted: {
    type: Boolean,
    default: false
  },
  isDeleted: {
    type: Boolean,
    default: false,
    index: true
  },
  deletedAt: {
    type: Date,
    default: null
  },
  deletedEmail: {
    type: String,
    trim: true,
    lowercase: true,
    default: '',
    index: true
  },
  deletedPhone: {
    type: String,
    trim: true,
    default: '',
    index: true
  },
  deletedGoogleId: {
    type: String,
    trim: true,
    default: '',
    index: true
  },
  deletedFacebookId: {
    type: String,
    trim: true,
    default: '',
    index: true
  },
  deletedFirebaseUid: {
    type: String,
    trim: true,
    default: '',
    index: true
  },
  deletedAuthProvider: {
    type: String,
    default: ''
  }
}, { timestamps: true });

const ACCOUNT_ID_COUNTER = 'accountId';
const ACCOUNT_ID_START = 500901;

const allocateNextAccountId = async (UserModel) => {
  const Counter = require('./Counter');
  const maxUser = UserModel
    ? await UserModel.findOne({ accountId: { $gt: 0 } }).sort({ accountId: -1 }).select('accountId').lean()
    : null;
  const minFloor = Math.max(ACCOUNT_ID_START, Number(maxUser?.accountId || 0) + 1);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    let counter = await Counter.findOne({ name: ACCOUNT_ID_COUNTER });
    if (!counter) {
      try {
        counter = await Counter.create({
          name: ACCOUNT_ID_COUNTER,
          value: minFloor,
        });
        return counter.value;
      } catch (err) {
        if (err.code === 11000 && attempt < 2) continue;
        throw err;
      }
    }

    if (counter.value < minFloor) {
      counter = await Counter.findOneAndUpdate(
        { name: ACCOUNT_ID_COUNTER },
        { $set: { value: minFloor } },
        { returnDocument: 'after' }
      );
      return counter.value;
    }

    counter = await Counter.findOneAndUpdate(
      { name: ACCOUNT_ID_COUNTER },
      { $inc: { value: 1 } },
      { returnDocument: 'after' }
    );
    return counter.value;
  }

  return minFloor;
};

// Auto-increment accountId
UserSchema.pre('save', async function () {
  if (!this.accountId) {
    try {
      this.accountId = await allocateNextAccountId(this.constructor);
    } catch (error) {
      console.error('Failed to generate accountId:', error);
      // Fallback if counter completely fails
      this.accountId = 500000 + Math.floor(Math.random() * 9000);
    }
  }
});

let backfillInFlight = null;

UserSchema.statics.backfillMissingAccountIds = async function () {
  if (backfillInFlight) return backfillInFlight;
  const UserModel = this;
  backfillInFlight = (async () => {
    const missingFilter = {
      $or: [{ accountId: { $exists: false } }, { accountId: null }, { accountId: { $lte: 0 } }],
    };
    const missingUsers = await UserModel.find(missingFilter)
      .sort({ createdAt: 1, _id: 1 })
      .select('_id accountId')
      .lean();
    if (!missingUsers.length) return 0;

    let updatedCount = 0;
    for (const entry of missingUsers) {
      for (let retry = 0; retry < 3; retry += 1) {
        try {
          const nextId = await allocateNextAccountId(UserModel);
          const result = await UserModel.updateOne(
            { _id: entry._id, ...missingFilter },
            { $set: { accountId: nextId } }
          );
          if (result.modifiedCount > 0) updatedCount += 1;
          break;
        } catch (err) {
          if (err.code === 11000 && retry < 2) continue;
          throw err;
        }
      }
    }
    return updatedCount;
  })().finally(() => {
    backfillInFlight = null;
  });
  return backfillInFlight;
};

UserSchema.pre('save', async function() {
  if (!this.isModified('password') || !this.password) return;
  if (this.password.startsWith('$2b$')) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

module.exports = mongoose.model('User', UserSchema);
