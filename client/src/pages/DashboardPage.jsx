import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import {
  downloadOrderInvoicePdf,
  fetchCustomerDashboardApi,
  fetchCustomerOrdersApi,
  fetchProfileApi,
  updateProfileApi,
} from '../services/api';
import { resolveProductImage } from '../utils/productImages';

function DashboardPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading, logout } = useAuth();
  const {
    items: wishlistItems,
    removeFromWishlist,
    moveToCart,
  } = useWishlist();

  const [tab, setTab] = useState('overview'); // 'overview' | 'orders' | 'wishlist' | 'profile'
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState(null);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    Promise.all([
      fetchCustomerDashboardApi(),
      fetchCustomerOrdersApi(),
      fetchProfileApi(),
    ])
      .then(([dashData, ordersData, profData]) => {
        setSummary(dashData);
        setOrders(ordersData.orders || []);
        setProfile(profData.profile);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  if (authLoading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading dashboard...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">User Dashboard</h1>
        <p className="mt-2 text-sm text-slate-600">
          Please log in to view your orders, invoices, wishlist, and profile.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Log In
        </Link>
      </div>
    );
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      const data = await updateProfileApi({
        name: profile.name,
        phone: profile.phone,
        billingAddress: profile.billingAddress,
        shippingAddress: profile.shippingAddress,
        gstDetails: profile.gstDetails,
      });
      setProfile(data.profile);
      setProfileMsg('Profile saved successfully.');
    } catch (err) {
      setProfileErr(err?.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-slate-500">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-rose-300 hover:text-rose-600"
        >
          Logout
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          ['overview', 'Overview'],
          ['orders', `My Orders (${orders.length})`],
          ['wishlist', `Wishlist (${wishlistItems.length})`],
          ['profile', 'Profile & Addresses'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 10.1 Overview */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {[
              ['Total Successful Orders', summary?.totalSuccessfulOrders ?? 0],
              ['Processing Orders', summary?.processingOrders ?? 0],
              ['Shipped Orders', summary?.shippedOrders ?? 0],
              ['Delivered Orders', summary?.deliveredOrders ?? 0],
              ['Wishlist Items', wishlistItems.length],
            ].map(([label, val]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{val}</p>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Recent Orders</h2>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline"
              >
                View all
              </button>
            </div>
            {!summary?.recentOrders?.length ? (
              <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {summary.recentOrders.map((o) => (
                  <div
                    key={o._id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{o.orderNumber}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(o.createdAt).toLocaleDateString('en-IN')} · {o.itemsCount} item(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-900">
                        ₹{o.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {o.orderStatus}
                      </span>
                      <Link
                        to={`/orders/${o._id}`}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        View order
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 10.2 My Orders Table */}
      {tab === 'orders' && (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          {orders.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No orders found.
            </p>
          ) : (
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Order Date</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Total Amount</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3">Order Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(o.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {o.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      ₹{o.totalAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          o.paymentStatus === 'Success'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {o.orderStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/orders/${o._id}`}
                          className="text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          View order
                        </Link>
                        {o.invoiceAvailable && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadOrderInvoicePdf(o._id, o.invoiceNumber)
                            }
                            className="cursor-pointer text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            Download invoice
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* 10.6 Wishlist */}
      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {wishlistItems.length === 0 ? (
            <p className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Your wishlist is empty.
            </p>
          ) : (
            wishlistItems.map((item) => (
              <div
                key={item._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <img
                    src={resolveProductImage(item.image, item.category)}
                    alt={item.name}
                    className="h-36 w-full rounded-xl bg-slate-100 object-contain p-3"
                  />
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    ₹{Number(item.currentPrice || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {!item.isActive
                      ? 'Inactive'
                      : item.inStock
                      ? `In Stock (${item.stock})`
                      : 'Out of Stock'}
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={!item.isActive || !item.inStock}
                    onClick={() => moveToCart(item._id)}
                    className="flex-1 cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    Move to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromWishlist(item._id)}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 10.7 Profile Management */}
      {tab === 'profile' && profile && (
        <form
          onSubmit={handleSaveProfile}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
        >
          {profileMsg && (
            <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
              {profileMsg}
            </div>
          )}
          {profileErr && (
            <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {profileErr}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Name</label>
              <input
                type="text"
                value={profile.name || ''}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Registered Email (Read-only)
              </label>
              <input
                type="email"
                readOnly
                value={profile.email || ''}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Mobile</label>
              <input
                type="tel"
                value={profile.phone || ''}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Shipping Address</h3>
              {['addressLine1', 'city', 'state', 'postalCode', 'country'].map((f) => (
                <input
                  key={f}
                  type="text"
                  placeholder={f}
                  value={profile.shippingAddress?.[f] || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      shippingAddress: {
                        ...profile.shippingAddress,
                        [f]: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              ))}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Billing Address</h3>
              {['addressLine1', 'city', 'state', 'postalCode', 'country'].map((f) => (
                <input
                  key={f}
                  type="text"
                  placeholder={f}
                  value={profile.billingAddress?.[f] || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      billingAddress: {
                        ...profile.billingAddress,
                        [f]: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <input
                type="checkbox"
                checked={Boolean(profile.gstDetails?.enabled)}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    gstDetails: {
                      ...profile.gstDetails,
                      enabled: e.target.checked,
                    },
                  })
                }
              />
              Save GST Details
            </label>
            {profile.gstDetails?.enabled && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Business Name"
                  value={profile.gstDetails.businessName || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      gstDetails: { ...profile.gstDetails, businessName: e.target.value },
                    })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="GSTIN"
                  value={profile.gstDetails.gstin || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      gstDetails: {
                        ...profile.gstDetails,
                        gstin: e.target.value.toUpperCase(),
                      },
                    })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  type="text"
                  placeholder="Business Address"
                  value={profile.gstDetails.businessAddress || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      gstDetails: {
                        ...profile.gstDetails,
                        businessAddress: e.target.value,
                      },
                    })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="State"
                  value={profile.gstDetails.state || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      gstDetails: { ...profile.gstDetails, state: e.target.value },
                    })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="cursor-pointer rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}
    </div>
  );
}

export default DashboardPage;
