import env from '../config/env.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  deleteFeedback,
  listAllFeedbackForAdmin,
  listApprovedFeedback,
  moderateFeedback,
  submitFeedback,
} from '../services/feedbackService.js';
import {
  generateVisitorToken,
  getProjectLikesSummary,
  toggleProjectLike,
} from '../services/likeService.js';

const VISITOR_COOKIE_NAME = 'sw_visitor_id';

function getVisitorCookieOptions() {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export const getApprovedFeedback = asyncHandler(async (req, res) => {
  const result = await listApprovedFeedback(req.query);
  res.status(200).json({ success: true, data: result });
});

export const createFeedback = asyncHandler(async (req, res) => {
  const feedback = await submitFeedback(req.body, req.user || null);
  res.status(201).json({
    success: true,
    message: 'Thank you! Your feedback has been submitted for review.',
    data: { feedback },
  });
});

export const getAdminFeedback = asyncHandler(async (req, res) => {
  const result = await listAllFeedbackForAdmin(req.query);
  res.status(200).json({ success: true, data: result });
});

export const moderateFeedbackEntry = asyncHandler(async (req, res) => {
  const feedback = await moderateFeedback(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: `Feedback marked as ${feedback.status}`,
    data: { feedback },
  });
});

export const removeFeedbackEntry = asyncHandler(async (req, res) => {
  await deleteFeedback(req.user, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Feedback deleted',
  });
});

export const getLikes = asyncHandler(async (req, res) => {
  const visitorToken = req.cookies?.[VISITOR_COOKIE_NAME] || null;
  const summary = await getProjectLikesSummary({
    user: req.user || null,
    visitorToken,
  });
  res.status(200).json({ success: true, data: summary });
});

export const toggleLike = asyncHandler(async (req, res) => {
  let visitorToken = req.cookies?.[VISITOR_COOKIE_NAME] || null;
  if (!req.user && !visitorToken) {
    visitorToken = generateVisitorToken();
    res.cookie(VISITOR_COOKIE_NAME, visitorToken, getVisitorCookieOptions());
  }

  const summary = await toggleProjectLike({
    user: req.user || null,
    visitorToken,
  });

  res.status(200).json({ success: true, data: summary });
});

