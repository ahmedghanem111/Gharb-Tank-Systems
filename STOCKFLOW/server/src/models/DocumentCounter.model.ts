import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type DocumentNumberType =
  | 'purchase_order'
  | 'goods_receipt'
  | 'stock_issue'
  | 'stock_transfer'
  | 'stock_adjustment'
  | 'stock_count'
  | 'return'
  | 'reservation';

export interface IDocumentCounter extends Document {
  companyId: Types.ObjectId;
  docType: DocumentNumberType;
  year: number;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentCounterSchema = new Schema<IDocumentCounter>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    docType: {
      type: String,
      enum: [
        'purchase_order',
        'goods_receipt',
        'stock_issue',
        'stock_transfer',
        'stock_adjustment',
        'stock_count',
        'return',
        'reservation',
      ],
      required: true,
    },
    year: { type: Number, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

DocumentCounterSchema.index({ companyId: 1, docType: 1, year: 1 }, { unique: true });

export const DocumentCounterModel = mongoose.model<IDocumentCounter>(
  'DocumentCounter',
  DocumentCounterSchema
);
