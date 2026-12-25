import asyncHandler from '../utils/asyncHandler.js';
import { createCategory, listCategories } from '../services/categoryService.js';

export const list = asyncHandler(async (_req, res) => {
  const items = await listCategories();
  res.status(200).json({
    success: true,
    data: { items },
  });
});

export const create = asyncHandler(async (req, res) => {
  const category = await createCategory(req.body);
  res.status(201).json({
    success: true,
    message: 'Category added successfully',
    data: { category },
  });
});

