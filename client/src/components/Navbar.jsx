import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

function Navbar() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const query = searchParams.get('q') || '';
  const { isAuthenticated, logout } = useAuth();
  const { totalCount, setIsCartOpen } = useCart();
  const { wishlistCount } = useWishlist();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    if (location.pathname !== '/') {
      navigate(value.trim() ? `/?q=${encodeURIComponent(value)}` : '/');
      return;
    }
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
    setMenuOpen(false);
    if (location.pathname !== '/') {
      navigate(query.trim() ? `/?q=${encodeURIComponent(query)}` : '/');
      return;
    }
    const featuredEl = document.getElementById('featured');
    if (featuredEl) {
      featuredEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSectionLink = (sectionId) => {
    setMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3.5 py-3 sm:px-6 sm:py-3.5 lg:px-8">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            C
          </span>
          <span>CartNova</span>
        </Link>

        {/* Desktop & Tablet Search */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 md:block"
        >
          <input
            type="search"
            value={query}
            onChange={handleSearchChange}
            placeholder="Search products, brands, categories..."
            aria-label="Search products"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </form>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-3 text-sm font-medium text-slate-600 lg:flex xl:gap-5">
          <Link to="/" className="transition-colors hover:text-slate-900">
            Home
          </Link>
          <button
            type="button"
            onClick={() => handleSectionLink('categories')}
            className="cursor-pointer transition-colors hover:text-slate-900"
          >
            Categories
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('featured')}
            className="cursor-pointer transition-colors hover:text-slate-900"
          >
            Featured
          </button>
          <Link
            to="/wishlist"
            className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:text-slate-900"
          >
            Wishlist ({wishlistCount})
          </Link>
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:text-slate-900"
          >
            Cart ({totalCount})
          </button>
          {isAuthenticated ? (
            <div className="flex items-center gap-2.5">
              <Link
                to="/dashboard"
                className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-indigo-300 hover:text-slate-900"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 transition hover:border-rose-300 hover:text-rose-600"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="whitespace-nowrap rounded-lg bg-indigo-600 px-3.5 py-1.5 text-white transition hover:bg-indigo-500"
            >
              Login
            </Link>
          )}
        </nav>

        {/* Mobile & Tablet Compact Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 lg:hidden">
          {!isAuthenticated && (
            <Link
              to="/login"
              className="whitespace-nowrap rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 sm:px-3.5 sm:text-sm"
            >
              Login
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-slate-900 sm:px-3 sm:text-sm"
            aria-label={`Open cart, ${totalCount} items`}
          >
            Cart ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50"
          >
            {menuOpen ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" x2="20" y1="6" y2="6" />
                <line x1="4" x2="20" y1="12" y2="12" />
                <line x1="4" x2="20" y1="18" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="border-t border-slate-100 px-3.5 py-2.5 md:hidden">
        <form onSubmit={handleSearchSubmit}>
          <input
            type="search"
            value={query}
            onChange={handleSearchChange}
            placeholder="Search products, brands, categories..."
            aria-label="Search products"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </form>
      </div>

      {/* Mobile & Tablet Hamburger Drawer */}
      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 shadow-md lg:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1 text-sm font-medium text-slate-700">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-slate-50"
            >
              Home
            </Link>
            <button
              type="button"
              onClick={() => handleSectionLink('categories')}
              className="cursor-pointer rounded-lg px-3 py-2.5 text-left hover:bg-slate-50"
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('featured')}
              className="cursor-pointer rounded-lg px-3 py-2.5 text-left hover:bg-slate-50"
            >
              Featured
            </button>
            <Link
              to="/wishlist"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-slate-50"
            >
              Wishlist ({wishlistCount})
            </Link>
            {isAuthenticated && (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 hover:bg-slate-50"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="cursor-pointer rounded-lg px-3 py-2.5 text-left text-rose-600 hover:bg-rose-50"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export default Navbar;
