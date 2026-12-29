import { AppSettings, Order, OrderStatusHistory } from '../models/index.js';
import { sendOrderEmailSafe } from './emailService.js';

const UNIT_MS = {
  Seconds: 1000,
  Minutes: 60 * 1000,
  Hours: 60 * 60 * 1000,
  Days: 24 * 60 * 60 * 1000,
};

export const getAutoDeliverySettings = async () => {
  let settings = await AppSettings.findOne({ key: 'global' });
  if (!settings) {
    settings = await AppSettings.create({ key: 'global' });
  }
  return settings.autoDelivery;
};

export const computeAutoDeliveryDate = (fromDate, duration, unit) => {
  const multiplier = UNIT_MS[unit] || UNIT_MS.Days;
  return new Date(fromDate.getTime() + Number(duration) * multiplier);
};

/**
 * Processes all Shipped orders whose autoDeliveryScheduledAt has elapsed.
 * Uses atomic findOneAndUpdate to prevent duplicate transitions or duplicate emails.
 */
export const processDueAutoDeliveries = async () => {
  const now = new Date();
  const dueOrders = await Order.find({
    orderStatus: 'Shipped',
    paymentStatus: 'Success',
    autoDeliveryScheduledAt: { $lte: now },
  })
    .select('_id')
    .lean();

  let updatedCount = 0;

  for (const candidate of dueOrders) {
    const deliveredOrder = await Order.findOneAndUpdate(
      {
        _id: candidate._id,
        orderStatus: 'Shipped',
      },
      {
        $set: {
          orderStatus: 'Delivered',
          deliveredAt: new Date(),
        },
      },
      { new: true }
    );

    if (!deliveredOrder) continue;
    updatedCount += 1;

    await OrderStatusHistory.create({
      order: deliveredOrder._id,
      previousStatus: 'Shipped',
      newStatus: 'Delivered',
      note: 'Automatically marked Delivered after configured shipment duration',
      changedBy: null,
      changedByModel: 'System',
    });

    await sendOrderEmailSafe({
      to: deliveredOrder.shippingAddress?.email,
      subject: `CartNova Order Delivered - ${deliveredOrder.orderNumber}`,
      text: `Your order ${deliveredOrder.orderNumber} has been delivered. Thank you for shopping with CartNova!`,
    });
  }

  return updatedCount;
};

let schedulerInterval = null;

export const startAutoDeliveryScheduler = (intervalMs = 5000) => {
  if (schedulerInterval) return schedulerInterval;

  // Run immediately on startup to catch any orders that matured during server downtime
  processDueAutoDeliveries().catch((err) =>
    console.warn('Auto-delivery startup check error:', err.message)
  );

  schedulerInterval = setInterval(() => {
    processDueAutoDeliveries().catch((err) =>
      console.warn('Auto-delivery scheduler error:', err.message)
    );
  }, intervalMs);

  return schedulerInterval;
};
