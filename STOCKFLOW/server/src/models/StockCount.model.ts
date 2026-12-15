import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockCountItem {
  productId: Types.ObjectId;
  locationId: Types.ObjectId;
  batchNumber?: string;
  systemQty: number;
  physicalQty?: number;
  varianceQty?: number;
  varianceReason?: string;
  recountRequested: boolean;
}

export interface IStockCount extends Document {
  companyId: Types.ObjectId;
  countNumber: string;
  countType: 'full' | 'cycle' | 'warehouse' | 'location' | 'product';
  warehouseId: Types.ObjectId;
  blindCounting: boolean;
  snapshotAt: Date;
  assignedTo?: Types.ObjectId;
  items: IStockCountItem[];
  reconciliationAdjustmentId?: Types.ObjectId;
  notes?: string;
  status:
    | 'draft'
    | 'in_progress'
    | 'submitted'
    | 'under_review'
    | 'recount'
    | 'approved'
    | 'posted'
    | 'cancelled';
  idempotencyKey?: string;
  postedAt?: Date;
  createdBy: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StockCountItemSchema = new Schema<IStockCountItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    batchNumber: { type: String, trim: true },
    systemQty: { type: Number, required: true, min: 0 },
    physicalQty: { type: Number, min: 0 },
    varianceQty: { type: Number },
    varianceReason: { type: String, trim: true },
    recountRequested: { type: Boolean, default: false },
  },
  { _id: true }
);

const StockCountSchema = new Schema<IStockCount>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    countNumber: { type: String, required: true, trim: true, uppercase: true },
    countType: {
      type: String,
      enum: ['full', 'cycle', 'warehouse', 'location', 'product'],
      required: true,
    },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    blindCounting: { type: Boolean, default: true },
    snapshotAt: { type: Date, required: true, default: Date.now },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    items: { type: [StockCountItemSchema], default: [] },
    reconciliationAdjustmentId: { type: Schema.Types.ObjectId, ref: 'StockAdjustment' },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'draft',
        'in_progress',
        'submitted',
        'under_review',
        'recount',
        'approved',
        'posted',
        'cancelled',
      ],
      default: 'draft',
      index: true,
    },
    idempotencyKey: { type: String, trim: true },
    postedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

StockCountSchema.index({ companyId: 1, countNumber: 1 }, { unique: true });

export const StockCountModel = mongoose.model<IStockCount>('StockCount', StockCountSchema);
