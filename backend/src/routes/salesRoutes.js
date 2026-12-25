import { Router } from 'express';
import { create, list } from '../controllers/salesController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import { createSaleValidation } from '../validators/saleValidator.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.BUSINESS_MANAGER));

router.post('/', createSaleValidation, validateRequest, create);
router.get('/', list);

export default router;
