import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { RevokedToken } from '../models/index.js';

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured in environment variables');
  }
  return process.env.JWT_SECRET;
};

/**
 * Generates a signed JWT with a unique jti for revocation support.
 */
export const generateAuthToken = ({ id, role, type }) => {
  const jti = crypto.randomUUID();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign({ sub: id.toString(), role, type, jti }, getJwtSecret(), {
    expiresIn,
  });
};

/**
 * Verifies a JWT and ensures it has not been revoked via logout.
 */
export const verifyAuthToken = async (token) => {
  const decoded = jwt.verify(token, getJwtSecret());

  if (decoded.jti) {
    const isRevoked = await RevokedToken.exists({ jti: decoded.jti });
    if (isRevoked) {
      const error = new Error('Session has been logged out');
      error.statusCode = 401;
      throw error;
    }
  }

  return decoded;
};

/**
 * Revokes an active JWT until its natural expiration.
 */
export const revokeAuthToken = async (token) => {
  const decoded = jwt.verify(token, getJwtSecret());
  if (!decoded.jti || !decoded.exp) return;

  await RevokedToken.updateOne(
    { jti: decoded.jti },
    {
      $setOnInsert: {
        jti: decoded.jti,
        expiresAt: new Date(decoded.exp * 1000),
      },
    },
    { upsert: true }
  );
};
