import asyncHandler from '../utils/asyncHandler.js';
import {
  createPosBill,
  getPosBillById,
  getPosStats,
  listPosBills,
  searchPosProducts,
} from '../services/posService.js';
import { createNotification } from '../services/notificationService.js';

export const searchProducts = asyncHandler(async (req, res) => {
  const products = await searchPosProducts(req.user._id, req.query.q || '');
  res.status(200).json({
    success: true,
    data: { products },
  });
});

export const createBill = asyncHandler(async (req, res) => {
  try {
    const { invoice, duplicate } = await createPosBill(
      req.user._id,
      req.user._id,
      req.body
    );
    res.status(duplicate ? 200 : 201).json({
      success: true,
      message: duplicate
        ? 'Invoice already processed for this request'
        : 'Bill completed and inventory updated',
      data: { invoice, duplicate },
    });
  } catch (err) {
    await createNotification({
      recipient: req.user._id,
      category: 'BILLING',
      eventType: 'BILLING_FAILED',
      title: 'POS billing failed',
      description: err.message || 'Unable to complete the POS transaction.',
      severity: 'ERROR',
      actionUrl: '/pos',
    });
    throw err;
  }
});

export const listBills = asyncHandler(async (req, res) => {
  const result = await listPosBills(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getBill = asyncHandler(async (req, res) => {
  const invoice = await getPosBillById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: { invoice },
  });
});

export const getStats = asyncHandler(async (req, res) => {
  const stats = await getPosStats(req.user._id);
  res.status(200).json({
    success: true,
    data: stats,
  });
});

