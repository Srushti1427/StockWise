import { body } from 'express-validator';

export const createSaleValidation = [
  body('productId').isMongoId().withMessage('Valid productId is required'),
  body('quantitySold')
    .isInt({ min: 1 })
    .withMessage('Quantity sold must be a positive integer'),
  body('salePrice')
    .isFloat({ min: 0 })
    .withMessage('Sale price cannot be negative'),
  body('saleDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Sale date must be a valid ISO date'),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
];
