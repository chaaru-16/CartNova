import { Router } from 'express';
import {
  addCartItem,
  getCart,
  removeCartItem,
  updateCartItemQuantity,
  validateCartStock,
} from '../controllers/cartController.js';
import { protectCustomer } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/validate', validateCartStock);

router.use(protectCustomer);
router.get('/', getCart);
router.post('/', addCartItem);
router.put('/:itemId', updateCartItemQuantity);
router.delete('/:itemId', removeCartItem);

export default router;
