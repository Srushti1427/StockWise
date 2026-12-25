import { Router } from 'express';
import { getRecommendations } from '../controllers/analyticsController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.BUSINESS_MANAGER));

router.get('/', getRecommendations);

export default router;
