import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import StockMovement from '../models/StockMovement.js';
import SurplusListing from '../models/SurplusListing.js';
import ApiError from '../utils/ApiError.js';
import { BATCH_STATUSES, MOVEMENT_TYPES } from '../constants/inventory.js';
import { LISTING_STATUSES } from '../constants/marketplace.js';
import { evaluateInventoryAlertsForOwner } from './notificationService.js';

/**
 * Adds a new batch to an owned product and records an INITIAL_ADDITION stock movement.
 */
export async function createBatch(ownerId, payload) {
  const product = await Product.findOne({ _id: payload.productId, owner: ownerId });
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  if (!product.isActive) {
    throw new ApiError(400, 'Cannot add a batch to an archived product');
  }

  const batchNumber = payload.batchNumber.trim().toUpperCase();
  const existingBatch = await Batch.findOne({ owner: ownerId, batchNumber });
  if (existingBatch) {
    throw new ApiError(
      409,
      `Batch number "${batchNumber}" already exists for your business`
    );
  }

  const mfgDate = new Date(payload.manufacturingDate);
  const expDate = new Date(payload.expiryDate);
  if (expDate <= mfgDate) {
    throw new ApiError(400, 'Expiry date must be after manufacturing date');
  }

  const initialQty = Number(payload.initialQuantity);
  const initialStatus =
    expDate <= new Date() ? BATCH_STATUSES.EXPIRED : BATCH_STATUSES.ACTIVE;

  const batch = await Batch.create({
    product: product._id,
    owner: ownerId,
    batchNumber,
    initialQuantity: initialQty,
    currentQuantity: initialQty,
    purchasePrice: Number(payload.purchasePrice),
    sellingPrice: Number(payload.sellingPrice),
    manufacturingDate: mfgDate,
    expiryDate: expDate,
    supplier: {
      name: payload.supplier?.name?.trim() || '',
      contact: payload.supplier?.contact?.trim() || '',
    },
    status: initialStatus,
  });

  await StockMovement.create({
    owner: ownerId,
    product: product._id,
    batch: batch._id,
    type: MOVEMENT_TYPES.INITIAL_ADDITION,
    quantity: initialQty,
    balanceAfter: initialQty,
    source: batch.supplier?.name
      ? `Supplier: ${batch.supplier.name}`
      : 'Initial Stock Entry',
    destination: `Batch ${batch.batchNumber}`,
    referenceId: batch._id,
    movementDate: new Date(),
    performedBy: ownerId,
    notes: `Added batch ${batch.batchNumber} (${initialQty} ${product.unit})`,
  });

  await evaluateInventoryAlertsForOwner(ownerId, [product._id]);

  return batch.toJSON();
}

/**
 * Lists batches for the owning business with optional productId and status filters.
 */
export async function listBatches(ownerId, query = {}) {
  const filter = { owner: ownerId };
  if (query.productId) filter.product = query.productId;
  if (query.status && query.status !== 'all') filter.status = query.status;

  return Batch.find(filter)
    .populate('product', 'name sku unit category')
    .sort({ expiryDate: 1, createdAt: 1 })
    .lean();
}

/**
 * Retrieves a single batch and its stock movement history.
 */
export async function getBatchById(ownerId, batchId) {
  const batch = await Batch.findOne({ _id: batchId, owner: ownerId })
    .populate('product', 'name sku unit category')
    .lean();

  if (!batch) {
    throw new ApiError(404, 'Batch not found');
  }

  const movements = await StockMovement.find({ batch: batchId, owner: ownerId })
    .populate('performedBy', 'fullName email')
    .sort({ movementDate: -1, createdAt: -1 })
    .lean();

  return { batch, movements };
}

/**
 * Updates batch status, pricing, supplier, or applies a manual quantity adjustment/disposal.
 */
export async function updateBatch(ownerId, batchId, payload) {
  const batch = await Batch.findOne({ _id: batchId, owner: ownerId });
  if (!batch) {
    throw new ApiError(404, 'Batch not found');
  }

  if (typeof payload.purchasePrice === 'number') {
    batch.purchasePrice = payload.purchasePrice;
  }
  if (typeof payload.sellingPrice === 'number') {
    batch.sellingPrice = payload.sellingPrice;
  }
  if (payload.supplier) {
    batch.supplier = {
      name: payload.supplier.name?.trim() || '',
      contact: payload.supplier.contact?.trim() || '',
    };
  }

  let movementToCreate = null;

  const activeListings = await SurplusListing.find({
    batch: batch._id,
    status: LISTING_STATUSES.ACTIVE,
  })
    .select('reservedQuantity availableQuantity')
    .lean();

  const totalReserved = activeListings.reduce(
    (sum, item) => sum + Number(item.reservedQuantity || 0),
    0
  );

  if (typeof payload.quantityAdjustment === 'number' && payload.quantityAdjustment !== 0) {
    const delta = payload.quantityAdjustment;
    const nextQty = batch.currentQuantity + delta;
    if (nextQty < 0) {
      throw new ApiError(400, 'Adjustment cannot reduce batch quantity below zero');
    }
    if (nextQty < totalReserved) {
      throw new ApiError(
        409,
        `Cannot reduce batch quantity below active transfer reservations (${totalReserved} units reserved)`
      );
    }
    batch.currentQuantity = nextQty;
    if (nextQty === 0 && batch.status === BATCH_STATUSES.ACTIVE) {
      batch.status = BATCH_STATUSES.DEPLETED;
    }
    movementToCreate = {
      owner: ownerId,
      product: batch.product,
      batch: batch._id,
      type: delta < 0 && payload.isDisposal ? MOVEMENT_TYPES.DISPOSAL : MOVEMENT_TYPES.ADJUSTMENT,
      quantity: Math.abs(delta),
      balanceAfter: nextQty,
      source: delta < 0 ? `Batch ${batch.batchNumber}` : 'Manual Adjustment',
      destination:
        delta < 0
          ? payload.isDisposal
            ? 'Disposal'
            : 'Inventory Adjustment'
          : `Batch ${batch.batchNumber}`,
      referenceId: batch._id,
      movementDate: new Date(),
      performedBy: ownerId,
      notes: payload.notes?.trim() || `Manual quantity adjustment (${delta > 0 ? `+${delta}` : delta})`,
    };
  }

  if (payload.status && Object.values(BATCH_STATUSES).includes(payload.status)) {
    if (payload.status !== BATCH_STATUSES.ACTIVE && totalReserved > 0) {
      throw new ApiError(
        409,
        `Cannot change batch status to ${payload.status} while ${totalReserved} units are reserved for approved transfers`
      );
    }
    batch.status = payload.status;
  }

  await batch.save();

  if (movementToCreate) {
    await StockMovement.create(movementToCreate);
  }

  return batch.toJSON();
}
