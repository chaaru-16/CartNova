import crypto from 'crypto';
import { AppSettings, Otp } from '../models/index.js';

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Retrieves global OTP settings from AppSettings, creating defaults if absent.
 */
export const getOtpSettings = async () => {
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await AppSettings.create({ key: 'global' });
  }
  return settings.otp;
};

const hashOtp = (identifier, purpose, otp) => {
  const secret = process.env.JWT_SECRET || 'otp-fallback-salt';
  return crypto
    .createHash('sha256')
    .update(`${identifier.toLowerCase()}:${purpose}:${otp}:${secret}`)
    .digest('hex');
};

const generateNumericOtp = (length) => {
  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return crypto.randomInt(min, max).toString();
};

/**
 * Issues a new hashed OTP after checking lockout and resend cooldown rules.
 */
export const createOtpRecord = async ({
  identifier,
  purpose,
  channel = 'email',
  metadata = {},
}) => {
  const normalizedId = identifier.trim().toLowerCase();
  const otpConfig = await getOtpSettings();

  if (!otpConfig.enabled) {
    throw createHttpError('OTP authentication is currently disabled', 503);
  }

  const now = new Date();
  const latestOtp = await Otp.findOne({
    identifier: normalizedId,
    purpose,
  }).sort({ createdAt: -1 });

  if (latestOtp?.lockedUntil && latestOtp.lockedUntil > now) {
    const remainingMinutes = Math.ceil(
      (latestOtp.lockedUntil.getTime() - now.getTime()) / 60000
    );
    throw createHttpError(
      `Too many failed attempts. Please try again in ${remainingMinutes} minute(s).`,
      429
    );
  }

  if (latestOtp && !latestOtp.consumedAt) {
    const elapsedSeconds = (now.getTime() - latestOtp.createdAt.getTime()) / 1000;
    if (elapsedSeconds < otpConfig.resendCooldownSeconds) {
      const waitSeconds = Math.ceil(otpConfig.resendCooldownSeconds - elapsedSeconds);
      throw createHttpError(
        `Please wait ${waitSeconds} second(s) before requesting another OTP.`,
        429
      );
    }
  }

  // Invalidate any previous unconsumed OTPs for this identifier & purpose
  await Otp.updateMany(
    { identifier: normalizedId, purpose, consumedAt: null },
    { $set: { consumedAt: now } }
  );

  const otp = generateNumericOtp(otpConfig.length);
  const expiresAt = new Date(now.getTime() + otpConfig.expiryMinutes * 60 * 1000);

  const otpRecord = await Otp.create({
    identifier: normalizedId,
    channel,
    purpose,
    otpHash: hashOtp(normalizedId, purpose, otp),
    maxAttempts: otpConfig.maxAttempts,
    expiresAt,
    metadata,
  });

  return {
    otpId: otpRecord._id,
    otp,
    expiryMinutes: otpConfig.expiryMinutes,
    resendCooldownSeconds: otpConfig.resendCooldownSeconds,
  };
};

/**
 * Removes an OTP record when delivery (e.g., email send) fails so cooldown is not triggered.
 */
export const discardOtpRecord = async (otpId) => {
  if (!otpId) return;
  await Otp.deleteOne({ _id: otpId });
};

/**
 * Verifies an OTP against the stored hash, enforcing expiry, attempt limits, and lockout.
 */
export const verifyOtpRecord = async ({ identifier, purpose, otp }) => {
  const normalizedId = identifier.trim().toLowerCase();
  const otpConfig = await getOtpSettings();
  const now = new Date();

  const latestOtp = await Otp.findOne({
    identifier: normalizedId,
    purpose,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 });

  if (latestOtp?.lockedUntil && latestOtp.lockedUntil > now) {
    const remainingMinutes = Math.ceil(
      (latestOtp.lockedUntil.getTime() - now.getTime()) / 60000
    );
    throw createHttpError(
      `Account temporarily locked due to too many incorrect OTP attempts. Try again in ${remainingMinutes} minute(s).`,
      429
    );
  }

  if (!latestOtp || latestOtp.consumedAt) {
    throw createHttpError('No active OTP found. Please request a new OTP.', 400);
  }

  if (latestOtp.expiresAt <= now) {
    latestOtp.consumedAt = now;
    await latestOtp.save();
    throw createHttpError('OTP has expired. Please request a new OTP.', 400);
  }

  const submittedHash = Buffer.from(hashOtp(normalizedId, purpose, otp.trim()), 'hex');
  const storedHash = Buffer.from(latestOtp.otpHash, 'hex');
  const isMatch =
    submittedHash.length === storedHash.length &&
    crypto.timingSafeEqual(submittedHash, storedHash);

  if (!isMatch) {
    latestOtp.attempts += 1;

    if (latestOtp.attempts >= latestOtp.maxAttempts) {
      const lockoutMinutes = otpConfig.lockoutMinutes || 10;
      latestOtp.lockedUntil = new Date(now.getTime() + lockoutMinutes * 60 * 1000);
      latestOtp.consumedAt = now;
      await latestOtp.save();
      throw createHttpError(
        `Maximum OTP attempts exceeded. Locked for ${lockoutMinutes} minutes.`,
        429
      );
    }

    await latestOtp.save();
    const remainingAttempts = latestOtp.maxAttempts - latestOtp.attempts;
    throw createHttpError(
      `Invalid OTP. ${remainingAttempts} attempt(s) remaining.`,
      400
    );
  }

  latestOtp.consumedAt = now;
  await latestOtp.save();

  return {
    valid: true,
    metadata: latestOtp.metadata || {},
  };
};
