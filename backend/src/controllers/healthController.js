import { getHealthStatus } from '../services/healthService.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * GET /api/health
 * Returns server and database readiness status.
 */
export const checkHealth = asyncHandler(async (_req, res) => {
  const health = getHealthStatus();
  res.status(200).json({
    success: true,
    data: health,
  });
});
