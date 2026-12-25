import Feedback from '../models/Feedback.js';
import ApiError from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';
import { sendFeedbackNotificationEmail } from './emailService.js';

function sanitizePlainText(value) {
  return String(value || '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Submits new feedback. Always stored as PENDING until reviewed by an authorized moderator.
 */
export async function submitFeedback(payload, user = null) {
  const rawName = sanitizePlainText(payload.name);
  const name = rawName || user?.fullName || 'Anonymous Visitor';
  const email = sanitizePlainText(payload.email || user?.email || '').toLowerCase();
  const message = sanitizePlainText(payload.message);
  const rating = Number(payload.rating);

  const feedback = await Feedback.create({
    name,
    email,
    message,
    rating,
    status: 'PENDING',
    submittedBy: user?._id || null,
  });

  await sendFeedbackNotificationEmail(feedback);

  return feedback.toJSON();
}

/**
 * Returns only APPROVED feedback for public display on the landing page.
 */
export async function listApprovedFeedback(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(query.limit) || 9));
  const skip = (page - 1) * limit;

  const filter = { status: 'APPROVED' };
  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .select('name message rating createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Feedback.countDocuments(filter),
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

/**
 * Lists all feedback (PENDING, APPROVED, REJECTED) for moderation by authorized managers.
 */
export async function listAllFeedbackForAdmin(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status && ['PENDING', 'APPROVED', 'REJECTED'].includes(query.status)) {
    filter.status = query.status;
  }

  const [items, total] = await Promise.all([
    Feedback.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Feedback.countDocuments(filter),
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

export async function moderateFeedback(reviewerId, feedbackId, { status, rejectionReason = '' }) {
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    throw new ApiError(400, 'Moderation status must be APPROVED or REJECTED');
  }

  const updated = await Feedback.findByIdAndUpdate(
    feedbackId,
    {
      $set: {
        status,
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
        rejectionReason: status === 'REJECTED' ? sanitizePlainText(rejectionReason) : '',
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Feedback not found');
  }

  return updated;
}

export async function deleteFeedback(user, feedbackId) {
  const feedback = await Feedback.findById(feedbackId);
  if (!feedback) {
    throw new ApiError(404, 'Feedback not found');
  }

  const isOwner =
    feedback.submittedBy && String(feedback.submittedBy) === String(user._id);
  const isModerator = user.role === ROLES.ADMIN;

  if (!isOwner && !isModerator) {
    throw new ApiError(403, 'You are not authorized to delete this feedback');
  }

  await Feedback.deleteOne({ _id: feedback._id });
  return { deletedId: feedback._id };
}

