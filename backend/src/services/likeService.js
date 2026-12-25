import crypto from 'crypto';
import ProjectLike from '../models/ProjectLike.js';

export function hashVisitorToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateVisitorToken() {
  return crypto.randomBytes(24).toString('hex');
}

/**
 * Returns real MongoDB total like count and whether the current user/visitor has liked StockWise.
 */
export async function getProjectLikesSummary({ user = null, visitorToken = null } = {}) {
  const totalLikes = await ProjectLike.countDocuments();

  let likedByMe = false;
  if (user?._id) {
    likedByMe = Boolean(await ProjectLike.exists({ user: user._id }));
  } else if (visitorToken) {
    const visitorHash = hashVisitorToken(visitorToken);
    likedByMe = Boolean(await ProjectLike.exists({ visitorHash }));
  }

  return { totalLikes, likedByMe };
}

/**
 * Atomically toggles like state for an authenticated user or anonymous visitor.
 * Prevents duplicate likes via unique indexes on user and visitorHash.
 */
export async function toggleProjectLike({ user = null, visitorToken = null } = {}) {
  if (user?._id) {
    const existing = await ProjectLike.findOne({ user: user._id });
    if (existing) {
      await ProjectLike.deleteOne({ _id: existing._id });
      const totalLikes = await ProjectLike.countDocuments();
      return { totalLikes, likedByMe: false };
    }

    try {
      await ProjectLike.create({ user: user._id });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
    const totalLikes = await ProjectLike.countDocuments();
    return { totalLikes, likedByMe: true };
  }

  const visitorHash = hashVisitorToken(visitorToken);
  const existing = await ProjectLike.findOne({ visitorHash });
  if (existing) {
    await ProjectLike.deleteOne({ _id: existing._id });
    const totalLikes = await ProjectLike.countDocuments();
    return { totalLikes, likedByMe: false };
  }

  try {
    await ProjectLike.create({ visitorHash });
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  const totalLikes = await ProjectLike.countDocuments();
  return { totalLikes, likedByMe: true };
}

