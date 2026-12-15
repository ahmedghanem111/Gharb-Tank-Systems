import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type MovementType =
  | 'goods_receipt'
  | 'stock_issue'
  | 'transfer_out'
  | 'transfer_in'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'return_restock'
  | 'reversal';

export type MovementDirection = 'inbound' | 'outbound';

export type MovementReferenceType =
  | 'goods_receipt'
  | 'stock_issue'
  | 'stock_transfer'
  | 'stock_adjustment'
  | 'stock_count'
  | 'return'
  | 'stock_engine'
  | 'reversal';

export interface IActorContext {
  actorType: 'authenticated_user' | 'unauthenticated_dev_context' | 'system';
  userId?: Types.ObjectId;
  label: string;
}

export interface IStockMovement extends Document {
  companyId: Types.ObjectId;
  referenceNumber: string;
  referenceType: MovementReferenceType;
  referenceId?: Types.ObjectId;
  idempotencyKey?: string;
  type: MovementType;
  direction: MovementDirection;
  productId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  locationId: Types.ObjectId;
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  unitCost: number;
  batchId?: Types.ObjectId;
  batchNumber?: string;
  serialNumbers: string[];
  serialNumberIds: Types.ObjectId[];
  reversedMovementId?: Types.ObjectId;
  performedBy: Types.ObjectId | string;
  actorContext?: IActorContext;
  metadata?: Record<string, unknown>;
  notes?: string;
  postedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ActorContextSchema = new Schema<IActorContext>(
  {
    actorType: {
      type: String,
      enum: ['authenticated_user', 'unauthenticated_dev_context', 'system'],
      required: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    label: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const StockMovementSchema = new Schema<IStockMovement>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    referenceNumber: { type: String, required: true, trim: true, uppercase: true },
    referenceType: {
      type: String,
      enum: [
        'goods_receipt',
        'stock_issue',
        'stock_transfer',
        'stock_adjustment',
        'stock_count',
        'return',
        'stock_engine',
        'reversal',
      ],
      default: 'stock_engine',
    },
    referenceId: { type: Schema.Types.ObjectId },
    idempotencyKey: { type: String, trim: true },
    type: {
      type: String,
      enum: [
        'goods_receipt',
        'stock_issue',
        'transfer_out',
        'transfer_in',
        'adjustment_in',
        'adjustment_out',
        'return_restock',
        'reversal',
      ],
      required: true,
      index: true,
    },
    direction: {
      type: String,
      enum: ['inbound', 'outbound'],
      required: true,
    },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    quantityDelta: { type: Number, required: true },
    balanceBefore: { type: Number, required: true, default: 0 },
    balanceAfter: { type: Number, required: true },
    unitCost: { type: Number, required: true, min: 0 },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
    batchNumber: { type: String, trim: true },
    serialNumbers: { type: [String], default: [] },
    serialNumberIds: [{ type: Schema.Types.ObjectId, ref: 'SerialNumber' }],
    reversedMovementId: { type: Schema.Types.ObjectId, ref: 'StockMovement' },
    performedBy: { type: Schema.Types.Mixed, required: true },
    actorContext: { type: ActorContextSchema },
    metadata: { type: Schema.Types.Mixed },
    notes: { type: String, default: '' },
    postedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

StockMovementSchema.pre('validate', function inferDirection(next) {
  if (!this.direction && typeof this.quantityDelta === 'number') {
    this.direction = this.quantityDelta >= 0 ? 'inbound' : 'outbound';
  }
  next();
});

// Authoritative Ledger Immutability Guard: prevent silent edits or deletions
const ledgerImmutableError = function (next: (err?: Error) => void) {
  next(
    new Error(
      'StockMovement ledger entries are immutable. Use a reversal transaction instead of editing or deleting.'
    )
  );
};

StockMovementSchema.pre('updateOne', ledgerImmutableError);
StockMovementSchema.pre('updateMany', ledgerImmutableError);
StockMovementSchema.pre('findOneAndUpdate', ledgerImmutableError);
StockMovementSchema.pre('replaceOne', ledgerImmutableError);
StockMovementSchema.pre('deleteOne', ledgerImmutableError);
StockMovementSchema.pre('deleteMany', ledgerImmutableError);
StockMovementSchema.pre('findOneAndDelete', ledgerImmutableError);

StockMovementSchema.index({ companyId: 1, productId: 1, createdAt: -1 });
StockMovementSchema.index({ companyId: 1, warehouseId: 1, type: 1, createdAt: -1 });
StockMovementSchema.index({ referenceNumber: 1, type: 1 });
StockMovementSchema.index(
  { companyId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
// Guarantees at the DB level that any posted movement can be reversed at most once
StockMovementSchema.index(
  { reversedMovementId: 1 },
  { unique: true, partialFilterExpression: { reversedMovementId: { $type: 'objectId' } } }
);

export const StockMovementModel = mongoose.model<IStockMovement>(
  'StockMovement',
  StockMovementSchema
);
