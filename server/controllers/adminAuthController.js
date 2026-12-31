import { Admin } from '../models/index.js';
import { createOtpRecord, discardOtpRecord, verifyOtpRecord } from '../services/otpService.js';
import { sendOtpEmail } from '../services/emailService.js';
import { generateAuthToken, revokeAuthToken } from '../services/tokenService.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const formatAdmin = (admin) => ({
  id: admin._id,
  name: admin.name,
  email: admin.email,
  role: admin.role,
  permissions: admin.permissions,
});

/**
 * POST /api/admin/auth/login/request-otp
 */
export const requestAdminLoginOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      res.status(400);
      throw new Error('Valid admin email address is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const admin = await Admin.findOne({ email: normalizedEmail, isActive: true });
    if (!admin) {
      res.status(403);
      throw new Error('Admin account not found or inactive');
    }

    const { otpId, otp, expiryMinutes } = await createOtpRecord({
      identifier: `admin:${normalizedEmail}`,
      purpose: 'login',
    });

    try {
      await sendOtpEmail({
        to: normalizedEmail,
        otp,
        expiryMinutes,
        purposeLabel: 'Admin Login',
      });
    } catch (emailError) {
      await discardOtpRecord(otpId);
      throw emailError;
    }

    res.status(200).json({
      message: 'Admin login OTP sent to your email',
      expiryMinutes,
    });
  } catch (error) {
    if (res.statusCode === 200 && error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

/**
 * POST /api/admin/auth/login/verify-otp
 */
export const verifyAdminLoginOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      res.status(400);
      throw new Error('Valid admin email address is required');
    }

    if (!otp || !String(otp).trim()) {
      res.status(400);
      throw new Error('OTP is required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const admin = await Admin.findOne({ email: normalizedEmail, isActive: true });
    if (!admin) {
      res.status(403);
      throw new Error('Admin account not found or inactive');
    }

    await verifyOtpRecord({
      identifier: `admin:${normalizedEmail}`,
      purpose: 'login',
      otp: String(otp),
    });

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = generateAuthToken({
      id: admin._id,
      role: admin.role,
      type: 'admin',
    });

    res.status(200).json({
      message: 'Admin login successful',
      token,
      admin: formatAdmin(admin),
    });
  } catch (error) {
    if (res.statusCode === 200 && error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

/**
 * POST /api/admin/auth/logout
 */
export const logoutAdmin = async (req, res, next) => {
  try {
    await revokeAuthToken(req.token);
    res.status(200).json({ message: 'Admin logged out successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/auth/me
 */
export const getAdminProfile = (req, res) => {
  res.status(200).json({ admin: formatAdmin(req.admin) });
};
