import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  downloadOrderInvoicePdf,
  fetchCustomerOrderByIdApi,
} from '../services/api';
import { resolveProductImage } from '../utils/productImages';

function OrderDetailsPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchCustomerOrderByIdApi(id)
      .then((data) => {
        setOrder(data.order);
        setHistory(data.history || []);
      })
      .catch((err) => {
        setError(err?.response?.data?.message || 'Could not load order details.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading order...</div>;
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-rose-600">{error || 'Order not found'}</p>
        <Link
          to="/dashboard"
          className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/dashboard" className="text-xs font-semibold text-indigo-600 hover:underline">
            ← Back to User Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Order {order.orderNumber}
          </h1>
          <p className="text-sm text-slate-500">
            Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              order.paymentStatus === 'Success'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            Payment: {order.paymentStatus}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            Status: {order.orderStatus}
          </span>
          {order.invoiceAvailable && (
            <button
              type="button"
              onClick={() => downloadOrderInvoicePdf(order._id, order.invoiceNumber)}
              className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Download PDF Invoice
            </button>
          )}
        </div>
      </div>

      {/* Items */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">Ordered Products</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {order.items.map((item) => (
            <div key={item._id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <img
                  src={resolveProductImage(item.productImage)}
                  alt={item.productName}
                  className="h-16 w-16 rounded-xl bg-slate-100 object-contain p-2"
                />
                <div>
                  <p className="font-semibold text-slate-900">{item.productName}</p>
                  <p className="text-xs text-slate-500">
                    Colour: {item.colour} · Size: {item.size} · Qty: {item.quantity}
                  </p>
                  <p className="text-xs text-slate-500">
                    MRP: ₹{item.mrp.toLocaleString('en-IN')} · Offer: ₹
                    {item.unitPrice.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <p className="font-bold text-slate-900">
                ₹{item.totalPrice.toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-1 border-t border-slate-200 pt-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>₹{order.subtotal.toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GST / Tax</span>
            <span>₹{order.taxAmount.toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Shipping</span>
            <span>{order.shippingFee === 0 ? 'Free' : `₹${order.shippingFee}`}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-slate-900">
            <span>Total</span>
            <span>₹{order.totalAmount.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </section>

      {/* Addresses & GST */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs text-sm">
          <h2 className="font-bold text-slate-900">Shipping Address</h2>
          <p className="mt-2 font-medium">{order.shippingAddress.fullName}</p>
          <p className="text-slate-600">{order.shippingAddress.addressLine1}</p>
          <p className="text-slate-600">
            {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
            {order.shippingAddress.postalCode}
          </p>
          <p className="text-slate-600">{order.shippingAddress.country}</p>
          <p className="mt-1 text-slate-500">Phone: {order.shippingAddress.phone}</p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs text-sm">
          <h2 className="font-bold text-slate-900">Billing Address</h2>
          <p className="mt-2 font-medium">{order.billingAddress.fullName}</p>
          <p className="text-slate-600">{order.billingAddress.addressLine1}</p>
          <p className="text-slate-600">
            {order.billingAddress.city}, {order.billingAddress.state} -{' '}
            {order.billingAddress.postalCode}
          </p>
          <p className="text-slate-600">{order.billingAddress.country}</p>
          {order.gstDetails?.enabled && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="font-semibold text-slate-900">GST Details</p>
              <p className="text-xs text-slate-600">
                {order.gstDetails.businessName} · GSTIN: {order.gstDetails.gstin}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Shipment Tracking & Status History */}
      {(order.trackingId || history.length > 0) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs text-sm">
          {order.trackingId && (
            <div className="mb-4 rounded-xl bg-indigo-50 p-4">
              <p className="font-semibold text-indigo-900">Shipment Tracking</p>
              <p className="text-xs text-indigo-800">
                Tracking ID: <span className="font-bold">{order.trackingId}</span>
                {order.trackingUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      Track Shipment
                    </a>
                  </>
                )}
              </p>
            </div>
          )}

          <h2 className="font-bold text-slate-900">Order Timeline</h2>
          <ul className="mt-3 space-y-2">
            {history.map((h) => (
              <li key={h._id} className="flex flex-col gap-0.5 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span>
                  <span className="font-semibold text-slate-900">{h.newStatus}</span>
                  {h.note ? ` — ${h.note}` : ''}
                </span>
                <span>{new Date(h.changedAt).toLocaleString('en-IN')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default OrderDetailsPage;
