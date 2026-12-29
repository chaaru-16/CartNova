import { Router } from 'express';
import {
  createAdminProduct,
  listAdminOrders,
  listAdminProducts,
  resolveFailedOrder,
  toggleProductStatus,
  updateAdminProduct,
  updateOrderStatus,
  updateVariantStock,
} from '../controllers/adminOrderController.js';
import {
  getAdminSalesReport,
  getAdminUserDetails,
  listAdminUsers,
  toggleAdminUserStatus,
} from '../controllers/adminUserSalesController.js';
import { protectAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protectAdmin);

// Products & Variants
router.get('/products', listAdminProducts);
router.post('/products', createAdminProduct);
router.put('/products/:productId', updateAdminProduct);
router.patch('/products/:productId/toggle', toggleProductStatus);
router.patch('/variants/:variantId/stock', updateVariantStock);

// Orders
router.get('/orders', listAdminOrders);
router.patch('/orders/:orderId/payment', resolveFailedOrder);
router.patch('/orders/:orderId/status', updateOrderStatus);

// Users
router.get('/users', listAdminUsers);
router.get('/users/:userId', getAdminUserDetails);
router.patch('/users/:userId/status', toggleAdminUserStatus);

// Sales Reports
router.get('/sales', getAdminSalesReport);

export default router;
