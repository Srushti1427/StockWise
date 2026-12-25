import { Router } from 'express';
import { param } from 'express-validator';
import {
  list,
  markAllRead,
  markRead,
  remove,
  unreadCount,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();
const idValidation = [param('id').isMongoId().withMessage('Valid notification id is required')];

router.use(authenticate);

router.get('/', list);
router.get('/unread-count', unreadCount);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', idValidation, validateRequest, markRead);
router.delete('/:id', idValidation, validateRequest, remove);

export default router;

