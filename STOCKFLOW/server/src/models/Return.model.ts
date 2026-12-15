import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReturnItem {
  productId: Types.ObjectId;
  locationId: Types.ObjectId;
  quantity: number;
  condition: 'good' | 'damaged' | 'quarantined' | 'under_inspection' | 'rejected';
  restockApproved: boolean;
  batchNumber?: string;
  expiryDate?: Date;
  serialNumbers: string[];
  notes?: string;
}

export interface IReturn extends Document {
  companyId: Types.ObjectId;
  returnNumber: string;
  returnType: 'customer_return' | 'supplier_return' | 'internal_return';
  warehouseId: Types.ObjectId;
  supplierId?: Types.ObjectId;
  originalReference?: string;
  reason: string;
  notes?: string;
  items: IReturnItem[];
  status:
    | 'draft'
    | 'submitted'
    | 'under_inspection'
    | 'approved'
    | 'rejected'
    | 'posted'
    | 'cancelled'
    | 'reversed';
  idempotencyKey?: string;
  reverseIdempotencyKey?: string;
  postedAt?: Date;
  requestedBy: Types.ObjectId;
  inspectedBy?: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ReturnItemSchema = new Schema<IReturnItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'WarehouseLocation', required: true },
    quantity: { type: Number, required: true, min: 1 },
    condition: {
      type: String,
      enum: ['good', 'damaged', 'quarantined', 'under_inspection', 'rejected'],
      default: 'under_inspection',
    },
    restockApproved: { type: Boolean, default: false },
    batchNumber: { type: String, trim: true },
    expiryDate: { type: Date },
    serialNumbers: { type: [String], default: [] },
    notes: { type: String, default: '' },
  },
  { _id: true }
);

const ReturnSchema = new Schema<IReturn>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    returnNumber: { type: String, required: true, trim: true, uppercase: true },
    returnType: {
      type: String,
      enum: ['customer_return', 'supplier_return', 'internal_return'],
      required: true,
    },
    warehouseId: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    originalReference: { type: String, trim: true },
    reason: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    items: { type: [ReturnItemSchema], default: [] },
    status: {
      type: String,
      enum: [
        'draft',
        'submitted',
        'under_inspection',
        'approved',
        'rejected',
        'posted',
        'cancelled',
        'reversed',
      ],
      default: 'draft',
      index: true,
    },
    idempotencyKey: { type: String, trim: true },
    reverseIdempotencyKey: { type: String, trim: true },
    postedAt: { type: Date },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    inspectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

ReturnSchema.index({ companyId: 1, returnNumber: 1 }, { unique: true });
ReturnSchema.index(
  { companyId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const ReturnModel = mongoose.model<IReturn>('Return', ReturnSchema);
