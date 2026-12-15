import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStockBalance extends Document {
  companyId: Types.ObjectId;
  productId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  locationId: Types.ObjectId;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  incomingQty: number;
  outgoingQty: number;
  inTransitQty: number;
  unitCost: number;
  lastCountedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StockBalanceSchema = new Schema<IStockBalance>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'WarehouseLocation',
      required: true,
      index: true,
    },
    onHandQty: { type: Number, required: true, default: 0 },
    reservedQty: { type: Number, required: true, default: 0, min: 0 },
    availableQty: { type: Number, required: true, default: 0, min: 0 },
    incomingQty: { type: Number, required: true, default: 0, min: 0 },
    outgoingQty: { type: Number, required: true, default: 0, min: 0 },
    inTransitQty: { type: Number, required: true, default: 0, min: 0 },
    unitCost: { type: Number, required: true, default: 0, min: 0 },
    lastCountedAt: { type: Date },
  },
  { timestamps: true }
);

StockBalanceSchema.pre('validate', function syncAvailable(next) {
  this.availableQty = Math.max(0, this.onHandQty - this.reservedQty);
  next();
});

StockBalanceSchema.index({ productId: 1, warehouseId: 1, locationId: 1 }, { unique: true });
StockBalanceSchema.index({ companyId: 1, warehouseId: 1, productId: 1 });

export const StockBalanceModel = mongoose.model<IStockBalance>('StockBalance', StockBalanceSchema);
