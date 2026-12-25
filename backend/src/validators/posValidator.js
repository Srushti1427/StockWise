import { body, param } from 'express-validator';

export const createPosBillValidation = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one product must be added to the bill'),
  body('items.*.productId')
    .isMongoId()
    .withMessage('Valid productId is required for every item'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive integer for every item'),
  body('items.*.unitPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Unit price cannot be negative'),
  body('discountType')
    .optional()
    .isIn(['NONE', 'AMOUNT', 'PERCENT'])
    .withMessage('Discount type must be NONE, AMOUNT, or PERCENT'),
  body('discountValue')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Discount value cannot be negative'),
  body('taxRate')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Tax rate must be between 0 and 100'),
  body('paymentMethod')
    .isIn(['CASH', 'UPI', 'CARD', 'OTHER'])
    .withMessage('Payment method must be CASH, UPI, CARD, or OTHER'),
  body('amountReceived')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Amount received cannot be negative'),
  body('customer.name')
    .optional()
    .trim()
    .isLength({ max: 120 })
    .withMessage('Customer name cannot exceed 120 characters'),
  body('customer.mobile')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Customer mobile cannot exceed 20 characters'),
  body('idempotencyKey')
    .optional()
    .trim()
    .isLength({ max: 120 })
    .withMessage('Invalid idempotencyKey'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
];

export const posBillIdParamValidation = [
  param('id').isMongoId().withMessage('Valid invoice id is required'),
];

