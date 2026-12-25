import Counter from '../models/Counter.js';
import Product from '../models/Product.js';

const COUNTER_ID = 'product_code';
const CODE_PREFIX = 'SW-';
const CODE_PAD_LENGTH = 6;

export function formatProductCode(seqNumber) {
  return `${CODE_PREFIX}${String(seqNumber).padStart(CODE_PAD_LENGTH, '0')}`;
}

/**
 * Ensures the atomic counter is at least as high as any existing SW-XXXXXX product code.
 */
export async function syncProductCodeCounter() {
  const existing = await Product.find({ sku: /^SW-\d+$/ })
    .select('sku')
    .lean();

  let maxSeq = 0;
  for (const item of existing) {
    const numeric = Number(String(item.sku).replace(CODE_PREFIX, ''));
    if (!Number.isNaN(numeric) && numeric > maxSeq) {
      maxSeq = numeric;
    }
  }

  if (maxSeq > 0) {
    await Counter.findOneAndUpdate(
      { _id: COUNTER_ID },
      { $max: { seq: maxSeq } },
      { upsert: true, new: true }
    );
  }
}

/**
 * Peeks at the next formatted product code without incrementing the counter.
 * Used to preview the upcoming code in the Add Product form.
 */
export async function peekNextProductCode() {
  await syncProductCodeCounter();
  const counter = await Counter.findById(COUNTER_ID).lean();
  const nextSeq = (counter?.seq || 0) + 1;
  return formatProductCode(nextSeq);
}

/**
 * Atomically reserves and returns the next unique SW-XXXXXX product code.
 * Safe under concurrent requests across multiple users.
 */
export async function generateNextProductCode() {
  const counter = await Counter.findOneAndUpdate(
    { _id: COUNTER_ID },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return formatProductCode(counter.seq);
}

/**
 * Safely backfills missing or empty product codes on existing records
 * without modifying _id or any other fields/relationships.
 */
export async function backfillMissingProductCodes() {
  await syncProductCodeCounter();

  const missingProducts = await Product.find({
    $or: [{ sku: { $exists: false } }, { sku: null }, { sku: '' }],
  })
    .select('_id')
    .sort({ createdAt: 1 })
    .lean();

  let updatedCount = 0;
  for (const doc of missingProducts) {
    const code = await generateNextProductCode();
    await Product.updateOne({ _id: doc._id }, { $set: { sku: code } });
    updatedCount += 1;
  }

  if (updatedCount > 0) {
    console.log(`[MIGRATION] Backfilled product codes for ${updatedCount} existing product(s).`);
  }

  return updatedCount;
}

