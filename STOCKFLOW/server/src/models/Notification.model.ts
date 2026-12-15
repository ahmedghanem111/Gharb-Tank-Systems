import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface INotification extends Document {
  companyId: Types.ObjectId;
  userId?: Types.ObjectId;
  category:
    | 'low_stock'
    | 'out_of_stock'
    | 'expiry'
    | 'approval'
    | 'purchase_order'
    | 'transfer'
    | 'discrepancy';
  title: string;
  titleAr: string;
  message: string;
  messageAr: string;
  actionLink: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    category: {
      type: String,
      enum: [
        'low_stock',
        'out_of_stock',
        'expiry',
        'approval',
        'purchase_order',
        'transfer',
        'discrepancy',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    titleAr: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    messageAr: { type: String, required: true, trim: true },
    actionLink: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

NotificationSchema.index({ companyId: 1, userId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<INotification>(
  'Notification',
  NotificationSchema
);
