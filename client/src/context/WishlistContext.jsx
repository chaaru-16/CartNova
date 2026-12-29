import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import {
  addToWishlistApi,
  fetchWishlist,
  moveWishlistToCartApi,
  removeFromWishlistApi,
} from '../services/api';
import { resolveProductImage } from '../utils/productImages';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { addToCart } = useCart();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchWishlist();
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) {
      refreshWishlist();
    } else {
      setItems([]);
    }
  }, [isAuthenticated, authLoading, refreshWishlist]);

  const addToWishlist = async (productId, variantId = null) => {
    const data = await addToWishlistApi(productId, variantId);
    setItems(data.items || []);
    return data;
  };

  const removeFromWishlist = async (itemId) => {
    const data = await removeFromWishlistApi(itemId);
    setItems(data.items || []);
    return data;
  };

  const moveToCart = async (itemId) => {
    const data = await moveWishlistToCartApi(itemId);
    setItems(data.items || []);
    if (data.movedItem) {
      addToCart(
        {
          id: data.movedItem.id,
          name: data.movedItem.name,
          price: data.movedItem.price,
          image: resolveProductImage(data.movedItem.image),
        },
        data.movedItem.colour,
        data.movedItem.size
      );
    }
    return data;
  };

  const getWishlistItemForProduct = (productId) =>
    items.find((item) => item.productId === productId);

  return (
    <WishlistContext.Provider
      value={{
        items,
        wishlistCount: items.length,
        loading,
        refreshWishlist,
        addToWishlist,
        removeFromWishlist,
        moveToCart,
        getWishlistItemForProduct,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}
