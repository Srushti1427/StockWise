import { Router } from 'express';
import {
  createBill,
  getBill,
  getStats,
  listBills,
  searchProducts,
} from '../controllers/posController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  createPosBillValidation,
  posBillIdParamValidation,
} from '../validators/posValidator.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.BUSINESS_MANAGER));

router.get('/products', searchProducts);
router.get('/stats', getStats);
router.get('/bills', listBills);
router.get('/bills/:id', posBillIdParamValidation, validateRequest, getBill);
router.post('/bills', createPosBillValidation, validateRequest, createBill);

export default router;

