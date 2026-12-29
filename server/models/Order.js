import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'On Process',
  'Shipped',
  'Delivered',
  'Cancelled',
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
];

export const PAYMENT_STATUSES = ['Success', 'Failed', 'pending', 'paid', 'failed', 'refunded'];

export const PAYMENT_METHODS = ['simulation', 'cod', 'card', 'upi', 'netbanking', 'wallet'];

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
    },
    productName: { type: String, required: true, trim: true },
    productImage: { type: String, trim: true, default: '' },
    sku: { type: String, required: true, trim: true },
    colour: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
    },
    mrp: {
      type: Number,
      required: true,
      min: [0, 'MRP cannot be negative'],
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative'],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, 'Total price cannot be negative'],
    },
  },
  { _id: true }
);

const addressBlockSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    addressLine1: { type: String, required: true, trim: true },
    addressLine2: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, default: 'India' },
  },
  { _id: false }
);

const gstDetailsSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    businessName: { type: String, trim: true, default: '' },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    businessAddress: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, 'Order number is required'],
      unique: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    sameAsShipping: {
      type: Boolean,
      default: true,
    },
    shippingAddress: {
      type: addressBlockSchema,
      required: [true, 'Shipping address is required'],
    },
    billingAddress: {
      type: addressBlockSchema,
      required: [true, 'Billing address is required'],
    },
    gstDetails: {
      type: gstDetailsSchema,
      default: () => ({ enabled: false }),
    },
    mrpTotal: {
      type: Number,
      default: 0,
      min: [0, 'MRP total cannot be negative'],
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, 'Subtotal cannot be negative'],
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: [0, 'Tax amount cannot be negative'],
    },
    shippingFee: {
      type: Number,
      default: 0,
      min: [0, 'Shipping fee cannot be negative'],
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: [0, 'Discount amount cannot be negative'],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, 'Total amount cannot be negative'],
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'simulation',
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Failed',
    },
    paymentReference: {
      type: String,
      trim: true,
    },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'On Process',
    },
    visibleToUser: {
      type: Boolean,
      default: true,
    },
    invoiceNumber: {
      type: String,
      trim: true,
      default: null,
    },
    invoiceGeneratedAt: {
      type: Date,
      default: null,
    },
    trackingId: {
      type: String,
      trim: true,
      default: '',
    },
    trackingUrl: {
      type: String,
      trim: true,
      default: '',
    },
    shippedAt: {
      type: Date,
      default: null,
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
    autoDeliveryScheduledAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    cancellationReason: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ visibleToUser: 1, user: 1 });

const Order = mongoose.model('Order', orderSchema);

export default Order;
