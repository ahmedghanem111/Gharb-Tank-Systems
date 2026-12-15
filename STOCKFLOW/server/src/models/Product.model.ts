import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUnitConversion {
  unitId?: Types.ObjectId;
  unitName: string;
  unitNameAr: string;
  conversionFactor: number;
  barcode?: string;
}

export interface IProductVariant {
  name: string;
  sku: string;
  barcode: string;
  purchasePrice: number;
  sellingPrice: number;
  attributes: Map<string, string>;
}

export interface IProduct extends Document {
  companyId: Types.ObjectId;
  name: string;
  nameAr: string;
  sku: string;
  barcode: string;
  categoryId: Types.ObjectId;
  brandId: Types.ObjectId;
  unitId?: Types.ObjectId;
  description?: string;
  imageUrl?: string;
  baseUnit: string;
  baseUnitAr: string;
  additionalUnits: IUnitConversion[];
  purchasePrice: number;
  sellingPrice: number;
  minStockLevel: number;
  maxStockLevel: number;
  reorderPoint: number;
  preferredSupplierId: Types.ObjectId;
  status: 'active' | 'draft' | 'archived';
  trackingType: 'none' | 'batch' | 'serial' | 'expiry';
  variants: IProductVariant[];
  createdAt: Date;
  updatedAt: Date;
}

const UnitConversionSchema = new Schema<IUnitConversion>(
  {
    unitId: { type: Schema.Types.ObjectId, ref: 'Unit' },
    unitName: { type: String, required: true, trim: true },
    unitNameAr: { type: String, required: true, trim: true },
    conversionFactor: { type: Number, required: true, min: 0.0001 },
    barcode: { type: String, trim: true },
  },
  { _id: false }
);

const ProductVariantSchema = new Schema<IProductVariant>(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    barcode: { type: String, required: true, trim: true },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    attributes: { type: Map, of: String, default: {} },
  },
  { _id: true }
);

const ProductSchema = new Schema<IProduct>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    barcode: { type: String, required: true, trim: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    unitId: { type: Schema.Types.ObjectId, ref: 'Unit' },
    description: { type: String, default: '' },
    imageUrl: { type: String },
    baseUnit: { type: String, required: true, trim: true },
    baseUnitAr: { type: String, required: true, trim: true },
    additionalUnits: { type: [UnitConversionSchema], default: [] },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    minStockLevel: { type: Number, required: true, min: 0, default: 0 },
    maxStockLevel: { type: Number, required: true, min: 1, default: 100 },
    reorderPoint: { type: Number, required: true, min: 0, default: 0 },
    preferredSupplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    status: {
      type: String,
      enum: ['active', 'draft', 'archived'],
      default: 'active',
      index: true,
    },
    trackingType: {
      type: String,
      enum: ['none', 'batch', 'serial', 'expiry'],
      default: 'none',
      index: true,
    },
    variants: { type: [ProductVariantSchema], default: [] },
  },
  { timestamps: true }
);

ProductSchema.index({ companyId: 1, sku: 1 }, { unique: true });
ProductSchema.index({ companyId: 1, name: 'text', sku: 'text', barcode: 'text' });

export const ProductModel = mongoose.model<IProduct>('Product', ProductSchema);
