import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IBatch extends Document {
  companyId: Types.ObjectId;
  batchNumber: string;
  productId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  locationId: Types.ObjectId;
  productionDate?: Date;
  expiryDate?: Date;
  quantity: number;
  reservedQty: number;
  status: 'available' | 'quarantine' | 'expiring_soon' | 'expired' | 'recalled';
  createdAt: Date;
  updatedAt: Date;
}

const BatchSchema = new Schema<IBatch>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    batchNumber: { type: String, required: true, trim: true, uppercase: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    productionDate: { type: Date },
    expiryDate: { type: Date, index: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    reservedQty: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: ['available', 'quarantine', 'expiring_soon', 'expired', 'recalled'],
      default: 'available',
      index: true,
    },
  },
  { timestamps: true }
);

BatchSchema.index(
  { companyId: 1, productId: 1, warehouseId: 1, locationId: 1, batchNumber: 1 },
  { unique: true }
);
// Supports FEFO (expiryDate asc) and FIFO (createdAt asc) allocation queries
BatchSchema.index({ companyId: 1, productId: 1, warehouseId: 1, expiryDate: 1, createdAt: 1 });

export const BatchModel = mongoose.model<IBatch>('Batch', BatchSchema);
