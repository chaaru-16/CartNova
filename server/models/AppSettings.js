import mongoose from 'mongoose';

const appSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
      immutable: true,
    },
    otp: {
      enabled: { type: Boolean, default: true },
      length: { type: Number, default: 6, min: 4, max: 8 },
      expiryMinutes: { type: Number, default: 10, min: 1, max: 60 },
      maxAttempts: { type: Number, default: 3, min: 1, max: 20 },
      lockoutMinutes: { type: Number, default: 10, min: 1, max: 120 },
      resendCooldownSeconds: { type: Number, default: 60, min: 10, max: 600 },
    },
    autoDelivery: {
      enabled: { type: Boolean, default: true },
      duration: { type: Number, default: 2, min: 1, max: 365 },
      unit: {
        type: String,
        enum: ['Seconds', 'Minutes', 'Hours', 'Days'],
        default: 'Days',
      },
      fromStatus: {
        type: String,
        enum: ['Shipped', 'confirmed', 'processing', 'shipped', 'out_for_delivery'],
        default: 'Shipped',
      },
      targetStatus: {
        type: String,
        enum: ['Delivered', 'delivered'],
        default: 'Delivered',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
    },
  },
  {
    timestamps: true,
  }
);

const AppSettings = mongoose.model('AppSettings', appSettingsSchema);

export default AppSettings;
