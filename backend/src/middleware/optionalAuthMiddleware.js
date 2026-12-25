import User from '../models/User.js';
import { verifyAuthToken } from '../services/authService.js';
import { ACCOUNT_STATUSES } from '../constants/roles.js';

/**
 * Attaches req.user if a valid JWT cookie/Bearer token is present,
 * otherwise proceeds cleanly as an unauthenticated visitor.
 */
export async function optionalAuthenticate(req, _res, next) {
  try {
    const cookieToken = req.cookies?.stockwise_token;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : null;

    const token = cookieToken || bearerToken;
    if (!token) return next();

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub);
    if (user && user.status === ACCOUNT_STATUSES.ACTIVE) {
      req.user = user;
    }
  } catch {
    // Ignore invalid/expired token for optional auth routes
  }
  return next();
}

