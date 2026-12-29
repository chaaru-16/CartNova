import { AppSettings } from '../models/index.js';

const getOrCreateSettings = async () => {
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await AppSettings.create({ key: 'global' });
  }
  return settings;
};

/**
 * GET /api/admin/settings/otp
 * Returns current configurable OTP & lockout settings.
 */
export const getOtpConfig = async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.status(200).json({
      otp: settings.otp,
      updatedAt: settings.updatedAt,
      updatedBy: settings.updatedBy || null,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/admin/settings/otp
 * Allows an authenticated admin to update OTP attempt limit, lockout duration, etc.
 */
export const updateOtpConfig = async (req, res, next) => {
  try {
    const {
      enabled,
      length,
      expiryMinutes,
      maxAttempts,
      lockoutMinutes,
      resendCooldownSeconds,
    } = req.body;

    const settings = await getOrCreateSettings();

    const validateIntRange = (name, value, min, max) => {
      const num = Number(value);
      if (!Number.isInteger(num) || num < min || num > max) {
        res.status(400);
        throw new Error(`${name} must be an integer between ${min} and ${max}`);
      }
      return num;
    };

    if (enabled !== undefined) {
      if (typeof enabled !== 'boolean') {
        res.status(400);
        throw new Error('enabled must be a boolean');
      }
      settings.otp.enabled = enabled;
    }

    if (length !== undefined) {
      settings.otp.length = validateIntRange('length', length, 4, 8);
    }

    if (expiryMinutes !== undefined) {
      settings.otp.expiryMinutes = validateIntRange('expiryMinutes', expiryMinutes, 1, 60);
    }

    if (maxAttempts !== undefined) {
      settings.otp.maxAttempts = validateIntRange('maxAttempts', maxAttempts, 1, 20);
    }

    if (lockoutMinutes !== undefined) {
      settings.otp.lockoutMinutes = validateIntRange(
        'lockoutMinutes',
        lockoutMinutes,
        1,
        120
      );
    }

    if (resendCooldownSeconds !== undefined) {
      settings.otp.resendCooldownSeconds = validateIntRange(
        'resendCooldownSeconds',
        resendCooldownSeconds,
        10,
        600
      );
    }

    settings.updatedBy = req.admin._id;
    await settings.save();

    res.status(200).json({
      message: 'OTP settings updated successfully',
      otp: settings.otp,
      updatedAt: settings.updatedAt,
      updatedBy: settings.updatedBy,
    });
  } catch (error) {
    next(error);
  }
};

const VALID_UNITS = ['Seconds', 'Minutes', 'Hours', 'Days'];

/**
 * GET /api/admin/settings
 * Returns all global OTP and Automatic Delivery settings.
 */
export const getAllSettings = async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.status(200).json({
      otp: settings.otp,
      autoDelivery: settings.autoDelivery,
      updatedAt: settings.updatedAt,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/admin/settings
 * Updates both OTP and Automatic Delivery configuration in MongoDB.
 */
export const updateAllSettings = async (req, res, next) => {
  try {
    const { otp, autoDelivery } = req.body;
    const settings = await getOrCreateSettings();

    const validateInt = (label, val, min, max) => {
      const n = Number(val);
      if (!Number.isInteger(n) || n < min || n > max) {
        res.status(400);
        throw new Error(`${label} must be an integer between ${min} and ${max}`);
      }
      return n;
    };

    if (otp) {
      if (otp.maxAttempts !== undefined) {
        settings.otp.maxAttempts = validateInt('Maximum invalid OTP attempts', otp.maxAttempts, 1, 20);
      }
      if (otp.lockoutMinutes !== undefined) {
        settings.otp.lockoutMinutes = validateInt('Login lockout duration (minutes)', otp.lockoutMinutes, 1, 120);
      }
      if (otp.expiryMinutes !== undefined) {
        settings.otp.expiryMinutes = validateInt('OTP expiry duration (minutes)', otp.expiryMinutes, 1, 60);
      }
      if (otp.resendCooldownSeconds !== undefined) {
        settings.otp.resendCooldownSeconds = validateInt('Resend cooldown (seconds)', otp.resendCooldownSeconds, 10, 600);
      }
    }

    if (autoDelivery) {
      if (autoDelivery.enabled !== undefined) {
        settings.autoDelivery.enabled = Boolean(autoDelivery.enabled);
      }
      if (autoDelivery.duration !== undefined) {
        settings.autoDelivery.duration = validateInt('Automatic delivery duration', autoDelivery.duration, 1, 365);
      }
      if (autoDelivery.unit !== undefined) {
        if (!VALID_UNITS.includes(autoDelivery.unit)) {
          res.status(400);
          throw new Error(`Time unit must be one of: ${VALID_UNITS.join(', ')}`);
        }
        settings.autoDelivery.unit = autoDelivery.unit;
      }
    }

    settings.updatedBy = req.admin._id;
    await settings.save();

    res.status(200).json({
      message: 'Settings saved successfully',
      otp: settings.otp,
      autoDelivery: settings.autoDelivery,
      updatedAt: settings.updatedAt,
    });
  } catch (error) {
    next(error);
  }
};
