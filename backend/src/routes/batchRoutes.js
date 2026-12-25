import { Router } from 'express';
import { create, getOne, list, update } from '../controllers/batchController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  batchIdParamValidation,
  createBatchValidation,
  updateBatchValidation,
} from '../validators/batchValidator.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.BUSINESS_MANAGER));

router.post('/', createBatchValidation, validateRequest, create);
router.get('/', list);
router.get('/:id', batchIdParamValidation, validateRequest, getOne);
router.patch('/:id', updateBatchValidation, validateRequest, update);

export default router;
