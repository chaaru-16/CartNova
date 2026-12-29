import mongoose from 'mongoose';
import { Order, Product, User, Wishlist } from '../models/index.js';

/**
 * GET /api/admin/users
 * Lists customers with successful order count, purchase amount, search, and filter.
 */
export const listAdminUsers = async (req, res, next) => {
  try {
    const { q, status } = req.query;
    const filter = {};
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    const userIds = users.map((u) => u._id);

    const orderAgg = await Order.aggregate([
      {
        $match: {
          user: { $in: userIds },
          paymentStatus: 'Success',
          orderStatus: { $ne: 'Cancelled' },
        },
      },
      {
        $group: {
          _id: '$user',
          successfulOrdersCount: { $sum: 1 },
          totalPurchaseAmount: { $sum: '$totalAmount' },
        },
      },
    ]);

    const statsMap = new Map(orderAgg.map((a) => [a._id.toString(), a]));

    res.status(200).json({
      users: users.map((u) => {
        const stats = statsMap.get(u._id.toString());
        return {
          _id: u._id,
          name: u.name,
          email: u.email,
          phone: u.phone || '',
          isActive: u.isActive,
          createdAt: u.createdAt,
          successfulOrdersCount: stats?.successfulOrdersCount || 0,
          totalPurchaseAmount: stats?.totalPurchaseAmount || 0,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/users/:userId
 * Returns detailed customer info, order history, and wishlist.
 */
export const getAdminUserDetails = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      res.status(400);
      throw new Error('Invalid userId');
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      res.status(404);
      throw new Error('Customer not found');
    }

    const orders = await Order.find({ user: user._id })
      .sort({ createdAt: -1 })
      .lean();

    const wishlistDoc = await Wishlist.findOne({ user: user._id }).lean();
    const wishlistProducts = wishlistDoc?.items?.length
      ? await Product.find({
          _id: { $in: wishlistDoc.items.map((i) => i.product) },
        })
          .select('name category basePrice discountPrice isActive')
          .lean()
      : [];

    res.status(200).json({
      user,
      orders,
      wishlist: wishlistProducts,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/admin/users/:userId/status
 * Activate or deactivate a customer account.
 */
export const toggleAdminUserStatus = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    if (!user) {
      res.status(404);
      throw new Error('Customer not found');
    }
    user.isActive = !user.isActive;
    await user.save();
    res.status(200).json({
      message: `Account ${user.isActive ? 'activated' : 'deactivated'}`,
      user: { _id: user._id, isActive: user.isActive },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/admin/sales
 * Computes sales summary, product-wise, date-wise, and monthly sales strictly per rules.
 */
export const getAdminSalesReport = async (req, res, next) => {
  try {
    const allOrders = await Order.find().lean();

    const successfulOrdersList = allOrders.filter(
      (o) => o.paymentStatus === 'Success' && o.orderStatus !== 'Cancelled'
    );
    const failedOrdersList = allOrders.filter(
      (o) => o.paymentStatus === 'Failed' && o.orderStatus !== 'Cancelled'
    );
    const cancelledOrdersList = allOrders.filter(
      (o) => o.orderStatus === 'Cancelled'
    );

    const totalSuccessfulSales = successfulOrdersList.reduce(
      (sum, o) => sum + (o.totalAmount || 0),
      0
    );

    // Product-wise sales
    const productMap = new Map();
    const dateMap = new Map();
    const monthMap = new Map();

    for (const o of successfulOrdersList) {
      const iso = new Date(o.createdAt).toISOString();
      const dateKey = iso.slice(0, 10);
      const monthKey = iso.slice(0, 7);

      const dEntry = dateMap.get(dateKey) || { date: dateKey, orders: 0, sales: 0 };
      dEntry.orders += 1;
      dEntry.sales += o.totalAmount || 0;
      dateMap.set(dateKey, dEntry);

      const mEntry = monthMap.get(monthKey) || { month: monthKey, orders: 0, sales: 0 };
      mEntry.orders += 1;
      mEntry.sales += o.totalAmount || 0;
      monthMap.set(monthKey, mEntry);

      for (const item of o.items || []) {
        const pid = item.product.toString();
        const pEntry = productMap.get(pid) || {
          productId: pid,
          productName: item.productName,
          quantitySold: 0,
          revenue: 0,
        };
        pEntry.quantitySold += item.quantity || 0;
        pEntry.revenue += item.totalPrice || 0;
        productMap.set(pid, pEntry);
      }
    }

    res.status(200).json({
      summary: {
        totalSuccessfulSales,
        totalOrders: allOrders.length,
        successfulOrders: successfulOrdersList.length,
        failedOrders: failedOrdersList.length,
        cancelledOrders: cancelledOrdersList.length,
      },
      productWiseSales: Array.from(productMap.values()).sort(
        (a, b) => b.revenue - a.revenue
      ),
      dateWiseSales: Array.from(dateMap.values()).sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
      monthlySales: Array.from(monthMap.values()).sort((a, b) =>
        b.month.localeCompare(a.month)
      ),
    });
  } catch (error) {
    next(error);
  }
};
