import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { fetchProfileApi, placeOrderApi } from '../services/api';

const EMPTY_ADDRESS = {
  fullName: '',
  email: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  country: 'India',
  postalCode: '',
};

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

function CheckoutPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const {
    items,
    hasStockIssue,
    validating,
    validateCart,
    clearCart,
  } = useCart();

  const [shipping, setShipping] = useState(EMPTY_ADDRESS);
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billing, setBilling] = useState(EMPTY_ADDRESS);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstDetails, setGstDetails] = useState({
    businessName: '',
    gstin: '',
    businessAddress: '',
    state: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (items.length > 0) {
      validateCart(items);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchProfileApi()
      .then(({ profile }) => {
        setShipping((prev) => ({
          ...prev,
          fullName: profile.shippingAddress?.fullName || profile.name || '',
          email: profile.email || '',
          phone: profile.shippingAddress?.phone || profile.phone || '',
          addressLine1: profile.shippingAddress?.addressLine1 || '',
          addressLine2: profile.shippingAddress?.addressLine2 || '',
          city: profile.shippingAddress?.city || '',
          state: profile.shippingAddress?.state || '',
          country: profile.shippingAddress?.country || 'India',
          postalCode: profile.shippingAddress?.postalCode || '',
        }));
        if (profile.billingAddress?.addressLine1) {
          setBilling({
            fullName: profile.billingAddress.fullName || profile.name || '',
            email: profile.email || '',
            phone: profile.billingAddress.phone || profile.phone || '',
            addressLine1: profile.billingAddress.addressLine1 || '',
            addressLine2: profile.billingAddress.addressLine2 || '',
            city: profile.billingAddress.city || '',
            state: profile.billingAddress.state || '',
            country: profile.billingAddress.country || 'India',
            postalCode: profile.billingAddress.postalCode || '',
          });
        }
        if (profile.gstDetails?.enabled) {
          setGstEnabled(true);
          setGstDetails({
            businessName: profile.gstDetails.businessName || '',
            gstin: profile.gstDetails.gstin || '',
            businessAddress: profile.gstDetails.businessAddress || '',
            state: profile.gstDetails.state || '',
          });
        }
      })
      .catch(() => {
        if (user) {
          setShipping((prev) => ({
            ...prev,
            fullName: user.name || '',
            email: user.email || '',
          }));
        }
      });
  }, [isAuthenticated, user]);

  const summary = useMemo(() => {
    const mrpTotal = items.reduce(
      (sum, i) => sum + (i.mrp || i.price) * i.quantity,
      0
    );
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const taxAmount = Math.round(subtotal * 0.18);
    const shippingCharges = subtotal > 0 && subtotal < 999 ? 79 : 0;
    const finalPayable = subtotal + taxAmount + shippingCharges;
    return { mrpTotal, subtotal, taxAmount, shippingCharges, finalPayable };
  }, [items]);

  if (authLoading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading checkout...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to Checkout</h1>
        <p className="mt-2 text-sm text-slate-600">
          Please log in with your email OTP to complete your order and track delivery.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Log In to Continue
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-600">Add products before proceeding to checkout.</p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  const validateForm = () => {
    const reqFields = [
      ['fullName', 'Customer name'],
      ['email', 'Email address'],
      ['phone', 'Mobile number'],
      ['addressLine1', 'Shipping address'],
      ['city', 'City'],
      ['state', 'State'],
      ['country', 'Country'],
      ['postalCode', 'PIN code'],
    ];
    for (const [k, label] of reqFields) {
      if (!shipping[k]?.trim()) {
        return `${label} is required`;
      }
    }
    if (!sameAsShipping) {
      for (const [k, label] of reqFields) {
        const bVal = k === 'email' ? billing.email || shipping.email : billing[k];
        if (!bVal?.trim()) {
          return `Billing ${label.toLowerCase()} is required`;
        }
      }
    }
    if (gstEnabled) {
      if (
        !gstDetails.businessName.trim() ||
        !gstDetails.businessAddress.trim() ||
        !gstDetails.state.trim() ||
        !GSTIN_REGEX.test(gstDetails.gstin.trim().toUpperCase())
      ) {
        return 'Please enter valid Business Name, 15-character GSTIN, Business Address, and State.';
      }
    }
    return null;
  };

  const handleSimulateOrder = async (simulationResult) => {
    setError('');
    const validationErr = validateForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSubmitting(true);
    try {
      const stockCheck = await validateCart(items);
      if (stockCheck.hasStockIssue) {
        const msg =
          stockCheck.items.find((i) => i.stockError)?.stockError ||
          'One or more items are out of stock. Order cannot be placed.';
        setError(msg);
        setSubmitting(false);
        return;
      }

      const resolvedBilling = sameAsShipping
        ? shipping
        : { ...billing, email: billing.email || shipping.email };

      const data = await placeOrderApi({
        items: items.map((i) => ({
          id: i.id,
          variantId: i.variantId,
          colour: i.colour,
          size: i.size,
          quantity: i.quantity,
        })),
        shippingAddress: shipping,
        billingAddress: resolvedBilling,
        sameAsShipping,
        gstDetails: gstEnabled
          ? {
              enabled: true,
              businessName: gstDetails.businessName.trim(),
              gstin: gstDetails.gstin.trim().toUpperCase(),
              businessAddress: gstDetails.businessAddress.trim(),
              state: gstDetails.state.trim(),
            }
          : { enabled: false },
        simulationResult,
      });

      if (simulationResult === 'Success') {
        clearCart();
      }
      navigate('/order-confirmation', {
        replace: true,
        state: { order: data.order, message: data.message },
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not complete order.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderAddressFields = (addr, setAddr, prefix) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label className="block text-xs font-semibold text-slate-700">Customer Name *</label>
        <input
          type="text"
          value={addr.fullName}
          onChange={(e) => setAddr({ ...addr, fullName: e.target.value })}
          placeholder="Full name"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700">Email Address *</label>
        <input
          type="email"
          value={addr.email}
          onChange={(e) => setAddr({ ...addr, email: e.target.value })}
          placeholder="you@example.com"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700">Mobile Number *</label>
        <input
          type="tel"
          value={addr.phone}
          onChange={(e) => setAddr({ ...addr, phone: e.target.value })}
          placeholder="10-digit mobile number"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700">PIN Code *</label>
        <input
          type="text"
          value={addr.postalCode}
          onChange={(e) => setAddr({ ...addr, postalCode: e.target.value })}
          placeholder="560001"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-xs font-semibold text-slate-700">{prefix} Address *</label>
        <input
          type="text"
          value={addr.addressLine1}
          onChange={(e) => setAddr({ ...addr, addressLine1: e.target.value })}
          placeholder="House no., street, area"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700">City *</label>
        <input
          type="text"
          value={addr.city}
          onChange={(e) => setAddr({ ...addr, city: e.target.value })}
          placeholder="City"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700">State *</label>
        <input
          type="text"
          value={addr.state}
          onChange={(e) => setAddr({ ...addr, state: e.target.value })}
          placeholder="State"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700">Country *</label>
        <input
          type="text"
          value={addr.country}
          onChange={(e) => setAddr({ ...addr, country: e.target.value })}
          placeholder="India"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Checkout</h1>
        <Link to="/" className="text-sm font-semibold text-indigo-600 hover:underline">
          Continue Shopping
        </Link>
      </div>

      {(hasStockIssue || error) && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error ||
            items.find((i) => i.stockError)?.stockError ||
            'Out-of-stock notification: one or more items cannot be ordered.'}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Shipping & Customer Details */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Customer & Shipping Address
            </h2>
            {renderAddressFields(shipping, setShipping, 'Shipping')}
          </section>

          {/* Billing Address */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Billing Address</h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sameAsShipping}
                  onChange={(e) => setSameAsShipping(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Same as shipping address
              </label>
            </div>
            {!sameAsShipping && (
              <div className="mt-4">
                {renderAddressFields(billing, setBilling, 'Billing')}
              </div>
            )}
          </section>

          {/* Optional GST Details */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">GST Details (Optional)</h2>
                <p className="text-xs text-slate-500">
                  Include GSTIN on your order and tax invoice.
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Add GSTIN
              </label>
            </div>

            {gstEnabled && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Business Name *</label>
                  <input
                    type="text"
                    value={gstDetails.businessName}
                    onChange={(e) =>
                      setGstDetails({ ...gstDetails, businessName: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">GSTIN *</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstDetails.gstin}
                    onChange={(e) =>
                      setGstDetails({
                        ...gstDetails,
                        gstin: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="29AABCC1234D1Z5"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Business Address *</label>
                  <input
                    type="text"
                    value={gstDetails.businessAddress}
                    onChange={(e) =>
                      setGstDetails({ ...gstDetails, businessAddress: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Registered State *</label>
                  <input
                    type="text"
                    value={gstDetails.state}
                    onChange={(e) =>
                      setGstDetails({ ...gstDetails, state: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Order Summary & Payment Simulation */}
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {items.map((item) => (
              <div
                key={`${item.id}-${item.colour}-${item.size}`}
                className="py-3 text-sm"
              >
                <div className="flex justify-between gap-2 font-semibold text-slate-900">
                  <span>{item.name}</span>
                  <span>₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.colourName || item.colour} · Size: {item.size} · Qty: {item.quantity}
                </p>
                <p className="text-xs text-slate-500">
                  MRP: ₹{(item.mrp || item.price).toLocaleString('en-IN')} · Offer: ₹
                  {item.price.toLocaleString('en-IN')}
                </p>
                {item.stockError && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">
                    {item.stockError}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>₹{summary.subtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST / Tax (18%)</span>
              <span>₹{summary.taxAmount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping Charges</span>
              <span>
                {summary.shippingCharges === 0
                  ? 'Free'
                  : `₹${summary.shippingCharges}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Final Payable</span>
              <span>₹{summary.finalPayable.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Complete Order (Payment Simulation)
            </p>
            <button
              type="button"
              disabled={submitting || validating || hasStockIssue}
              onClick={() => handleSimulateOrder('Success')}
              className="w-full cursor-pointer rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              {submitting ? 'Processing...' : 'Payment Success'}
            </button>
            <button
              type="button"
              disabled={submitting || validating || hasStockIssue}
              onClick={() => handleSimulateOrder('Failed')}
              className="w-full cursor-pointer rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Payment Failed
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default CheckoutPage;
