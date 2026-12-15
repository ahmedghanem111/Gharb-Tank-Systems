import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IBranch extends Document {
  companyId: Types.ObjectId;
  code: string;
  name: string;
  nameAr: string;
  city?: string;
  address?: string;
  managerName?: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const BranchSchema = new Schema<IBranch>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    city: { type: String, trim: true },
    address: { type: String, trim: true },
    managerName: { type: String, trim: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

BranchSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const BranchModel = mongoose.model<IBranch>('Branch', BranchSchema);
