import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISerialNumber extends Document {
  companyId: Types.ObjectId;
  serialNumber: string;
  productId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  locationId: Types.ObjectId;
  batchId?: Types.ObjectId;
  status: 'available' | 'reserved' | 'dispatched' | 'defective' | 'returned';
  receivedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SerialNumberSchema = new Schema<ISerialNumber>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    serialNumber: { type: String, required: true, trim: true, uppercase: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
    status: {
      type: String,
      enum: ['available', 'reserved', 'dispatched', 'defective', 'returned'],
      default: 'available',
      index: true,
    },
    receivedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

SerialNumberSchema.index({ companyId: 1, productId: 1, serialNumber: 1 }, { unique: true });

export const SerialNumberModel = mongoose.model<ISerialNumber>(
  'SerialNumber',
  SerialNumberSchema
);
