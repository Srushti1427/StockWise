import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError.js';

/**
 * Collects express-validator errors and forwards a 400 ApiError when invalid.
 */
export function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const formattedErrors = result.array().map((item) => ({
    field: item.path,
    message: item.msg,
  }));

  return next(new ApiError(400, 'Validation failed', formattedErrors));
}
