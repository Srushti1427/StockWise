import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import Sale from '../models/Sale.js';
import PosInvoice from '../models/PosInvoice.js';
import StockMovement from '../models/StockMovement.js';
import ApiError from '../utils/ApiError.js';
import { BATCH_STATUSES, MOVEMENT_TYPES } from '../constants/inventory.js';
import {
  createNotification,
  evaluateInventoryAlertsForOwner,
} from './notificationService.js';

const INVOICE_COUNTER_PREFIX = 'pos_invoice_';

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatInvoiceNumber(seq) {
  return `INV-${String(seq).padStart(6, '0')}`;
}

async function generateNextInvoiceNumber(ownerId, sessionOpt = {}) {
  const counterId = `${INVOICE_COUNTER_PREFIX}${ownerId.toString()}`;
  const counter = await Counter.findOneAndUpdate(
    { _id: counterId },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, ...sessionOpt }
  );
  return formatInvoiceNumber(counter.seq);
}

/**
 * Executes a callback inside a MongoDB transaction when supported,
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
 * Searches active products for POS billing with live sellable stock and FEFO unit selling price.
 */
export async function searchPosProducts(ownerId, queryStr = '') {
  const trimmed = String(queryStr || '').trim();
  const filter = { owner: ownerId, isActive: true };

  if (trimmed) {
    const regex = new RegExp(escapeRegex(trimmed), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { category: regex }, { brand: regex }];
  }

  const products = await Product.find(filter)
    .select('_id name sku category brand unit')
    .sort({ name: 1 })
    .limit(20)
    .lean();

  if (products.length === 0) return [];

  const now = new Date();
  const productIds = products.map((p) => p._id);

  const activeBatches = await Batch.find({
    owner: ownerId,
    product: { $in: productIds },
    status: BATCH_STATUSES.ACTIVE,
    currentQuantity: { $gt: 0 },
    expiryDate: { $gt: now },
  })
    .sort({ expiryDate: 1, createdAt: 1 })
    .lean();

  const stockMap = new Map();
  for (const batch of activeBatches) {
    const key = batch.product.toString();
    const existing = stockMap.get(key) || {
      availableStock: 0,
      sellingPrice: batch.sellingPrice,
      nearestExpiry: batch.expiryDate,
    };
    existing.availableStock += batch.currentQuantity;
    stockMap.set(key, existing);
  }

  return products.map((p) => {
    const info = stockMap.get(p._id.toString());
    return {
      ...p,
      availableStock: info?.availableStock || 0,
      sellingPrice: info ? Number(info.sellingPrice) : 0,
      nearestExpiry: info?.nearestExpiry || null,
    };
  });
}

/**
 * Creates a POS customer bill/invoice, atomically deducts FEFO inventory,
 * records Sale & StockMovement audit records, and prevents duplicate deductions via idempotencyKey.
 */
