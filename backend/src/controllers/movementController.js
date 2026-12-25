import asyncHandler from '../utils/asyncHandler.js';
import { listStockMovements } from '../services/movementService.js';

export const list = asyncHandler(async (req, res) => {
  const result = await listStockMovements(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});
