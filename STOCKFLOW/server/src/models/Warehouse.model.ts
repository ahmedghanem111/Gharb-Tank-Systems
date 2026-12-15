import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IWarehouse extends Document {
  companyId: Types.ObjectId;
  branchId?: Types.ObjectId;
  code: string;
  name: string;
  nameAr: string;
  branchName: string;
  address: string;
  managerName: string;
  phone: string;
  email: string;
  status: 'active' | 'maintenance' | 'inactive';
  capacityUnits: number;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const WarehouseSchema = new Schema<IWarehouse>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    branchName: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    managerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    status: {
      type: String,
      enum: ['active', 'maintenance', 'inactive'],
      default: 'active',
      index: true,
    },
    capacityUnits: { type: Number, required: true, min: 1 },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

WarehouseSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const WarehouseModel = mongoose.model<IWarehouse>('Warehouse', WarehouseSchema);
