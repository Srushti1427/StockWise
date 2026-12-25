import Batch from '../models/Batch.js';
import Sale from '../models/Sale.js';
import SurplusListing from '../models/SurplusListing.js';
import TransferRequest from '../models/TransferRequest.js';

function roundCurrency(value) {
  return Math.round(Number(value) * 100) / 100;
}

/**
 * Explicitly converts records marked with currency === 'USD' to 'INR'
 * using an approved positive exchange rate. Records without currency === 'USD'
 * are never modified.
 *
 * @param {number} exchangeRate Approved USD-to-INR multiplier (e.g., 83.5)
 * @param {object} [options]
 * @param {boolean} [options.dryRun=true] When true, returns counts without writing
 * @returns {Promise<object>} Summary of matched/converted documents
 */
export async function convertUsdRecordsToInr(exchangeRate, { dryRun = true } = {}) {
  const rate = Number(exchangeRate);
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error('A positive numeric exchangeRate is required for currency conversion.');
  }

  const usdFilter = { currency: 'USD' };
  const [batches, sales, listings, transfers] = await Promise.all([
    Batch.find(usdFilter),
    Sale.find(usdFilter),
    SurplusListing.find(usdFilter),
    TransferRequest.find(usdFilter),
  ]);

  if (dryRun) {
    return {
      dryRun: true,
      exchangeRate: rate,
      matched: {
        batches: batches.length,
        sales: sales.length,
        listings: listings.length,
        transfers: transfers.length,
      },
    };
  }

  for (const batch of batches) {
    batch.purchasePrice = roundCurrency(batch.purchasePrice * rate);
    batch.sellingPrice = roundCurrency(batch.sellingPrice * rate);
    batch.currency = 'INR';
    await batch.save();
  }

  for (const sale of sales) {
    sale.unitSalePrice = roundCurrency(sale.unitSalePrice * rate);
    sale.totalAmount = roundCurrency(sale.totalAmount * rate);
    sale.currency = 'INR';
    await sale.save();
  }

  for (const listing of listings) {
    listing.pricePerUnit = roundCurrency(listing.pricePerUnit * rate);
    listing.currency = 'INR';
    await listing.save();
  }

  for (const transfer of transfers) {
    transfer.unitPrice = roundCurrency(transfer.unitPrice * rate);
    transfer.totalAmount = roundCurrency(transfer.totalAmount * rate);
    transfer.currency = 'INR';
    await transfer.save();
  }

  return {
    dryRun: false,
    exchangeRate: rate,
    converted: {
      batches: batches.length,
      sales: sales.length,
      listings: listings.length,
      transfers: transfers.length,
    },
  };
}

