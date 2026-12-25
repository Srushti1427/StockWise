import SurplusListing from '../models/SurplusListing.js';
import TransferRequest from '../models/TransferRequest.js';
import Batch from '../models/Batch.js';
import StockMovement from '../models/StockMovement.js';
import ApiError from '../utils/ApiError.js';
import { runWithOptionalTransaction } from '../utils/transaction.js';
import { ROLES } from '../constants/roles.js';
import { BATCH_STATUSES, MOVEMENT_TYPES } from '../constants/inventory.js';
import {
  HANDOVER_STATUSES,
  LISTING_STATUSES,
  LISTING_TYPES,
  TRANSFER_STATUSES,
} from '../constants/marketplace.js';
import {
  createNotification,
  evaluateInventoryAlertsForOwner,
} from './notificationService.js';

/**
 * Submits a transfer request from an eligible receiver (RECEIVING_BUSINESS or RECOVERY_ORGANIZATION).
 */
export async function createTransferRequest(requester, payload) {
  const now = new Date();
  const listing = await SurplusListing.findById(payload.listingId);

  if (!listing) {
    throw new ApiError(404, 'Surplus listing not found');
  }

  if (listing.status !== LISTING_STATUSES.ACTIVE) {
    throw new ApiError(400, 'This listing is no longer active');
  }

  if (new Date(listing.batchExpiryDate) <= now || new Date(listing.closingDate) <= now) {
    throw new ApiError(400, 'This listing has expired and cannot be requested');
  }

  if (String(listing.seller) === String(requester._id)) {
    throw new ApiError(400, 'You cannot request stock from your own listing');
  }

  // Enforce role-to-listing-type eligibility
  if (
    requester.role === ROLES.RECEIVING_BUSINESS &&
    listing.listingType !== LISTING_TYPES.SALE
  ) {
    throw new ApiError(
      403,
      'Receiving businesses can only request stock from SALE listings'
    );
  }
  if (
    requester.role === ROLES.RECOVERY_ORGANIZATION &&
    listing.listingType !== LISTING_TYPES.DONATION
  ) {
    throw new ApiError(
      403,
      'Recovery organizations can only request stock from DONATION listings'
    );
  }

  const requestedQty = Number(payload.requestedQuantity);
  if (requestedQty <= 0 || requestedQty > listing.availableQuantity) {
    throw new ApiError(
      400,
      `Insufficient available listing quantity. Available: ${listing.availableQuantity}, Requested: ${requestedQty}`
    );
  }

  const totalAmount = Number((requestedQty * listing.pricePerUnit).toFixed(2));

  const transfer = await TransferRequest.create({
    listing: listing._id,
    seller: listing.seller,
    requester: requester._id,
    product: listing.product,
    batch: listing.batch,
    listingType: listing.listingType,
    requestedQuantity: requestedQty,
    unitPrice: listing.pricePerUnit,
    totalAmount,
    status: TRANSFER_STATUSES.PENDING,
    handoverStatus: HANDOVER_STATUSES.NOT_STARTED,
    notes: payload.notes?.trim() || '',
  });

  await createNotification({
    recipient: listing.seller,
    category: 'TRANSFER',
    eventType: 'TRANSFER_REQUEST_RECEIVED',
    title: 'New stock transfer request received',
    description: `${requester.organizationName} requested ${requestedQty} unit(s) from your ${listing.listingType.toLowerCase()} listing.`,
    severity: 'INFO',
    relatedEntity: { entityType: 'TransferRequest', entityId: transfer._id },
    actionUrl: `/transfers/${transfer._id}`,
    dedupeKey: `transfer_req:${transfer._id}`,
  });

  return transfer.toJSON();
}

/**
 * Lists incoming or outgoing transfers scoped strictly to the authenticated user.
 */
export async function listTransfers(user, query = {}) {
  const filter =
    user.role === ROLES.BUSINESS_MANAGER
      ? { seller: user._id }
      : { requester: user._id };

  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }

  return TransferRequest.find(filter)
    .populate('product', 'name sku unit category')
    .populate('batch', 'batchNumber expiryDate')
    .populate('seller', 'organizationName address contactInfo.phone')
    .populate('requester', 'organizationName role address contactInfo.phone')
    .populate('listing', 'listingType pickupInfo availableQuantity reservedQuantity')
    .sort({ createdAt: -1 })
    .lean();
}

/**
 * Retrieves a single transfer request if the user is either the seller or requester.
 */
