import { Router } from 'express';
import {
  create,
  getOne,
  list,
  nextCode,
  remove,
  suggestions,
  update,
} from '../controllers/productController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { ROLES } from '../constants/roles.js';
import {
  createProductValidation,
  productIdParamValidation,
  updateProductValidation,
} from '../validators/productValidator.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.BUSINESS_MANAGER));

router.post('/', createProductValidation, validateRequest, create);
router.get('/next-code', nextCode);
router.get('/suggestions', suggestions);
router.get('/', list);
router.get('/:id', productIdParamValidation, validateRequest, getOne);
router.patch('/:id', updateProductValidation, validateRequest, update);
router.delete('/:id', productIdParamValidation, validateRequest, remove);

export default router;
