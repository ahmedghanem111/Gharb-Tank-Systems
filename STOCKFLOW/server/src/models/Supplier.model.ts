import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISupplier extends Document {
  companyId: Types.ObjectId;
  code: string;
  name: string;
  nameAr: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  taxId?: string;
  leadTimeDays: number;
  onTimeRate: number;
  status: 'active' | 'inactive';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SupplierSchema = new Schema<ISupplier>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    address: { type: String, required: true, trim: true },
    taxId: { type: String, trim: true },
    leadTimeDays: { type: Number, required: true, min: 0, default: 5 },
    onTimeRate: { type: Number, min: 0, max: 100, default: 100 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

SupplierSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const SupplierModel = mongoose.model<ISupplier>('Supplier', SupplierSchema);
