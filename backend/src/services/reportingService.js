import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import Sale from '../models/Sale.js';
import StockMovement from '../models/StockMovement.js';
import TransferRequest from '../models/TransferRequest.js';
import { analyzeBusinessInventory } from './riskEngineService.js';
import { ROLES } from '../constants/roles.js';
import { BATCH_STATUSES, MOVEMENT_TYPES } from '../constants/inventory.js';
import { LISTING_TYPES, TRANSFER_STATUSES } from '../constants/marketplace.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

/**
 * Resolves [startDate, endDate] from range preset ('7d', '30d', '90d', 'custom').
 */
export function resolveDateRange(query = {}) {
  const now = new Date();
  const range = query.range || '30d';

  if (range === 'custom' && query.startDate && query.endDate) {
    const start = new Date(query.startDate);
    const end = new Date(query.endDate);
    end.setHours(23, 59, 59, 999);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
      return { range: 'custom', startDate: start, endDate: end };
    }
  }

  const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
  const days = daysMap[range] || 30;
  const startDate = new Date(now.getTime() - days * MS_PER_DAY);
  return { range: daysMap[range] ? range : '30d', startDate, endDate: now };
}

function formatDayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Computes real database-backed dashboard & reporting analytics for BUSINESS_MANAGER.
 */
async function getManagerAnalytics(ownerId, dateRange) {
  const { startDate, endDate } = dateRange;
  const now = new Date();

  const [
    totalActiveProducts,
    activeBatches,
    riskAnalysis,
    salesInRange,
    completedTransfers,
    disposalMovements,
  ] = await Promise.all([
    Product.countDocuments({ owner: ownerId, isActive: true }),
    Batch.find({
      owner: ownerId,
      status: BATCH_STATUSES.ACTIVE,
      currentQuantity: { $gt: 0 },
      expiryDate: { $gt: now },
    }).lean(),
    analyzeBusinessInventory(ownerId),
    Sale.find({
      owner: ownerId,
      saleDate: { $gte: startDate, $lte: endDate },
    })
      .populate('product', 'name sku unit')
      .sort({ saleDate: 1 })
      .lean(),
    TransferRequest.find({
      seller: ownerId,
      status: TRANSFER_STATUSES.COMPLETED,
      completedAt: { $gte: startDate, $lte: endDate },
    })
      .populate('product', 'name sku unit')
      .populate('batch', 'batchNumber purchasePrice')
      .populate('requester', 'organizationName role')
      .sort({ completedAt: -1 })
      .lean(),
    StockMovement.find({
      owner: ownerId,
      type: MOVEMENT_TYPES.DISPOSAL,
      movementDate: { $gte: startDate, $lte: endDate },
    }).lean(),
  ]);

  const totalAvailableUnits = activeBatches.reduce(
    (sum, b) => sum + b.currentQuantity,
    0
  );
  const totalInventoryValue = roundTo(
    activeBatches.reduce((sum, b) => sum + b.currentQuantity * b.purchasePrice, 0),
    2
  );

  // Completed transactions (realized, not estimated)
  const completedTransfersCount = completedTransfers.length;
  let saleTransferRevenue = 0;
  let donatedUnitsCostValue = 0;
  let quantityDonated = 0;

  for (const t of completedTransfers) {
    if (t.listingType === LISTING_TYPES.SALE) {
      saleTransferRevenue += Number(t.totalAmount || 0);
    } else if (t.listingType === LISTING_TYPES.DONATION) {
      quantityDonated += Number(t.requestedQuantity || 0);
      const unitCost = Number(t.batch?.purchasePrice || 0);
      donatedUnitsCostValue += Number(t.requestedQuantity || 0) * unitCost;
    }
  }

  const stockValueRecovered = roundTo(saleTransferRevenue + donatedUnitsCostValue, 2);
  const quantityDisposed = disposalMovements.reduce((sum, m) => sum + m.quantity, 0);

  const unitsSold = salesInRange.reduce((sum, s) => sum + s.quantitySold, 0);
  const salesRevenue = roundTo(
    salesInRange.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0),
    2
  );

  // Chart 1: Inventory health distribution
  const counts = riskAnalysis.summary.countsByRisk;
  const inventoryHealthDistribution = [
    { name: 'Low Risk', value: counts.LOW, color: '#8DBB55' },
    { name: 'Medium Risk', value: counts.MEDIUM, color: '#F3A447' },
    { name: 'High Risk', value: counts.HIGH, color: '#DC5555' },
    {
      name: 'Expired / Unsafe',
      value: counts.EXPIRED + counts.UNSAFE,
      color: '#718078',
    },
  ];

  // Chart 2: Risk distribution with exposure
  const riskDistribution = ['HIGH', 'MEDIUM', 'LOW'].map((level) => {
    const matching = riskAnalysis.batches.filter((b) => b.riskLevel === level);
    return {
      riskLevel: level,
      batches: matching.length,
      exposure: roundTo(
        matching.reduce((s, b) => s + b.estimatedFinancialExposure, 0),
        2
      ),
    };
  });

  // Chart 3: Sales trend over time
  const salesByDay = new Map();
  for (const s of salesInRange) {
    const day = formatDayKey(s.saleDate);
    const entry = salesByDay.get(day) || { date: day, unitsSold: 0, revenue: 0 };
    entry.unitsSold += s.quantitySold;
    entry.revenue = roundTo(entry.revenue + Number(s.totalAmount || 0), 2);
    salesByDay.set(day, entry);
  }
  const salesTrend = Array.from(salesByDay.values());

  // Chart 4: Expiry-risk horizon buckets
  const expiryBuckets = [
    { window: '1-7 days', units: 0, value: 0 },
    { window: '8-14 days', units: 0, value: 0 },
    { window: '15-30 days', units: 0, value: 0 },
    { window: '30+ days', units: 0, value: 0 },
  ];
  for (const b of riskAnalysis.batches) {
    if (b.remainingDays <= 0) continue;
    const idx =
      b.remainingDays <= 7
        ? 0
        : b.remainingDays <= 14
          ? 1
          : b.remainingDays <= 30
            ? 2
            : 3;
    expiryBuckets[idx].units += b.availableQuantity;
    expiryBuckets[idx].value = roundTo(
      expiryBuckets[idx].value + b.estimatedFinancialExposure,
      2
    );
  }

  // Chart 5: Transfer & Donation activity over time
  const transfersByDay = new Map();
  for (const t of completedTransfers) {
    const day = formatDayKey(t.completedAt || t.updatedAt);
    const entry = transfersByDay.get(day) || {
      date: day,
      saleUnits: 0,
      donatedUnits: 0,
    };
    if (t.listingType === LISTING_TYPES.DONATION) {
      entry.donatedUnits += t.requestedQuantity;
    } else {
      entry.saleUnits += t.requestedQuantity;
    }
    transfersByDay.set(day, entry);
  }
  const transferAndDonationActivity = Array.from(transfersByDay.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Top at-risk batches (sorted by exposure)
  const topAtRiskProducts = [...riskAnalysis.batches]
    .filter((b) => b.riskLevel === 'HIGH' || b.riskLevel === 'MEDIUM')
    .sort((a, b) => b.estimatedFinancialExposure - a.estimatedFinancialExposure)
    .slice(0, 6);

  const donationHistory = completedTransfers.filter(
    (t) => t.listingType === LISTING_TYPES.DONATION
  );

  return {
    scope: ROLES.BUSINESS_MANAGER,
    dateRange: {
      range: dateRange.range,
      startDate,
      endDate,
    },
    metrics: {
      totalActiveProducts,
      totalAvailableUnits,
      totalInventoryValue,
      atRiskBatches: counts.HIGH + counts.MEDIUM,
      estimatedValueAtRisk: riskAnalysis.summary.totalEstimatedExposure,
      realizedExpiredLoss: riskAnalysis.summary.realizedExpiredLoss,
      completedTransfers: completedTransfersCount,
      stockValueRecovered,
      quantityDonated,
      quantityDisposed,
      unitsSold,
      salesRevenue,
    },
    charts: {
      inventoryHealthDistribution,
      riskDistribution,
      salesTrend,
      expiryRiskTrend: expiryBuckets,
      transferAndDonationActivity,
    },
    topAtRiskProducts,
    reports: {
      salesSummary: {
        totalTransactions: salesInRange.length,
        totalUnitsSold: unitsSold,
        totalRevenue: salesRevenue,
      },
      completedTransfers,
      donationHistory,
    },
  };
}

