import asyncHandler from '../utils/asyncHandler.js';
import {
  approveTransferRequest,
  cancelTransferRequest,
  confirmHandover,
  createTransferRequest,
  getTransferById,
  listTransfers,
  rejectTransferRequest,
} from '../services/transferService.js';

export const create = asyncHandler(async (req, res) => {
  const transfer = await createTransferRequest(req.user, req.body);
  res.status(201).json({
    success: true,
    message: 'Transfer request submitted',
    data: { transfer },
  });
});

export const list = asyncHandler(async (req, res) => {
  const items = await listTransfers(req.user, req.query);
  res.status(200).json({
    success: true,
    data: { items },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const transfer = await getTransferById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: { transfer },
  });
});

export const approve = asyncHandler(async (req, res) => {
  const transfer = await approveTransferRequest(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Transfer request approved and stock reserved',
    data: { transfer },
  });
});

export const reject = asyncHandler(async (req, res) => {
  const transfer = await rejectTransferRequest(
    req.user._id,
    req.params.id,
    req.body?.reason
  );
  res.status(200).json({
    success: true,
    message: 'Transfer request rejected',
    data: { transfer },
  });
});

export const cancel = asyncHandler(async (req, res) => {
  const transfer = await cancelTransferRequest(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    message: 'Transfer request cancelled',
    data: { transfer },
  });
});

export const handover = asyncHandler(async (req, res) => {
  const transfer = await confirmHandover(req.user, req.params.id);
  res.status(200).json({
    success: true,
    message:
      transfer.status === 'COMPLETED'
        ? 'Handover confirmed by both parties. Transfer completed and inventory updated.'
        : 'Handover confirmation recorded. Waiting for partner confirmation.',
    data: { transfer },
  });
});
