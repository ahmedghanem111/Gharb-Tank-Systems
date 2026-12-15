import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IWarehouseLocation extends Document {
  companyId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  parentId: Types.ObjectId | null;
  level: 'zone' | 'rack' | 'shelf' | 'bin';
  code: string;
  fullPath: string;
  name: string;
  locationType:
    | 'receiving'
    | 'bulk_storage'
    | 'picking'
    | 'cold_storage'
    | 'quarantine'
    | 'dispatch';
  capacityUnits: number;
  status: 'active' | 'blocked';
  createdAt: Date;
  updatedAt: Date;
}

const WarehouseLocationSchema = new Schema<IWarehouseLocation>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', default: null, index: true },
    level: { type: String, enum: ['zone', 'rack', 'shelf', 'bin'], required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    fullPath: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    locationType: {
      type: String,
      enum: ['receiving', 'bulk_storage', 'picking', 'cold_storage', 'quarantine', 'dispatch'],
      required: true,
    },
    capacityUnits: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['active', 'blocked'], default: 'active', index: true },
  },
  { timestamps: true }
);

WarehouseLocationSchema.index({ warehouseId: 1, code: 1 }, { unique: true });
WarehouseLocationSchema.index({ warehouseId: 1, fullPath: 1 }, { unique: true });

export const WarehouseLocationModel = mongoose.model<IWarehouseLocation>(
  'WarehouseLocation',
  WarehouseLocationSchema
);
