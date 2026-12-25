import { Router } from 'express';
import {
  announce,
  dashboard,
  interveneTransfer,
  inventory,
  notifications,
  productDetail,
  salesAndBilling,
  transfers,
  updateUser,
  userDetail,
  users,
} from '../controllers/adminController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  announcementValidation,
  mongoIdParam,
  transferInterventionValidation,
  updateUserAdminValidation,
} from '../validators/adminValidator.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.ADMIN));

router.get('/dashboard', dashboard);
router.get('/users', users);
router.get('/users/:id', mongoIdParam, validateRequest, userDetail);
router.patch('/users/:id', updateUserAdminValidation, validateRequest, updateUser);

router.get('/inventory', inventory);
router.get('/products/:id', mongoIdParam, validateRequest, productDetail);

router.get('/sales-billing', salesAndBilling);

router.get('/transfers', transfers);
router.post(
  '/transfers/:id/intervene',
  transferInterventionValidation,
  validateRequest,
  interveneTransfer
);

router.get('/notifications', notifications);
router.post('/announcements', announcementValidation, validateRequest, announce);

export default router;

