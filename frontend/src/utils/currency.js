/**
 * Formats a numeric value in Indian Rupees (INR) using the en-IN numbering system.
 * Examples: 100 -> ₹100, 1500 -> ₹1,500, 150000 -> ₹1,50,000, 49.5 -> ₹49.50
 * @param {number|string} value - Numeric monetary amount.
 * @returns {string} Formatted INR currency string.
 */
export function formatINR(value) {
  const num = Number(value);
  const safeNum = Number.isFinite(num) ? num : 0;
  const hasDecimals = Math.abs(safeNum % 1) > 0.0001;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safeNum);
}

