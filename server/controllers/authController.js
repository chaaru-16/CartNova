import { User } from '../models/index.js';
import { createOtpRecord, discardOtpRecord, verifyOtpRecord } from '../services/otpService.js';
import { sendOtpEmail } from '../services/emailService.js';
import { generateAuthToken, revokeAuthToken } from '../services/tokenService.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || null,
  role: user.role,
  isEmailVerified: user.isEmailVerified,
});

/**
 * POST /api/auth/register/request-otp
 */
export const requestRegisterOtp = async (req, res, next) => {
  try {
    const { name, email } = req.body;

    if (!name || !name.trim() || name.trim().length < 2) {
      res.status(400);
      throw new Error('Name is required (minimum 2 characters)');
    }

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      res.status(400);
      throw new Error('Valid email address is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409);
      throw new Error('An account with this email already exists. Please log in.');
    }

    const { otpId, otp, expiryMinutes, resendCooldownSeconds } = await createOtpRecord({
      identifier: normalizedEmail,
      purpose: 'register',
      metadata: { name: name.trim() },
    });

    try {
      await sendOtpEmail({
        to: normalizedEmail,
        otp,
        expiryMinutes,
        purposeLabel: 'Account Registration',
      });
    } catch (emailError) {
      await discardOtpRecord(otpId);
      throw emailError;
    }

    res.status(200).json({
      message: 'Verification OTP sent to your email',
      expiryMinutes,
      resendCooldownSeconds,
    });
  } catch (error) {
    if (res.statusCode === 200 && error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

/**
 * POST /api/auth/register/verify-otp
 */
export const verifyRegisterOtp = async (req, res, next) => {
  try {
    const { email, otp, name, phone } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      res.status(400);
      throw new Error('Valid email address is required');
    }

    if (!otp || !String(otp).trim()) {
      res.status(400);
      throw new Error('OTP is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409);
      throw new Error('An account with this email already exists');
    }

    const { metadata } = await verifyOtpRecord({
      identifier: normalizedEmail,
      purpose: 'register',
      otp: String(otp),
    });

    const resolvedName = (name && name.trim()) || metadata.name;
    if (!resolvedName) {
      res.status(400);
      throw new Error('Name is required to complete registration');
    }

    const user = await User.create({
      name: resolvedName,
      email: normalizedEmail,
      phone: phone ? phone.trim() : undefined,
      isEmailVerified: true,
      lastLoginAt: new Date(),
    });

    const token = generateAuthToken({
      id: user._id,
      role: user.role,
      type: 'customer',
    });

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    if (res.statusCode === 200 && error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

/**
 * POST /api/auth/login/request-otp
 */
export const requestLoginOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      res.status(400);
      throw new Error('Valid email address is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail, isActive: true });
    if (!user) {
      res.status(404);
      throw new Error('No active customer account found for this email');
    }

    const { otpId, otp, expiryMinutes, resendCooldownSeconds } = await createOtpRecord({
      identifier: normalizedEmail,
      purpose: 'login',
    });

    try {
      await sendOtpEmail({
        to: normalizedEmail,
        otp,
        expiryMinutes,
        purposeLabel: 'Customer Login',
      });
    } catch (emailError) {
      await discardOtpRecord(otpId);
      throw emailError;
    }

    res.status(200).json({
      message: 'Login OTP sent to your email',
      expiryMinutes,
      resendCooldownSeconds,
    });
  } catch (error) {
    if (res.statusCode === 200 && error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

/**
 * POST /api/auth/login/verify-otp
 */
export const verifyLoginOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      res.status(400);
      throw new Error('Valid email address is required');
    }

    if (!otp || !String(otp).trim()) {
      res.status(400);
      throw new Error('OTP is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail, isActive: true });
    if (!user) {
      res.status(404);
      throw new Error('No active customer account found for this email');
    }

    await verifyOtpRecord({
      identifier: normalizedEmail,
      purpose: 'login',
      otp: String(otp),
    });

    user.isEmailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();

    const token = generateAuthToken({
      id: user._id,
      role: user.role,
      type: 'customer',
    });

    res.status(200).json({
      message: 'Login successful',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    if (res.statusCode === 200 && error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

/**
 * POST /api/auth/logout
 */
export const logoutCustomer = async (req, res, next) => {
  try {
    await revokeAuthToken(req.token);
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 */
export const getCustomerProfile = (req, res) => {
  res.status(200).json({ user: formatUser(req.user) });
};