/**
 * Computes scoped analytics for RECEIVING_BUSINESS or RECOVERY_ORGANIZATION.
 * Never exposes any seller's private inventory or sales records.
 */
async function getReceiverAnalytics(user, dateRange) {
  const { startDate, endDate } = dateRange;

  const [allOwnTransfers, completedInRange] = await Promise.all([
    TransferRequest.find({ requester: user._id }).lean(),
    TransferRequest.find({
      requester: user._id,
      status: TRANSFER_STATUSES.COMPLETED,
      completedAt: { $gte: startDate, $lte: endDate },
    })
      .populate('product', 'name sku unit')
      .populate('batch', 'batchNumber purchasePrice')
      .populate('seller', 'organizationName')
      .sort({ completedAt: -1 })
      .lean(),
  ]);

  const quantityReceived = completedInRange.reduce(
    (sum, t) => sum + t.requestedQuantity,
    0
  );
  const stockValueRecovered = roundTo(
    completedInRange.reduce(
      (sum, t) =>
        sum +
        (t.listingType === LISTING_TYPES.SALE
          ? Number(t.totalAmount || 0)
          : Number(t.requestedQuantity || 0) * Number(t.batch?.purchasePrice || 0)),
      0
    ),
    2
  );

  const transfersByDay = new Map();
  for (const t of completedInRange) {
    const day = formatDayKey(t.completedAt || t.updatedAt);
    const entry = transfersByDay.get(day) || {
      date: day,
      saleUnits: 0,
      donatedUnits: 0,
    };
    if (t.listingType === LISTING_TYPES.DONATION) {
      entry.donatedUnits += t.requestedQuantity;
    } else {
      entry.saleUnits += t.requestedQuantity;
    }
    transfersByDay.set(day, entry);
  }

  return {
    scope: user.role,
    dateRange: { range: dateRange.range, startDate, endDate },
    metrics: {
      completedTransfers: completedInRange.length,
      pendingRequests: allOwnTransfers.filter((t) => t.status === 'PENDING').length,
      approvedInTransit: allOwnTransfers.filter((t) => t.status === 'APPROVED').length,
      quantityReceived,
      stockValueRecovered,
    },
    charts: {
      transferAndDonationActivity: Array.from(transfersByDay.values()),
    },
    reports: {
      completedTransfers: completedInRange,
      donationHistory: completedInRange.filter(
        (t) => t.listingType === LISTING_TYPES.DONATION
      ),
    },
  };
}

export async function getDashboardAndReportAnalytics(user, query = {}) {
  const dateRange = resolveDateRange(query);

  if (user.role === ROLES.BUSINESS_MANAGER) {
    return getManagerAnalytics(user._id, dateRange);
  }

  return getReceiverAnalytics(user, dateRange);
}
