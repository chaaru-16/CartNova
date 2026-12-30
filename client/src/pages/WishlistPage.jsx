import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { resolveProductImage } from '../utils/productImages';

function WishlistPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { setIsCartOpen } = useCart();
  const { items, loading, removeFromWishlist, moveToCart } = useWishlist();
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  if (authLoading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading your wishlist...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Your Wishlist</h1>
        <p className="mt-2 text-sm text-slate-600">
          Please log in to view and manage your saved wishlist items across sessions.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/login"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Log In to View Wishlist
          </Link>
          <Link
            to="/"
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  const handleMoveToCart = async (itemId) => {
    setBusyId(itemId);
    setError('');
    setFeedback('');
    try {
      await moveToCart(itemId);
      setFeedback('Item moved to your cart.');
      setIsCartOpen(true);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Could not move item to cart.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (itemId) => {
    setBusyId(itemId);
    setError('');
    setFeedback('');
    try {
      await removeFromWishlist(itemId);
      setFeedback('Removed from wishlist.');
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Could not remove item from wishlist.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Wishlist</h1>
          <p className="mt-1 text-sm text-slate-500">
            {items.length} saved item(s) associated with your account
          </p>
        </div>
        <Link
          to="/"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Back to Store
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading saved items...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">Your wishlist is empty.</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const canMove = item.isActive && item.inStock;
            return (
              <article
                key={item._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <img
                    src={resolveProductImage(item.image, item.category)}
                    alt={item.name}
                    className="h-40 w-full rounded-xl bg-slate-100 object-contain p-3"
                  />
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                      {item.category || 'Product'}
                    </span>
                    {!item.isActive ? (
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        Inactive
                      </span>
                    ) : item.inStock ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        In Stock ({item.stock})
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        Out of Stock
                      </span>
                    )}
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                    {item.name}
                  </h2>

                  {item.unavailableReason && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {item.unavailableReason}
                    </p>
                  )}

                  <p className="mt-3 text-lg font-bold text-slate-900">
                    ₹{Number(item.currentPrice || 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={!canMove || busyId === item._id}
                    onClick={() => handleMoveToCart(item._id)}
                    className="flex-1 cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {busyId === item._id ? 'Moving...' : 'Move to Cart'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item._id}
                    onClick={() => handleRemove(item._id)}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default WishlistPage;
