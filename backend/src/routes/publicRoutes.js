import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createFeedback,
  getAdminFeedback,
  getApprovedFeedback,
  getLikes,
  moderateFeedbackEntry,
  removeFeedbackEntry,
  toggleLike,
} from '../controllers/publicController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { optionalAuthenticate } from '../middleware/optionalAuthMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

const feedbackRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: 'feedback',
  message: 'Too many feedback submissions. Please wait a few minutes and try again.',
});

const likeRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  keyPrefix: 'like',
  message: 'Too many like requests. Please slow down.',
});

const submitFeedbackValidation = [
  body('name').optional().trim().isLength({ max: 100 }),
  body('email')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address'),
  body('message')
    .trim()
    .isLength({ min: 5, max: 1000 })
    .withMessage('Feedback message must be between 5 and 1000 characters'),
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5 stars'),
];

const moderateValidation = [
  param('id').isMongoId().withMessage('Valid feedback id is required'),
  body('status')
    .isIn(['APPROVED', 'REJECTED'])
    .withMessage('Status must be APPROVED or REJECTED'),
  body('rejectionReason').optional().trim().isLength({ max: 300 }),
];

const idValidation = [param('id').isMongoId().withMessage('Valid feedback id is required')];

// Public endpoints (optional auth)
router.get('/feedback', getApprovedFeedback);
router.post(
  '/feedback',
  feedbackRateLimit,
  optionalAuthenticate,
  submitFeedbackValidation,
  validateRequest,
  createFeedback
);

router.get('/likes', optionalAuthenticate, getLikes);
router.post('/likes/toggle', likeRateLimit, optionalAuthenticate, toggleLike);

// Moderation endpoints (authenticated ADMIN only)
router.get(
  '/feedback/admin',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  getAdminFeedback
);
router.patch(
  '/feedback/:id/moderate',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  moderateValidation,
  validateRequest,
  moderateFeedbackEntry
);
router.delete(
  '/feedback/:id',
  authenticate,
  idValidation,
  validateRequest,
  removeFeedbackEntry
);

export default router;

