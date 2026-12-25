import { Router } from 'express';
import {
  browse,
  close,
  create,
  getOne,
  mine,
} from '../controllers/marketplaceController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  createListingValidation,
  idParamValidation,
} from '../validators/marketplaceValidator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/listings',
  authorizeRoles(
    ROLES.BUSINESS_MANAGER,
    ROLES.RECEIVING_BUSINESS,
    ROLES.RECOVERY_ORGANIZATION
  ),
  browse
);

router.get(
  '/my-listings',
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  mine
);

router.post(
  '/listings',
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  createListingValidation,
  validateRequest,
  create
);

router.get(
  '/listings/:id',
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
  '/listings/:id/close',
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  idParamValidation,
  validateRequest,
  close
);

export default router;
