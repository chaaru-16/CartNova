import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  Admin,
  Cart,
  Order,
  OrderStatusHistory,
  ProductVariant,
  Wishlist,
} from '../models/index.js';
import { validateItemsAgainstStock } from './cartController.js';
import { sendOrderEmailSafe } from '../services/emailService.js';
import {
  generateInvoicePdfBuffer,
  isInvoiceAvailable,
} from '../services/invoiceService.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CN-${datePart}-${rand}`;
};

export const generateInvoiceNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `INV-${datePart}-${rand}`;
};

const validateAddressBlock = (addr, label, res) => {
  if (!addr || typeof addr !== 'object') {
    res.status(400);
    throw new Error(`${label} is required`);
  }
  const required = [
    ['fullName', 'Customer name'],
    ['email', 'Email address'],
    ['phone', 'Mobile number'],
    ['addressLine1', `${label} line 1`],
    ['city', 'City'],
    ['state', 'State'],
    ['country', 'Country'],
    ['postalCode', 'PIN code'],
  ];
  for (const [key, fieldName] of required) {
    if (!addr[key] || !String(addr[key]).trim()) {
      res.status(400);
      throw new Error(`${fieldName} is required`);
    }
  }
  if (!EMAIL_REGEX.test(String(addr.email).trim())) {
    res.status(400);
    throw new Error('Valid email address is required');
  }
};

const getAdminNotificationEmails = async () => {
  const admins = await Admin.find({ isActive: true }).select('email').lean();
  const emails = admins.map((a) => a.email).filter(Boolean);
  if (process.env.ADMIN_EMAIL && !emails.includes(process.env.ADMIN_EMAIL)) {
    emails.push(process.env.ADMIN_EMAIL);
  }
  return emails;
};

/**
 * POST /api/orders
 * Places an order using payment simulation ('Success' | 'Failed') with strict stock validation.
 */
