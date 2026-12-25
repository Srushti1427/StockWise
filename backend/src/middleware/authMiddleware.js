import User from '../models/User.js';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAuthToken } from '../services/authService.js';
import { ACCOUNT_STATUSES } from '../constants/roles.js';

/**
 * Extracts JWT from HTTP-only cookie first, then Authorization Bearer header.
 */
function extractToken(req) {
  const cookieToken = req.cookies?.[env.jwtCookieName];
  if (cookieToken) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

/**
 * Verifies JWT and attaches the authenticated user document to req.user.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);

  if (!token) {
    throw new ApiError(401, 'Authentication required');
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token');
  }

  if (!decoded?.sub) {
    throw new ApiError(401, 'Invalid authentication token payload');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account no longer exists');
  }

  if (user.status !== ACCOUNT_STATUSES.ACTIVE) {
    throw new ApiError(403, 'Account is not active');
  }

  req.user = user.toJSON();
  next();
});

/**
 * Restricts route access to one or more allowed roles.
 * Always reads role from the verified database user on req.user.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, 'You do not have permission to perform this action')
      );
    }

    return next();
  };
}

/**
 * Enforces resource ownership so users cannot access or mutate another business's private data.
 * @param {Function} getResourceOwnerId - Receives req and returns the target ownerId string.
 */
export function requireOwnership(getResourceOwnerId) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required');
    }

    const ownerId = await getResourceOwnerId(req);
    if (!ownerId || String(ownerId) !== String(req.user._id)) {
      throw new ApiError(403, 'Access denied: you do not own this resource');
    }

    next();
  });
}
