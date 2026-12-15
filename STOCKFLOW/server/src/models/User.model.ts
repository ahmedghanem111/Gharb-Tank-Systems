import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUser extends Document {
  companyId: Types.ObjectId;
  branchId?: Types.ObjectId;
  fullName: string;
  fullNameAr: string;
  email: string;
  passwordHash?: string;
  roleId: Types.ObjectId;
  scopeType: 'company' | 'branch' | 'warehouse';
  scopedWarehouseIds: Types.ObjectId[];
  status: 'active' | 'inactive';
  failedLoginAttempts: number;
  lockedUntil?: Date;
  passwordChangedAt?: Date;
  passwordChangeOtpHash?: string;
  passwordChangeOtpExpiresAt?: Date;
  pendingPasswordHash?: string;
  passwordResetOtpHash?: string;
  passwordResetOtpExpiresAt?: Date;
  lastActiveAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    fullName: { type: String, required: true, trim: true },
    fullNameAr: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, select: false },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
    scopeType: {
      type: String,
      enum: ['company', 'branch', 'warehouse'],
      default: 'warehouse',
    },
    scopedWarehouseIds: [{ type: Schema.Types.ObjectId, ref: 'Warehouse' }],
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    passwordChangedAt: { type: Date },
    passwordChangeOtpHash: { type: String, select: false },
    passwordChangeOtpExpiresAt: { type: Date, select: false },
    pendingPasswordHash: { type: String, select: false },
    passwordResetOtpHash: { type: String, select: false },
    passwordResetOtpExpiresAt: { type: Date, select: false },
    lastActiveAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ email: 1 }, { unique: true });

export const UserModel = mongoose.model<IUser>('User', UserSchema);
