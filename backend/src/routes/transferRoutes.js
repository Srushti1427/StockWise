import { Router } from 'express';
import {
  approve,
  cancel,
  create,
  getOne,
  handover,
  list,
  reject,
} from '../controllers/transferController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  createTransferRequestValidation,
  idParamValidation,
  rejectTransferValidation,
} from '../validators/marketplaceValidator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles(
    ROLES.BUSINESS_MANAGER,
    ROLES.RECEIVING_BUSINESS,
    ROLES.RECOVERY_ORGANIZATION
  ),
  list
);

router.post(
  '/',
  authorizeRoles(ROLES.RECEIVING_BUSINESS, ROLES.RECOVERY_ORGANIZATION),
  createTransferRequestValidation,
  validateRequest,
  create
);

router.get(
  '/:id',
  authorizeRoles(
    ROLES.BUSINESS_MANAGER,
    ROLES.RECEIVING_BUSINESS,
    ROLES.RECOVERY_ORGANIZATION
  ),
  idParamValidation,
  validateRequest,
  getOne
);

router.patch(
  '/:id/approve',
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  idParamValidation,
  validateRequest,
  approve
);

router.patch(
  '/:id/reject',
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  rejectTransferValidation,
  validateRequest,
  reject
);

router.patch(
  '/:id/cancel',
  authorizeRoles(ROLES.RECEIVING_BUSINESS, ROLES.RECOVERY_ORGANIZATION),
  idParamValidation,
  validateRequest,
  cancel
);

router.patch(
  '/:id/confirm-handover',
  authorizeRoles(
    ROLES.BUSINESS_MANAGER,
    ROLES.RECEIVING_BUSINESS,
    ROLES.RECOVERY_ORGANIZATION
  ),
  idParamValidation,
  validateRequest,
  handover
);

export default router;