export async function createPosBill(ownerId, recordedBy, payload) {
  const idempotencyKey = payload.idempotencyKey?.trim() || undefined;

  if (idempotencyKey) {
    const existing = await PosInvoice.findOne({
      owner: ownerId,
      idempotencyKey,
    })
      .populate('owner', 'organizationName address contactPhone email')
      .populate('recordedBy', 'fullName email')
      .lean();

    if (existing) {
      return { invoice: existing, duplicate: true };
    }
  }

  // Merge duplicate product lines safely so combined quantity is validated against stock
  const mergedItemsMap = new Map();
  for (const rawItem of payload.items || []) {
    const pid = String(rawItem.productId);
    const qty = Number(rawItem.quantity);
    const prev = mergedItemsMap.get(pid);
    if (prev) {
      prev.quantity += qty;
      if (rawItem.unitPrice !== undefined) {
        prev.unitPrice = Number(rawItem.unitPrice);
      }
    } else {
      mergedItemsMap.set(pid, {
        productId: pid,
        quantity: qty,
        unitPrice: rawItem.unitPrice !== undefined ? Number(rawItem.unitPrice) : undefined,
      });
    }
  }

  const requestedItems = Array.from(mergedItemsMap.values());
  if (requestedItems.length === 0) {
    throw new ApiError(400, 'At least one item is required to complete a bill');
  }

  const billedAt = new Date();

  try {
    const invoice = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const appliedRollbacks = [];

      try {
        const invoiceItems = [];
        const saleInputs = [];
        let subtotal = 0;

        for (const item of requestedItems) {
          const product = await Product.findOne(
            { _id: item.productId, owner: ownerId },
            null,
            sessionOpt
          );
          if (!product) {
            throw new ApiError(404, 'One or more selected products were not found');
          }
          if (!product.isActive) {
            throw new ApiError(400, `Cannot bill archived product "${product.name}"`);
          }

          const eligibleBatches = await Batch.find(
            {
              owner: ownerId,
              product: product._id,
              status: BATCH_STATUSES.ACTIVE,
              currentQuantity: { $gt: 0 },
              expiryDate: { $gt: billedAt },
            },
            null,
            sessionOpt
          ).sort({ expiryDate: 1, createdAt: 1 });

          const totalAvailable = eligibleBatches.reduce(
            (sum, b) => sum + b.currentQuantity,
            0
          );

          if (totalAvailable < item.quantity) {
            throw new ApiError(
              400,
              `Insufficient non-expired stock for "${product.name}". Available: ${totalAvailable} ${product.unit}, Requested: ${item.quantity} ${product.unit}`
            );
          }

          const unitPrice =
            item.unitPrice !== undefined && !Number.isNaN(item.unitPrice)
              ? round2(item.unitPrice)
              : round2(eligibleBatches[0].sellingPrice);

          if (unitPrice < 0) {
            throw new ApiError(400, `Unit price cannot be negative for "${product.name}"`);
          }

          let remainingToAllocate = item.quantity;
          const allocations = [];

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
                'Concurrent inventory update detected. Please retry completing the bill.'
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

          const lineSubtotal = round2(item.quantity * unitPrice);
          subtotal = round2(subtotal + lineSubtotal);

          invoiceItems.push({
            product: product._id,
            productName: product.name,
            productCode: product.sku,
            unit: product.unit,
            quantity: item.quantity,
            unitPrice,
            lineSubtotal,
            allocations: allocations.map(({ batch, batchNumber, quantity, expiryDate }) => ({
              batch,
              batchNumber,
              quantity,
              expiryDate,
            })),
          });

          saleInputs.push({
            product,
            quantitySold: item.quantity,
            unitSalePrice: unitPrice,
            totalAmount: lineSubtotal,
            allocations,
          });
        }

        const discountType = payload.discountType || 'NONE';
        const rawDiscountValue = Number(payload.discountValue || 0);
        let discountAmount = 0;

        if (discountType === 'PERCENT') {
          const pct = Math.min(100, Math.max(0, rawDiscountValue));
          discountAmount = round2((subtotal * pct) / 100);
        } else if (discountType === 'AMOUNT') {
          discountAmount = round2(Math.min(subtotal, Math.max(0, rawDiscountValue)));
        }

        const taxableAmount = round2(Math.max(0, subtotal - discountAmount));
        const taxRate = Math.min(100, Math.max(0, Number(payload.taxRate || 0)));
        const taxAmount = round2((taxableAmount * taxRate) / 100);
        const totalAmount = round2(taxableAmount + taxAmount);

        const paymentMethod = payload.paymentMethod;
        let amountReceived =
          payload.amountReceived !== undefined && payload.amountReceived !== ''
            ? round2(Number(payload.amountReceived))
            : totalAmount;

        if (paymentMethod === 'CASH') {
          if (amountReceived < totalAmount) {
            throw new ApiError(
              400,
              `Cash received (${amountReceived}) is less than total payable (${totalAmount})`
            );
          }
        } else {
          amountReceived = totalAmount;
        }

        const changeAmount =
          paymentMethod === 'CASH'
            ? round2(Math.max(0, amountReceived - totalAmount))
            : 0;

        const invoiceNumber = await generateNextInvoiceNumber(ownerId, sessionOpt);

        const [createdInvoice] = await PosInvoice.create(
          [
            {
              owner: ownerId,
              recordedBy,
              invoiceNumber,
              ...(idempotencyKey ? { idempotencyKey } : {}),
              customer: {
                name: payload.customer?.name?.trim() || '',
                mobile: payload.customer?.mobile?.trim() || '',
              },
              items: invoiceItems,
              subtotal,
              discountType,
              discountValue: rawDiscountValue,
              discountAmount,
              taxRate,
              taxAmount,
              totalAmount,
              paymentMethod,
              amountReceived,
              changeAmount,
              currency: 'INR',
              status: 'COMPLETED',
              billedAt,
              notes: payload.notes?.trim() || '',
            },
          ],
          sessionOpt
        );

        for (const s of saleInputs) {
          const [saleDoc] = await Sale.create(
            [
              {
                owner: ownerId,
                product: s.product._id,
                recordedBy,
                invoice: createdInvoice._id,
                quantitySold: s.quantitySold,
                unitSalePrice: s.unitSalePrice,
                totalAmount: s.totalAmount,
                currency: 'INR',
                saleDate: billedAt,
                allocations: s.allocations.map(
                  ({ batch, batchNumber, quantity, expiryDate }) => ({
                    batch,
                    batchNumber,
                    quantity,
                    expiryDate,
                  })
                ),
                notes: `POS Bill ${invoiceNumber}`,
              },
            ],
            sessionOpt
          );

          const movementDocs = s.allocations.map((alloc) => ({
            owner: ownerId,
            product: s.product._id,
            batch: alloc.batch,
            type: MOVEMENT_TYPES.SALE,
            quantity: alloc.quantity,
            balanceAfter: alloc.balanceAfter,
            source: `Batch ${alloc.batchNumber}`,
            destination: `POS Bill ${invoiceNumber}`,
            referenceId: saleDoc._id,
            movementDate: billedAt,
            performedBy: recordedBy,
            notes: `POS FEFO sale (${alloc.quantity} ${s.product.unit})`,
          }));

          await StockMovement.insertMany(movementDocs, sessionOpt);
        }

        const populated = await PosInvoice.findById(createdInvoice._id, null, sessionOpt)
          .populate('owner', 'organizationName address contactPhone email')
          .populate('recordedBy', 'fullName email')
          .lean();

        return populated;
      } catch (err) {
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

    await Promise.all([
      createNotification({
        recipient: ownerId,
        category: 'BILLING',
        eventType: 'INVOICE_GENERATED',
        title: `Invoice generated: ${invoice.invoiceNumber}`,
        description: `POS bill ${invoice.invoiceNumber} completed for ₹${Number(invoice.totalAmount).toFixed(2)} via ${invoice.paymentMethod}.`,
        severity: 'SUCCESS',
        relatedEntity: { entityType: 'PosInvoice', entityId: invoice._id },
        actionUrl: '/pos',
        dedupeKey: `pos_invoice:${invoice._id}`,
      }),
      evaluateInventoryAlertsForOwner(
        ownerId,
        requestedItems.map((i) => i.productId)
      ),
    ]);

    return { invoice, duplicate: false };
  } catch (err) {
    // Handle concurrent duplicate idempotencyKey insert safely
    if (err?.code === 11000 && idempotencyKey) {
      const existing = await PosInvoice.findOne({
        owner: ownerId,
        idempotencyKey,
      })
        .populate('owner', 'organizationName address contactPhone email')
        .populate('recordedBy', 'fullName email')
        .lean();
      if (existing) {
        return { invoice: existing, duplicate: true };
      }
    }
    throw err;
  }
}

/**
 * Lists paginated POS bills/invoices for the owning shop.
 */
export async function listPosBills(ownerId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const filter = { owner: ownerId };

  if (query.paymentMethod && query.paymentMethod !== 'all') {
    filter.paymentMethod = query.paymentMethod;
  }

  if (query.search && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [
      { invoiceNumber: regex },
      { 'customer.name': regex },
      { 'customer.mobile': regex },
    ];
  }

  const [items, total] = await Promise.all([
    PosInvoice.find(filter)
      .populate('owner', 'organizationName address contactPhone email')
      .populate('recordedBy', 'fullName email')
      .sort({ billedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PosInvoice.countDocuments(filter),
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

/**
 * Fetches a single POS invoice by ID, scoped to the owning shop.
 */
export async function getPosBillById(ownerId, invoiceId) {
  const invoice = await PosInvoice.findOne({ _id: invoiceId, owner: ownerId })
    .populate('owner', 'organizationName address contactPhone email')
    .populate('recordedBy', 'fullName email')
    .lean();

  if (!invoice) {
    throw new ApiError(404, 'Invoice not found');
  }

  return invoice;
}

/**
 * Computes POS billing statistics scoped to the owning shop.
 */
export async function getPosStats(ownerId) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [todayAgg, overallAgg, bestSellingProducts, recentTransactions] =
    await Promise.all([
      PosInvoice.aggregate([
        { $match: { owner: ownerId, billedAt: { $gte: startOfToday } } },
        {
          $group: {
            _id: null,
            totalSalesToday: { $sum: '$totalAmount' },
            totalTransactionsToday: { $sum: 1 },
          },
        },
      ]),
      PosInvoice.aggregate([
        { $match: { owner: ownerId } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalAmount' },
            totalTransactions: { $sum: 1 },
          },
        },
      ]),
      PosInvoice.aggregate([
        { $match: { owner: ownerId } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.product',
            productName: { $first: '$items.productName' },
            productCode: { $first: '$items.productCode' },
            unit: { $first: '$items.unit' },
            totalQuantity: { $sum: '$items.quantity' },
            totalRevenue: { $sum: '$items.lineSubtotal' },
          },
        },
        { $sort: { totalQuantity: -1 } },
        { $limit: 5 },
      ]),
      PosInvoice.find({ owner: ownerId })
        .select(
          'invoiceNumber customer totalAmount paymentMethod items billedAt currency'
        )
        .sort({ billedAt: -1, createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

  return {
    totalSalesToday: round2(todayAgg[0]?.totalSalesToday || 0),
    totalTransactionsToday: todayAgg[0]?.totalTransactionsToday || 0,
    totalRevenue: round2(overallAgg[0]?.totalRevenue || 0),
    totalTransactions: overallAgg[0]?.totalTransactions || 0,
    bestSellingProducts: bestSellingProducts.map((p) => ({
      ...p,
      totalRevenue: round2(p.totalRevenue),
    })),
    recentTransactions,
  };
}

