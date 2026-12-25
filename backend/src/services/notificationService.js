import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import ApiError from '../utils/ApiError.js';
import { BATCH_STATUSES } from '../constants/inventory.js';

const LOW_STOCK_THRESHOLD = 10;
const EXPIRING_SOON_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Safely persists a notification without breaking the caller workflow.
 * Duplicate notifications sharing the same recipient + dedupeKey are ignored.
 */
export async function createNotification({
  recipient,
  category,
  eventType,
  title,
  description,
  severity = 'INFO',
  relatedEntity = {},
  actionUrl = '/',
  dedupeKey = undefined,
}) {
  if (!recipient) return null;

  try {
    if (dedupeKey) {
      const doc = await Notification.findOneAndUpdate(
        { recipient, dedupeKey },
        {
          $setOnInsert: {
            recipient,
            category,
            eventType,
            title,
            description,
            severity,
            relatedEntity: {
              entityType: relatedEntity.entityType || '',
              entityId: relatedEntity.entityId || null,
            },
            actionUrl,
            dedupeKey,
          },
        },
        { upsert: true, new: true }
      );
      return doc.toJSON();
    }

    const autoDedupeKey = `${eventType}:${new mongoose.Types.ObjectId().toString()}`;
    const doc = await Notification.create({
      recipient,
      category,
      eventType,
      title,
      description,
      severity,
      relatedEntity: {
        entityType: relatedEntity.entityType || '',
        entityId: relatedEntity.entityId || null,
      },
      actionUrl,
      dedupeKey: autoDedupeKey,
    });
    return doc.toJSON();
  } catch (err) {
    // Ignore duplicate dedupeKey conflicts
    if (err?.code === 11000) {
      return null;
    }
    console.error('[NOTIFICATION] Failed to create notification:', err.message);
    return null;
  }
}

/**
 * Evaluates low-stock, out-of-stock, expiring-soon, and expired batch alerts
 * for a business owner using daily dedupeKeys so alerts are never duplicated.
 */
export async function evaluateInventoryAlertsForOwner(ownerId, productIds = []) {
  if (!ownerId) return;

  const now = new Date();
  const dateTag = todayKey();
  const productFilter = { owner: ownerId, isActive: true };
  if (Array.isArray(productIds) && productIds.length > 0) {
    productFilter._id = { $in: productIds };
  }

  const products = await Product.find(productFilter)
    .select('_id name sku unit')
    .lean();

  if (products.length === 0) return;

  const targetIds = products.map((p) => p._id);
  const batches = await Batch.find({
    owner: ownerId,
    product: { $in: targetIds },
    currentQuantity: { $gt: 0 },
    status: { $in: [BATCH_STATUSES.ACTIVE, BATCH_STATUSES.EXPIRED] },
  })
    .select('_id product batchNumber currentQuantity expiryDate status')
    .lean();

  const sellableByProduct = new Map();
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  for (const batch of batches) {
    const pid = String(batch.product);
    const product = productMap.get(pid);
    if (!product) continue;

    const msLeft = new Date(batch.expiryDate).getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / MS_PER_DAY);

    if (batch.status === BATCH_STATUSES.EXPIRED || daysLeft <= 0) {
      await createNotification({
        recipient: ownerId,
        category: 'INVENTORY',
        eventType: 'EXPIRED_STOCK_ALERT',
        title: `Expired stock: ${product.name}`,
        description: `Batch ${batch.batchNumber} (${batch.currentQuantity} ${product.unit}) has expired and cannot be sold.`,
        severity: 'ERROR',
        relatedEntity: { entityType: 'Batch', entityId: batch._id },
        actionUrl: `/inventory/batches/${batch._id}`,
        dedupeKey: `expired:${batch._id}:${dateTag}`,
      });
      continue;
    }

    if (batch.status === BATCH_STATUSES.ACTIVE) {
      sellableByProduct.set(
        pid,
        (sellableByProduct.get(pid) || 0) + batch.currentQuantity
      );

      if (daysLeft <= EXPIRING_SOON_DAYS) {
        await createNotification({
          recipient: ownerId,
          category: 'INVENTORY',
          eventType: 'EXPIRING_SOON_ALERT',
          title: `Expiring soon: ${product.name}`,
          description: `Batch ${batch.batchNumber} (${batch.currentQuantity} ${product.unit}) expires in ${daysLeft} day(s).`,
          severity: 'WARNING',
          relatedEntity: { entityType: 'Batch', entityId: batch._id },
          actionUrl: `/inventory/batches/${batch._id}`,
          dedupeKey: `expiring_soon:${batch._id}:${dateTag}`,
        });
      }
    }
  }

  for (const product of products) {
    const pid = String(product._id);
    const totalSellable = sellableByProduct.get(pid) || 0;

    if (totalSellable === 0) {
      // Only trigger out-of-stock alert when scoped to a recent deduction or if product has any batch history
      const hasAnyBatch = await Batch.exists({ owner: ownerId, product: product._id });
      if (hasAnyBatch) {
        await createNotification({
          recipient: ownerId,
          category: 'INVENTORY',
          eventType: 'OUT_OF_STOCK_ALERT',
          title: `Out of stock: ${product.name}`,
          description: `${product.name} (${product.sku}) has 0 sellable units remaining.`,
          severity: 'ERROR',
          relatedEntity: { entityType: 'Product', entityId: product._id },
          actionUrl: `/inventory/${product._id}`,
          dedupeKey: `out_of_stock:${product._id}:${dateTag}`,
        });
      }
    } else if (totalSellable <= LOW_STOCK_THRESHOLD) {
      await createNotification({
        recipient: ownerId,
        category: 'INVENTORY',
        eventType: 'LOW_STOCK_ALERT',
        title: `Low stock: ${product.name}`,
        description: `Only ${totalSellable} ${product.unit} of ${product.name} (${product.sku}) left in stock.`,
        severity: 'WARNING',
        relatedEntity: { entityType: 'Product', entityId: product._id },
        actionUrl: `/inventory/${product._id}`,
        dedupeKey: `low_stock:${product._id}:${dateTag}`,
      });
    }
  }
}

/**
 * Lists paginated notifications for the authenticated user, sorted newest first.
 */
export async function listNotifications(recipientId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const skip = (page - 1) * limit;

  const filter = { recipient: recipientId };
  if (query.unreadOnly === 'true' || query.unreadOnly === true) {
    filter.isRead = false;
  }
  if (query.category && query.category !== 'all') {
    filter.category = String(query.category).toUpperCase();
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: recipientId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUnreadNotificationCount(recipientId) {
  return Notification.countDocuments({ recipient: recipientId, isRead: false });
}

export async function markNotificationAsRead(recipientId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: recipientId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Notification not found');
  }
  return updated;
}

export async function markAllNotificationsAsRead(recipientId) {
  const result = await Notification.updateMany(
    { recipient: recipientId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount || 0 };
}

export async function deleteNotificationById(recipientId, notificationId) {
  const deleted = await Notification.findOneAndDelete({
    _id: notificationId,
    recipient: recipientId,
  }).lean();

  if (!deleted) {
    throw new ApiError(404, 'Notification not found');
  }
  return deleted;
}

