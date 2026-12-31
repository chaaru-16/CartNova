import axios from 'axios';

const AUTH_TOKEN_KEY = 'cartnova_token';

const rawApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const baseURL = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getApiErrorMessage = (err, fallback) => {
  if (err?.response?.data?.message) {
    return err.response.data.message;
  }
  if (!err?.response || err.code === 'ERR_NETWORK' || err.response.status >= 500) {
    return 'Cannot reach the server. Please check your connection or backend service and try again.';
  }
  return fallback;
};

export const getStoredToken = () => localStorage.getItem(AUTH_TOKEN_KEY);
export const setStoredToken = (token) => localStorage.setItem(AUTH_TOKEN_KEY, token);
export const clearStoredToken = () => localStorage.removeItem(AUTH_TOKEN_KEY);

export const checkHealth = async () => {
  const { data } = await api.get('/health');
  return data;
};

export const requestLoginOtp = async (email) => {
  const { data } = await api.post('/auth/login/request-otp', { email });
  return data;
};

export const verifyLoginOtp = async (email, otp) => {
  const { data } = await api.post('/auth/login/verify-otp', { email, otp });
  return data;
};

export const requestRegisterOtp = async (name, email) => {
  const { data } = await api.post('/auth/register/request-otp', { name, email });
  return data;
};

export const verifyRegisterOtp = async ({ name, email, otp, phone }) => {
  const { data } = await api.post('/auth/register/verify-otp', {
    name,
    email,
    otp,
    phone,
  });
  return data;
};

export const fetchCustomerProfile = async () => {
  const { data } = await api.get('/auth/me');
  return data;
};

export const logoutCustomerApi = async () => {
  const { data } = await api.post('/auth/logout');
  return data;
};

export const fetchProducts = async () => {
  const { data } = await api.get('/products');
  return data;
};

export const fetchWishlist = async () => {
  const { data } = await api.get('/wishlist');
  return data;
};

export const addToWishlistApi = async (productId, variantId = null) => {
  const { data } = await api.post('/wishlist', { productId, variantId });
  return data;
};

export const removeFromWishlistApi = async (itemId) => {
  const { data } = await api.delete(`/wishlist/${itemId}`);
  return data;
};

export const moveWishlistToCartApi = async (itemId) => {
  const { data } = await api.post(`/wishlist/${itemId}/move-to-cart`);
  return data;
};

// Cart & Stock Validation
export const validateCartStockApi = async (items) => {
  const { data } = await api.post('/cart/validate', { items });
  return data;
};

// Checkout & Orders
export const placeOrderApi = async (payload) => {
  const { data } = await api.post('/orders', payload);
  return data;
};

export const fetchCustomerDashboardApi = async () => {
  const { data } = await api.get('/orders/dashboard');
  return data;
};

export const fetchCustomerOrdersApi = async () => {
  const { data } = await api.get('/orders');
  return data;
};

export const fetchCustomerOrderByIdApi = async (orderId) => {
  const { data } = await api.get(`/orders/${orderId}`);
  return data;
};

export const downloadOrderInvoicePdf = async (orderId, invoiceNumber) => {
  const response = await api.get(`/orders/${orderId}/invoice`, {
    responseType: 'blob',
  });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `${invoiceNumber || 'invoice'}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};

// Customer Profile
export const fetchProfileApi = async () => {
  const { data } = await api.get('/profile');
  return data;
};

export const updateProfileApi = async (profilePayload) => {
  const { data } = await api.put('/profile', profilePayload);
  return data;
};

// Admin Auth & Management
const ADMIN_TOKEN_KEY = 'cartnova_admin_token';
export const getAdminToken = () => localStorage.getItem(ADMIN_TOKEN_KEY);
export const setAdminToken = (t) => localStorage.setItem(ADMIN_TOKEN_KEY, t);
export const clearAdminToken = () => localStorage.removeItem(ADMIN_TOKEN_KEY);

const adminHeaders = () => ({
  headers: { Authorization: `Bearer ${getAdminToken()}` },
});

export const requestAdminLoginOtpApi = async (email) => {
  const { data } = await api.post('/admin/auth/login/request-otp', { email });
  return data;
};

export const verifyAdminLoginOtpApi = async (email, otp) => {
  const { data } = await api.post('/admin/auth/login/verify-otp', { email, otp });
  return data;
};

export const fetchAdminProfileApi = async () => {
  const { data } = await api.get('/admin/auth/me', adminHeaders());
  return data;
};

export const logoutAdminApi = async () => {
  const { data } = await api.post('/admin/auth/logout', {}, adminHeaders());
  return data;
};

export const fetchAdminProductsApi = async (params = {}) => {
  const { data } = await api.get('/admin/products', { ...adminHeaders(), params });
  return data;
};

export const createAdminProductApi = async (payload) => {
  const { data } = await api.post('/admin/products', payload, adminHeaders());
  return data;
};

export const updateAdminProductApi = async (productId, payload) => {
  const { data } = await api.put(`/admin/products/${productId}`, payload, adminHeaders());
  return data;
};

export const toggleAdminProductStatusApi = async (productId) => {
  const { data } = await api.patch(`/admin/products/${productId}/toggle`, {}, adminHeaders());
  return data;
};

export const updateAdminVariantStockApi = async (variantId, stock) => {
  const { data } = await api.patch(
    `/admin/variants/${variantId}/stock`,
    { stock },
    adminHeaders()
  );
  return data;
};

export const fetchAdminOrdersApi = async () => {
  const { data } = await api.get('/admin/orders', adminHeaders());
  return data;
};

export const resolveAdminFailedOrderApi = async (orderId, action) => {
  const { data } = await api.patch(
    `/admin/orders/${orderId}/payment`,
    { action },
    adminHeaders()
  );
  return data;
};

export const updateAdminOrderStatusApi = async (orderId, payload) => {
  const { data } = await api.patch(
    `/admin/orders/${orderId}/status`,
    payload,
    adminHeaders()
  );
  return data;
};

export const fetchAdminUsersApi = async (params = {}) => {
  const { data } = await api.get('/admin/users', { ...adminHeaders(), params });
  return data;
};

export const fetchAdminUserDetailsApi = async (userId) => {
  const { data } = await api.get(`/admin/users/${userId}`, adminHeaders());
  return data;
};

export const toggleAdminUserStatusApi = async (userId) => {
  const { data } = await api.patch(`/admin/users/${userId}/status`, {}, adminHeaders());
  return data;
};

export const fetchAdminSalesApi = async () => {
  const { data } = await api.get('/admin/sales', adminHeaders());
  return data;
};

export const fetchAdminSettingsApi = async () => {
  const { data } = await api.get('/admin/settings', adminHeaders());
  return data;
};

export const updateAdminSettingsApi = async (payload) => {
  const { data } = await api.put('/admin/settings', payload, adminHeaders());
  return data;
};

export default api;
