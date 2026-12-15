import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRole extends Document {
  companyId: Types.ObjectId;
  name: string;
  nameAr: string;
  description?: string;
  descriptionAr?: string;
  permissions: string[];
  permissionIds: Types.ObjectId[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RoleSchema = new Schema<IRole>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    nameAr: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    descriptionAr: { type: String, default: '' },
    permissions: { type: [String], default: [] },
    permissionIds: [{ type: Schema.Types.ObjectId, ref: 'Permission' }],
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true }
);

RoleSchema.index({ companyId: 1, name: 1 }, { unique: true });

export const RoleModel = mongoose.model<IRole>('Role', RoleSchema);