export async function getTransferById(userId, transferId) {
  const transfer = await TransferRequest.findById(transferId)
    .populate('product', 'name sku unit category')
    .populate('batch', 'batchNumber expiryDate status currentQuantity')
    .populate('seller', 'organizationName address contactInfo.phone')
    .populate('requester', 'organizationName role address contactInfo.phone')
    .populate('listing', 'listingType pickupInfo closingDate')
    .lean();

  if (!transfer) {
    throw new ApiError(404, 'Transfer request not found');
  }

  const isParty =
    String(transfer.seller?._id || transfer.seller) === String(userId) ||
    String(transfer.requester?._id || transfer.requester) === String(userId);

  if (!isParty) {
    throw new ApiError(403, 'Access denied: you are not a party to this transfer');
  }

  return transfer;
}

/**
 * Seller approves a PENDING request and atomically reserves requested stock on the listing.
 * Prevents overbooking when multiple simultaneous requests arrive.
 */
export async function approveTransferRequest(sellerId, transferId) {
  const transfer = await TransferRequest.findOne({
    _id: transferId,
    seller: sellerId,
  });

  if (!transfer) {
    throw new ApiError(404, 'Transfer request not found');
  }

  if (transfer.status !== TRANSFER_STATUSES.PENDING) {
    throw new ApiError(
      400,
      `Cannot approve a transfer with status ${transfer.status}`
    );
  }

  const approved = await runWithOptionalTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};

    // Atomically reserve stock on the listing only if availableQuantity >= requestedQuantity
    const reservedListing = await SurplusListing.findOneAndUpdate(
      {
        _id: transfer.listing,
        seller: sellerId,
        status: LISTING_STATUSES.ACTIVE,
        availableQuantity: { $gte: transfer.requestedQuantity },
        batchExpiryDate: { $gt: new Date() },
      },
      {
        $inc: {
          availableQuantity: -transfer.requestedQuantity,
          reservedQuantity: transfer.requestedQuantity,
        },
      },
      { new: true, ...sessionOpt }
    );

    if (!reservedListing) {
      throw new ApiError(
        409,
        'Insufficient available listing quantity or listing is no longer active'
      );
    }

    // Atomically transition request from PENDING -> APPROVED
    const nextTransfer = await TransferRequest.findOneAndUpdate(
      { _id: transfer._id, status: TRANSFER_STATUSES.PENDING },
      {
        $set: {
          status: TRANSFER_STATUSES.APPROVED,
          handoverStatus: HANDOVER_STATUSES.IN_TRANSIT,
          reviewedAt: new Date(),
          reviewedBy: sellerId,
        },
      },
      { new: true, ...sessionOpt }
    );

    if (!nextTransfer) {
      if (!session) {
        await SurplusListing.updateOne(
          { _id: transfer.listing },
          {
            $inc: {
              availableQuantity: transfer.requestedQuantity,
              reservedQuantity: -transfer.requestedQuantity,
            },
          }
        );
      }
      throw new ApiError(409, 'Transfer request was already processed');
    }

    return nextTransfer;
  });

  await createNotification({
    recipient: approved.requester,
    category: 'TRANSFER',
    eventType: 'TRANSFER_APPROVED',
    title: 'Transfer request accepted',
    description: `Your request for ${approved.requestedQuantity} unit(s) has been approved and stock is reserved.`,
    severity: 'SUCCESS',
    relatedEntity: { entityType: 'TransferRequest', entityId: approved._id },
    actionUrl: `/transfers/${approved._id}`,
    dedupeKey: `transfer_approved:${approved._id}`,
  });

  return approved.toJSON();
}

/**
 * Seller rejects a PENDING or APPROVED request (releasing reserved stock if approved).
 */
export async function rejectTransferRequest(sellerId, transferId, reason = '') {
  const transfer = await TransferRequest.findOne({
    _id: transferId,
    seller: sellerId,
  });

  if (!transfer) {
    throw new ApiError(404, 'Transfer request not found');
  }

  if (
    transfer.status !== TRANSFER_STATUSES.PENDING &&
    transfer.status !== TRANSFER_STATUSES.APPROVED
  ) {
    throw new ApiError(
      400,
      `Cannot reject a transfer with status ${transfer.status}`
    );
  }

  const wasApproved = transfer.status === TRANSFER_STATUSES.APPROVED;

  const updated = await runWithOptionalTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const nextTransfer = await TransferRequest.findOneAndUpdate(
      { _id: transfer._id, status: transfer.status },
      {
        $set: {
          status: TRANSFER_STATUSES.REJECTED,
          reviewedAt: new Date(),
          reviewedBy: sellerId,
          rejectionReason: reason?.trim() || '',
        },
      },
      { new: true, ...sessionOpt }
    );

    if (!nextTransfer) {
      throw new ApiError(409, 'Transfer request was concurrently modified');
    }

    if (wasApproved) {
      await SurplusListing.updateOne(
        { _id: transfer.listing, reservedQuantity: { $gte: transfer.requestedQuantity } },
        {
          $inc: {
            availableQuantity: transfer.requestedQuantity,
            reservedQuantity: -transfer.requestedQuantity,
          },
        },
        sessionOpt
      );
    }

    return nextTransfer;
  });

  await createNotification({
    recipient: updated.requester,
    category: 'TRANSFER',
    eventType: 'TRANSFER_REJECTED',
    title: 'Transfer request rejected',
    description: updated.rejectionReason
      ? `Your transfer request was declined: ${updated.rejectionReason}`
      : 'Your transfer request was declined by the supplying shop.',
    severity: 'WARNING',
    relatedEntity: { entityType: 'TransferRequest', entityId: updated._id },
    actionUrl: `/transfers/${updated._id}`,
    dedupeKey: `transfer_rejected:${updated._id}`,
  });

  return updated.toJSON();
}

