import mongoose from 'mongoose';
import { BATCH_STATUSES } from '../constants/inventory.js';

const batchSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Business owner is required'],
      index: true,
    },
    batchNumber: {
      type: String,
      required: [true, 'Batch number is required'],
      trim: true,
      uppercase: true,
      maxlength: [80, 'Batch number cannot exceed 80 characters'],
    },
    initialQuantity: {
      type: Number,
      required: [true, 'Initial quantity is required'],
      min: [1, 'Initial quantity must be greater than zero'],
    },
    currentQuantity: {
      type: Number,
      required: [true, 'Current available quantity is required'],
      min: [0, 'Current quantity cannot be negative'],
    },
    purchasePrice: {
      type: Number,
      required: [true, 'Purchase price per unit is required'],
      min: [0, 'Purchase price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price per unit is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    manufacturingDate: {
      type: Date,
      required: [true, 'Manufacturing date is required'],
    },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    supplier: {
      name: { type: String, trim: true, default: '' },
      contact: { type: String, trim: true, default: '' },
    },
    status: {
      type: String,
      enum: Object.values(BATCH_STATUSES),
      default: BATCH_STATUSES.ACTIVE,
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

batchSchema.index({ owner: 1, batchNumber: 1 }, { unique: true });
batchSchema.index({ product: 1, status: 1, expiryDate: 1 });

const Batch = mongoose.model('Batch', batchSchema);

export default Batch;
