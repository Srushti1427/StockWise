import Product from '../models/Product.js';
import Batch from '../models/Batch.js';
import Sale from '../models/Sale.js';
import riskConfig from '../config/riskConfig.js';
import { BATCH_STATUSES } from '../constants/inventory.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function clampLookbackDays(value) {
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed <= 0) return riskConfig.defaultLookbackDays;
  return Math.min(riskConfig.maxLookbackDays, Math.max(riskConfig.minLookbackDays, Math.floor(parsed)));
}

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

/**
 * Generates compliant, rule-based preventive recommendations for a batch.
 * Never recommends selling or donating expired, recalled, or quarantined stock.
 */
function buildBatchRecommendations({
  riskLevel,
  isBlockedUnsafe,
  isExpired,
  remainingDays,
  potentialSurplus,
  batchNumber,
  productName,
  unit,
}) {
  if (isExpired || isBlockedUnsafe) {
    return [
      {
        actionType: 'QUARANTINE_OR_DISPOSE',
        priority: 'HIGH',
        title: `Quarantine & arrange compliant disposal for ${productName} (${batchNumber})`,
        reason: isExpired
          ? 'Batch has passed its expiry date and is blocked from sale, transfer, or donation.'
          : 'Batch is marked unsafe/recalled/quarantined and is blocked from sale or redistribution.',
        blockedFromRedistribution: true,
      },
    ];
  }

  if (riskLevel === 'HIGH') {
    const recs = [
      {
        actionType: 'REVIEW_PRICING_DISCOUNT',
        priority: 'HIGH',
        title: `Review pricing or apply a lawful markdown on ${productName} (${batchNumber})`,
        reason: `Estimated ${potentialSurplus} ${unit} unsold with ${remainingDays} day(s) of shelf life remaining.`,
        blockedFromRedistribution: false,
      },
    ];

    if (potentialSurplus >= 5) {
      recs.push({
        actionType: remainingDays <= 5 ? 'DONATE_ELIGIBLE_SURPLUS' : 'TRANSFER_SURPLUS',
        priority: 'HIGH',
        title:
          remainingDays <= 5
            ? `Offer safe eligible surplus (${potentialSurplus} ${unit}) for donation or urgent transfer`
            : `List ${potentialSurplus} ${unit} on Surplus Marketplace for partner transfer`,
        reason: 'Early redistribution can recover value or prevent food/inventory waste before expiry.',
        blockedFromRedistribution: false,
      });
    }
    return recs;
  }

  if (riskLevel === 'MEDIUM') {
    return [
      {
        actionType: 'PRIORITIZE_SELLING',
        priority: 'MEDIUM',
        title: `Prioritize selling ${productName} (${batchNumber}) via FEFO rotation`,
        reason: `Estimated ${potentialSurplus} ${unit} surplus risk over the next ${remainingDays} day(s).`,
        blockedFromRedistribution: false,
      },
      {
        actionType: 'TRANSFER_SURPLUS',
        priority: 'MEDIUM',
        title: `Prepare surplus transfer option if daily sales remain below forecast`,
        reason: 'Proactive listing avoids last-minute expiry exposure.',
        blockedFromRedistribution: false,
      },
    ];
  }

  return [
    {
      actionType: 'MONITOR',
      priority: 'LOW',
      title: `Continue standard FEFO sales rotation for ${productName} (${batchNumber})`,
      reason: 'Expected demand is sufficient to clear available quantity before expiry.',
      blockedFromRedistribution: false,
    },
  ];
}

/**
 * Computes explainable risk score (0-100) and classification for an active non-expired batch.
 */
function scoreActiveBatch({
  remainingDays,
  availableQty,
  expectedAllocatedDemand,
  potentialSurplus,
  potentialSurplusPct,
  velocityStatus,
}) {
  if (potentialSurplus <= 0) {
    return {
      riskLevel: 'LOW',
      riskScore: remainingDays <= riskConfig.expiryWindows.criticalDays ? 20 : 10,
      riskReason: `Expected allocated demand (${roundTo(expectedAllocatedDemand, 1)}) covers available quantity (${availableQty}).`,
    };
  }

  // Factor 1: Surplus percentage (0 - 45 points)
  const surplusPoints = Math.min(45, (potentialSurplusPct / 100) * 45);

  // Factor 2: Remaining shelf life urgency (0 - 35 points)
  let shelfLifePoints = 5;
  if (remainingDays <= riskConfig.expiryWindows.criticalDays) {
    shelfLifePoints = 35;
  } else if (remainingDays <= riskConfig.expiryWindows.warningDays) {
    shelfLifePoints = 24;
  } else if (remainingDays <= riskConfig.expiryWindows.watchDays) {
    shelfLifePoints = 14;
  }

  // Factor 3: Demand coverage gap (0 - 20 points)
  const coverageRatio = availableQty > 0 ? Math.min(1, expectedAllocatedDemand / availableQty) : 0;
  const velocityGapPoints = (1 - coverageRatio) * 20;

  const riskScore = Math.round(surplusPoints + shelfLifePoints + velocityGapPoints);

  let riskLevel = 'LOW';
  if (
    riskScore >= riskConfig.scoreThresholds.high ||
    (remainingDays <= riskConfig.expiryWindows.criticalDays &&
      potentialSurplusPct >= riskConfig.surplusThresholds.highPct) ||
    (remainingDays <= 3 && potentialSurplusPct >= 20)
  ) {
    riskLevel = 'HIGH';
  } else if (
    riskScore >= riskConfig.scoreThresholds.medium ||
    potentialSurplusPct >= riskConfig.surplusThresholds.mediumPct ||
    remainingDays <= riskConfig.expiryWindows.warningDays
  ) {
    riskLevel = 'MEDIUM';
  }

  const historyNote =
    velocityStatus === 'NO_SALES_HISTORY'
      ? 'No recent sales history recorded.'
      : velocityStatus === 'LIMITED_HISTORY'
        ? 'Limited sales history available.'
        : 'Based on established daily sales velocity.';

  const riskReason = `${potentialSurplusPct}% of batch (${potentialSurplus} units) is estimated to remain unsold with ${remainingDays} day(s) left. ${historyNote}`;

  return { riskLevel, riskScore, riskReason };
}

