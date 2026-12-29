import { Router } from 'express';
import { getProfile, updateProfile } from '../controllers/profileController.js';
import { protectCustomer } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protectCustomer);

router.get('/', getProfile);
router.put('/', updateProfile);

export default router;
