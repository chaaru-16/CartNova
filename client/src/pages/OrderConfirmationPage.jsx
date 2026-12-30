import { Link, useLocation } from 'react-router-dom';
import { downloadOrderInvoicePdf } from '../services/api';

function OrderConfirmationPage() {
  const { state } = useLocation();
  const order = state?.order;

  if (!order) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Order Status</h1>
        <p className="mt-2 text-sm text-slate-600">
          View your placed orders in your User Dashboard.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Go to Dashboard
        </Link>
      </div>
    );
  }

  const isSuccess = order.paymentStatus === 'Success';

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm sm:p-8">
      <span
        className={`inline-block rounded-full px-3.5 py-1 text-xs font-semibold ${
          isSuccess
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-rose-50 text-rose-700'
        }`}
      >
        Payment {order.paymentStatus}
      </span>

      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        {isSuccess ? 'Order Placed Successfully!' : 'Payment Simulation Failed'}
      </h1>

      <p className="mt-2 text-sm text-slate-600">
        {isSuccess
          ? 'Your order is now On Process and an invoice has been generated.'
          : 'No stock was deducted and no invoice was generated. An admin will review this order.'}
      </p>

      <div className="mt-6 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm">
        <div className="flex flex-wrap justify-between gap-1">
          <span className="text-slate-500">Order ID</span>
          <span className="break-all font-semibold text-slate-900">{order.orderNumber}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-1">
          <span className="text-slate-500">Total Amount</span>
          <span className="font-semibold text-slate-900">
            ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex flex-wrap justify-between gap-1">
          <span className="text-slate-500">Order Status</span>
          <span className="font-semibold text-slate-900">{order.orderStatus}</span>
        </div>
        {order.invoiceNumber && (
          <div className="flex flex-wrap justify-between gap-1">
            <span className="text-slate-500">Invoice Number</span>
            <span className="break-all font-semibold text-slate-900">{order.invoiceNumber}</span>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
        <Link
          to="/dashboard"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Go to User Dashboard
        </Link>
        {isSuccess && order.invoiceAvailable && (
          <button
            type="button"
            onClick={() => downloadOrderInvoicePdf(order._id, order.invoiceNumber)}
            className="cursor-pointer rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Download PDF Invoice
          </button>
        )}
        <Link
          to="/"
          className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default OrderConfirmationPage;
