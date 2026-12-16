import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] || fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  mongodbUri: requireEnv('MONGODB_URI', 'mongodb://localhost:27017/mgd_chemicals'),
  jwtSecret: requireEnv('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  adminInitialEmail: process.env.ADMIN_INITIAL_EMAIL || 'admin@mgd-chemicals.example.com',
  adminInitialPassword: process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMe!2026#MGD',
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '201000000000').replace(/\D/g, ''),
  companyPhone: process.env.COMPANY_PHONE || '+20 100 000 0000',
  companyEmail: process.env.COMPANY_EMAIL || 'sales@mgd-chemicals.example.com',
  companyAddress: process.env.COMPANY_ADDRESS || 'المنطقة الصناعية — يرجى تحديث العنوان من لوحة التحكم',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxImageSizeMb: parseInt(process.env.MAX_IMAGE_SIZE_MB || '5', 10),
  maxDocSizeMb: parseInt(process.env.MAX_DOC_SIZE_MB || '10', 10),
  notificationEmail: process.env.NOTIFICATION_EMAIL || 'drmohamedashra@gmail.com',
  smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@mgd-chemicals.com',
};
