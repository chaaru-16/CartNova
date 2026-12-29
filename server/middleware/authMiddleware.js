import { Admin, User } from '../models/index.js';
import { verifyAuthToken } from '../services/tokenService.js';

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
};

/**
 * Protects customer-only routes. Rejects admins, invalid, or logged-out tokens.
 */
export const protectCustomer = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401);
      throw new Error('Authentication required');
    }

    const decoded = await verifyAuthToken(token);
    if (decoded.type !== 'customer' || decoded.role !== 'customer') {
      res.status(403);
      throw new Error('Customer access only');
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      res.status(401);
      throw new Error('Customer account not found or inactive');
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    if (res.statusCode === 200) {
      res.status(error.statusCode || 401);
    }
    next(error);
  }
};

/**
 * Protects admin-only routes. Customers are strictly denied (403).
 */
export const protectAdmin = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401);
      throw new Error('Admin authentication required');
    }

    const decoded = await verifyAuthToken(token);
    if (
      decoded.type !== 'admin' ||
      !['admin', 'superadmin'].includes(decoded.role)
    ) {
      res.status(403);
      throw new Error('Access denied. Admin privileges required.');
    }

    const admin = await Admin.findById(decoded.sub);
    if (!admin || !admin.isActive) {
      res.status(401);
      throw new Error('Admin account not found or inactive');
    }

    req.admin = admin;
    req.token = token;
    next();
  } catch (error) {
    if (res.statusCode === 200) {
      res.status(error.statusCode || 401);
    }
    next(error);
  }
};
