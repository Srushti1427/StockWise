/**
 * Configurable thresholds for the StockWise rule-based Expiry Risk Engine.
 * All risk scores and classifications are deterministic and explainable.
 */
const riskConfig = {
  // Sales velocity lookback window in days
  defaultLookbackDays: Number(process.env.RISK_LOOKBACK_DAYS) || 14,
  minLookbackDays: 1,
  maxLookbackDays: 90,

  // Minimum product age / sales count before marking forecast confidence as HIGH
  minHistoryDaysForConfidentForecast: 3,
  minSalesRecordsForConfidentForecast: 2,

  // Shelf-life thresholds (in days)
  expiryWindows: {
    criticalDays: 7,
    warningDays: 14,
    watchDays: 30,
  },

  // Potential surplus percentage thresholds
  surplusThresholds: {
    highPct: 40,
    mediumPct: 15,
  },

  // Composite risk score thresholds (0 - 100)
  scoreThresholds: {
    high: 65,
    medium: 35,
  },
};

export default riskConfig;
