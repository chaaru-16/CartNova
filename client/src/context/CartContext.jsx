import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { validateCartStockApi } from '../services/api';
import { resolveProductImage } from '../utils/productImages';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [validating, setValidating] = useState(false);
  const [stockNotice, setStockNotice] = useState('');

  const validateCart = useCallback(async (itemsToCheck) => {
    const target = itemsToCheck || items;
    if (!target.length) {
      return { items: [], hasStockIssue: false };
    }
    setValidating(true);
    try {
      const result = await validateCartStockApi(
        target.map((i) => ({
          id: i.id,
          variantId: i.variantId,
          colour: i.colour,
          size: i.size,
          quantity: i.quantity,
        }))
      );
      const hydrated = (result.items || []).map((v) => ({
        ...v,
        image: resolveProductImage(v.image),
      }));
      setItems(hydrated);
      return { items: hydrated, hasStockIssue: Boolean(result.hasStockIssue) };
    } catch {
      return { items: target, hasStockIssue: false };
    } finally {
      setValidating(false);
    }
  }, [items]);

  // Revalidate live stock whenever side cart opens
  useEffect(() => {
    if (isCartOpen && items.length > 0) {
      validateCart(items);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCartOpen]);

  const addToCart = (product, colour, size, variant = null) => {
    setStockNotice('');
    const maxStock =
      variant?.stock ?? product.availableStock ?? product.totalStock ?? 99;
    if (maxStock <= 0) {
      setStockNotice(`${product.name} is currently out of stock.`);
      return false;
    }

    let exceeded = false;
    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.id === product.id &&
          item.colour === colour &&
          item.size === size
      );
      if (existingIndex > -1) {
        const currentQty = prev[existingIndex].quantity;
        if (currentQty + 1 > maxStock) {
          exceeded = true;
          return prev;
        }
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + 1, availableStock: maxStock }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          variantId: variant?._id || product.variantId || null,
          name: product.name,
          mrp: product.mrp || product.basePrice || product.price,
          price: variant?.price ?? product.price,
          image: product.image,
          colour,
          colourName: variant?.colour || colour,
          size,
          quantity: 1,
          availableStock: maxStock,
          isAvailable: true,
          stockError: null,
        },
      ];
    });

    if (exceeded) {
      setStockNotice(`Only ${maxStock} unit(s) available in stock.`);
      return false;
    }
    return true;
  };

  const updateQuantity = (id, colour, size, delta) => {
    setStockNotice('');
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.id === id && item.colour === colour && item.size === size) {
            const nextQty = item.quantity + delta;
            if (
              delta > 0 &&
              item.availableStock != null &&
              nextQty > item.availableStock
            ) {
              setStockNotice(
                `Only ${item.availableStock} unit(s) available for ${item.name}.`
              );
              return item;
            }
            return { ...item, quantity: nextQty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id, colour, size) => {
    setStockNotice('');
    setItems((prev) =>
      prev.filter(
        (item) =>
          !(item.id === id && item.colour === colour && item.size === size)
      )
    );
  };

  const clearCart = () => {
    setItems([]);
    setStockNotice('');
  };

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const hasStockIssue = items.some(
    (item) => item.isAvailable === false || Boolean(item.stockError)
  );

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        subtotal,
        hasStockIssue,
        validating,
        stockNotice,
        setStockNotice,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        validateCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
