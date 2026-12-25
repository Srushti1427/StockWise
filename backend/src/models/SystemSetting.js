import mongoose from 'mongoose';

const systemSettingSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: 'platform',
    },
    platformName: {
      type: String,
      default: 'StockWise',
      trim: true,
    },
    defaultCurrency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
    },
    supportedLanguages: {
      type: [String],
      default: ['en', 'hi', 'mr'],
    },
    lowStockThreshold: {
      type: Number,
      default: 10,
      min: 1,
      max: 1000,
    },
    expiringSoonDays: {
      type: Number,
      default: 7,
      min: 1,
      max: 90,
    },
    enableNotifications: {
      type: Boolean,
      default: true,
    },
    maintenanceBanner: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);

export default SystemSetting;

