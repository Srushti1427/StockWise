import { Router } from 'express';
import {
  authenticate,
  authorizeRoles,
  requireOwnership,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

/**
 * Role-restricted and ownership-checked endpoints for verifying RBAC enforcement.
 */
router.get(
  '/business/inventory',
  authenticate,
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        scope: 'business_inventory',
        organizationName: req.user.organizationName,
      },
    });
  }
);

router.get(
  '/business/inventory/:ownerId',
  authenticate,
  authorizeRoles(ROLES.BUSINESS_MANAGER),
  requireOwnership((req) => req.params.ownerId),
  (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        ownerId: req.params.ownerId,
        organizationName: req.user.organizationName,
      },
    });
  }
);

router.get(
  '/marketplace/surplus',
  authenticate,
  authorizeRoles(ROLES.BUSINESS_MANAGER, ROLES.RECEIVING_BUSINESS),
  (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        scope: 'surplus_marketplace',
        role: req.user.role,
      },
    });
  }
);

router.get(
  '/donations/eligible',
  authenticate,
  authorizeRoles(ROLES.RECOVERY_ORGANIZATION),
  (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        scope: 'donation_listings',
        organizationName: req.user.organizationName,
      },
    });
  }
);

export default router;
