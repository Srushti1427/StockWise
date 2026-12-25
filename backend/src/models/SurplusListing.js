import mongoose from 'mongoose';
import { LISTING_STATUSES, LISTING_TYPES } from '../constants/marketplace.js';

const surplusListingSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
      index: true,
    },
    listingType: {
      type: String,
      required: true,
      enum: Object.values(LISTING_TYPES),
    },
    listedQuantity: {
      type: Number,
      required: true,
      min: [1, 'Listed quantity must be at least 1'],
    },
    availableQuantity: {
      type: Number,
      required: true,
      min: [0, 'Available quantity cannot be negative'],
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    pricePerUnit: {
      type: Number,
      required: true,
      min: [0, 'Price per unit cannot be negative'],
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    pickupInfo: {
      type: String,
      required: [true, 'Pickup or delivery information is required'],
      trim: true,
      maxlength: 500,
    },
    location: {
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
    },
    closingDate: {
      type: Date,
      required: [true, 'Listing closing date is required'],
    },
    batchExpiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    category: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    foodSafetyConfirmed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: Object.values(LISTING_STATUSES),
      default: LISTING_STATUSES.ACTIVE,
      index: true,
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

const SurplusListing = mongoose.model('SurplusListing', surplusListingSchema);

export default SurplusListing;
