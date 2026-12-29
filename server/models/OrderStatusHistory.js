import mongoose from 'mongoose';
import { ORDER_STATUSES } from './Order.js';

const orderStatusHistorySchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order reference is required'],
    },
    previousStatus: {
      type: String,
      enum: [null, ...ORDER_STATUSES],
      default: null,
    },
    newStatus: {
      type: String,
      enum: ORDER_STATUSES,
      required: [true, 'New status is required'],
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'changedByModel',
      default: null,
    },
    changedByModel: {
      type: String,
      enum: ['Admin', 'User', 'System'],
      default: 'System',
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

orderStatusHistorySchema.index({ order: 1, changedAt: -1 });
orderStatusHistorySchema.index({ newStatus: 1 });

const OrderStatusHistory = mongoose.model(
  'OrderStatusHistory',
  orderStatusHistorySchema
);

export default OrderStatusHistory;
