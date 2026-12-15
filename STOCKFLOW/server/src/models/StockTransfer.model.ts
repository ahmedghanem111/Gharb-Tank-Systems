import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockTransferItem {
  productId: Types.ObjectId;
  sourceLocationId: Types.ObjectId;
  destinationLocationId?: Types.ObjectId;
  requestedQty: number;
  dispatchedQty: number;
  receivedQty: number;
  inTransitQty: number;
  reservationId?: Types.ObjectId;
  batchNumber?: string;
  serialNumbers: string[];
}

export interface IStockTransfer extends Document {
  companyId: Types.ObjectId;
  transferNumber: string;
  sourceWarehouseId: Types.ObjectId;
  destinationWarehouseId: Types.ObjectId;
  requestedBy: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  items: IStockTransferItem[];
  transferDate: Date;
  expectedArrival?: Date;
  notes?: string;
  discrepancyNotes?: string;
  attachments: string[];
  status:
    | 'draft'
    | 'pending_approval'
    | 'approved'
    | 'picking'
    | 'dispatched'
    | 'in_transit'
    | 'partially_received'
    | 'received'
    | 'closed'
    | 'cancelled'
    | 'reversed';
  idempotencyKey?: string;
  receiveIdempotencyKeys: string[];
  reverseIdempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StockTransferItemSchema = new Schema<IStockTransferItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    sourceLocationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    destinationLocationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation' },
    requestedQty: { type: Number, required: true, min: 1 },
    dispatchedQty: { type: Number, min: 0, default: 0 },
    receivedQty: { type: Number, min: 0, default: 0 },
    inTransitQty: { type: Number, min: 0, default: 0 },
    reservationId: { type: Schema.Types.ObjectId, ref: 'StockReservation' },
    batchNumber: { type: String, trim: true },
    serialNumbers: { type: [String], default: [] },
  },
  { _id: true }
);

const StockTransferSchema = new Schema<IStockTransfer>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    transferNumber: { type: String, required: true, trim: true, uppercase: true },
    sourceWarehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    destinationWarehouseId: {
      type: Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    items: { type: [StockTransferItemSchema], default: [] },
    transferDate: { type: Date, required: true, default: Date.now },
    expectedArrival: { type: Date },
    notes: { type: String, default: '' },
    discrepancyNotes: { type: String, default: '' },
    attachments: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        'draft',
        'pending_approval',
        'approved',
        'picking',
        'dispatched',
        'in_transit',
        'partially_received',
        'received',
        'closed',
        'cancelled',
        'reversed',
      ],
      default: 'draft',
      index: true,
    },
    idempotencyKey: { type: String, trim: true },
    receiveIdempotencyKeys: { type: [String], default: [] },
    reverseIdempotencyKey: { type: String, trim: true },
  },
  { timestamps: true }
);

StockTransferSchema.index({ companyId: 1, transferNumber: 1 }, { unique: true });
StockTransferSchema.index(
  { companyId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const StockTransferModel = mongoose.model<IStockTransfer>(
  'StockTransfer',
  StockTransferSchema
);
