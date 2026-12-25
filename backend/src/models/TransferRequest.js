import mongoose from 'mongoose';
import { LISTING_TYPES } from '../constants/marketplace.js';
import { HANDOVER_STATUSES, TRANSFER_STATUSES } from '../constants/marketplace.js';

const transferRequestSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SurplusListing',
      required: true,
      index: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
    },
    listingType: {
      type: String,
      required: true,
      enum: Object.values(LISTING_TYPES),
    },
    requestedQuantity: {
      type: Number,
      required: true,
      min: [1, 'Requested quantity must be at least 1'],
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    status: {
      type: String,
      enum: Object.values(TRANSFER_STATUSES),
      default: TRANSFER_STATUSES.PENDING,
      index: true,
    },
    handoverStatus: {
      type: String,
      enum: Object.values(HANDOVER_STATUSES),
      default: HANDOVER_STATUSES.NOT_STARTED,
    },
    sellerConfirmedHandover: {
      type: Boolean,
      default: false,
    },
    receiverConfirmedHandover: {
      type: Boolean,
      default: false,
    },
    requestDate: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    completedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

const TransferRequest = mongoose.model('TransferRequest', transferRequestSchema);

export default TransferRequest;
