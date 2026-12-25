import asyncHandler from '../utils/asyncHandler.js';
import { analyzeBusinessInventory } from '../services/riskEngineService.js';
import { getDashboardAndReportAnalytics } from '../services/reportingService.js';

/**
 * GET /api/analytics/dashboard
 * Role-scoped dashboard metrics & charts from live database records.
 */
export const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const data = await getDashboardAndReportAnalytics(req.user, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * GET /api/analytics/reports
 * Role-scoped summary reports for inventory, sales, transfers, and donations.
 */
export const getReports = asyncHandler(async (req, res) => {
  const data = await getDashboardAndReportAnalytics(req.user, req.query);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * GET /api/analytics/risk
 * Supports optional ?risk=HIGH|MEDIUM|LOW|EXPIRED|UNSAFE, ?expiryWindow=7|14|30, ?lookbackDays=14
 */
export const getRiskAnalysis = asyncHandler(async (req, res) => {
  const analysis = await analyzeBusinessInventory(req.user._id, {
    lookbackDays: req.query.lookbackDays,
  });

  let batches = analysis.batches;

  if (req.query.risk && req.query.risk !== 'all') {
    const targetRisk = String(req.query.risk).toUpperCase();
    batches = batches.filter((b) => b.riskLevel === targetRisk);
  }

  if (req.query.expiryWindow && req.query.expiryWindow !== 'all') {
    const maxDays = Number(req.query.expiryWindow);
    if (!Number.isNaN(maxDays) && maxDays > 0) {
      batches = batches.filter(
        (b) => b.remainingDays > 0 && b.remainingDays <= maxDays
      );
    }
  }

  res.status(200).json({
    success: true,
    data: {
      summary: analysis.summary,
      batches,
    },
  });
});

/**
 * GET /api/analytics/demand
 */
export const getDemandAnalysis = asyncHandler(async (req, res) => {
  const analysis = await analyzeBusinessInventory(req.user._id, {
    lookbackDays: req.query.lookbackDays,
  });

  res.status(200).json({
    success: true,
    data: {
      lookbackDays: analysis.summary.lookbackDays,
      products: analysis.demand,
    },
  });
});

/**
 * GET /api/analytics/exposure
 */
export const getFinancialExposure = asyncHandler(async (req, res) => {
  const analysis = await analyzeBusinessInventory(req.user._id, {
    lookbackDays: req.query.lookbackDays,
  });

  const byRisk = ['HIGH', 'MEDIUM', 'LOW'].map((level) => {
    const matching = analysis.batches.filter((b) => b.riskLevel === level);
    return {
      riskLevel: level,
      batchCount: matching.length,
      potentialSurplusUnits: matching.reduce((s, b) => s + b.potentialSurplus, 0),
      estimatedFinancialExposure: Number(
        matching.reduce((s, b) => s + b.estimatedFinancialExposure, 0).toFixed(2)
      ),
    };
  });

  res.status(200).json({
    success: true,
    data: {
      summary: analysis.summary,
      byRisk,
    },
  });
});

/**
 * GET /api/recommendations
 */
export const getRecommendations = asyncHandler(async (req, res) => {
  const analysis = await analyzeBusinessInventory(req.user._id, {
    lookbackDays: req.query.lookbackDays,
  });

  let items = analysis.recommendations;
  if (req.query.priority && req.query.priority !== 'all') {
    const targetPriority = String(req.query.priority).toUpperCase();
    items = items.filter((r) => r.priority === targetPriority);
  }

  res.status(200).json({
    success: true,
    data: {
      summary: analysis.summary,
      items,
    },
  });
});
