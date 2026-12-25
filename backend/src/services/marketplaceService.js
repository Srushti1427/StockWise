import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import SurplusListing from '../models/SurplusListing.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { BATCH_STATUSES } from '../constants/inventory.js';
import { LISTING_STATUSES, LISTING_TYPES } from '../constants/marketplace.js';

/**
 * Creates a surplus listing after enforcing all ownership, expiry, safety, and quantity rules.
 */
export async function createSurplusListing(sellerId, payload) {
  const now = new Date();
  const [seller, product, batch] = await Promise.all([
    User.findById(sellerId).lean(),
    Product.findOne({ _id: payload.productId, owner: sellerId }).lean(),
    Batch.findOne({ _id: payload.batchId, owner: sellerId }).lean(),
  ]);

  if (!product) {
    throw new ApiError(404, 'Product not found or not owned by your business');
  }
  if (!product.isActive) {
    throw new ApiError(400, 'Cannot create a listing for an archived product');
  }
  if (!batch) {
    throw new ApiError(404, 'Batch not found or not owned by your business');
  }
  if (String(batch.product) !== String(product._id)) {
    throw new ApiError(400, 'Selected batch does not belong to the selected product');
  }

  // Reject expired, depleted, quarantined, recalled, or unsafe stock
  if (batch.status !== BATCH_STATUSES.ACTIVE) {
    throw new ApiError(
      400,
      `Batch cannot be listed because its status is ${batch.status}`
    );
  }
  if (new Date(batch.expiryDate) <= now) {
    throw new ApiError(400, 'Expired batches cannot be listed on the marketplace');
  }

  const requestedListQty = Number(payload.availableQuantity);
  if (requestedListQty <= 0 || requestedListQty > batch.currentQuantity) {
    throw new ApiError(
      400,
      `Invalid listing quantity. Batch has ${batch.currentQuantity} available units.`
    );
  }

  // Ensure total active/paused listings for this batch do not exceed batch.currentQuantity
  const existingListings = await SurplusListing.find({
    batch: batch._id,
    status: { $in: [LISTING_STATUSES.ACTIVE, LISTING_STATUSES.PAUSED] },
  }).lean();

  const alreadyAllocatedQty = existingListings.reduce(
    (sum, item) => sum + item.availableQuantity + item.reservedQuantity,
    0
  );

  if (alreadyAllocatedQty + requestedListQty > batch.currentQuantity) {
    throw new ApiError(
      400,
      `Cannot list ${requestedListQty} units; ${alreadyAllocatedQty} units are already listed/reserved from this batch.`
    );
  }

  const listingType = payload.listingType;
  if (listingType === LISTING_TYPES.DONATION && !payload.foodSafetyConfirmed) {
    throw new ApiError(
      400,
      'Food donation safety and handling confirmation is required for DONATION listings'
    );
  }

  const closingDate = new Date(payload.closingDate);
  if (closingDate <= now) {
    throw new ApiError(400, 'Closing date must be in the future');
  }
  if (closingDate > new Date(batch.expiryDate)) {
    throw new ApiError(
      400,
      'Closing date cannot be after the batch expiry date'
    );
  }

  const pricePerUnit =
    listingType === LISTING_TYPES.DONATION ? 0 : Number(payload.pricePerUnit ?? 0);

  const listing = await SurplusListing.create({
    seller: sellerId,
    product: product._id,
    batch: batch._id,
    listingType,
    listedQuantity: requestedListQty,
    availableQuantity: requestedListQty,
    reservedQuantity: 0,
    pricePerUnit,
    pickupInfo: payload.pickupInfo.trim(),
    location: {
      city: payload.location?.city?.trim() || seller?.address?.city || '',
      state: payload.location?.state?.trim() || seller?.address?.state || '',
    },
    closingDate,
    batchExpiryDate: batch.expiryDate,
    category: product.category,
    description: payload.description?.trim() || '',
    foodSafetyConfirmed: Boolean(payload.foodSafetyConfirmed),
    status: LISTING_STATUSES.ACTIVE,
  });

  return listing.toJSON();
}

/**
 * Browses active, non-expired marketplace listings with search & filters.
 */
export async function browseListings(query = {}) {
  const now = new Date();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
  const skip = (page - 1) * limit;

  const filter = {
    status: LISTING_STATUSES.ACTIVE,
    availableQuantity: { $gt: 0 },
    batchExpiryDate: { $gt: now },
    closingDate: { $gt: now },
  };

  if (query.listingType && query.listingType !== 'all') {
    filter.listingType = query.listingType;
  }

  if (query.category && query.category !== 'all') {
    filter.category = query.category.trim();
  }

  if (query.location && query.location.trim()) {
    const locRegex = new RegExp(
      query.location.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [{ 'location.city': locRegex }, { 'location.state': locRegex }];
  }

  // If search is provided, match against product name/sku/category
  if (query.search && query.search.trim()) {
    const searchRegex = new RegExp(
      query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    const matchingProducts = await Product.find({
      $or: [{ name: searchRegex }, { sku: searchRegex }, { category: searchRegex }],
    })
      .select('_id')
      .lean();
    filter.product = { $in: matchingProducts.map((p) => p._id) };
  }

  const [items, total, categories] = await Promise.all([
    SurplusListing.find(filter)
      .populate('product', 'name sku category unit description')
      .populate('batch', 'batchNumber expiryDate status')
      .populate('seller', 'organizationName address contactInfo.phone')
      .sort({ batchExpiryDate: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SurplusListing.countDocuments(filter),
    SurplusListing.distinct('category', {
      status: LISTING_STATUSES.ACTIVE,
      batchExpiryDate: { $gt: now },
    }),
  ]);

  return {
    items,
    categories: categories.filter(Boolean).sort(),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Retrieves a single marketplace listing (blocks expired listings from public browse).
 */
export async function getListingById(listingId) {
  const listing = await SurplusListing.findById(listingId)
    .populate('product', 'name sku category unit description')
    .populate('batch', 'batchNumber expiryDate manufacturingDate status')
    .populate('seller', 'organizationName address contactInfo.phone')
    .lean();

  if (!listing) {
    throw new ApiError(404, 'Surplus listing not found');
  }

  if (
    listing.status !== LISTING_STATUSES.ACTIVE ||
    new Date(listing.batchExpiryDate) <= new Date()
  ) {
    throw new ApiError(404, 'Surplus listing is no longer active or has expired');
  }

  return listing;
}

/**
 * Lists all surplus listings owned by the authenticated BUSINESS_MANAGER.
 */
export async function getMyListings(sellerId) {
  return SurplusListing.find({ seller: sellerId })
    .populate('product', 'name sku category unit')
    .populate('batch', 'batchNumber expiryDate status currentQuantity')
    .sort({ createdAt: -1 })
    .lean();
}

/**
 * Closes a listing owned by the authenticated BUSINESS_MANAGER.
 */
export async function closeListing(sellerId, listingId) {
  const listing = await SurplusListing.findOne({ _id: listingId, seller: sellerId });
  if (!listing) {
    throw new ApiError(404, 'Listing not found');
  }

  if (listing.reservedQuantity > 0) {
    throw new ApiError(
      400,
      'Cannot close a listing with approved/reserved transfers still in progress'
    );
  }

  listing.status = LISTING_STATUSES.CLOSED;
  listing.availableQuantity = 0;
  await listing.save();

  return listing.toJSON();
}
