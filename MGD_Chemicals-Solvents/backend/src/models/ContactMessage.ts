import mongoose, { Document, Schema } from 'mongoose';

export interface IContactMessage extends Document {
  fullName: string;
  phone: string;
  email?: string;
  companyName?: string;
  subject: string;
  message: string;
  isRead: boolean;
  adminNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contactMessageSchema = new Schema<IContactMessage>(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: '' },
    companyName: { type: String, trim: true, default: '' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
    adminNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const ContactMessage = mongoose.model<IContactMessage>(
  'ContactMessage',
  contactMessageSchema,
  'ContactMessages'
);
