import asyncHandler from '../utils/asyncHandler.js';
import {
  browseListings,
  closeListing,
  createSurplusListing,
  getListingById,
  getMyListings,
} from '../services/marketplaceService.js';

export const create = asyncHandler(async (req, res) => {
  const listing = await createSurplusListing(req.user._id, req.body);
  res.status(201).json({
    success: true,
    message: 'Surplus listing published successfully',
    data: { listing },
  });
});

export const browse = asyncHandler(async (req, res) => {
  const result = await browseListings(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const mine = asyncHandler(async (req, res) => {
  const items = await getMyListings(req.user._id);
  res.status(200).json({
    success: true,
    data: { items },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const listing = await getListingById(req.params.id);
  res.status(200).json({
    success: true,
    data: { listing },
  });
});

export const close = asyncHandler(async (req, res) => {
  const listing = await closeListing(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Listing closed',
    data: { listing },
  });
});
