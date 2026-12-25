import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import Sale from '../models/Sale.js';
import StockMovement from '../models/StockMovement.js';
import ApiError from '../utils/ApiError.js';
import { BATCH_STATUSES, MOVEMENT_TYPES } from '../constants/inventory.js';
import {
  createNotification,
  evaluateInventoryAlertsForOwner,
} from './notificationService.js';

/**
 * Executes a callback inside a MongoDB transaction when supported (replica set),
 * or falls back cleanly to non-transactional execution on standalone servers.
 */
async function runWithOptionalTransaction(fn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    // Code 20 / IllegalOperation: standalone MongoDB does not support transactions
    const isUnsupportedTx =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      String(err?.message || '').includes('Transaction numbers are only allowed');

    if (isUnsupportedTx) {
      return fn(null);
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}

/**
 * Records a sale using FEFO (First Expiry, First Out) allocation.
 * Excludes expired, depleted, quarantined, and recalled batches.
 */
export async function recordSale(ownerId, recordedBy, payload) {
  const quantitySold = Number(payload.quantitySold);
  const unitSalePrice = Number(payload.salePrice);
  const saleDate = payload.saleDate ? new Date(payload.saleDate) : new Date();

  const product = await Product.findOne({ _id: payload.productId, owner: ownerId });
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  if (!product.isActive) {
    throw new ApiError(400, 'Cannot record sales for an archived product');
  }

  const now = new Date();

  return runWithOptionalTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};

    // Eligible batches: ACTIVE, positive quantity, and not expired
    const eligibleBatches = await Batch.find(
      {
        owner: ownerId,
        product: product._id,
        status: BATCH_STATUSES.ACTIVE,
        currentQuantity: { $gt: 0 },
        expiryDate: { $gt: now },
      },
      null,
      sessionOpt
    ).sort({ expiryDate: 1, createdAt: 1 });

    const totalAvailable = eligibleBatches.reduce(
      (sum, batch) => sum + batch.currentQuantity,
      0
    );

    if (totalAvailable < quantitySold) {
      throw new ApiError(
        400,
        `Insufficient non-expired stock for "${product.name}". Available: ${totalAvailable} ${product.unit}, Requested: ${quantitySold} ${product.unit}`
      );
    }

    let remainingToAllocate = quantitySold;
    const allocations = [];
    const appliedRollbacks = [];

    try {
      for (const batch of eligibleBatches) {
        if (remainingToAllocate <= 0) break;

        const take = Math.min(batch.currentQuantity, remainingToAllocate);
        const nextQty = batch.currentQuantity - take;
        const nextStatus =
          nextQty === 0 ? BATCH_STATUSES.DEPLETED : BATCH_STATUSES.ACTIVE;

        const updatedBatch = await Batch.findOneAndUpdate(
          {
            _id: batch._id,
            owner: ownerId,
            status: BATCH_STATUSES.ACTIVE,
            currentQuantity: { $gte: take },
          },
          {
            $inc: { currentQuantity: -take },
            $set: { status: nextStatus },
          },
          { new: true, ...sessionOpt }
        );

        if (!updatedBatch) {
          throw new ApiError(
            409,
            'Concurrent inventory update detected. Please retry recording the sale.'
          );
        }

        if (!session) {
          appliedRollbacks.push({
            batchId: batch._id,
            take,
            prevStatus: batch.status,
          });
        }

        allocations.push({
          batch: batch._id,
          batchNumber: batch.batchNumber,
          quantity: take,
          expiryDate: batch.expiryDate,
          balanceAfter: updatedBatch.currentQuantity,
        });

        remainingToAllocate -= take;
      }

      const totalAmount = Number((quantitySold * unitSalePrice).toFixed(2));

      const [sale] = await Sale.create(
        [
          {
            owner: ownerId,
            product: product._id,
            recordedBy,
            quantitySold,
            unitSalePrice,
            totalAmount,
            saleDate,
            allocations: allocations.map(({ batch, batchNumber, quantity, expiryDate }) => ({
              batch,
              batchNumber,
              quantity,
              expiryDate,
            })),
            notes: payload.notes?.trim() || '',
          },
        ],
        sessionOpt
      );

      const movementDocs = allocations.map((alloc) => ({
        owner: ownerId,
        product: product._id,
        batch: alloc.batch,
        type: MOVEMENT_TYPES.SALE,
        quantity: alloc.quantity,
        balanceAfter: alloc.balanceAfter,
        source: `Batch ${alloc.batchNumber}`,
        destination: 'Customer Sale',
        referenceId: sale._id,
        movementDate: saleDate,
        performedBy: recordedBy,
        notes: `FEFO sale allocation (${alloc.quantity} ${product.unit})`,
      }));

      await StockMovement.insertMany(movementDocs, sessionOpt);

      await createNotification({
        recipient: ownerId,
        category: 'BILLING',
        eventType: 'SALE_COMPLETED',
        title: `Sale recorded: ${product.name}`,
        description: `Sold ${quantitySold} ${product.unit} of ${product.name} for ₹${totalAmount.toFixed(2)}.`,
        severity: 'SUCCESS',
        relatedEntity: { entityType: 'Sale', entityId: sale._id },
        actionUrl: '/sales/history',
        dedupeKey: `sale:${sale._id}`,
      });

      await evaluateInventoryAlertsForOwner(ownerId, [product._id]);

      return sale.toJSON();
    } catch (err) {
      // Manual rollback when running without a replica-set transaction
      if (!session && appliedRollbacks.length > 0) {
        for (const rb of appliedRollbacks) {
          await Batch.updateOne(
            { _id: rb.batchId },
            {
              $inc: { currentQuantity: rb.take },
              $set: { status: rb.prevStatus },
            }
          );
        }
      }
      throw err;
    }
  });
}

/**
 * Lists paginated sales history for the owning business.
 */
export async function listSales(ownerId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const filter = { owner: ownerId };
  if (query.productId) {
    filter.product = query.productId;
  }

  const [items, total] = await Promise.all([
    Sale.find(filter)
      .populate('product', 'name sku unit category')
      .populate('recordedBy', 'fullName email')
      .sort({ saleDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Sale.countDocuments(filter),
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
