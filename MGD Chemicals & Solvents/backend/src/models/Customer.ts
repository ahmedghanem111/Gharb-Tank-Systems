import mongoose, { Document, Schema } from 'mongoose';

export interface ICustomer extends Document {
  fullName: string;
  phone: string;
  companyName?: string;
  email?: string;
  governorate?: string;
  address?: string;
  internalNotes?: string;
  quotationsCount: number;
  lastQuotationAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true, index: true },
    companyName: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    governorate: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    internalNotes: { type: String, trim: true, default: '' },
    quotationsCount: { type: Number, default: 0, min: 0 },
    lastQuotationAt: { type: Date },
  },
  { timestamps: true }
);

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema, 'Customers');
