import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    identifier: {
      type: String,
      required: [true, 'Email or phone identifier is required'],
      lowercase: true,
      trim: true,
    },
    channel: {
      type: String,
      enum: ['email', 'sms'],
      default: 'email',
    },
    purpose: {
      type: String,
      enum: ['login', 'register', 'verify_email', 'reset_password'],
      default: 'login',
    },
    otpHash: {
      type: String,
      required: [true, 'OTP hash is required'],
      select: false,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
      min: 1,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiry time is required'],
    },
    consumedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Automatically remove expired OTP documents from MongoDB
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ identifier: 1, purpose: 1, createdAt: -1 });

const Otp = mongoose.model('Otp', otpSchema);

export default Otp;
