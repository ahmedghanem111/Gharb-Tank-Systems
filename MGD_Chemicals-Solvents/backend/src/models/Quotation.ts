import mongoose, { Document, Schema, Types } from 'mongoose';

export type QuotationStatus =
  | 'new'
  | 'awaiting_whatsapp'
  | 'under_review'
  | 'quotation_sent'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export interface IQuotationItem {
  product: Types.ObjectId;
  productSnapshot: {
    nameAr: string;
    nameEn?: string;
    sku: string;
    image?: string;
  };
  packagingOption: string;
  unit: string;
  quantity: number;
  productNotes?: string;
}

export interface IQuotationStatusHistory {
  status: QuotationStatus;
  note?: string;
  changedBy?: Types.ObjectId;
  changedByName?: string;
  changedAt: Date;
}

export interface IQuotation extends Document {
  quotationNumber: string;
  customer: Types.ObjectId;
  customerSnapshot: {
    fullName: string;
    phone: string;
    companyName?: string;
    email?: string;
    governorate?: string;
    address?: string;
  };
  items: IQuotationItem[];
  generalNotes?: string;
  status: QuotationStatus;
  internalNotes?: string;
  statusHistory: IQuotationStatusHistory[];
  createdAt: Date;
  updatedAt: Date;
}

const quotationSchema = new Schema<IQuotation>(
  {
    quotationNumber: { type: String, required: true, unique: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerSnapshot: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      companyName: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      governorate: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
    },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        productSnapshot: {
          nameAr: { type: String, required: true },
          nameEn: { type: String, default: '' },
          sku: { type: String, required: true },
          image: { type: String, default: '' },
        },
        packagingOption: { type: String, required: true },
        unit: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        productNotes: { type: String, default: '' },
      },
    ],
    generalNotes: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: [
        'new',
        'awaiting_whatsapp',
        'under_review',
        'quotation_sent',
        'approved',
        'rejected',
        'completed',
        'cancelled',
      ],
      default: 'awaiting_whatsapp',
      index: true,
    },
    internalNotes: { type: String, default: '' },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        changedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
        changedByName: { type: String, default: 'System' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

quotationSchema.index({ createdAt: -1 });
quotationSchema.index({ 'customerSnapshot.phone': 1 });

export const Quotation = mongoose.model<IQuotation>('Quotation', quotationSchema, 'Quotations');
