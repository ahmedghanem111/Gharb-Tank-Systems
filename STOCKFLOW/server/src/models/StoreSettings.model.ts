import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IDocumentPrefixes {
  purchaseOrder: string;
  goodsReceipt: string;
  stockIssue: string;
  stockTransfer: string;
  stockAdjustment: string;
  stockCount: string;
  returnDoc: string;
}

export interface IStoreSettings extends Document {
  companyId: Types.ObjectId;
  companyName: string;
  companyNameAr: string;
  currency: 'USD' | 'SAR' | 'AED' | 'EGP' | 'EUR';
  allowNegativeStock: boolean;
  autoReserveOnApproval: boolean;
  allocationStrategy: 'FIFO' | 'FEFO';
  expiryAlertDays: number;
  lowStockAlertEnabled: boolean;
  allowOverReceiving: boolean;
  requirePoApproval: boolean;
  requireAdjustmentApproval: boolean;
  requireCountApproval: boolean;
  defaultWarehouseId?: Types.ObjectId;
  documentPrefixes: IDocumentPrefixes;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentPrefixesSchema = new Schema<IDocumentPrefixes>(
  {
    purchaseOrder: { type: String, default: 'PO' },
    goodsReceipt: { type: String, default: 'GRN' },
    stockIssue: { type: String, default: 'ISS' },
    stockTransfer: { type: String, default: 'TRF' },
    stockAdjustment: { type: String, default: 'ADJ' },
    stockCount: { type: String, default: 'SC' },
    returnDoc: { type: String, default: 'RET' },
  },
  { _id: false }
);

const StoreSettingsSchema = new Schema<IStoreSettings>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    companyName: { type: String, required: true, trim: true },
    companyNameAr: { type: String, required: true, trim: true },
    currency: {
      type: String,
      enum: ['USD', 'SAR', 'AED', 'EGP', 'EUR'],
      default: 'USD',
    },
    allowNegativeStock: { type: Boolean, default: false },
    autoReserveOnApproval: { type: Boolean, default: true },
    allocationStrategy: { type: String, enum: ['FIFO', 'FEFO'], default: 'FEFO' },
    expiryAlertDays: { type: Number, required: true, min: 1, max: 365, default: 30 },
    lowStockAlertEnabled: { type: Boolean, default: true },
    allowOverReceiving: { type: Boolean, default: false },
    requirePoApproval: { type: Boolean, default: true },
    requireAdjustmentApproval: { type: Boolean, default: true },
    requireCountApproval: { type: Boolean, default: true },
    defaultWarehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse' },
    documentPrefixes: { type: DocumentPrefixesSchema, default: () => ({}) },
  },
  { timestamps: true }
);

StoreSettingsSchema.index({ companyId: 1 }, { unique: true });

export const StoreSettingsModel = mongoose.model<IStoreSettings>(
  'StoreSettings',
  StoreSettingsSchema
);
