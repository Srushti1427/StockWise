import StockMovement from '../models/StockMovement.js';

/**
 * Lists paginated stock movement history for the owning business.
 */
export async function listStockMovements(ownerId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const skip = (page - 1) * limit;

  const filter = { owner: ownerId };
  if (query.productId) filter.product = query.productId;
  if (query.batchId) filter.batch = query.batchId;
  if (query.type && query.type !== 'all') filter.type = query.type;

  const [items, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('product', 'name sku unit')
      .populate('batch', 'batchNumber expiryDate')
      .populate('performedBy', 'fullName email')
      .sort({ movementDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StockMovement.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
