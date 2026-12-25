import { Router } from 'express';
import { body } from 'express-validator';
import { create, list } from '../controllers/categoryController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.use(authenticate);

router.get('/', list);

router.post(
  '/',
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Category name is required')
      .isLength({ min: 2, max: 80 })
      .withMessage('Category name must be between 2 and 80 characters'),
  ],
  validateRequest,
  create
);

export default router;

