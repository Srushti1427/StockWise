import { body, param } from 'express-validator';
import { LISTING_TYPES } from '../constants/marketplace.js';

export const createListingValidation = [
  body('productId').isMongoId().withMessage('Valid productId is required'),
  body('batchId').isMongoId().withMessage('Valid batchId is required'),
  body('availableQuantity')
    .isInt({ min: 1 })
    .withMessage('Available quantity must be a positive integer'),
  body('listingType')
    .isIn(Object.values(LISTING_TYPES))
    .withMessage('Listing type must be SALE or DONATION'),
  body('pricePerUnit')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Price per unit cannot be negative'),
  body('pickupInfo')
    .trim()
    .notEmpty()
    .withMessage('Pickup or delivery information is required')
    .isLength({ max: 500 }),
  body('closingDate')
    .isISO8601()
    .withMessage('Valid closing date is required'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
  body('foodSafetyConfirmed').optional().isBoolean(),
];

export const createTransferRequestValidation = [
  body('listingId').isMongoId().withMessage('Valid listingId is required'),
  body('requestedQuantity')
    .isInt({ min: 1 })
    .withMessage('Requested quantity must be a positive integer'),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
];

export const rejectTransferValidation = [
  param('id').isMongoId().withMessage('Invalid transfer ID'),
  body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
];

export const idParamValidation = [
  param('id').isMongoId().withMessage('Invalid resource ID'),
];