/**
 * Core rule-based intelligence engine.
 * Computes product sales velocity, non-double-counted FEFO demand allocation,
 * potential surplus, financial exposure, risk classification, and recommendations.
 */
export async function analyzeBusinessInventory(ownerId, options = {}) {
  const now = options.now ? new Date(options.now) : new Date();
  const lookbackDays = clampLookbackDays(options.lookbackDays);
  const lookbackStart = new Date(now.getTime() - lookbackDays * MS_PER_DAY);

  const [products, batches, sales] = await Promise.all([
    Product.find({ owner: ownerId, isActive: true }).lean(),
    Batch.find({ owner: ownerId, currentQuantity: { $gt: 0 } })
      .sort({ expiryDate: 1, createdAt: 1 })
      .lean(),
    Sale.find({
      owner: ownerId,
      saleDate: { $gte: lookbackStart, $lte: now },
    }).lean(),
  ]);

  const productMap = new Map(products.map((p) => [String(p._id), p]));

  // Aggregate sales per product in lookback window
  const salesByProduct = new Map();
  for (const sale of sales) {
    const pid = String(sale.product);
    const entry = salesByProduct.get(pid) || { totalUnits: 0, recordsCount: 0 };
    entry.totalUnits += sale.quantitySold;
    entry.recordsCount += 1;
    salesByProduct.set(pid, entry);
  }

  // Group batches by product (already sorted by expiryDate ASC)
  const batchesByProduct = new Map();
  for (const batch of batches) {
    const pid = String(batch.product);
    if (!productMap.has(pid)) continue;
    const list = batchesByProduct.get(pid) || [];
    list.push(batch);
    batchesByProduct.set(pid, list);
  }

  const productDemandSummaries = [];
  const batchAnalyses = [];
  const recommendations = [];

  for (const product of products) {
    const pid = String(product._id);
    const productBatches = batchesByProduct.get(pid) || [];
    const salesStats = salesByProduct.get(pid) || { totalUnits: 0, recordsCount: 0 };

    const productAgeDays = Math.max(
      0,
      (now.getTime() - new Date(product.createdAt).getTime()) / MS_PER_DAY
    );

    const averageDailySales = roundTo(salesStats.totalUnits / lookbackDays, 2);

    let velocityStatus = 'ESTABLISHED';
    let forecastConfidence = 'HIGH';
    if (salesStats.recordsCount === 0) {
      velocityStatus = 'NO_SALES_HISTORY';
      forecastConfidence = 'LOW';
    } else if (
      productAgeDays < riskConfig.minHistoryDaysForConfidentForecast ||
      salesStats.recordsCount < riskConfig.minSalesRecordsForConfidentForecast
    ) {
      velocityStatus = 'LIMITED_HISTORY';
      forecastConfidence = 'MEDIUM';
    }

    productDemandSummaries.push({
      productId: pid,
      productName: product.name,
      sku: product.sku,
      category: product.category,
      unit: product.unit,
      lookbackDays,
      unitsSoldInLookback: salesStats.totalUnits,
      salesRecordsCount: salesStats.recordsCount,
      averageDailySales,
      velocityStatus,
      forecastConfidence,
      activeBatchCount: productBatches.length,
    });

    // Track cumulative demand already allocated to earlier-expiring batches
    let cumulativeDemandUsed = 0;

    for (const batch of productBatches) {
      const expDate = new Date(batch.expiryDate);
      const isExpired =
        expDate <= now || batch.status === BATCH_STATUSES.EXPIRED;
      const isBlockedUnsafe =
        batch.status === BATCH_STATUSES.QUARANTINED ||
        batch.status === BATCH_STATUSES.RECALLED;

      const remainingDays = isExpired
        ? 0
        : Math.max(1, Math.ceil((expDate.getTime() - now.getTime()) / MS_PER_DAY));

      const availableQty = batch.currentQuantity;
      const batchCostValue = roundTo(availableQty * batch.purchasePrice, 2);

      let expectedAllocatedDemand = 0;
      let potentialSurplus = 0;
      let potentialSurplusPct = 0;
      let estimatedFinancialExposure = 0;
      let realizedExpiredLoss = 0;
      let riskLevel = 'LOW';
      let riskScore = 0;
      let riskReason = '';

      if (isExpired || isBlockedUnsafe) {
        riskLevel = isExpired ? 'EXPIRED' : 'UNSAFE';
        riskScore = 100;
        realizedExpiredLoss = batchCostValue;
        riskReason = isExpired
          ? 'Batch is expired and blocked from sale or redistribution.'
          : `Batch status is ${batch.status} and blocked from sale or redistribution.`;
      } else {
        const cumulativeDemandWindow = averageDailySales * remainingDays;
        expectedAllocatedDemand = roundTo(
          Math.max(0, cumulativeDemandWindow - cumulativeDemandUsed),
          2
        );
        const absorbedByBatch = Math.min(availableQty, expectedAllocatedDemand);
        cumulativeDemandUsed = roundTo(cumulativeDemandUsed + absorbedByBatch, 2);

        potentialSurplus = roundTo(
          Math.max(0, availableQty - expectedAllocatedDemand),
          2
        );
        potentialSurplusPct =
          availableQty > 0 ? roundTo((potentialSurplus / availableQty) * 100, 1) : 0;
        estimatedFinancialExposure = roundTo(
          potentialSurplus * batch.purchasePrice,
          2
        );

        const scored = scoreActiveBatch({
          remainingDays,
          availableQty,
          expectedAllocatedDemand,
          potentialSurplus,
          potentialSurplusPct,
          velocityStatus,
        });
        riskLevel = scored.riskLevel;
        riskScore = scored.riskScore;
        riskReason = scored.riskReason;
      }

      const batchRecs = buildBatchRecommendations({
        riskLevel,
        isBlockedUnsafe,
        isExpired,
        remainingDays,
        potentialSurplus,
        batchNumber: batch.batchNumber,
        productName: product.name,
        unit: product.unit,
      });

      recommendations.push(
        ...batchRecs.map((rec) => ({
          ...rec,
          batchId: String(batch._id),
          batchNumber: batch.batchNumber,
          productId: pid,
          productName: product.name,
          riskLevel,
          estimatedFinancialExposure,
        }))
      );

      batchAnalyses.push({
        batchId: String(batch._id),
        batchNumber: batch.batchNumber,
        productId: pid,
        productName: product.name,
        sku: product.sku,
        category: product.category,
        unit: product.unit,
        status: batch.status,
        expiryDate: batch.expiryDate,
        remainingDays,
        availableQuantity: availableQty,
        purchasePrice: batch.purchasePrice,
        sellingPrice: batch.sellingPrice,
        batchCostValue,
        averageDailySales,
        velocityStatus,
        forecastConfidence,
        expectedAllocatedDemand,
        potentialSurplus,
        potentialSurplusPct,
        estimatedFinancialExposure,
        realizedExpiredLoss,
        riskLevel,
        riskScore,
        riskReason,
        assumptions: {
          lookbackDays,
          formula: 'Expected Allocated Demand = max(0, (Avg Daily Sales × Remaining Days) - Demand Allocated to Earlier Batches)',
          surplusFormula: 'Potential Surplus = max(0, Available Quantity - Expected Allocated Demand)',
          exposureNote: 'Estimated financial exposure is a forecast based on purchase cost, not realized loss.',
        },
        recommendations: batchRecs,
      });
    }
  }

  // Summary metrics
  const summary = {
    totalAnalyzedBatches: batchAnalyses.length,
    countsByRisk: {
      HIGH: batchAnalyses.filter((b) => b.riskLevel === 'HIGH').length,
      MEDIUM: batchAnalyses.filter((b) => b.riskLevel === 'MEDIUM').length,
      LOW: batchAnalyses.filter((b) => b.riskLevel === 'LOW').length,
      EXPIRED: batchAnalyses.filter((b) => b.riskLevel === 'EXPIRED').length,
      UNSAFE: batchAnalyses.filter((b) => b.riskLevel === 'UNSAFE').length,
    },
    totalActiveInventoryCost: roundTo(
      batchAnalyses
        .filter((b) => b.riskLevel !== 'EXPIRED' && b.riskLevel !== 'UNSAFE')
        .reduce((sum, b) => sum + b.batchCostValue, 0),
      2
    ),
    totalEstimatedExposure: roundTo(
      batchAnalyses.reduce((sum, b) => sum + b.estimatedFinancialExposure, 0),
      2
    ),
    realizedExpiredLoss: roundTo(
      batchAnalyses.reduce((sum, b) => sum + b.realizedExpiredLoss, 0),
      2
    ),
    lookbackDays,
  };

  return {
    summary,
    batches: batchAnalyses,
    demand: productDemandSummaries,
    recommendations,
  };
}
