import { Router } from 'express';
import {
  addToWishlist,
  getWishlist,
  moveWishlistItemToCart,
  removeFromWishlist,
} from '../controllers/wishlistController.js';
import { protectCustomer } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protectCustomer);

router.get('/', getWishlist);
router.post('/', addToWishlist);
router.delete('/:itemId', removeFromWishlist);
router.post('/:itemId/move-to-cart', moveWishlistItemToCart);

export default router;
