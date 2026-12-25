import asyncHandler from '../utils/asyncHandler.js';
import { listSales, recordSale } from '../services/salesService.js';

export const create = asyncHandler(async (req, res) => {
  const sale = await recordSale(req.user._id, req.user._id, req.body);
  res.status(201).json({
    success: true,
    message: 'Sale recorded with FEFO batch allocation',
    data: { sale },
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await listSales(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});
