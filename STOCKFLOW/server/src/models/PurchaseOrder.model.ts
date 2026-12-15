import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPurchaseOrderItem {
  productId: Types.ObjectId;
  orderedQty: number;
  receivedQty: number;
  unitPrice: number;
  taxRate: number;
  discountAmount: number;
  lineTotal: number;
}

export interface IPurchaseOrder extends Document {
  companyId: Types.ObjectId;
  poNumber: string;
  supplierId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  orderDate: Date;
  expectedDeliveryDate?: Date;
  items: IPurchaseOrderItem[];
  totalAmount: number;
  notes?: string;
  attachments: string[];
  status:
    | 'draft'
    | 'pending_approval'
    | 'approved'
    | 'sent'
    | 'partially_received'
    | 'received'
    | 'completed'
    | 'closed'
    | 'cancelled';
  createdBy: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderItemSchema = new Schema<IPurchaseOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    orderedQty: { type: Number, required: true, min: 1 },
    receivedQty: { type: Number, required: true, min: 0, default: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, min: 0, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const PurchaseOrderSchema = new Schema<IPurchaseOrder>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    poNumber: { type: String, required: true, trim: true, uppercase: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    orderDate: { type: Date, required: true, default: Date.now },
    expectedDeliveryDate: { type: Date },
    items: { type: [PurchaseOrderItemSchema], default: [] },
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    notes: { type: String, default: '' },
    attachments: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        'draft',
        'pending_approval',
        'approved',
        'sent',
        'partially_received',
        'received',
        'completed',
        'closed',
        'cancelled',
      ],
      default: 'draft',
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

PurchaseOrderSchema.index({ companyId: 1, poNumber: 1 }, { unique: true });

export const PurchaseOrderModel = mongoose.model<IPurchaseOrder>(
  'PurchaseOrder',
  PurchaseOrderSchema
);
