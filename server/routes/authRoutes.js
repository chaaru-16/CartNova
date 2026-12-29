import { Router } from 'express';
import {
  getCustomerProfile,
  logoutCustomer,
  requestLoginOtp,
  requestRegisterOtp,
  verifyLoginOtp,
  verifyRegisterOtp,
} from '../controllers/authController.js';
import { protectCustomer } from '../middleware/authMiddleware.js';
import {
  otpRequestLimiter,
  otpVerifyLimiter,
} from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/register/request-otp', otpRequestLimiter, requestRegisterOtp);
router.post('/register/verify-otp', otpVerifyLimiter, verifyRegisterOtp);
router.post('/login/request-otp', otpRequestLimiter, requestLoginOtp);
router.post('/login/verify-otp', otpVerifyLimiter, verifyLoginOtp);
router.post('/logout', protectCustomer, logoutCustomer);
router.get('/me', protectCustomer, getCustomerProfile);

export default router;
