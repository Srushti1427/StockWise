import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import accessRoutes from './accessRoutes.js';
import productRoutes from './productRoutes.js';
import batchRoutes from './batchRoutes.js';
import salesRoutes from './salesRoutes.js';
import posRoutes from './posRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import publicRoutes from './publicRoutes.js';
import adminRoutes from './adminRoutes.js';
import movementRoutes from './movementRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import recommendationRoutes from './recommendationRoutes.js';
import marketplaceRoutes from './marketplaceRoutes.js';
import transferRoutes from './transferRoutes.js';
import categoryRoutes from './categoryRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/access', accessRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/batches', batchRoutes);
router.use('/sales', salesRoutes);
router.use('/pos', posRoutes);
router.use('/notifications', notificationRoutes);
router.use('/public', publicRoutes);
router.use('/admin', adminRoutes);
router.use('/movements', movementRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/recommendations', recommendationRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/transfers', transferRoutes);

export default router;
