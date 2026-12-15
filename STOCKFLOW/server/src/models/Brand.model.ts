import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IBrand extends Document {
  companyId: Types.ObjectId;
  code: string;
  name: string;
  nameAr: string;
  country: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const BrandSchema = new Schema<IBrand>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

BrandSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const BrandModel = mongoose.model<IBrand>('Brand', BrandSchema);
