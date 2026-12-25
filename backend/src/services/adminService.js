import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import Sale from '../models/Sale.js';
import PosInvoice from '../models/PosInvoice.js';
import SurplusListing from '../models/SurplusListing.js';
import TransferRequest from '../models/TransferRequest.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import ApiError from '../utils/ApiError.js';
import { runWithOptionalTransaction } from '../utils/transaction.js';
import { ACCOUNT_STATUSES, ROLES } from '../constants/roles.js';
import { BATCH_STATUSES } from '../constants/inventory.js';
import { LISTING_STATUSES, TRANSFER_STATUSES } from '../constants/marketplace.js';
import { createNotification } from './notificationService.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function round2(val) {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolvePeriodRange(query = {}) {
  const now = new Date();
  const period = query.period || '30d';
  if (query.startDate && query.endDate) {
    const start = new Date(query.startDate);
    const end = new Date(query.endDate);
    end.setHours(23, 59, 59, 999);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
      return { startDate: start, endDate: end };
    }
  }
  const daysMap = {
    daily: 1,
    '7d': 7,
    weekly: 7,
    '30d': 30,
    monthly: 30,
    '90d': 90,
    yearly: 365,
  };
  const days = daysMap[period] || 30;
  return {
    startDate: new Date(now.getTime() - days * MS_PER_DAY),
    endDate: now,
  };
}

/**
 * 1. ADMIN PLATFORM DASHBOARD (Live MongoDB Counts & Aggregations)
 */
