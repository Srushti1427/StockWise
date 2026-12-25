import asyncHandler from '../utils/asyncHandler.js';
import {
  archiveProduct,
  createProduct,
  getNextProductCode,
  getProductById,
  listProducts,
  searchProductSuggestions,
  updateProduct,
} from '../services/productService.js';

export const suggestions = asyncHandler(async (req, res) => {
  const items = await searchProductSuggestions(req.user._id, req.query.q);
  res.status(200).json({
    success: true,
    data: { items },
  });
});

export const nextCode = asyncHandler(async (_req, res) => {
  const code = await getNextProductCode();
  res.status(200).json({
    success: true,
    data: { nextCode: code },
  });
});

export const create = asyncHandler(async (req, res) => {
  const product = await createProduct(req.user._id, req.body);
  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: { product },
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await listProducts(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const result = await getProductById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const update = asyncHandler(async (req, res) => {
  const product = await updateProduct(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Product updated successfully',
    data: { product },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const product = await archiveProduct(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Product archived successfully',
    data: { product },
  });
});
