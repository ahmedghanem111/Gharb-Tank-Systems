import mongoose, { Document, Schema } from 'mongoose';

export interface ICategory extends Document {
  nameAr: string;
  nameEn: string;
  slug: string;
  descriptionAr: string;
  image: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    nameAr: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    descriptionAr: { type: String, default: '', trim: true },
    image: { type: String, default: '' },
    displayOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Category = mongoose.model<ICategory>('Category', categorySchema, 'Categories');
