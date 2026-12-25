import env from '../config/env.js';

/**
 * Handles unmatched routes by forwarding a 404 error.
 */
export function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Centralized Express error-handling middleware.
 * Normalizes Mongoose, MongoDB, and operational errors into safe JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  let message = err.message || 'Internal Server Error';
  let errors = Array.isArray(err.errors) ? err.errors : [];

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'resource'} identifier`;
  } else if (err.name === 'ValidationError' && err.errors && !Array.isArray(err.errors)) {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with this unique value already exists';
  } else if (
    err.name === 'MongoNetworkError' ||
    err.name === 'MongoServerSelectionError'
  ) {
    statusCode = 503;
    message = 'Database service temporarily unavailable';
  }

  const responsePayload = {
    success: false,
    message,
  };

  if (errors.length > 0) {
    responsePayload.errors = errors;
  }

  if (env.nodeEnv === 'development' && err.stack) {
    responsePayload.stack = err.stack;
  }

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, message);
  }

  res.status(statusCode).json(responsePayload);
}
