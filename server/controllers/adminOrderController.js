import mongoose from 'mongoose';
import {
  Order,
  OrderStatusHistory,
  Product,
  ProductVariant,
} from '../models/index.js';
import { generateInvoiceNumber } from './orderController.js';
import { isInvoiceAvailable } from '../services/invoiceService.js';
import { sendOrderEmailSafe } from '../services/emailService.js';
import {
  computeAutoDeliveryDate,
  getAutoDeliverySettings,
} from '../services/autoDeliveryService.js';
import { seedInitialProductsIfEmpty } from '../utils/seedProducts.js';

const slugify = (text) =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const isValidHttpUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * GET /api/admin/products
 * Lists all products and variants with search, filter, and sorting.
 */
export const listAdminProducts = async (req, res, next) => {
  try {
    await seedInitialProductsIfEmpty();
    const { q, category, status, sort = 'newest' } = req.query;

    const filter = {};
    if (category && category.trim()) filter.category = category.trim();
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { category: regex }, { brand: regex }];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      price_asc: { basePrice: 1 },
      price_desc: { basePrice: -1 },
      name_asc: { name: 1 },
    };

    const products = await Product.find(filter)
      .sort(sortMap[sort] || { createdAt: -1 })
      .lean();
    const variants = await ProductVariant.find().sort({ sku: 1 }).lean();

    const variantsByProduct = new Map();
    for (const v of variants) {
      const key = v.product.toString();
      if (!variantsByProduct.has(key)) variantsByProduct.set(key, []);
      variantsByProduct.get(key).push(v);
    }

    let formatted = products.map((p) => {
      const prodVariants = variantsByProduct.get(p._id.toString()) || [];
      const totalStock = prodVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
      return {
        ...p,
        totalStock,
        offerPrice: p.discountPrice ?? p.basePrice,
        variants: prodVariants,
      };
    });

    if (sort === 'stock_asc') {
      formatted = formatted.sort((a, b) => a.totalStock - b.totalStock);
    } else if (sort === 'stock_desc') {
      formatted = formatted.sort((a, b) => b.totalStock - a.totalStock);
    }

    res.status(200).json({ products: formatted });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/products
 * Creates a new product with colour-size variant combinations.
 */
