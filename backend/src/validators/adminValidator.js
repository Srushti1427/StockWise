import { body, param } from 'express-validator';
import { ACCOUNT_STATUSES, ROLES } from '../constants/roles.js';

export const mongoIdParam = [
  param('id').isMongoId().withMessage('Valid ID is required'),
];

export const updateUserAdminValidation = [
  param('id').isMongoId().withMessage('Valid user ID is required'),
  body('fullName').optional().trim().isLength({ min: 2, max: 100 }),
  body('organizationName').optional().trim().isLength({ min: 2, max: 150 }),
  body('status')
    .optional()
    .isIn(Object.values(ACCOUNT_STATUSES))
    .withMessage('Invalid account status'),
];

export const transferInterventionValidation = [
  param('id').isMongoId().withMessage('Valid transfer ID is required'),
  body('action')
    .isIn(['CANCEL'])
    .withMessage('Only CANCEL intervention is supported'),
  body('reason').optional().trim().isLength({ max: 300 }),
];

export const announcementValidation = [
  body('title').trim().isLength({ min: 2, max: 160 }).withMessage('Title is required'),
  body('description')
    .trim()
    .isLength({ min: 5, max: 500 })
    .withMessage('Description must be between 5 and 500 characters'),
  body('targetRole')
    .optional()
    .isIn(['ALL', ROLES.BUSINESS_MANAGER, ROLES.RECEIVING_BUSINESS, ROLES.RECOVERY_ORGANIZATION])
    .withMessage('Invalid target role'),
];

