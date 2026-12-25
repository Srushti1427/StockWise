import asyncHandler from '../utils/asyncHandler.js';
import {
  getAdminDashboardStats,
  getProductDetailAdmin,
  getSalesAndBillingAdmin,
  getUserDetailAdmin,
  interveneTransferAdmin,
  listGlobalInventoryAdmin,
  listPlatformNotificationsAdmin,
  listTransfersAdmin,
  listUsersAdmin,
  sendAnnouncementAdmin,
  updateUserAdmin,
} from '../services/adminService.js';

export const dashboard = asyncHandler(async (_req, res) => {
  const data = await getAdminDashboardStats();
  res.status(200).json({ success: true, data });
});

export const users = asyncHandler(async (req, res) => {
  const data = await listUsersAdmin(req.query);
  res.status(200).json({ success: true, data });
});

export const userDetail = asyncHandler(async (req, res) => {
  const data = await getUserDetailAdmin(req.params.id);
  res.status(200).json({ success: true, data });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await updateUserAdmin(req.user._id, req.params.id, req.body, req.ip);
  res.status(200).json({
    success: true,
    message: 'User updated successfully',
    data: { user },
  });
});

export const inventory = asyncHandler(async (req, res) => {
  const data = await listGlobalInventoryAdmin(req.query);
  res.status(200).json({ success: true, data });
});

export const productDetail = asyncHandler(async (req, res) => {
  const data = await getProductDetailAdmin(req.params.id);
  res.status(200).json({ success: true, data });
});

export const salesAndBilling = asyncHandler(async (req, res) => {
  const data = await getSalesAndBillingAdmin(req.query);
  res.status(200).json({ success: true, data });
});

export const transfers = asyncHandler(async (req, res) => {
  const data = await listTransfersAdmin(req.query);
  res.status(200).json({ success: true, data });
});

export const interveneTransfer = asyncHandler(async (req, res) => {
  const transfer = await interveneTransferAdmin(
    req.user._id,
    req.params.id,
    req.body,
    req.ip
  );
  res.status(200).json({
    success: true,
    message: 'Administrative intervention recorded',
    data: { transfer },
  });
});

export const notifications = asyncHandler(async (req, res) => {
  const data = await listPlatformNotificationsAdmin(req.query);
  res.status(200).json({ success: true, data });
});

export const announce = asyncHandler(async (req, res) => {
  const data = await sendAnnouncementAdmin(req.user._id, req.body, req.ip);
  res.status(201).json({
    success: true,
    message: `Announcement delivered to ${data.sentCount} user(s)`,
    data,
  });
});

