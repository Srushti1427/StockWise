import { body, param } from 'express-validator';
import { BATCH_STATUSES } from '../constants/inventory.js';

export const createBatchValidation = [
  body('productId').isMongoId().withMessage('Valid productId is required'),

  body('batchNumber')
    .trim()
    .notEmpty()
    .withMessage('Batch number is required')
    .isLength({ max: 80 })
    .withMessage('Batch number cannot exceed 80 characters'),

  body('initialQuantity')
    .isInt({ min: 1 })
    .withMessage('Initial quantity must be a positive integer'),

  body('purchasePrice')
    .isFloat({ min: 0 })
    .withMessage('Purchase price cannot be negative'),

  body('sellingPrice')
    .isFloat({ min: 0 })
    .withMessage('Selling price cannot be negative'),

  body('manufacturingDate')
    .isISO8601()
    .withMessage('Valid manufacturing date is required'),

  body('expiryDate')
    .isISO8601()
    .withMessage('Valid expiry date is required')
    .custom((expiryDate, { req }) => {
      const mfg = new Date(req.body.manufacturingDate);
      const exp = new Date(expiryDate);
      if (Number.isNaN(mfg.getTime()) || Number.isNaN(exp.getTime())) {
        return true;
      }
      if (exp <= mfg) {
        throw new Error('Expiry date must be after manufacturing date');
      }
      return true;
    }),

  body('supplier.name').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
  body('supplier.contact').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
];

export const updateBatchValidation = [
  param('id').isMongoId().withMessage('Invalid batch ID'),
  body('status')
    .optional()
    .isIn(Object.values(BATCH_STATUSES))
    .withMessage('Invalid batch status'),
  body('purchasePrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Purchase price cannot be negative'),
  body('sellingPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Selling price cannot be negative'),
  body('quantityAdjustment')
    .optional()
    .isInt()
    .withMessage('Quantity adjustment must be an integer'),
];

export const batchIdParamValidation = [
  param('id').isMongoId().withMessage('Invalid batch ID'),
];
