import { Router } from 'express';
import {
  getAdminProfile,
  logoutAdmin,
  requestAdminLoginOtp,
  verifyAdminLoginOtp,
} from '../controllers/adminAuthController.js';
import { protectAdmin } from '../middleware/authMiddleware.js';
import {
  otpRequestLimiter,
  otpVerifyLimiter,
} from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/login/request-otp', otpRequestLimiter, requestAdminLoginOtp);
router.post('/login/verify-otp', otpVerifyLimiter, verifyAdminLoginOtp);
router.post('/logout', protectAdmin, logoutAdmin);
router.get('/me', protectAdmin, getAdminProfile);

export default router;
