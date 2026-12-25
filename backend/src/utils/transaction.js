import mongoose from 'mongoose';

/**
 * Executes a callback inside a MongoDB transaction when supported (replica sets / Atlas),
 * or falls back cleanly on standalone MongoDB servers while preserving atomic conditional guards.
 */
export async function runWithOptionalTransaction(fn) {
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
