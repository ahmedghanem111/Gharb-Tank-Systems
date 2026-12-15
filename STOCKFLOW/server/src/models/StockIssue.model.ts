import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockIssueItem {
  productId: Types.ObjectId;
  locationId: Types.ObjectId;
  requestedQty: number;
  allocatedQty: number;
  pickedQty: number;
  issuedQty: number;
  reservationId?: Types.ObjectId;
  batchNumber?: string;
  serialNumbers: string[];
}

export interface IStockIssue extends Document {
  companyId: Types.ObjectId;
  issueNumber: string;
  warehouseId: Types.ObjectId;
  reason: string;
  recipient?: string;
  department?: string;
  costCenter?: string;
  externalReference?: string;
  items: IStockIssueItem[];
  notes?: string;
  status:
    | 'draft'
    | 'pending_approval'
    | 'approved'
    | 'picking'
    | 'ready_for_dispatch'
    | 'posted'
    | 'cancelled'
    | 'reversed';
  idempotencyKey?: string;
  reverseIdempotencyKey?: string;
  postedAt?: Date;
  requestedBy: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  postedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StockIssueItemSchema = new Schema<IStockIssueItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    requestedQty: { type: Number, required: true, min: 1 },
    allocatedQty: { type: Number, min: 0, default: 0 },
    pickedQty: { type: Number, min: 0, default: 0 },
    issuedQty: { type: Number, min: 0, default: 0 },
    reservationId: { type: Schema.Types.ObjectId, ref: 'StockReservation' },
    batchNumber: { type: String, trim: true },
    serialNumbers: { type: [String], default: [] },
  },
  { _id: true }
);

const StockIssueSchema = new Schema<IStockIssue>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    issueNumber: { type: String, required: true, trim: true, uppercase: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    reason: { type: String, required: true, trim: true },
    recipient: { type: String, trim: true },
    department: { type: String, trim: true },
    costCenter: { type: String, trim: true },
    externalReference: { type: String, trim: true },
    items: { type: [StockIssueItemSchema], default: [] },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'draft',
        'pending_approval',
        'approved',
        'picking',
        'ready_for_dispatch',
        'posted',
        'cancelled',
        'reversed',
      ],
      default: 'draft',
      index: true,
    },
    idempotencyKey: { type: String, trim: true },
    reverseIdempotencyKey: { type: String, trim: true },
    postedAt: { type: Date },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    postedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

StockIssueSchema.index({ companyId: 1, issueNumber: 1 }, { unique: true });
StockIssueSchema.index(
  { companyId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const StockIssueModel = mongoose.model<IStockIssue>('StockIssue', StockIssueSchema);
