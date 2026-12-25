import { body } from 'express-validator';
import { PUBLIC_REGISTER_ROLES } from '../constants/roles.js';

const PASSWORD_STRENGTH_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

export const registerValidation = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .matches(PASSWORD_STRENGTH_REGEX)
    .withMessage(
      'Password must be at least 8 characters and include uppercase, lowercase, number, and special character'
    ),

  body('organizationName')
    .trim()
    .notEmpty()
    .withMessage('Business or organization name is required')
    .isLength({ min: 2, max: 150 })
    .withMessage('Organization name must be between 2 and 150 characters'),

  body('role')
    .trim()
    .notEmpty()
    .withMessage('Role is required')
    .isIn(PUBLIC_REGISTER_ROLES)
    .withMessage(
      `Role must be one of: ${PUBLIC_REGISTER_ROLES.join(', ')}`
    ),

  body('contactInfo.phone')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 6, max: 25 })
    .withMessage('Phone number must be between 6 and 25 characters'),

  body('contactInfo.alternateEmail')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Alternate email must be valid')
    .normalizeEmail(),

  body('address.city')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 100 })
    .withMessage('City cannot exceed 100 characters'),

  body('preferredLanguage')
    .optional()
    .isIn(['en', 'hi', 'mr'])
    .withMessage('Preferred language must be en, hi, or mr'),
];

export const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('password').notEmpty().withMessage('Password is required'),
];

export const updateProfileValidation = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),

  body('organizationName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage('Organization name must be between 2 and 150 characters'),

  body('contactInfo.phone')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 6, max: 25 })
    .withMessage('Phone number must be between 6 and 25 characters'),

  body('preferredLanguage')
    .optional()
    .isIn(['en', 'hi', 'mr'])
    .withMessage('Preferred language must be en, hi, or mr'),
];