export const placeOrder = async (req, res, next) => {
  const deductedVariants = [];
  try {
    const {
      items: rawItems = [],
      shippingAddress,
      billingAddress,
      sameAsShipping = true,
      gstDetails = { enabled: false },
      simulationResult,
    } = req.body;

    if (!['Success', 'Failed'].includes(simulationResult)) {
      res.status(400);
      throw new Error('simulationResult must be either Success or Failed');
    }

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      res.status(400);
      throw new Error('Cart is empty');
    }

    validateAddressBlock(shippingAddress, 'Shipping address', res);
    const resolvedBilling = sameAsShipping ? shippingAddress : billingAddress;
    validateAddressBlock(resolvedBilling, 'Billing address', res);

    if (gstDetails?.enabled) {
      const gstin = String(gstDetails.gstin || '').trim().toUpperCase();
      if (
        !gstDetails.businessName?.trim() ||
        !gstDetails.businessAddress?.trim() ||
        !gstDetails.state?.trim() ||
        !GSTIN_REGEX.test(gstin)
      ) {
        res.status(400);
        throw new Error(
          'Valid Business Name, 15-character GSTIN, Business Address, and State are required when GST is enabled'
        );
      }
    }

    // Revalidate all items against live MongoDB stock
    const stockCheck = await validateItemsAgainstStock(rawItems);
    if (stockCheck.hasStockIssue) {
      const firstError =
        stockCheck.items.find((i) => i.stockError)?.stockError ||
        'One or more items are out of stock';
      res.status(400);
      throw new Error(firstError);
    }

    const orderItems = stockCheck.items.map((item) => ({
      product: item.id,
      variant: item.variantId,
      productName: item.name,
      productImage: item.image,
      sku: item.sku,
      colour: item.colourName || item.colour,
      size: item.size,
      quantity: item.quantity,
      mrp: item.mrp,
      unitPrice: item.price,
      totalPrice: item.price * item.quantity,
    }));

    const mrpTotal = orderItems.reduce((sum, i) => sum + i.mrp * i.quantity, 0);
    const subtotal = orderItems.reduce((sum, i) => sum + i.totalPrice, 0);
    const taxAmount = Math.round(subtotal * 0.18);
    const shippingFee = subtotal >= 999 ? 0 : 79;
    const totalAmount = subtotal + taxAmount + shippingFee;

    const isSuccess = simulationResult === 'Success';

    // Deduct stock atomically ONLY when payment simulation succeeds
    if (isSuccess) {
      for (const item of orderItems) {
        const updated = await ProductVariant.findOneAndUpdate(
          {
            _id: item.variant,
            isActive: true,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { new: true }
        );

        if (!updated) {
          // Roll back any prior deductions in this request
          for (const prev of deductedVariants) {
            await ProductVariant.updateOne(
              { _id: prev.variantId },
              { $inc: { stock: prev.quantity } }
            );
          }
          res.status(400);
          throw new Error(
            `${item.productName} (${item.colour} / ${item.size}) is out of stock`
          );
        }
        deductedVariants.push({
          variantId: item.variant,
          quantity: item.quantity,
        });
      }
    }

    const orderNumber = generateOrderNumber();
    const invoiceNumber = isSuccess ? generateInvoiceNumber() : null;

    const order = await Order.create({
      orderNumber,
      user: req.user._id,
      items: orderItems,
      sameAsShipping: Boolean(sameAsShipping),
      shippingAddress,
      billingAddress: resolvedBilling,
      gstDetails: gstDetails?.enabled
        ? {
            enabled: true,
            businessName: gstDetails.businessName.trim(),
            gstin: gstDetails.gstin.trim().toUpperCase(),
            businessAddress: gstDetails.businessAddress.trim(),
            state: gstDetails.state.trim(),
          }
        : { enabled: false },
      mrpTotal,
      subtotal,
      taxAmount,
      shippingFee,
      totalAmount,
      paymentMethod: 'simulation',
      paymentStatus: isSuccess ? 'Success' : 'Failed',
      orderStatus: 'On Process',
      visibleToUser: isSuccess,
      invoiceNumber,
      invoiceGeneratedAt: isSuccess ? new Date() : null,
      stockDeducted: isSuccess,
    });

    await OrderStatusHistory.create({
      order: order._id,
      previousStatus: null,
      newStatus: 'On Process',
      note: isSuccess
        ? 'Order placed with simulated payment success'
        : 'Order recorded with simulated payment failure (awaiting admin action)',
      changedBy: req.user._id,
      changedByModel: 'User',
    });

    if (isSuccess) {
      await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
    }

    // Send best-effort email notifications to Customer & Admins
    const adminEmails = await getAdminNotificationEmails();
    if (isSuccess) {
      await sendOrderEmailSafe({
        to: shippingAddress.email,
        subject: `CartNova Order Confirmed - ${order.orderNumber}`,
        text: `Thank you for your order ${order.orderNumber}. Total paid: INR ${order.totalAmount}.`,
      });
      for (const adminEmail of adminEmails) {
        await sendOrderEmailSafe({
          to: adminEmail,
          subject: `New Order Received - ${order.orderNumber}`,
          text: `New order ${order.orderNumber} from ${shippingAddress.fullName} (INR ${order.totalAmount}).`,
        });
      }
    } else {
      await sendOrderEmailSafe({
        to: shippingAddress.email,
        subject: `CartNova Payment Failed - ${order.orderNumber}`,
        text: `Payment failed for order ${order.orderNumber}. No stock was deducted.`,
      });
      for (const adminEmail of adminEmails) {
        await sendOrderEmailSafe({
          to: adminEmail,
          subject: `Failed Order Alert - ${order.orderNumber}`,
          text: `Payment failed for order ${order.orderNumber} by ${shippingAddress.fullName}. Review in Admin Dashboard.`,
        });
      }
    }

    res.status(201).json({
      message: isSuccess
        ? 'Order placed successfully'
        : 'Payment simulation failed. Order recorded for admin review.',
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        totalAmount: order.totalAmount,
        invoiceNumber: order.invoiceNumber,
        invoiceAvailable: isInvoiceAvailable(order),
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/dashboard
 * Returns customer dashboard overview counts and recent visible orders.
 */
export const getCustomerDashboard = async (req, res, next) => {
  try {
    const visibleOrders = await Order.find({
      user: req.user._id,
      visibleToUser: true,
    })
      .sort({ createdAt: -1 })
      .lean();

    const wishlist = await Wishlist.findOne({ user: req.user._id }).lean();

    const summary = {
      totalSuccessfulOrders: visibleOrders.filter(
        (o) => o.paymentStatus === 'Success'
      ).length,
      processingOrders: visibleOrders.filter(
        (o) => o.paymentStatus === 'Success' && o.orderStatus === 'On Process'
      ).length,
      shippedOrders: visibleOrders.filter((o) => o.orderStatus === 'Shipped')
        .length,
      deliveredOrders: visibleOrders.filter(
        (o) => o.orderStatus === 'Delivered'
      ).length,
      wishlistCount: wishlist?.items?.length || 0,
      recentOrders: visibleOrders.slice(0, 5).map((o) => ({
        _id: o._id,
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        totalAmount: o.totalAmount,
        paymentStatus: o.paymentStatus,
        orderStatus: o.orderStatus,
        invoiceAvailable: isInvoiceAvailable(o),
        itemsCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
      })),
    };

    res.status(200).json(summary);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders
 * Lists visible orders for the logged-in customer.
 */
export const listCustomerOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      user: req.user._id,
      visibleToUser: true,
    })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      orders: orders.map((o) => ({
        ...o,
        invoiceAvailable: isInvoiceAvailable(o),
      })),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/:id
 * Returns full details for a single visible customer order.
 */
export const getCustomerOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid order id');
    }

    const order = await Order.findOne({
      _id: id,
      user: req.user._id,
      visibleToUser: true,
    }).lean();

    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    const history = await OrderStatusHistory.find({ order: order._id })
      .sort({ changedAt: 1 })
      .lean();

    res.status(200).json({
      order: {
        ...order,
        invoiceAvailable: isInvoiceAvailable(order),
      },
      history,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/:id/invoice
 * Streams a generated PDF invoice if the order is eligible.
 */
export const downloadOrderInvoice = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid order id');
    }

    const order = await Order.findOne({
      _id: id,
      user: req.user._id,
      visibleToUser: true,
    }).lean();

    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    if (!isInvoiceAvailable(order)) {
      res.status(400);
      throw new Error('Invoice is not available for this order');
    }

    const pdfBuffer = await generateInvoicePdfBuffer(order);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${order.invoiceNumber}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};
