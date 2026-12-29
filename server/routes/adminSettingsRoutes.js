import { Router } from 'express';
import {
  getAllSettings,
  getOtpConfig,
  updateAllSettings,
  updateOtpConfig,
} from '../controllers/adminSettingsController.js';
import { protectAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protectAdmin);

router.get('/', getAllSettings);
router.put('/', updateAllSettings);
router.get('/otp', getOtpConfig);
router.put('/otp', updateOtpConfig);

export default router;
