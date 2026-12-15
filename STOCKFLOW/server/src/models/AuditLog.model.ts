import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IAuditLog extends Document {
  companyId: Types.ObjectId;
  actorType: 'authenticated_user' | 'unauthenticated_dev_context' | 'system';
  userId?: Types.ObjectId;
  userName: string;
  action: string;
  module: string;
  recordLabel: string;
  referenceNumber?: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  outcome: 'success' | 'denied' | 'failed';
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    actorType: {
      type: String,
      enum: ['authenticated_user', 'unauthenticated_dev_context', 'system'],
      default: 'unauthenticated_dev_context',
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    userName: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true, index: true },
    module: { type: String, required: true, trim: true, index: true },
    recordLabel: { type: String, required: true, trim: true },
    referenceNumber: { type: String, trim: true },
    previousValues: { type: Schema.Types.Mixed },
    newValues: { type: Schema.Types.Mixed },
    ipAddress: { type: String, trim: true },
    outcome: { type: String, enum: ['success', 'denied', 'failed'], default: 'success' },
    timestamp: { type: Date, required: true, default: Date.now, index: true },
  },
  { timestamps: true }
);

const auditImmutableError = function (next: (err?: Error) => void) {
  next(new Error('AuditLog records are append-only and cannot be modified or deleted.'));
};

AuditLogSchema.pre('updateOne', auditImmutableError);
AuditLogSchema.pre('updateMany', auditImmutableError);
AuditLogSchema.pre('findOneAndUpdate', auditImmutableError);
AuditLogSchema.pre('deleteOne', auditImmutableError);
AuditLogSchema.pre('deleteMany', auditImmutableError);
AuditLogSchema.pre('findOneAndDelete', auditImmutableError);

AuditLogSchema.index({ companyId: 1, module: 1, timestamp: -1 });

export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