export async function getAdminDashboardStats() {
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * MS_PER_DAY);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * MS_PER_DAY);

  const [
    roleCounts,
    totalProducts,
    totalBatches,
    salesAgg,
    totalInvoices,
    transferCounts,
    nearingExpiryCount,
    expiredOrHighRiskBatches,
    totalSurplusProducts,
    userGrowthRaw,
    businessGrowthRaw,
    salesTrendRaw,
    inventoryByCategoryRaw,
    transferActivityRaw,
    mostActiveBusinessesRaw,
    mostTransferredCategoriesRaw,
  ] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Product.countDocuments(),
    Batch.countDocuments(),
    Sale.aggregate([
      {
        $group: {
          _id: null,
          totalSales: { $sum: 1 },
          totalRevenue: { $sum: '$totalAmount' },
        },
      },
    ]),
    PosInvoice.countDocuments(),
    TransferRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Batch.countDocuments({
      status: BATCH_STATUSES.ACTIVE,
      currentQuantity: { $gt: 0 },
      expiryDate: { $gt: now, $lte: sevenDaysFromNow },
    }),
    Batch.find({
      currentQuantity: { $gt: 0 },
      $or: [
        { status: BATCH_STATUSES.EXPIRED },
        { expiryDate: { $lte: sevenDaysFromNow } },
      ],
    })
      .select('status expiryDate currentQuantity')
      .lean(),
    SurplusListing.countDocuments({ status: LISTING_STATUSES.ACTIVE }),
    User.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          users: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([
      {
        $match: {
          role: ROLES.BUSINESS_MANAGER,
          createdAt: { $gte: thirtyDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          businesses: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([
      { $match: { saleDate: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$saleDate' } },
          transactions: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    TransferRequest.aggregate([
      { $match: { requestDate: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$requestDate' } },
          requests: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([
      {
        $group: {
          _id: '$owner',
          salesCount: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'ownerDoc',
        },
      },
      { $unwind: { path: '$ownerDoc', preserveNullAndEmptyArrays: true } },
    ]),
    TransferRequest.aggregate([
      {
        $lookup: {
          from: 'products',
          localField: 'product',
          foreignField: '_id',
          as: 'productDoc',
        },
      },
      { $unwind: { path: '$productDoc', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$productDoc.category', 'Uncategorized'] },
          transfers: { $sum: 1 },
          units: { $sum: '$requestedQuantity' },
        },
      },
      { $sort: { transfers: -1 } },
      { $limit: 6 },
    ]),
  ]);

  const roleMap = Object.fromEntries(roleCounts.map((r) => [r._id, r.count]));
  const totalRegisteredUsers = Object.values(roleMap).reduce((s, c) => s + c, 0);

  const transferMap = Object.fromEntries(transferCounts.map((t) => [t._id, t.count]));
  const totalStockTransfers = Object.values(transferMap).reduce((s, c) => s + c, 0);

  const allBatchesCount = await Batch.countDocuments({ currentQuantity: { $gt: 0 } });
  const expiredCount = expiredOrHighRiskBatches.filter(
    (b) => b.status === BATCH_STATUSES.EXPIRED || new Date(b.expiryDate) <= now
  ).length;
  const highRiskCount = expiredOrHighRiskBatches.length;
  const safeCount = Math.max(0, allBatchesCount - highRiskCount);

  return {
    overview: {
      totalRegisteredUsers,
      totalBusinessManagers: roleMap[ROLES.BUSINESS_MANAGER] || 0,
      totalReceivingBusinesses: roleMap[ROLES.RECEIVING_BUSINESS] || 0,
      totalRecoveryOrganizations: roleMap[ROLES.RECOVERY_ORGANIZATION] || 0,
      totalAdmins: roleMap[ROLES.ADMIN] || 0,
      totalRegisteredProducts: totalProducts,
      totalInventoryBatches: totalBatches,
      totalSalesTransactions: salesAgg[0]?.totalSales || 0,
      totalRevenue: round2(salesAgg[0]?.totalRevenue || 0),
      totalStockTransfers,
      pendingTransferRequests: transferMap[TRANSFER_STATUSES.PENDING] || 0,
      completedTransfers: transferMap[TRANSFER_STATUSES.COMPLETED] || 0,
      totalInvoices,
      productsNearingExpiry: nearingExpiryCount,
      highRiskInventory: highRiskCount,
      totalSurplusProducts,
    },
    charts: {
      userGrowth: userGrowthRaw.map((d) => ({ date: d._id, users: d.users })),
      businessGrowth: businessGrowthRaw.map((d) => ({
        date: d._id,
        businesses: d.businesses,
      })),
      salesRevenueTrend: salesTrendRaw.map((d) => ({
        date: d._id,
        transactions: d.transactions,
        revenue: round2(d.revenue),
      })),
      inventoryByCategory: inventoryByCategoryRaw.map((c) => ({
        category: c._id || 'Other',
        count: c.count,
      })),
      transferActivity: transferActivityRaw.map((d) => ({
        date: d._id,
        requests: d.requests,
      })),
      transferStatusDistribution: Object.values(TRANSFER_STATUSES).map((st) => ({
        status: st,
        count: transferMap[st] || 0,
      })),
      expiryRiskDistribution: [
        { status: 'Safe', count: safeCount },
        { status: 'Nearing Expiry', count: nearingExpiryCount },
        { status: 'Expired', count: expiredCount },
      ],
      mostActiveBusinesses: mostActiveBusinessesRaw.map((b) => ({
        businessId: b._id,
        organizationName: b.ownerDoc?.organizationName || 'Unknown Business',
        salesCount: b.salesCount,
        revenue: round2(b.revenue),
      })),
      mostTransferredCategories: mostTransferredCategoriesRaw.map((c) => ({
        category: c._id,
        transfers: c.transfers,
        units: c.units,
      })),
    },
  };
}

/**
 * 2. USER & BUSINESS MANAGEMENT
 */
export async function listUsersAdmin(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.role && query.role !== 'all') {
    filter.role = query.role;
  }
  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.search && query.search.trim()) {
    const term = query.search.trim();
    const regex = new RegExp(escapeRegex(term), 'i');
    const or = [
      { fullName: regex },
      { email: regex },
      { organizationName: regex },
    ];
    if (mongoose.Types.ObjectId.isValid(term)) {
      or.push({ _id: new mongoose.Types.ObjectId(term) });
    }
    filter.$or = or;
  }

  const [items, total, roleAgg] = await Promise.all([
    User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
  ]);

  const countsByRole = Object.fromEntries(roleAgg.map((r) => [r._id, r.count]));

  return {
    items,
    countsByRole,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUserDetailAdmin(userId) {
  const user = await User.findById(userId).select('-passwordHash').lean();
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const [products, sales, invoices, transfers] = await Promise.all([
    Product.find({ owner: user._id }).sort({ createdAt: -1 }).limit(15).lean(),
    Sale.find({ owner: user._id })
      .populate('product', 'name sku unit')
      .sort({ saleDate: -1 })
      .limit(15)
      .lean(),
    PosInvoice.find({ owner: user._id })
      .sort({ billedAt: -1 })
      .limit(15)
      .lean(),
    TransferRequest.find({
      $or: [{ seller: user._id }, { requester: user._id }],
    })
      .populate('product', 'name sku unit')
      .populate('seller', 'organizationName')
      .populate('requester', 'organizationName')
      .sort({ requestDate: -1 })
      .limit(15)
      .lean(),
  ]);

  return {
    user,
    activity: {
      products,
      sales,
      invoices,
      transfers,
    },
  };
}

export async function updateUserAdmin(adminId, userId, payload, ipAddress = '') {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (
    String(adminId) === String(userId) &&
    payload.status &&
    payload.status !== ACCOUNT_STATUSES.ACTIVE
  ) {
    throw new ApiError(400, 'You cannot deactivate your own admin account.');
  }

  const beforeValue = {
    fullName: user.fullName,
    organizationName: user.organizationName,
    status: user.status,
    contactInfo: user.contactInfo,
    address: user.address,
  };

  if (typeof payload.fullName === 'string' && payload.fullName.trim()) {
    user.fullName = payload.fullName.trim();
  }
  if (typeof payload.organizationName === 'string' && payload.organizationName.trim()) {
    user.organizationName = payload.organizationName.trim();
  }
  if (
    payload.status &&
    Object.values(ACCOUNT_STATUSES).includes(payload.status)
  ) {
    user.status = payload.status;
  }
  if (payload.contactInfo) {
    user.contactInfo = {
      phone: payload.contactInfo.phone?.trim() ?? user.contactInfo?.phone ?? '',
      alternateEmail:
        payload.contactInfo.alternateEmail?.trim().toLowerCase() ??
        user.contactInfo?.alternateEmail ??
        '',
    };
  }
  if (payload.address) {
    user.address = {
      street: payload.address.street?.trim() ?? user.address?.street ?? '',
      city: payload.address.city?.trim() ?? user.address?.city ?? '',
      state: payload.address.state?.trim() ?? user.address?.state ?? '',
      postalCode: payload.address.postalCode?.trim() ?? user.address?.postalCode ?? '',
    };
  }

  await user.save();

  const afterValue = {
    fullName: user.fullName,
    organizationName: user.organizationName,
    status: user.status,
    contactInfo: user.contactInfo,
    address: user.address,
  };

  const statusChanged = beforeValue.status !== afterValue.status;

  await AuditLog.create({
    admin: adminId,
    actionType: statusChanged ? 'USER_STATUS_CHANGED' : 'USER_UPDATED',
    description: statusChanged
      ? `Changed ${user.email} status from ${beforeValue.status} to ${afterValue.status}`
      : `Updated account details for ${user.email}`,
    affectedEntity: {
      entityType: 'User',
      entityId: user._id,
      label: user.email,
    },
    beforeValue,
    afterValue,
    ipAddress: String(ipAddress || ''),
  });

  if (statusChanged) {
    await createNotification({
      recipient: user._id,
      category: 'SYSTEM',
      eventType: 'ACCOUNT_UPDATED',
      title: `Account status updated: ${user.status}`,
      description: `An administrator updated your account status to ${user.status}.`,
      severity: user.status === ACCOUNT_STATUSES.ACTIVE ? 'SUCCESS' : 'WARNING',
      relatedEntity: { entityType: 'User', entityId: user._id },
      actionUrl: '/profile',
    });
  }

  return user.toJSON();
}

/**
 * 3. GLOBAL INVENTORY & PRODUCT MONITORING (Read-only investigative view)
 */
export async function listGlobalInventoryAdmin(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));

  const filter = {};
  if (query.category && query.category !== 'all') {
    filter.category = query.category;
  }
  if (query.ownerId && mongoose.Types.ObjectId.isValid(query.ownerId)) {
    filter.owner = new mongoose.Types.ObjectId(query.ownerId);
  }

  const products = await Product.find(filter)
    .populate('owner', 'organizationName fullName email')
    .sort({ createdAt: -1 })
    .lean();

  const now = new Date();
  const sevenDays = new Date(now.getTime() + 7 * MS_PER_DAY);
  const productIds = products.map((p) => p._id);

  const [batches, surplusListings] = await Promise.all([
    Batch.find({ product: { $in: productIds } }).lean(),
    SurplusListing.find({
      product: { $in: productIds },
      status: LISTING_STATUSES.ACTIVE,
    })
      .select('product availableQuantity')
      .lean(),
  ]);

  const batchesByProduct = new Map();
  for (const b of batches) {
    const key = String(b.product);
    if (!batchesByProduct.has(key)) batchesByProduct.set(key, []);
    batchesByProduct.get(key).push(b);
  }

  const surplusByProduct = new Map();
  for (const s of surplusListings) {
    const key = String(s.product);
    surplusByProduct.set(key, (surplusByProduct.get(key) || 0) + s.availableQuantity);
  }

  let enriched = products.map((p) => {
    const pBatches = batchesByProduct.get(String(p._id)) || [];
    let availableStock = 0;
    let stockValuation = 0;
    let expiredExposure = 0;
    let nearingExpiryQty = 0;
    let hasExpired = false;

    for (const b of pBatches) {
      if (b.currentQuantity <= 0) continue;
      const exp = new Date(b.expiryDate);
      if (b.status === BATCH_STATUSES.EXPIRED || exp <= now) {
        hasExpired = true;
        expiredExposure += b.currentQuantity * b.purchasePrice;
      } else if (b.status === BATCH_STATUSES.ACTIVE) {
        availableStock += b.currentQuantity;
        stockValuation += b.currentQuantity * b.purchasePrice;
        if (exp <= sevenDays) {
          nearingExpiryQty += b.currentQuantity;
        }
      }
    }

    let expiryStatus = 'SAFE';
    if (hasExpired || availableStock === 0) {
      expiryStatus = 'CRITICAL';
    } else if (nearingExpiryQty > 0 || availableStock <= 10) {
      expiryStatus = 'NEARING_EXPIRY';
    }

    return {
      ...p,
      batchCount: pBatches.length,
      availableStock,
      lowStock: availableStock > 0 && availableStock <= 10,
      nearingExpiryQty,
      hasExpired,
      surplusQty: surplusByProduct.get(String(p._id)) || 0,
      stockValuation: round2(stockValuation),
      financialExposure: round2(expiredExposure),
      expiryStatus,
    };
  });

  if (query.search && query.search.trim()) {
    const term = query.search.trim().toLowerCase();
    enriched = enriched.filter(
      (p) =>
        p.name?.toLowerCase().includes(term) ||
        p.sku?.toLowerCase().includes(term) ||
        p.owner?.organizationName?.toLowerCase().includes(term)
    );
  }

  if (query.expiryStatus && query.expiryStatus !== 'all') {
    if (query.expiryStatus === 'LOW_STOCK') {
      enriched = enriched.filter((p) => p.lowStock);
    } else if (query.expiryStatus === 'SURPLUS') {
      enriched = enriched.filter((p) => p.surplusQty > 0);
    } else {
      enriched = enriched.filter((p) => p.expiryStatus === query.expiryStatus);
    }
  }

  const total = enriched.length;
  const start = (page - 1) * limit;
  const items = enriched.slice(start, start + limit);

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

export async function getProductDetailAdmin(productId) {
  const product = await Product.findById(productId)
    .populate('owner', 'organizationName fullName email')
    .lean();
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  const batches = await Batch.find({ product: product._id })
    .sort({ expiryDate: 1 })
    .lean();
  return { product, batches };
}

/**
 * 4. SALES & BILLING MONITORING (Read-only financial records)
 */
export async function getSalesAndBillingAdmin(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const skip = (page - 1) * limit;

  const { startDate, endDate } = resolvePeriodRange(query);
  const invoiceFilter = {
    billedAt: { $gte: startDate, $lte: endDate },
  };

  if (query.paymentMethod && query.paymentMethod !== 'all') {
    invoiceFilter.paymentMethod = query.paymentMethod;
  }

  if (query.search && query.search.trim()) {
    const term = query.search.trim();
    const regex = new RegExp(escapeRegex(term), 'i');
    const matchingOwners = await User.find({ organizationName: regex })
      .select('_id')
      .lean();
    invoiceFilter.$or = [
      { invoiceNumber: regex },
      { owner: { $in: matchingOwners.map((o) => o._id) } },
    ];
  }

  const [invoices, totalInvoices, summaryAgg, revenueByBusinessRaw, paymentSplitRaw, failedBillingCount] =
    await Promise.all([
      PosInvoice.find(invoiceFilter)
        .populate('owner', 'organizationName fullName email')
        .sort({ billedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PosInvoice.countDocuments(invoiceFilter),
      Sale.aggregate([
        { $match: { saleDate: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: null,
            totalPlatformSales: { $sum: 1 },
            totalRevenue: { $sum: '$totalAmount' },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { saleDate: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: '$owner',
            transactions: { $sum: 1 },
            revenue: { $sum: '$totalAmount' },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'ownerDoc',
          },
        },
        { $unwind: { path: '$ownerDoc', preserveNullAndEmptyArrays: true } },
      ]),
      PosInvoice.aggregate([
        { $match: { billedAt: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: '$paymentMethod',
            count: { $sum: 1 },
            amount: { $sum: '$totalAmount' },
          },
        },
      ]),
      Notification.countDocuments({
        eventType: 'BILLING_FAILED',
        createdAt: { $gte: startDate, $lte: endDate },
      }),
    ]);

  return {
    summary: {
      totalPlatformSales: summaryAgg[0]?.totalPlatformSales || 0,
      totalRevenue: round2(summaryAgg[0]?.totalRevenue || 0),
      totalInvoices,
      failedBillingCount,
    },
    paymentMethods: paymentSplitRaw.map((p) => ({
      method: p._id,
      count: p.count,
      amount: round2(p.amount),
    })),
    revenueByBusiness: revenueByBusinessRaw.map((r) => ({
      businessId: r._id,
      organizationName: r.ownerDoc?.organizationName || 'Unknown Business',
      transactions: r.transactions,
      revenue: round2(r.revenue),
    })),
    invoices,
    pagination: {
      page,
      limit,
      total: totalInvoices,
      totalPages: Math.max(1, Math.ceil(totalInvoices / limit)),
    },
  };
}

/**
 * 5. STOCK TRANSFER & REDISTRIBUTION MONITORING
 */
export async function listTransfersAdmin(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.sellerId && mongoose.Types.ObjectId.isValid(query.sellerId)) {
    filter.seller = new mongoose.Types.ObjectId(query.sellerId);
  }
  if (query.requesterId && mongoose.Types.ObjectId.isValid(query.requesterId)) {
    filter.requester = new mongoose.Types.ObjectId(query.requesterId);
  }
  if (query.startDate && query.endDate) {
    const start = new Date(query.startDate);
    const end = new Date(query.endDate);
    end.setHours(23, 59, 59, 999);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      filter.requestDate = { $gte: start, $lte: end };
    }
  }
  if (query.category && query.category !== 'all') {
    const catProducts = await Product.find({ category: query.category })
      .select('_id')
      .lean();
    filter.product = { $in: catProducts.map((p) => p._id) };
  }

  const [items, total] = await Promise.all([
    TransferRequest.find(filter)
      .populate('product', 'name sku unit category')
      .populate('seller', 'organizationName fullName email')
      .populate('requester', 'organizationName fullName email role')
      .sort({ requestDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TransferRequest.countDocuments(filter),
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

export async function interveneTransferAdmin(
  adminId,
  transferId,
  { action, reason = '' },
  ipAddress = ''
) {
  if (action !== 'CANCEL') {
    throw new ApiError(400, 'Only CANCEL administrative intervention is permitted.');
  }

  const transfer = await TransferRequest.findById(transferId);
  if (!transfer) {
    throw new ApiError(404, 'Transfer request not found');
  }

  if (
    transfer.status !== TRANSFER_STATUSES.PENDING &&
    transfer.status !== TRANSFER_STATUSES.APPROVED
  ) {
    throw new ApiError(
      400,
      `Cannot intervene on transfer with status ${transfer.status}`
    );
  }

  const prevStatus = transfer.status;
  const cancellationReason =
    reason?.trim() || 'Cancelled by platform administrator';

  const cancelledTransfer = await runWithOptionalTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const updated = await TransferRequest.findOneAndUpdate(
      { _id: transfer._id, status: prevStatus },
      {
        $set: {
          status: TRANSFER_STATUSES.CANCELLED,
          rejectionReason: cancellationReason,
        },
      },
      { new: true, ...sessionOpt }
    );

    if (!updated) {
      throw new ApiError(409, 'Transfer request was concurrently modified');
    }

    if (prevStatus === TRANSFER_STATUSES.APPROVED) {
      await SurplusListing.updateOne(
        { _id: transfer.listing, reservedQuantity: { $gte: transfer.requestedQuantity } },
        {
          $inc: {
            availableQuantity: transfer.requestedQuantity,
            reservedQuantity: -transfer.requestedQuantity,
          },
        },
        sessionOpt
      );
    }

    await AuditLog.create(
      [
        {
          admin: adminId,
          actionType: 'TRANSFER_INTERVENTION',
          description: `Admin cancelled transfer ${transfer._id} (was ${prevStatus}): ${cancellationReason}`,
          affectedEntity: {
            entityType: 'TransferRequest',
            entityId: transfer._id,
            label: String(transfer._id),
          },
          beforeValue: { status: prevStatus },
          afterValue: { status: TRANSFER_STATUSES.CANCELLED },
          ipAddress: String(ipAddress || ''),
        },
      ],
      sessionOpt
    );

    return updated;
  });

  await Promise.all([
    createNotification({
      recipient: transfer.seller,
      category: 'TRANSFER',
      eventType: 'TRANSFER_CANCELLED',
      title: 'Transfer cancelled by administrator',
      description: cancelledTransfer.rejectionReason,
      severity: 'WARNING',
      relatedEntity: { entityType: 'TransferRequest', entityId: transfer._id },
      actionUrl: `/transfers/${transfer._id}`,
    }),
    createNotification({
      recipient: transfer.requester,
      category: 'TRANSFER',
      eventType: 'TRANSFER_CANCELLED',
      title: 'Transfer cancelled by administrator',
      description: cancelledTransfer.rejectionReason,
      severity: 'WARNING',
      relatedEntity: { entityType: 'TransferRequest', entityId: transfer._id },
      actionUrl: `/transfers/${transfer._id}`,
    }),
  ]);

  return transfer.toJSON();
}

/**
 * 6. PLATFORM NOTIFICATIONS & MULTILINGUAL ANNOUNCEMENTS
 */
export async function listPlatformNotificationsAdmin(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.category && query.category !== 'all') {
    filter.category = String(query.category).toUpperCase();
  }
  if (query.isRead === 'true' || query.isRead === 'false') {
    filter.isRead = query.isRead === 'true';
  }

  const [items, total] = await Promise.all([
    Notification.find(filter)
      .populate('recipient', 'fullName organizationName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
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

export async function sendAnnouncementAdmin(adminId, payload, ipAddress = '') {
  const targetRole = payload.targetRole || 'ALL';
  const userFilter = { status: ACCOUNT_STATUSES.ACTIVE };
  if (targetRole !== 'ALL') {
    userFilter.role = targetRole;
  } else {
    userFilter.role = { $ne: ROLES.ADMIN };
  }

  const recipients = await User.find(userFilter)
    .select('_id preferredLanguage')
    .lean();

  const translations = payload.translations || {};
  const announcementId = new mongoose.Types.ObjectId().toString();

  let sentCount = 0;
  for (const user of recipients) {
    const lang = ['en', 'hi', 'mr'].includes(user.preferredLanguage)
      ? user.preferredLanguage
      : 'en';
    const localized = translations[lang] || {};
    const title = (localized.title || payload.title || '').trim();
    const description = (localized.description || payload.description || '').trim();
    if (!title || !description) continue;

    const created = await createNotification({
      recipient: user._id,
      category: 'SYSTEM',
      eventType: 'SYSTEM_ANNOUNCEMENT',
      title,
      description,
      severity: 'INFO',
      actionUrl: '/notifications',
      dedupeKey: `announcement:${announcementId}:${user._id}`,
    });
    if (created) {
      sentCount += 1;
    }
  }

  await AuditLog.create({
    admin: adminId,
    actionType: 'ANNOUNCEMENT_SENT',
    description: `Sent announcement "${payload.title}" to ${targetRole} (${sentCount} recipient(s))`,
    affectedEntity: {
      entityType: 'Announcement',
      label: targetRole,
    },
    afterValue: { targetRole, sentCount, title: payload.title },
    ipAddress: String(ipAddress || ''),
  });

  return { sentCount, targetRole };
}

