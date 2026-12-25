import mongoose from 'mongoose';

const posAllocationSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
    },
    batchNumber: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const posInvoiceItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    productCode: {
      type: String,
      required: true,
      trim: true,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    lineSubtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    allocations: {
      type: [posAllocationSchema],
      required: true,
      default: [],
    },
  },
  { _id: false }
);

const posInvoiceSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined,
    },
    customer: {
      name: { type: String, trim: true, maxlength: 120, default: '' },
      mobile: { type: String, trim: true, maxlength: 20, default: '' },
    },
    items: {
      type: [posInvoiceItemSchema],
      required: true,
      validate: [(arr) => arr.length > 0, 'At least one item is required'],
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discountType: {
      type: String,
      enum: ['NONE', 'AMOUNT', 'PERCENT'],
      default: 'NONE',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'OTHER'],
      required: true,
    },
    amountReceived: {
      type: Number,
      required: true,
      min: 0,
    },
    changeAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    status: {
      type: String,
      enum: ['COMPLETED'],
      default: 'COMPLETED',
    },
    billedAt: {
      type: Date,
      default: Date.now,
      index: true,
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

posInvoiceSchema.index({ owner: 1, invoiceNumber: 1 }, { unique: true });
posInvoiceSchema.index(
  { owner: 1, idempotencyKey: 1 },
  { unique: true, sparse: true }
);
posInvoiceSchema.index({ owner: 1, billedAt: -1 });

const PosInvoice = mongoose.model('PosInvoice', posInvoiceSchema);

export default PosInvoice;