/**
 * Requester cancels a PENDING or APPROVED request (releasing reserved stock if approved).
 */
export async function cancelTransferRequest(requesterId, transferId) {
  const transfer = await TransferRequest.findOne({
    _id: transferId,
    requester: requesterId,
  });

  if (!transfer) {
    throw new ApiError(404, 'Transfer request not found');
  }

  if (
    transfer.status !== TRANSFER_STATUSES.PENDING &&
    transfer.status !== TRANSFER_STATUSES.APPROVED
  ) {
    throw new ApiError(
      400,
      `Cannot cancel a transfer with status ${transfer.status}`
    );
  }

  const wasApproved = transfer.status === TRANSFER_STATUSES.APPROVED;

  const updated = await runWithOptionalTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const nextTransfer = await TransferRequest.findOneAndUpdate(
      { _id: transfer._id, status: transfer.status },
      { $set: { status: TRANSFER_STATUSES.CANCELLED } },
      { new: true, ...sessionOpt }
    );

    if (!nextTransfer) {
      throw new ApiError(409, 'Transfer request was concurrently modified');
    }

    if (wasApproved) {
      await SurplusListing.updateOne(
        { _id: transfer.listing, reservedQuantity: { $gte: transfer.requestedQuantity } },
        {
          $inc: {
            availableQuantity: transfer.requestedQuantity,
            reservedQuantity: -transfer.requestedQuantity,
          },
        },
        sessionOpt
      );
    }

    return nextTransfer;
  });

  await createNotification({
    recipient: updated.seller,
    category: 'TRANSFER',
    eventType: 'TRANSFER_CANCELLED',
    title: 'Transfer request cancelled',
    description: `The requesting organization cancelled their request for ${updated.requestedQuantity} unit(s).`,
    severity: 'INFO',
    relatedEntity: { entityType: 'TransferRequest', entityId: updated._id },
    actionUrl: `/transfers/${updated._id}`,
    dedupeKey: `transfer_cancelled:${updated._id}`,
  });

  return updated.toJSON();
}

/**
 * Confirms handover by seller or receiver.
 * Once BOTH parties confirm, atomically completes transfer, deducts batch stock,
 * updates listing availability, and records StockMovement audit history.
 */
