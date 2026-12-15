import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRefreshSession extends Document {
  userId: Types.ObjectId;
  companyId: Types.ObjectId;
  tokenHash: string;
  familyId: string;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;
  revokedAt?: Date;
  replacedByHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RefreshSessionSchema = new Schema<IRefreshSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true, index: true },
    userAgent: { type: String },
    ipAddress: { type: String },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date },
    replacedByHash: { type: String },
  },
  { timestamps: true }
);

RefreshSessionSchema.index({ tokenHash: 1 }, { unique: true });

export const RefreshSessionModel = mongoose.model<IRefreshSession>(
  'RefreshSession',
  RefreshSessionSchema
);
