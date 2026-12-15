import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockAdjustmentItem {
  productId: Types.ObjectId;
  locationId: Types.ObjectId;
  quantityDelta: number;
  batchNumber?: string;
  expiryDate?: Date;
  serialNumbers: string[];
}

export interface IStockAdjustment extends Document {
  companyId: Types.ObjectId;
  adjustmentNumber: string;
  warehouseId: Types.ObjectId;
  adjustmentType: 'increase' | 'decrease' | 'damage' | 'loss' | 'correction' | 'other';
  reason: string;
  items: IStockAdjustmentItem[];
  supportingDocuments: string[];
  status: 'draft' | 'pending_approval' | 'approved' | 'posted' | 'cancelled' | 'reversed';
  idempotencyKey?: string;
  reverseIdempotencyKey?: string;
  postedAt?: Date;
  createdBy: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StockAdjustmentItemSchema = new Schema<IStockAdjustmentItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    quantityDelta: { type: Number, required: true },
    batchNumber: { type: String, trim: true },
    expiryDate: { type: Date },
    serialNumbers: { type: [String], default: [] },
  },
  { _id: true }
);

const StockAdjustmentSchema = new Schema<IStockAdjustment>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    adjustmentNumber: { type: String, required: true, trim: true, uppercase: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    adjustmentType: {
      type: String,
      enum: ['increase', 'decrease', 'damage', 'loss', 'correction', 'other'],
      required: true,
    },
    reason: { type: String, required: true, trim: true },
    items: { type: [StockAdjustmentItemSchema], default: [] },
    supportingDocuments: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['draft', 'pending_approval', 'approved', 'posted', 'cancelled', 'reversed'],
      default: 'draft',
      index: true,
    },
    idempotencyKey: { type: String, trim: true },
    reverseIdempotencyKey: { type: String, trim: true },
    postedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

StockAdjustmentSchema.index({ companyId: 1, adjustmentNumber: 1 }, { unique: true });
StockAdjustmentSchema.index(
  { companyId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const StockAdjustmentModel = mongoose.model<IStockAdjustment>(
  'StockAdjustment',
  StockAdjustmentSchema
);