export async function confirmHandover(user, transferId) {
  const transfer = await TransferRequest.findById(transferId)
    .populate('requester', 'organizationName');

  if (!transfer) {
    throw new ApiError(404, 'Transfer request not found');
  }

  const isSeller = String(transfer.seller) === String(user._id);
  const isRequester = String(transfer.requester?._id || transfer.requester) === String(user._id);

  if (!isSeller && !isRequester) {
    throw new ApiError(403, 'Access denied: you are not a party to this transfer');
  }

  if (transfer.status !== TRANSFER_STATUSES.APPROVED) {
    throw new ApiError(
      400,
      `Handover can only be confirmed on APPROVED transfers (current: ${transfer.status})`
    );
  }

  const updateField = isSeller
    ? { sellerConfirmedHandover: true }
    : { receiverConfirmedHandover: true };

  const afterConfirm = await TransferRequest.findOneAndUpdate(
    { _id: transfer._id, status: TRANSFER_STATUSES.APPROVED },
    { $set: updateField },
    { new: true }
  );

  if (!afterConfirm) {
    throw new ApiError(409, 'Transfer was already completed or updated');
  }

  // If both parties have now confirmed, atomically finalize completion & deduct batch stock
  if (afterConfirm.sellerConfirmedHandover && afterConfirm.receiverConfirmedHandover) {
    const completed = await runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const finalized = await TransferRequest.findOneAndUpdate(
        {
          _id: transfer._id,
          status: TRANSFER_STATUSES.APPROVED,
          sellerConfirmedHandover: true,
          receiverConfirmedHandover: true,
        },
        {
          $set: {
            status: TRANSFER_STATUSES.COMPLETED,
            handoverStatus: HANDOVER_STATUSES.DELIVERED,
            completedAt: new Date(),
          },
        },
        { new: true, ...sessionOpt }
      );

      // Guard against duplicate completion/deduction
      if (!finalized) {
        return null;
      }

      const updatedBatch = await Batch.findOneAndUpdate(
        {
          _id: transfer.batch,
          currentQuantity: { $gte: transfer.requestedQuantity },
        },
        { $inc: { currentQuantity: -transfer.requestedQuantity } },
        { new: true, ...sessionOpt }
      );

      if (!updatedBatch) {
        if (!session) {
          await TransferRequest.updateOne(
            { _id: transfer._id },
            {
              $set: {
                status: TRANSFER_STATUSES.APPROVED,
                handoverStatus: HANDOVER_STATUSES.IN_TRANSIT,
                completedAt: null,
              },
            }
          );
        }
        throw new ApiError(409, 'Batch stock insufficient to complete transfer');
      }

      if (updatedBatch.currentQuantity === 0 && updatedBatch.status === BATCH_STATUSES.ACTIVE) {
        updatedBatch.status = BATCH_STATUSES.DEPLETED;
        await updatedBatch.save(sessionOpt);
      }

      const updatedListing = await SurplusListing.findOneAndUpdate(
        { _id: transfer.listing, reservedQuantity: { $gte: transfer.requestedQuantity } },
        { $inc: { reservedQuantity: -transfer.requestedQuantity } },
        { new: true, ...sessionOpt }
      );

      if (
        updatedListing &&
        updatedListing.availableQuantity === 0 &&
        updatedListing.reservedQuantity === 0
      ) {
        updatedListing.status = LISTING_STATUSES.FULFILLED;
        await updatedListing.save(sessionOpt);
      }

      await StockMovement.create(
        [
          {
            owner: transfer.seller,
            product: transfer.product,
            batch: transfer.batch,
            type: MOVEMENT_TYPES.TRANSFER_OUT,
            quantity: transfer.requestedQuantity,
            balanceAfter: updatedBatch.currentQuantity,
            source: `Batch ${updatedBatch.batchNumber}`,
            destination:
              transfer.requester?.organizationName || 'Partner Organization',
            referenceId: transfer._id,
            movementDate: new Date(),
            performedBy: user._id,
            notes: `Completed ${transfer.listingType.toLowerCase()} transfer (${transfer.requestedQuantity} units)`,
          },
        ],
        sessionOpt
      );

      return finalized;
    });

    if (!completed) {
      return TransferRequest.findById(transfer._id).lean();
    }

    await Promise.all([
      createNotification({
        recipient: transfer.seller,
        category: 'TRANSFER',
        eventType: 'STOCK_RECEIVED',
        title: 'Transfer completed',
        description: `Handover confirmed for ${transfer.requestedQuantity} unit(s) to ${transfer.requester?.organizationName || 'partner'}.`,
        severity: 'SUCCESS',
        relatedEntity: { entityType: 'TransferRequest', entityId: completed._id },
        actionUrl: `/transfers/${completed._id}`,
        dedupeKey: `transfer_completed:${completed._id}:${transfer.seller}`,
      }),
      createNotification({
        recipient: transfer.requester?._id || transfer.requester,
        category: 'TRANSFER',
        eventType: 'STOCK_RECEIVED',
        title: 'Stock received successfully',
        description: `Transfer of ${transfer.requestedQuantity} unit(s) is now marked completed.`,
        severity: 'SUCCESS',
        relatedEntity: { entityType: 'TransferRequest', entityId: completed._id },
        actionUrl: `/transfers/${completed._id}`,
        dedupeKey: `transfer_completed:${completed._id}:${transfer.requester?._id || transfer.requester}`,
      }),
      evaluateInventoryAlertsForOwner(transfer.seller, [transfer.product]),
    ]);

    return completed.toJSON();
  }

  if (isSeller) {
    await createNotification({
      recipient: transfer.requester?._id || transfer.requester,
      category: 'TRANSFER',
      eventType: 'STOCK_DISPATCHED',
      title: 'Stock dispatched by seller',
      description: `Seller confirmed handover of ${transfer.requestedQuantity} unit(s). Please confirm receipt once received.`,
      severity: 'INFO',
      relatedEntity: { entityType: 'TransferRequest', entityId: afterConfirm._id },
      actionUrl: `/transfers/${afterConfirm._id}`,
      dedupeKey: `transfer_dispatched:${afterConfirm._id}`,
    });
  }

  return afterConfirm.toJSON();
}
