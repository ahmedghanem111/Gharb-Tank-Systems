import mongoose, { Schema, type Document } from 'mongoose';

export interface IPermission extends Document {
  key: string;
  label: string;
  labelAr: string;
  group: string;
  createdAt: Date;
  updatedAt: Date;
}

const PermissionSchema = new Schema<IPermission>(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true },
    labelAr: { type: String, required: true, trim: true },
    group: { type: String, required: true, trim: true, index: true },
  },
  { timestamps: true }
);

PermissionSchema.index({ key: 1 }, { unique: true });

export const PermissionModel = mongoose.model<IPermission>('Permission', PermissionSchema);
