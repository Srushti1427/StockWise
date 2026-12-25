import { Router } from 'express';
import {
  adminLogin,
  getMe,
  login,
  logout,
  register,
  updateMe,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  loginValidation,
  registerValidation,
  updateProfileValidation,
} from '../validators/authValidator.js';

const router = Router();

const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyPrefix: 'auth-register',
  message: 'Too many registration attempts. Please try again later.',
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'auth-login',
  message: 'Too many login attempts. Please wait a few minutes and try again.',
});

const adminLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'auth-admin-login',
  message: 'Too many administrator login attempts. Please try again later.',
});

router.post('/register', registerLimiter, registerValidation, validateRequest, register);
router.post('/login', loginLimiter, loginValidation, validateRequest, login);
router.post('/admin-login', adminLoginLimiter, loginValidation, validateRequest, adminLogin);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, updateProfileValidation, validateRequest, updateMe);

export default router;
