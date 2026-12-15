import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUnit extends Document {
  companyId: Types.ObjectId;
  code: string;
  name: string;
  nameAr: string;
  abbreviation: string;
  allowDecimal: boolean;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const UnitSchema = new Schema<IUnit>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    abbreviation: { type: String, required: true, trim: true },
    allowDecimal: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

UnitSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const UnitModel = mongoose.model<IUnit>('Unit', UnitSchema);
