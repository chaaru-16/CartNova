import { Router } from 'express';
import {
  downloadOrderInvoice,
  getCustomerDashboard,
  getCustomerOrderById,
  listCustomerOrders,
  placeOrder,
} from '../controllers/orderController.js';
import { protectCustomer } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protectCustomer);

router.get('/dashboard', getCustomerDashboard);
router.get('/', listCustomerOrders);
router.post('/', placeOrder);
router.get('/:id', getCustomerOrderById);
router.get('/:id/invoice', downloadOrderInvoice);

export default router;
