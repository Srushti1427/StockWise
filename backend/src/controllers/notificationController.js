import asyncHandler from '../utils/asyncHandler.js';
import { ROLES } from '../constants/roles.js';
import {
  deleteNotificationById,
  evaluateInventoryAlertsForOwner,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notificationService.js';

export const list = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.BUSINESS_MANAGER) {
    await evaluateInventoryAlertsForOwner(req.user._id);
  }
  const result = await listNotifications(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await getUnreadNotificationCount(req.user._id);
  res.status(200).json({
    success: true,
    data: { unreadCount: count },
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await markNotificationAsRead(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: { notification },
  });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await markAllNotificationsAsRead(req.user._id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteNotificationById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Notification deleted',
  });
});

