import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fetchProducts } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { resolveProductImage } from '../utils/productImages';

const CATEGORIES = [
  { name: 'Apparel', count: 'New Arrivals', accent: 'bg-indigo-50 text-indigo-700' },
  { name: 'Footwear', count: 'Trending Now', accent: 'bg-emerald-50 text-emerald-700' },
  { name: 'Electronics', count: 'Top Rated', accent: 'bg-amber-50 text-amber-700' },
  { name: 'Accessories', count: 'Everyday Carry', accent: 'bg-rose-50 text-rose-700' },
];

function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    addToWishlist,
    removeFromWishlist,
    getWishlistItemForProduct,
  } = useWishlist();

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedColour, setSelectedColour] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [wishlistNotice, setWishlistNotice] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    items: cartItems,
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
    validateCart,
  } = useCart();

  const searchQuery = (searchParams.get('q') || '').trim().toLowerCase();

  useEffect(() => {
    fetchProducts()
      .then((data) => {
        const mapped = (data.products || []).map((p) => {
          const colours = [];
          const sizes = [];
          for (const v of p.variants || []) {
            if (v.colourHex && !colours.includes(v.colourHex)) {
              colours.push(v.colourHex);
            }
            if (v.size && !sizes.includes(v.size)) {
              sizes.push(v.size);
            }
          }
          return {
            id: p._id,
            name: p.name,
            category: p.category,
            mrp: p.basePrice,
            price: p.currentPrice,
            image: resolveProductImage(p.images?.[0], p.category),
            description: p.description,
            totalStock: p.totalStock,
            variants: p.variants || [],
            colours: colours.length ? colours : ['#1e293b'],
            sizes: sizes.length ? sizes : ['One Size'],
          };
        });
        setProducts(mapped);
      })
      .catch(() => setProducts([]))
      .finally(() => setLoadingProducts(false));
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      const matchesCategory =
        !selectedCategory || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery) ||
        item.category.toLowerCase().includes(searchQuery);
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const activeVariant = useMemo(() => {
    if (!activeProduct) return null;
    return (
      activeProduct.variants.find(
        (v) =>
          (v.colourHex === selectedColour || v.colour === selectedColour) &&
          v.size === selectedSize
      ) ||
      activeProduct.variants.find(
        (v) => v.colourHex === selectedColour || v.colour === selectedColour
      ) ||
      activeProduct.variants.find((v) => v.size === selectedSize) ||
      activeProduct.variants[0] ||
      null
    );
  }, [activeProduct, selectedColour, selectedSize]);

  const openProductModal = (product) => {
    setStockNotice('');
    setActiveProduct(product);
    const firstInStock =
      product.variants.find((v) => v.stock > 0) || product.variants[0];
    setSelectedColour(
      firstInStock?.colourHex || firstInStock?.colour || product.colours[0] || ''
    );
    setSelectedSize(firstInStock?.size || product.sizes[0] || '');
  };

  const handleAddToCart = () => {
    if (!activeProduct) return;
    const added = addToCart(
      activeProduct,
      selectedColour,
      selectedSize,
      activeVariant
    );
    if (added) {
      setActiveProduct(null);
      setIsCartOpen(true);
    }
  };

  const handleProceedToCheckout = async () => {
    const result = await validateCart(cartItems);
    if (result.hasStockIssue) {
      setStockNotice(
        'Please resolve out-of-stock items before proceeding to checkout.'
      );
      return;
    }
    setIsCartOpen(false);
    navigate('/checkout');
  };

  const handleToggleWishlist = async (product, variantId = null) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const existing = getWishlistItemForProduct(product.id);
    try {
      if (existing) {
        await removeFromWishlist(existing._id);
        setWishlistNotice(`Removed "${product.name}" from your wishlist.`);
      } else {
        await addToWishlist(product.id, variantId);
        setWishlistNotice(`Saved "${product.name}" to your wishlist.`);
      }
      setTimeout(() => setWishlistNotice(''), 3000);
    } catch {
      // Ignore transient errors
    }
  };

  const clearFilters = () => {
    setSelectedCategory('');
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* Hero Banner */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-5 py-9 text-white shadow-lg sm:rounded-3xl sm:px-12 sm:py-16">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-5xl">
            Everyday essentials, crafted for modern living.
          </h1>
          <p className="mt-3 text-sm text-slate-300 sm:mt-4 sm:text-lg">
            Discover curated apparel, footwear, electronics, and accessories with
            colour-wise and size-wise availability.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
            <a
              href="#featured"
              className="rounded-xl bg-indigo-500 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              Shop Featured
            </a>
            <a
              href="#categories"
              className="rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Browse Categories
            </a>
          </div>
        </div>
      </section>

      {wishlistNotice && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-800">
          {wishlistNotice}
        </div>
      )}

      {/* Categories */}
      <section id="categories">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Shop by Category</h2>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className="cursor-pointer text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              Clear category
            </button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:mt-5 sm:gap-4 lg:grid-cols-4">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() =>
                  setSelectedCategory(isSelected ? '' : cat.name)
                }
                className={`cursor-pointer rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-sm sm:p-5 ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-200'
                    : 'border-slate-200'
                }`}
              >
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${cat.accent}`}
                >
                  {cat.count}
                </span>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  {cat.name}
                </h3>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Showcase */}
      <section id="featured">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold text-slate-900">
            Featured Collection
            {selectedCategory ? ` · ${selectedCategory}` : ''}
          </h2>
          <span className="text-xs text-slate-500">
            {filteredProducts.length} item(s)
          </span>
        </div>

        {loadingProducts ? (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">
              No products matched your current filter.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredProducts.map((item) => {
              const inWishlist = Boolean(getWishlistItemForProduct(item.id));
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md"
                >
                  <div>
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-40 w-full rounded-xl bg-slate-100 object-contain p-3"
                    />
                    <div className="mt-4 flex items-center justify-between">
                      <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                        {item.category}
                      </p>
                      <span
                        className={`text-xs font-semibold ${
                          item.totalStock > 0
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {item.totalStock > 0
                          ? `${item.totalStock} in stock`
                          : 'Out of stock'}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">
                      {item.name}
                    </h3>

                    <div className="mt-3 flex items-center gap-1.5">
                      {item.colours.map((hex) => (
                        <span
                          key={hex}
                          className="h-4 w-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                      <span className="ml-2 text-xs text-slate-500">
                        {item.sizes.join(' · ')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <span className="text-lg font-bold text-slate-900">
                      ₹{item.price.toLocaleString('en-IN')}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(item)}
                        aria-label={
                          inWishlist ? 'Remove from wishlist' : 'Add to wishlist'
                        }
                        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          inWishlist
                            ? 'border-rose-300 bg-rose-50 text-rose-600'
                            : 'border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
                        }`}
                      >
                        {inWishlist ? '♥ Saved' : '♡ Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openProductModal(item)}
                        className="cursor-pointer rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600"
                      >
                        View
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Quick-View Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeProduct.name}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  {activeProduct.category}
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  {activeProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
                aria-label="Close product modal"
              >
                ✕
              </button>
            </div>

            <img
              src={activeProduct.image}
              alt={activeProduct.name}
              className="mt-4 h-44 w-full rounded-xl bg-slate-100 object-contain p-4"
            />

            <p className="mt-4 text-sm text-slate-600">
              {activeProduct.description}
            </p>

            {stockNotice && (
              <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {stockNotice}
              </p>
            )}

            <div className="mt-4">
              <p className="text-xs font-semibold text-slate-700">Colour</p>
              <div className="mt-2 flex items-center gap-2">
                {activeProduct.colours.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSelectedColour(hex)}
                    aria-label={`Select colour ${hex}`}
                    className={`h-6 w-6 cursor-pointer rounded-full border-2 ${
                      selectedColour === hex
                        ? 'border-indigo-600 ring-2 ring-indigo-200'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">Size</p>
                <span
                  className={`text-xs font-semibold ${
                    (activeVariant?.stock ?? 0) > 0
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}
                >
                  {(activeVariant?.stock ?? 0) > 0
                    ? `${activeVariant.stock} available`
                    : 'Out of stock'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeProduct.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold ${
                      selectedSize === size
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="text-xl font-bold text-slate-900">
                ₹{(activeVariant?.price ?? activeProduct.price).toLocaleString('en-IN')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleToggleWishlist(activeProduct, activeVariant?._id || null)
                  }
                  className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300"
                >
                  {getWishlistItemForProduct(activeProduct.id)
                    ? '♥ Wishlisted'
                    : '♡ Wishlist'}
                </button>
                <button
                  type="button"
                  disabled={(activeVariant?.stock ?? 0) <= 0}
                  onClick={handleAddToCart}
                  className="cursor-pointer rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {(activeVariant?.stock ?? 0) <= 0 ? 'Out of Stock' : 'Add to Cart'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Cart"
        >
          <div className="flex h-full w-full max-w-sm flex-col bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-bold text-slate-900">Your Cart</h3>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="cursor-pointer rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
                aria-label="Close cart"
              >
                ✕
              </button>
            </div>

            {(stockNotice || hasStockIssue) && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {stockNotice ||
                  'One or more items in your cart are out of stock or exceed available quantity.'}
              </div>
            )}

            <div className="flex-1 space-y-4 overflow-y-auto py-4">
              {validating && (
                <p className="text-xs text-slate-400">Checking live stock...</p>
              )}
              {cartItems.length === 0 ? (
                <p className="text-sm text-slate-500">Your cart is empty.</p>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={`${item.id}-${item.colour}-${item.size}`}
                    className={`rounded-xl border p-3 ${
                      item.stockError
                        ? 'border-rose-300 bg-rose-50/40'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-14 w-14 shrink-0 rounded-lg bg-slate-100 object-contain p-1.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Size: {item.size} · Stock: {item.availableStock ?? '—'}
                        </p>
                        <p className="mt-1 text-xs font-bold text-slate-800">
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.id, item.colour, item.size, -1)
                          }
                          className="h-7 w-7 cursor-pointer rounded border border-slate-200 text-xs font-bold"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.id, item.colour, item.size, 1)
                          }
                          className="h-7 w-7 cursor-pointer rounded border border-slate-200 text-xs font-bold"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.id, item.colour, item.size)
                        }
                        className="cursor-pointer text-xs font-medium text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                    {item.stockError && (
                      <p className="mt-2 text-xs font-semibold text-rose-600">
                        {item.stockError}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <button
                type="button"
                disabled={cartItems.length === 0 || hasStockIssue || validating}
                onClick={handleProceedToCheckout}
                className="mt-4 w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HomePage;
