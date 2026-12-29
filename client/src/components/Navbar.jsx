import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

function Navbar() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const { user, isAuthenticated, logout } = useAuth();
  const { totalCount, setIsCartOpen } = useCart();
  const { wishlistCount } = useWishlist();

  const handleSearchChange = (e) => {
    const value = e.target.value;
    const next = new URLSearchParams(searchParams);
    if (value.trim()) {
      next.set('q', value);
    } else {
      next.delete('q');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const featuredEl = document.getElementById('featured');
    if (featuredEl) {
      featuredEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            C
          </span>
          <span>CartNova</span>
        </Link>

        <form onSubmit={handleSearchSubmit} className="hidden max-w-md flex-1 md:block">
          <input
            type="search"
            value={query}
            onChange={handleSearchChange}
            placeholder="Search products, brands, categories..."
            aria-label="Search products"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </form>

        <nav className="flex items-center gap-5 text-sm font-medium text-slate-600">
          <Link to="/" className="transition-colors hover:text-slate-900">
            Home
          </Link>
          <a href="#categories" className="hidden transition-colors hover:text-slate-900 sm:inline">
            Categories
          </a>
          <a href="#featured" className="hidden transition-colors hover:text-slate-900 sm:inline">
            Featured
          </a>
          <Link
            to="/wishlist"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:text-slate-900"
          >
            Wishlist ({wishlistCount})
          </Link>
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:text-slate-900"
          >
            Cart ({totalCount})
          </button>
          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:text-slate-900"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={logout}
                className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-rose-300 hover:text-rose-600"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-white transition hover:bg-indigo-500"
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
