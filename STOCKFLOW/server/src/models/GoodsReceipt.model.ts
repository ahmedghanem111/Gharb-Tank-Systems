import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IGoodsReceiptItem {
  purchaseOrderItemId?: Types.ObjectId;
  productId: Types.ObjectId;
  locationId: Types.ObjectId;
  orderedQty: number;
  receivedQty: number;
  acceptedQty: number;
  rejectedQty: number;
  damagedQty: number;
  shortageQty: number;
  overageQty: number;
  unitCost: number;
  batchNumber?: string;
  expiryDate?: Date;
  serialNumbers: string[];
  inspectionStatus: 'pending' | 'passed' | 'failed';
  notes?: string;
}

export interface IGoodsReceipt extends Document {
  companyId: Types.ObjectId;
  receiptNumber: string;
  purchaseOrderId?: Types.ObjectId;
  supplierId: Types.ObjectId;
  warehouseId: Types.ObjectId;
  receivedDate: Date;
  items: IGoodsReceiptItem[];
  notes?: string;
  attachments: string[];
  status: 'draft' | 'submitted' | 'receiving' | 'inspection' | 'approved' | 'posted' | 'cancelled';
  idempotencyKey?: string;
  postedAt?: Date;
  createdBy: Types.ObjectId;
  inspectedBy?: Types.ObjectId;
  postedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const GoodsReceiptItemSchema = new Schema<IGoodsReceiptItem>(
  {
    purchaseOrderItemId: { type: Schema.Types.ObjectId },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    orderedQty: { type: Number, min: 0, default: 0 },
    receivedQty: { type: Number, required: true, min: 0 },
    acceptedQty: { type: Number, min: 0, default: 0 },
    rejectedQty: { type: Number, min: 0, default: 0 },
    damagedQty: { type: Number, min: 0, default: 0 },
    shortageQty: { type: Number, min: 0, default: 0 },
    overageQty: { type: Number, min: 0, default: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    batchNumber: { type: String, trim: true },
    expiryDate: { type: Date },
    serialNumbers: { type: [String], default: [] },
    inspectionStatus: { type: String, enum: ['pending', 'passed', 'failed'], default: 'pending' },
    notes: { type: String, default: '' },
  },
  { _id: true }
);

const GoodsReceiptSchema = new Schema<IGoodsReceipt>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    receiptNumber: { type: String, required: true, trim: true, uppercase: true },
    purchaseOrderId: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder', index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    receivedDate: { type: Date, required: true, default: Date.now },
    items: { type: [GoodsReceiptItemSchema], default: [] },
    notes: { type: String, default: '' },
    attachments: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'receiving', 'inspection', 'approved', 'posted', 'cancelled'],
      default: 'draft',
      index: true,
    },
    idempotencyKey: { type: String, trim: true },
    postedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    inspectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    postedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

GoodsReceiptSchema.index({ companyId: 1, receiptNumber: 1 }, { unique: true });
GoodsReceiptSchema.index(
  { companyId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const GoodsReceiptModel = mongoose.model<IGoodsReceipt>('GoodsReceipt', GoodsReceiptSchema);
