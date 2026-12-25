import ApiError from '../utils/ApiError.js';

const buckets = new Map();
const bucketExpiry = new Map();

/**
 * Evicts expired rate-limit entries so memory stays bounded.
 */
export function pruneRateLimitBuckets(now = Date.now()) {
  for (const [key, expiresAt] of bucketExpiry.entries()) {
    if (expiresAt <= now) {
      buckets.delete(key);
      bucketExpiry.delete(key);
    }
  }
}

const cleanupTimer = setInterval(() => pruneRateLimitBuckets(), 5 * 60 * 1000);
if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 * Uses req.ip (governed by Express `trust proxy`) rather than arbitrary client headers.
 */
export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 10,
  message = 'Too many requests. Please try again later.',
  keyPrefix = 'rl',
} = {}) {
  return (req, _res, next) => {
    // Allow test suites to run without artificial 429s unless explicitly testing rate limits
    const isTestRun =
      process.env.NODE_ENV === 'test' ||
      Boolean(process.env.NODE_TEST_CONTEXT) ||
      process.argv.includes('--test');
    if (isTestRun && req.headers['x-enable-rate-limit'] !== 'true') {
      return next();
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - windowMs;

    if (buckets.size > 5000) {
      pruneRateLimitBuckets(now);
    }

    const timestamps = (buckets.get(key) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= max) {
      return next(new ApiError(429, message));
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    bucketExpiry.set(key, now + windowMs);
    return next();
  };
}

export function _getRateLimitBucketCount() {
  return buckets.size;
}
