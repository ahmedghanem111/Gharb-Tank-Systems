import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProductImage {
  url: string;
  alt?: string;
  isMain: boolean;
}

export interface IProductSpec {
  keyAr: string;
  valueAr: string;
}

export interface IPackagingOption {
  labelAr: string;
  unit: string;
  minOrderQty: number;
}

export interface IDocumentAttachment {
  title: string;
  url: string;
}

export type PricingMode = 'quotation' | 'public';
export type AvailabilityStatus = 'in_stock' | 'upon_request' | 'out_of_stock';

export interface IProduct extends Document {
  nameAr: string;
  nameEn?: string;
  slug: string;
  sku: string;
  descriptionAr: string;
  descriptionEn?: string;
  category: Types.ObjectId;
  brand?: Types.ObjectId;
  images: IProductImage[];
  specifications: IProductSpec[];
  packagingOptions: IPackagingOption[];
  unit: string;
  minimumOrderQuantity: number;
  pricingMode: PricingMode;
  price?: number;
  currency: string;
  availability: AvailabilityStatus;
  showAvailability: boolean;
  safetyInfoAr?: string;
  technicalDocuments: IDocumentAttachment[];
  safetyDocuments: IDocumentAttachment[];
  isActive: boolean;
  isFeatured: boolean;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    nameAr: { type: String, required: true, trim: true },
    nameEn: { type: String, trim: true, default: '' },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    descriptionAr: { type: String, required: true, trim: true },
    descriptionEn: { type: String, trim: true, default: '' },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: Schema.Types.ObjectId, ref: 'Brand', index: true },
    images: [
      {
        url: { type: String, required: true },
        alt: { type: String, default: '' },
        isMain: { type: Boolean, default: false },
      },
    ],
    specifications: [
      {
        keyAr: { type: String, required: true, trim: true },
        valueAr: { type: String, required: true, trim: true },
      },
    ],
    packagingOptions: [
      {
        labelAr: { type: String, required: true, trim: true },
        unit: { type: String, required: true, trim: true },
        minOrderQty: { type: Number, default: 1, min: 1 },
      },
    ],
    unit: { type: String, required: true, trim: true },
    minimumOrderQuantity: { type: Number, default: 1, min: 1 },
    pricingMode: { type: String, enum: ['quotation', 'public'], default: 'quotation' },
    price: { type: Number, min: 0 },
    currency: { type: String, default: 'EGP' },
    availability: {
      type: String,
      enum: ['in_stock', 'upon_request', 'out_of_stock'],
      default: 'in_stock',
      index: true,
    },
    showAvailability: { type: Boolean, default: true },
    safetyInfoAr: { type: String, default: '', trim: true },
    technicalDocuments: [
      {
        title: { type: String, required: true, trim: true },
        url: { type: String, required: true },
      },
    ],
    safetyDocuments: [
      {
        title: { type: String, required: true, trim: true },
        url: { type: String, required: true },
      },
    ],
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    seoTitle: { type: String, trim: true },
    seoDescription: { type: String, trim: true },
  },
  { timestamps: true }
);

productSchema.index({ nameAr: 'text', nameEn: 'text', sku: 'text', descriptionAr: 'text' });

export const Product = mongoose.model<IProduct>('Product', productSchema, 'Products');
