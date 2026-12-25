import asyncHandler from '../utils/asyncHandler.js';
import {
  createBatch,
  getBatchById,
  listBatches,
  updateBatch,
} from '../services/batchService.js';

export const create = asyncHandler(async (req, res) => {
  const batch = await createBatch(req.user._id, req.body);
  res.status(201).json({
    success: true,
    message: 'Batch added successfully',
    data: { batch },
  });
});

export const list = asyncHandler(async (req, res) => {
  const batches = await listBatches(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: { items: batches },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const result = await getBatchById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const update = asyncHandler(async (req, res) => {
  const batch = await updateBatch(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Batch updated successfully',
    data: { batch },
  });
});
