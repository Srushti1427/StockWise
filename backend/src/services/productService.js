import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import SurplusListing from '../models/SurplusListing.js';
import ApiError from '../utils/ApiError.js';
import { BATCH_STATUSES } from '../constants/inventory.js';
import { LISTING_STATUSES } from '../constants/marketplace.js';
import {
  generateNextProductCode,
  peekNextProductCode,
  syncProductCodeCounter,
} from './productCodeService.js';
import { createNotification } from './notificationService.js';

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Case-insensitive partial-text product name/brand/code suggestions for autocomplete.
 */
export async function searchProductSuggestions(ownerId, queryStr = '') {
  const trimmed = String(queryStr || '').trim();
  const filter = { owner: ownerId, isActive: true };

  if (trimmed) {
    const regex = new RegExp(escapeRegex(trimmed), 'i');
    filter.$or = [{ name: regex }, { brand: regex }, { sku: regex }];
  }

  return Product.find(filter)
    .select('_id name sku category brand unit')
    .sort({ name: 1 })
    .limit(10)
    .lean();
}

/**
 * Returns the next preview product code (SW-XXXXXX) without consuming it.
 */
export async function getNextProductCode() {
  return peekNextProductCode();
}

/**
 * Creates a new product with an atomically generated unique SW-XXXXXX product code.
 * Prevents accidental duplicate active products with the same name for the same shop.
 */
export async function createProduct(ownerId, payload) {
  const name = payload.name.trim();
  const duplicateName = await Product.findOne({
    owner: ownerId,
    isActive: true,
    name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
  })
    .select('_id name sku')
    .lean();

  if (duplicateName) {
    throw new ApiError(
      409,
      `An item named "${duplicateName.name}" already exists in your stock (${duplicateName.sku}). Open it to add a new batch instead.`
    );
  }

  await syncProductCodeCounter();

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const sku = await generateNextProductCode();
    try {
      const product = await Product.create({
        name,
        sku,
        category: payload.category.trim(),
        brand: payload.brand?.trim() || '',
        description: payload.description?.trim() || '',
        unit: payload.unit.trim(),
        owner: ownerId,
        isActive: true,
      });

      await createNotification({
        recipient: ownerId,
        category: 'INVENTORY',
        eventType: 'PRODUCT_ADDED',
        title: `New product added: ${product.name}`,
        description: `${product.name} (${product.sku}) was added to your inventory.`,
        severity: 'SUCCESS',
        relatedEntity: { entityType: 'Product', entityId: product._id },
        actionUrl: `/inventory/${product._id}`,
        dedupeKey: `product_added:${product._id}`,
      });

      return product.toJSON();
    } catch (err) {
      if (err?.code === 11000 && attempt < maxAttempts) {
        await syncProductCodeCounter();
        continue;
      }
      throw err;
    }
  }

  throw new ApiError(500, 'Unable to generate a unique product code. Please try again.');
}

/**
 * Lists products with search, category, status filter, pagination, and aggregated stock summary.
 */
export async function listProducts(ownerId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const filter = { owner: ownerId };

  if (query.status === 'archived') {
    filter.isActive = false;
  } else if (query.status !== 'all') {
    filter.isActive = true;
  }

  if (query.category && query.category !== 'all') {
    filter.category = query.category.trim();
  }

  if (query.search && query.search.trim()) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { category: regex }];
  }

  const [products, total, categories] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
    Product.distinct('category', { owner: ownerId }),
  ]);

  // Aggregate available stock and batch counts per product
  const productIds = products.map((p) => p._id);
  const now = new Date();

  const batchAgg = productIds.length
    ? await Batch.aggregate([
        {
          $match: {
            owner: ownerId,
            product: { $in: productIds },
          },
        },
        {
          $group: {
            _id: '$product',
            totalBatches: { $sum: 1 },
            totalQuantity: { $sum: '$currentQuantity' },
            sellableQuantity: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$status', BATCH_STATUSES.ACTIVE] },
                      { $gt: ['$currentQuantity', 0] },
                      { $gt: ['$expiryDate', now] },
                    ],
                  },
                  '$currentQuantity',
                  0,
                ],
              },
            },
          },
        },
      ])
    : [];

  const aggMap = new Map(batchAgg.map((item) => [String(item._id), item]));

  const items = products.map((p) => {
    const stats = aggMap.get(String(p._id));
    return {
      ...p,
      totalBatches: stats?.totalBatches || 0,
      totalQuantity: stats?.totalQuantity || 0,
      sellableQuantity: stats?.sellableQuantity || 0,
    };
  });

  return {
    items,
    categories: categories.sort(),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Retrieves a single product and its batches for the owning business.
 */
export async function getProductById(ownerId, productId) {
  const product = await Product.findOne({ _id: productId, owner: ownerId }).lean();
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const batches = await Batch.find({ product: productId, owner: ownerId })
    .sort({ expiryDate: 1, createdAt: 1 })
    .lean();

  return { product, batches };
}

/**
 * Updates product fields owned by the authenticated business manager.
 * Product code (sku) is immutable after creation.
 */
export async function updateProduct(ownerId, productId, payload) {
  const updates = {};

  if (typeof payload.name === 'string') {
    const trimmedName = payload.name.trim();
    const duplicateName = await Product.findOne({
      _id: { $ne: productId },
      owner: ownerId,
      isActive: true,
      name: { $regex: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i') },
    })
      .select('_id name sku')
      .lean();

    if (duplicateName) {
      throw new ApiError(
        409,
        `An active item named "${duplicateName.name}" already exists (${duplicateName.sku}).`
      );
    }
    updates.name = trimmedName;
  }
  if (typeof payload.category === 'string') updates.category = payload.category.trim();
  if (typeof payload.brand === 'string') updates.brand = payload.brand.trim();
  if (typeof payload.description === 'string') updates.description = payload.description.trim();
  if (typeof payload.unit === 'string') updates.unit = payload.unit.trim();
  if (typeof payload.isActive === 'boolean') updates.isActive = payload.isActive;

  const updated = await Product.findOneAndUpdate(
    { _id: productId, owner: ownerId },
    updates,
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new ApiError(404, 'Product not found');
  }

  return updated.toJSON();
}

/**
 * Archives (soft-deletes) a product and closes active marketplace listings
 * while preserving historical sales, transfers, and movements.
 */
export async function archiveProduct(ownerId, productId) {
  const archived = await Product.findOneAndUpdate(
    { _id: productId, owner: ownerId },
    { isActive: false },
    { new: true }
  );

  if (!archived) {
    throw new ApiError(404, 'Product not found');
  }

  await SurplusListing.updateMany(
    { product: productId, seller: ownerId, status: LISTING_STATUSES.ACTIVE },
    { $set: { status: LISTING_STATUSES.CLOSED, availableQuantity: 0 } }
  );

  return archived.toJSON();
}