export const createAdminProduct = async (req, res, next) => {
  try {
    const {
      name,
      description,
      category,
      brand = '',
      basePrice,
      discountPrice,
      images = [],
      isActive = true,
      variants = [],
    } = req.body;

    if (!name?.trim() || !description?.trim() || !category?.trim()) {
      res.status(400);
      throw new Error('Product name, description, and category are required');
    }

    const mrp = Number(basePrice);
    if (Number.isNaN(mrp) || mrp < 0) {
      res.status(400);
      throw new Error('Valid MRP (basePrice) is required');
    }

    const offer =
      discountPrice !== undefined && discountPrice !== '' && discountPrice !== null
        ? Number(discountPrice)
        : undefined;
    if (offer !== undefined && (Number.isNaN(offer) || offer < 0 || offer > mrp)) {
      res.status(400);
      throw new Error('Offer price must be between 0 and MRP');
    }

    if (!Array.isArray(variants) || variants.length === 0) {
      res.status(400);
      throw new Error('At least one colour/size variant is required');
    }

    const baseSlug = slugify(name);
    const uniqueSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    const product = await Product.create({
      name: name.trim(),
      slug: uniqueSlug,
      description: description.trim(),
      category: category.trim(),
      brand: brand.trim(),
      basePrice: mrp,
      discountPrice: offer,
      images: Array.isArray(images) ? images.filter(Boolean) : [],
      isActive: Boolean(isActive),
      createdBy: req.admin._id,
    });

    const variantDocs = variants.map((v, idx) => ({
      product: product._id,
      sku:
        v.sku?.trim().toUpperCase() ||
        `CN-${baseSlug.slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}-${idx + 1}`,
      colour: v.colour?.trim() || 'Default',
      colourHex: /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(v.colourHex || '')
        ? v.colourHex
        : '#1e293b',
      size: v.size?.trim() || 'One Size',
      stock: Math.max(0, Number.parseInt(v.stock ?? 0, 10) || 0),
      price: v.price !== undefined && v.price !== '' ? Number(v.price) : undefined,
      isActive: true,
    }));

    const createdVariants = await ProductVariant.insertMany(variantDocs);

    res.status(201).json({
      message: 'Product created',
      product: { ...product.toObject(), variants: createdVariants },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/admin/products/:productId
 * Updates product details, price, status, and optionally replaces/updates variants.
 */
export const updateAdminProduct = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const {
      name,
      description,
      category,
      brand,
      basePrice,
      discountPrice,
      images,
      isActive,
      variants,
    } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }

    if (name !== undefined) product.name = String(name).trim();
    if (description !== undefined) product.description = String(description).trim();
    if (category !== undefined) product.category = String(category).trim();
    if (brand !== undefined) product.brand = String(brand).trim();
    if (basePrice !== undefined) product.basePrice = Number(basePrice);
    if (discountPrice !== undefined) {
      product.discountPrice =
        discountPrice === '' || discountPrice === null ? undefined : Number(discountPrice);
    }
    if (Array.isArray(images)) product.images = images.filter(Boolean);
    if (isActive !== undefined) product.isActive = Boolean(isActive);

    await product.save();

    if (Array.isArray(variants) && variants.length > 0) {
      for (const v of variants) {
        if (v._id && mongoose.Types.ObjectId.isValid(v._id)) {
          await ProductVariant.findOneAndUpdate(
            { _id: v._id, product: product._id },
            {
              $set: {
                colour: v.colour?.trim() || 'Default',
                colourHex: /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(v.colourHex || '')
                  ? v.colourHex
                  : '#1e293b',
                size: v.size?.trim() || 'One Size',
                stock: Math.max(0, Number.parseInt(v.stock ?? 0, 10) || 0),
                price: v.price !== undefined && v.price !== '' ? Number(v.price) : undefined,
                isActive: v.isActive !== undefined ? Boolean(v.isActive) : true,
              },
            }
          );
        } else {
          await ProductVariant.create({
            product: product._id,
            sku:
              v.sku?.trim().toUpperCase() ||
              `CN-${product.slug.slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`,
            colour: v.colour?.trim() || 'Default',
            colourHex: /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(v.colourHex || '')
              ? v.colourHex
              : '#1e293b',
            size: v.size?.trim() || 'One Size',
            stock: Math.max(0, Number.parseInt(v.stock ?? 0, 10) || 0),
            price: v.price !== undefined && v.price !== '' ? Number(v.price) : undefined,
          });
        }
      }
    }

    const updatedVariants = await ProductVariant.find({ product: product._id }).lean();
    res.status(200).json({
      message: 'Product updated',
      product: { ...product.toObject(), variants: updatedVariants },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/admin/products/:productId
 * Safely deactivates a product (or toggles active status).
 */
export const toggleProductStatus = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const product = await Product.findById(productId);
    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }
    product.isActive = !product.isActive;
    await product.save();
    res.status(200).json({
      message: `Product ${product.isActive ? 'activated' : 'deactivated'}`,
      product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/admin/variants/:variantId/stock
 */
export const updateVariantStock = async (req, res, next) => {
  try {
    const { variantId } = req.params;
    const { stock } = req.body;

    if (!mongoose.Types.ObjectId.isValid(variantId)) {
      res.status(400);
      throw new Error('Invalid variantId');
    }

    const parsedStock = Number(stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      res.status(400);
      throw new Error('Stock must be a non-negative integer');
    }

    const variant = await ProductVariant.findByIdAndUpdate(
      variantId,
      { $set: { stock: parsedStock } },
      { new: true }
    );

    if (!variant) {
      res.status(404);
      throw new Error('Product variant not found');
    }

    res.status(200).json({
      message: 'Variant stock updated',
      variant,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/orders
 */
export const listAdminOrders = async (req, res, next) => {
  try {
    const orders = await Order.find()
      .populate('user', 'name email')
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
 * PATCH /api/admin/orders/:orderId/payment
 * Admin resolves a Failed order to either 'Success' or 'Cancelled' (prevents duplicate processing).
 */
export const resolveFailedOrder = async (req, res, next) => {
  const deductedVariants = [];
  try {
    const { orderId } = req.params;
    const { action } = req.body;

    if (!['Success', 'Cancelled'].includes(action)) {
      res.status(400);
      throw new Error('action must be either Success or Cancelled');
    }

    const order = await Order.findById(orderId);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    if (order.paymentStatus !== 'Failed' || order.orderStatus === 'Cancelled') {
      res.status(400);
      throw new Error('Order has already been processed');
    }

    const previousStatus = order.orderStatus;

    if (action === 'Success') {
      if (!order.stockDeducted) {
        for (const item of order.items) {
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
            for (const prev of deductedVariants) {
              await ProductVariant.updateOne(
                { _id: prev.variantId },
                { $inc: { stock: prev.quantity } }
              );
            }
            res.status(400);
            throw new Error(
              `Insufficient stock to approve ${item.productName} (${item.colour} / ${item.size})`
            );
          }

          deductedVariants.push({
            variantId: item.variant,
            quantity: item.quantity,
          });
        }
        order.stockDeducted = true;
      }

      order.paymentStatus = 'Success';
      order.orderStatus = 'On Process';
      order.visibleToUser = true;
      if (!order.invoiceNumber) {
        order.invoiceNumber = generateInvoiceNumber();
        order.invoiceGeneratedAt = new Date();
      }

      await order.save();

      await OrderStatusHistory.create({
        order: order._id,
        previousStatus,
        newStatus: 'On Process',
        note: 'Admin approved failed payment as Success',
        changedBy: req.admin._id,
        changedByModel: 'Admin',
      });

      await sendOrderEmailSafe({
        to: order.shippingAddress?.email,
        subject: `CartNova Order Approved & Confirmed - ${order.orderNumber}`,
        text: `Your order ${order.orderNumber} payment has been approved and is now On Process. Total: INR ${order.totalAmount}.`,
      });
    } else {
      order.paymentStatus = 'Failed';
      order.orderStatus = 'Cancelled';
      order.visibleToUser = true;
      order.cancelledAt = new Date();
      order.invoiceNumber = null;
      order.invoiceGeneratedAt = null;
      await order.save();

      await OrderStatusHistory.create({
        order: order._id,
        previousStatus,
        newStatus: 'Cancelled',
        note: 'Admin marked failed payment order as Cancelled',
        changedBy: req.admin._id,
        changedByModel: 'Admin',
      });

      await sendOrderEmailSafe({
        to: order.shippingAddress?.email,
        subject: `CartNova Order Cancelled - ${order.orderNumber}`,
        text: `Your order ${order.orderNumber} has been cancelled due to failed payment.`,
      });
    }

    res.status(200).json({
      message: `Order updated to ${action}`,
      order: {
        ...order.toObject(),
        invoiceAvailable: isInvoiceAvailable(order),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/admin/orders/:orderId/status
 * Updates order status; validates Tracking ID & Tracking URL when marking Shipped,
 * schedules automatic Delivered transition, and triggers customer email notifications.
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { orderStatus, trackingId, trackingUrl, note } = req.body;

    if (!['On Process', 'Shipped', 'Delivered', 'Cancelled'].includes(orderStatus)) {
      res.status(400);
      throw new Error('Invalid orderStatus');
    }

    const order = await Order.findById(orderId);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    const previousStatus = order.orderStatus;

    if (orderStatus === 'Shipped') {
      if (!trackingId || !String(trackingId).trim()) {
        res.status(400);
        throw new Error('Shipment Tracking ID is mandatory');
      }
      if (!trackingUrl || !isValidHttpUrl(String(trackingUrl).trim())) {
        res.status(400);
        throw new Error('Valid Shipment Tracking Link (http/https URL) is mandatory');
      }

      const shippedAt = new Date();
      const autoConfig = await getAutoDeliverySettings();
      order.trackingId = String(trackingId).trim();
      order.trackingUrl = String(trackingUrl).trim();
      order.shippedAt = shippedAt;

      if (autoConfig.enabled) {
        order.autoDeliveryScheduledAt = computeAutoDeliveryDate(
          shippedAt,
          autoConfig.duration || 2,
          autoConfig.unit || 'Days'
        );
      }
    }

    order.orderStatus = orderStatus;
    if (orderStatus === 'Delivered') order.deliveredAt = new Date();
    if (orderStatus === 'Cancelled') order.cancelledAt = new Date();

    await order.save();

    await OrderStatusHistory.create({
      order: order._id,
      previousStatus,
      newStatus: orderStatus,
      note:
        note ||
        (orderStatus === 'Shipped'
          ? `Shipped with Tracking ID: ${order.trackingId}`
          : `Order status updated to ${orderStatus}`),
      changedBy: req.admin._id,
      changedByModel: 'Admin',
    });

    if (orderStatus === 'Shipped') {
      await sendOrderEmailSafe({
        to: order.shippingAddress?.email,
        subject: `CartNova Order Shipped - ${order.orderNumber}`,
        text: `Your order ${order.orderNumber} has been shipped! Tracking ID: ${order.trackingId}. Track here: ${order.trackingUrl}`,
      });
    } else if (orderStatus === 'Delivered') {
      await sendOrderEmailSafe({
        to: order.shippingAddress?.email,
        subject: `CartNova Order Delivered - ${order.orderNumber}`,
        text: `Your order ${order.orderNumber} has been delivered.`,
      });
    } else if (orderStatus === 'Cancelled') {
      await sendOrderEmailSafe({
        to: order.shippingAddress?.email,
        subject: `CartNova Order Cancelled - ${order.orderNumber}`,
        text: `Your order ${order.orderNumber} has been cancelled.`,
      });
    }

    res.status(200).json({
      message: 'Order status updated',
      order: {
        ...order.toObject(),
        invoiceAvailable: isInvoiceAvailable(order),
      },
    });
  } catch (error) {
    next(error);
  }
};
