import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  clearAdminToken,
  createAdminProductApi,
  fetchAdminOrdersApi,
  fetchAdminProductsApi,
  fetchAdminProfileApi,
  fetchAdminSalesApi,
  fetchAdminSettingsApi,
  fetchAdminUserDetailsApi,
  fetchAdminUsersApi,
  getAdminToken,
  logoutAdminApi,
  resolveAdminFailedOrderApi,
  toggleAdminProductStatusApi,
  toggleAdminUserStatusApi,
  updateAdminOrderStatusApi,
  updateAdminProductApi,
  updateAdminSettingsApi,
  updateAdminVariantStockApi,
} from '../services/api';
import { resolveProductImage } from '../utils/productImages';

const EMPTY_PRODUCT_FORM = {
  name: '',
  description: '',
  category: 'Apparel',
  image: '/assets/crewneck.svg',
  basePrice: 999,
  discountPrice: '',
  isActive: true,
  variants: [{ colour: 'Black', colourHex: '#1e293b', size: 'M', stock: 10 }],
};

function AdminDashboardPage() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);
  const [tab, setTab] = useState('orders'); // 'orders' | 'products' | 'users' | 'sales' | 'settings'
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Orders & Shipped popup
  const [orders, setOrders] = useState([]);
  const [shipModalOrder, setShipModalOrder] = useState(null);
  const [trackingId, setTrackingId] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');

  // Products & Variants
  const [products, setProducts] = useState([]);
  const [prodQuery, setProdQuery] = useState('');
  const [prodStatusFilter, setProdStatusFilter] = useState('');
  const [prodSort, setProdSort] = useState('newest');
  const [stockDrafts, setStockDrafts] = useState({});
  const [productModal, setProductModal] = useState(null); // null | { mode: 'create'|'edit', id?: string }
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);

  // Users
  const [users, setUsers] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [selectedUserDetails, setSelectedUserDetails] = useState(null);

  // Sales
  const [sales, setSales] = useState(null);

  // Settings
  const [settings, setSettings] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [prof, ordData, prodData, userData, salesData, setData] =
        await Promise.all([
          fetchAdminProfileApi(),
          fetchAdminOrdersApi(),
          fetchAdminProductsApi({
            q: prodQuery,
            status: prodStatusFilter,
            sort: prodSort,
          }),
          fetchAdminUsersApi({ q: userQuery, status: userStatusFilter }),
          fetchAdminSalesApi(),
          fetchAdminSettingsApi(),
        ]);

      setAdmin(prof.admin);
      setOrders(ordData.orders || []);
      setProducts(prodData.products || []);
      setUsers(userData.users || []);
      setSales(salesData);
      setSettings({ otp: setData.otp, autoDelivery: setData.autoDelivery });

      const drafts = {};
      for (const p of prodData.products || []) {
        for (const v of p.variants || []) {
          drafts[v._id] = v.stock;
        }
      }
      setStockDrafts(drafts);
    } catch {
      clearAdminToken();
      navigate('/admin/login', { replace: true });
    }
  }, [navigate, prodQuery, prodStatusFilter, prodSort, userQuery, userStatusFilter]);

  useEffect(() => {
    if (!getAdminToken()) {
      navigate('/admin/login', { replace: true });
      return;
    }
    loadAll();
  }, [loadAll, navigate]);

  const handleResolveFailed = async (orderId, action) => {
    setError('');
    setMessage('');
    try {
      await resolveAdminFailedOrderApi(orderId, action);
      setMessage(`Order updated to ${action}.`);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update order.');
    }
  };

  const handleOrderStatusSelect = async (order, nextStatus) => {
    if (nextStatus === 'Shipped') {
      setShipModalOrder(order);
      setTrackingId(order.trackingId || '');
      setTrackingUrl(order.trackingUrl || '');
      return;
    }
    setError('');
    setMessage('');
    try {
      await updateAdminOrderStatusApi(order._id, { orderStatus: nextStatus });
      setMessage(`Order status updated to ${nextStatus}.`);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update order status.');
    }
  };

  const handleSaveShipment = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await updateAdminOrderStatusApi(shipModalOrder._id, {
        orderStatus: 'Shipped',
        trackingId,
        trackingUrl,
      });
      setShipModalOrder(null);
      setMessage('Shipment details saved and order marked Shipped.');
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Invalid shipment tracking details.');
    }
  };

  const handleSaveStock = async (variantId) => {
    setError('');
    setMessage('');
    try {
      await updateAdminVariantStockApi(variantId, Number(stockDrafts[variantId] ?? 0));
      setMessage('Variant stock updated.');
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update stock.');
    }
  };

  const openCreateProduct = () => {
    setProductForm(EMPTY_PRODUCT_FORM);
    setProductModal({ mode: 'create' });
  };

  const openEditProduct = (p) => {
    setProductForm({
      name: p.name,
      description: p.description,
      category: p.category,
      image: p.images?.[0] || '/assets/crewneck.svg',
      basePrice: p.basePrice,
      discountPrice: p.discountPrice ?? '',
      isActive: p.isActive,
      variants: p.variants?.length
        ? p.variants.map((v) => ({
            _id: v._id,
            colour: v.colour,
            colourHex: v.colourHex || '#1e293b',
            size: v.size,
            stock: v.stock,
          }))
        : [{ colour: 'Black', colourHex: '#1e293b', size: 'M', stock: 10 }],
    });
    setProductModal({ mode: 'edit', id: p._id });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload = {
        name: productForm.name,
        description: productForm.description,
        category: productForm.category,
        images: [productForm.image],
        basePrice: Number(productForm.basePrice),
        discountPrice:
          productForm.discountPrice === '' ? null : Number(productForm.discountPrice),
        isActive: productForm.isActive,
        variants: productForm.variants,
      };
      if (productModal.mode === 'create') {
        await createAdminProductApi(payload);
        setMessage('Product created.');
      } else {
        await updateAdminProductApi(productModal.id, payload);
        setMessage('Product updated.');
      }
      setProductModal(null);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save product.');
    }
  };

  const handleToggleProduct = async (productId) => {
    try {
      await toggleAdminProductStatusApi(productId);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not toggle product.');
    }
  };

  const handleViewUser = async (userId) => {
    try {
      const data = await fetchAdminUserDetailsApi(userId);
      setSelectedUserDetails(data);
    } catch {
      // ignore
    }
  };

  const handleToggleUser = async (userId) => {
    try {
      await toggleAdminUserStatusApi(userId);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update user status.');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const data = await updateAdminSettingsApi(settings);
      setSettings({ otp: data.otp, autoDelivery: data.autoDelivery });
      setMessage('Configuration settings saved to MongoDB.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Invalid configuration values.');
    }
  };

  const handleAdminLogout = async () => {
    try {
      await logoutAdminApi();
    } catch {
      // ignore
    }
    clearAdminToken();
    navigate('/admin/login');
  };

  if (!admin) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading admin dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Signed in as {admin.name} ({admin.email})
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <Link
            to="/"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
          >
            Customer Storefront
          </Link>
          <button
            type="button"
            onClick={handleAdminLogout}
            className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Admin Logout
          </button>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          ['orders', `Orders (${orders.length})`],
          ['products', `Products & Stock (${products.length})`],
          ['users', `Users (${users.length})`],
          ['sales', 'Sales Reports'],
          ['settings', 'Configuration Settings'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* TAB 1: ORDERS & SHIPMENT */}
      {tab === 'orders' && (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">All Orders</h2>
            <button
              type="button"
              onClick={loadAll}
              className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline"
            >
              Refresh
            </button>
          </div>
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Order ID</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Amount</th>
                <th className="px-3 py-2.5">Payment</th>
                <th className="px-3 py-2.5">Order Status</th>
                <th className="px-3 py-2.5">Tracking / Auto-Delivery</th>
                <th className="px-3 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o._id}>
                  <td className="px-3 py-3 font-semibold">{o.orderNumber}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    {o.user?.name || o.shippingAddress?.fullName}
                  </td>
                  <td className="px-3 py-3 font-semibold">
                    ₹{o.totalAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        o.paymentStatus === 'Success'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {o.paymentStatus}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold">{o.orderStatus}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">
                    {o.trackingId ? (
                      <div>
                        <span className="font-medium text-slate-800">{o.trackingId}</span>
                        {o.orderStatus === 'Shipped' && o.autoDeliveryScheduledAt && (
                          <p className="text-[11px] text-indigo-600">
                            Auto-delivers:{' '}
                            {new Date(o.autoDeliveryScheduledAt).toLocaleString('en-IN')}
                          </p>
                        )}
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {o.paymentStatus === 'Failed' && o.orderStatus !== 'Cancelled' ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveFailed(o._id, 'Success')}
                          className="cursor-pointer rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Approve Success
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveFailed(o._id, 'Cancelled')}
                          className="cursor-pointer rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <select
                        value={o.orderStatus}
                        onChange={(e) => handleOrderStatusSelect(o, e.target.value)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                      >
                        <option value="On Process">On Process</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* TAB 2: PRODUCT & VARIANT MANAGEMENT */}
      {tab === 'products' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                placeholder="Search products..."
                value={prodQuery}
                onChange={(e) => setProdQuery(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              />
              <select
                value={prodStatusFilter}
                onChange={(e) => setProdStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <select
                value={prodSort}
                onChange={(e) => setProdSort(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="stock_asc">Stock: Low to High</option>
                <option value="stock_desc">Stock: High to Low</option>
              </select>
            </div>
            <button
              type="button"
              onClick={openCreateProduct}
              className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              + Add Product
            </button>
          </div>

          <div className="space-y-4">
            {products.map((p) => (
              <div key={p._id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveProductImage(p.images?.[0], p.category)}
                      alt={p.name}
                      className="h-12 w-12 rounded-lg bg-slate-100 object-contain p-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {p.name}{' '}
                        <span className="text-xs text-slate-500">({p.category})</span>
                      </p>
                      <p className="break-all text-xs text-slate-500">
                        ID: {p._id} · MRP: ₹{p.basePrice} · Offer: ₹{p.offerPrice} · Total Stock:{' '}
                        {p.totalStock} · Created: {new Date(p.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {p.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleProduct(p._id)}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                      {p.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(p.variants || []).map((v) => (
                    <div
                      key={v._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {v.colour} / {v.size}
                        </p>
                        <p className="text-slate-500">SKU: {v.sku}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={stockDrafts[v._id] ?? 0}
                          onChange={(e) =>
                            setStockDrafts({ ...stockDrafts, [v._id]: e.target.value })
                          }
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveStock(v._id)}
                          className="cursor-pointer rounded bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-500"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: USER MANAGEMENT */}
      {tab === 'users' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              placeholder="Search customers..."
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Accounts</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Mobile</th>
                  <th className="px-3 py-2.5">Registered</th>
                  <th className="px-3 py-2.5">Orders</th>
                  <th className="px-3 py-2.5">Purchase Amt</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-3 py-3 font-semibold">{u.name}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{u.email}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">{u.phone || '—'}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      {new Date(u.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-3 py-3 font-semibold">{u.successfulOrdersCount}</td>
                    <td className="px-3 py-3 font-semibold">
                      ₹{u.totalPurchaseAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewUser(u._id)}
                          className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u._id)}
                          className="cursor-pointer text-xs font-semibold text-slate-600 hover:underline"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: SALES REPORTS */}
      {tab === 'sales' && sales && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {[
              ['Total Successful Sales', `₹${sales.summary.totalSuccessfulSales.toLocaleString('en-IN')}`],
              ['Total Orders', sales.summary.totalOrders],
              ['Successful Orders', sales.summary.successfulOrders],
              ['Failed Orders', sales.summary.failedOrders],
              ['Cancelled Orders', sales.summary.cancelledOrders],
            ].map(([label, val]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="font-bold text-slate-900">Product-wise Sales</h3>
              <div className="mt-3 space-y-2 text-xs">
                {sales.productWiseSales.map((p) => (
                  <div key={p.productId} className="flex justify-between border-b border-slate-100 pb-2">
                    <span>{p.productName} (×{p.quantitySold})</span>
                    <span className="font-bold">₹{p.revenue.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="font-bold text-slate-900">Date-wise Sales</h3>
              <div className="mt-3 space-y-2 text-xs">
                {sales.dateWiseSales.map((d) => (
                  <div key={d.date} className="flex justify-between border-b border-slate-100 pb-2">
                    <span>{d.date} ({d.orders} orders)</span>
                    <span className="font-bold">₹{d.sales.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="font-bold text-slate-900">Monthly Sales</h3>
              <div className="mt-3 space-y-2 text-xs">
                {sales.monthlySales.map((m) => (
                  <div key={m.month} className="flex justify-between border-b border-slate-100 pb-2">
                    <span>{m.month} ({m.orders} orders)</span>
                    <span className="font-bold">₹{m.sales.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN CONFIGURATION SETTINGS */}
      {tab === 'settings' && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-lg font-bold text-slate-900">
            OTP & Automatic Delivery Configuration
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Max Invalid OTP Attempts
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={settings.otp.maxAttempts}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    otp: { ...settings.otp, maxAttempts: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Lockout Duration (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={settings.otp.lockoutMinutes}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    otp: { ...settings.otp, lockoutMinutes: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                OTP Expiry (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={settings.otp.expiryMinutes}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    otp: { ...settings.otp, expiryMinutes: Number(e.target.value) },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Automatic Delivery Duration
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={settings.autoDelivery.duration}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    autoDelivery: {
                      ...settings.autoDelivery,
                      duration: Number(e.target.value),
                    },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Automatic Delivery Time Unit
              </label>
              <select
                value={settings.autoDelivery.unit}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    autoDelivery: { ...settings.autoDelivery, unit: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Seconds">Seconds</option>
                <option value="Minutes">Minutes</option>
                <option value="Hours">Hours</option>
                <option value="Days">Days</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Save Configuration
          </button>
        </form>
      )}

      {/* SHIPPED TRACKING POPUP MODAL */}
      {shipModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveShipment}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">
              Mark Order {shipModalOrder.orderNumber} as Shipped
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Shipment Tracking ID *
              </label>
              <input
                type="text"
                required
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
                placeholder="TRK123456789"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Shipment Tracking Link *
              </label>
              <input
                type="url"
                required
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                placeholder="https://track.carrier.com/TRK123456789"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShipModalOrder(null)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save & Mark Shipped
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {productModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">
              {productModal.mode === 'create' ? 'Add Product' : 'Edit Product'}
            </h3>
            <input
              type="text"
              required
              placeholder="Product Name *"
              value={productForm.name}
              onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              placeholder="Description *"
              value={productForm.description}
              onChange={(e) =>
                setProductForm({ ...productForm, description: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Category"
                value={productForm.category}
                onChange={(e) =>
                  setProductForm({ ...productForm, category: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Image URL / Path"
                value={productForm.image}
                onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="MRP"
                value={productForm.basePrice}
                onChange={(e) =>
                  setProductForm({ ...productForm, basePrice: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Offer Price (optional)"
                value={productForm.discountPrice}
                onChange={(e) =>
                  setProductForm({ ...productForm, discountPrice: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Colour / Size / Stock Variants
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setProductForm({
                      ...productForm,
                      variants: [
                        ...productForm.variants,
                        { colour: 'Navy', colourHex: '#0f172a', size: 'L', stock: 5 },
                      ],
                    })
                  }
                  className="cursor-pointer text-xs font-semibold text-indigo-600"
                >
                  + Add Variant
                </button>
              </div>
              {productForm.variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <input
                    type="text"
                    placeholder="Colour"
                    value={v.colour}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], colour: e.target.value };
                      setProductForm({ ...productForm, variants: next });
                    }}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="#Hex"
                    value={v.colourHex}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], colourHex: e.target.value };
                      setProductForm({ ...productForm, variants: next });
                    }}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Size"
                    value={v.size}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], size: e.target.value };
                      setProductForm({ ...productForm, variants: next });
                    }}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Stock"
                    value={v.stock}
                    onChange={(e) => {
                      const next = [...productForm.variants];
                      next[idx] = { ...next[idx], stock: Number(e.target.value) };
                      setProductForm({ ...productForm, variants: next });
                    }}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductModal(null)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* USER DETAILS MODAL */}
      {selectedUserDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl text-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {selectedUserDetails.user.name}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUserDetails(null)}
                className="cursor-pointer text-slate-500"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Email: {selectedUserDetails.user.email} · Phone:{' '}
              {selectedUserDetails.user.phone || '—'}
            </p>
            <div>
              <p className="font-bold">Orders ({selectedUserDetails.orders.length})</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-600">
                {selectedUserDetails.orders.map((o) => (
                  <li key={o._id}>
                    {o.orderNumber} — ₹{o.totalAmount} ({o.paymentStatus} / {o.orderStatus})
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-bold">
                Wishlist ({selectedUserDetails.wishlist.length})
              </p>
              <ul className="mt-1 space-y-1 text-xs text-slate-600">
                {selectedUserDetails.wishlist.map((w) => (
                  <li key={w._id}>{w.name}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;
