import { Router } from 'express';
import {
  getDashboardAnalytics,
  getDemandAnalysis,
  getFinancialExposure,
  getReports,
  getRiskAnalysis,
} from '../controllers/analyticsController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.use(authenticate);

// Role-scoped dashboard analytics for all authenticated roles
router.get(
  '/dashboard',
  authorizeRoles(
    ROLES.BUSINESS_MANAGER,
    ROLES.RECEIVING_BUSINESS,
    ROLES.RECOVERY_ORGANIZATION
  ),
  getDashboardAnalytics
);

router.get(
  '/reports',
  authorizeRoles(ROLES.BUSINESS_MANAGER, ROLES.RECOVERY_ORGANIZATION),
  getReports
);

// Business Manager inventory & risk intelligence endpoints
router.get('/risk', authorizeRoles(ROLES.BUSINESS_MANAGER), getRiskAnalysis);
router.get('/demand', authorizeRoles(ROLES.BUSINESS_MANAGER), getDemandAnalysis);
router.get('/exposure', authorizeRoles(ROLES.BUSINESS_MANAGER), getFinancialExposure);

export default router;
