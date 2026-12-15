import mongoose, { Schema, type Document } from 'mongoose';

export interface ICompany extends Document {
  code: string;
  name: string;
  nameAr: string;
  taxNumber?: string;
  email?: string;
  phone?: string;
  address?: string;
  defaultCurrency: 'USD' | 'SAR' | 'AED' | 'EGP' | 'EUR';
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
  {
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    taxNumber: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    defaultCurrency: {
      type: String,
      enum: ['USD', 'SAR', 'AED', 'EGP', 'EUR'],
      default: 'USD',
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

CompanySchema.index({ code: 1 }, { unique: true });

export const CompanyModel = mongoose.model<ICompany>('Company', CompanySchema);
