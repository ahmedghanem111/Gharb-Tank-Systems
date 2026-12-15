import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockReservation extends Document {
  companyId: Types.ObjectId;
  reservationNumber: string;
  referenceType: 'stock_issue' | 'stock_transfer' | 'sales_order' | 'manual_reservation';
  referenceNumber: string;
  referenceId?: Types.ObjectId;
  idempotencyKey: string;
  releaseIdempotencyKeys: string[];
  productId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  locationId: Types.ObjectId;
  batchId?: Types.ObjectId;
  serialNumbers: string[];
  reservedQty: number;
  releasedQty: number;
  remainingQty: number;
  status: 'active' | 'partially_released' | 'released';
  actorType: 'authenticated_user' | 'unauthenticated_dev_context' | 'system';
  createdBy?: Types.ObjectId;
  notes?: string;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StockReservationSchema = new Schema<IStockReservation>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    reservationNumber: { type: String, required: true, trim: true, uppercase: true },
    referenceType: {
      type: String,
      enum: ['stock_issue', 'stock_transfer', 'sales_order', 'manual_reservation'],
      default: 'manual_reservation',
    },
    referenceNumber: { type: String, required: true, trim: true, uppercase: true },
    referenceId: { type: Schema.Types.ObjectId },
    idempotencyKey: { type: String, required: true, trim: true },
    releaseIdempotencyKeys: { type: [String], default: [] },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'WarehouseLocation',
      required: true,
      index: true,
    },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
    serialNumbers: { type: [String], default: [] },
    reservedQty: { type: Number, required: true, min: 0.0001 },
    releasedQty: { type: Number, required: true, min: 0, default: 0 },
    remainingQty: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['active', 'partially_released', 'released'],
      default: 'active',
      index: true,
    },
    actorType: {
      type: String,
      enum: ['authenticated_user', 'unauthenticated_dev_context', 'system'],
      default: 'unauthenticated_dev_context',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, default: '' },
    expiresAt: { type: Date },
  },
  { timestamps: true }
);

StockReservationSchema.pre('validate', function syncRemaining(next) {
  this.remainingQty = Math.max(0, this.reservedQty - this.releasedQty);
  if (this.releasedQty === 0) {
    this.status = 'active';
  } else if (this.remainingQty === 0) {
    this.status = 'released';
  } else {
    this.status = 'partially_released';
  }
  next();
});

StockReservationSchema.index({ companyId: 1, reservationNumber: 1 }, { unique: true });
StockReservationSchema.index({ companyId: 1, idempotencyKey: 1 }, { unique: true });
StockReservationSchema.index({
  companyId: 1,
  productId: 1,
  warehouseId: 1,
  locationId: 1,
  status: 1,
});

export const StockReservationModel = mongoose.model<IStockReservation>(
  'StockReservation',
  StockReservationSchema
);
