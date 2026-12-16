import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { AdminUser } from '../models/AdminUser';
import { signAdminToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../utils/errors';
import { loginSchema } from '../validators/schemas';
import { recordAuditLog } from '../services/auditService';
import { sendAdminOtpEmail } from '../services/emailService';

export const adminLogin = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await AdminUser.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new AppError('بيانات الدخول غير صحيحة أو الحساب غير نشط.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('بيانات الدخول غير صحيحة.', 401, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAdminToken({
    userId: String(user._id),
    email: user.email,
    role: user.role,
    name: user.name,
  });

  await recordAuditLog({
    req,
    action: 'LOGIN',
    entityType: 'AdminUser',
    entityId: String(user._id),
    details: `تسجيل دخول: ${user.email}`,
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
  });
});

export const getAdminMe = asyncHandler(async (req: Request, res: Response) => {
  res.json({
    success: true,
    data: req.admin,
  });
});

const forgotPasswordSchema = z.object({
  email: z.string().email('يرجى إدخال بريد إلكتروني صحيح'),
});

export const adminForgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = forgotPasswordSchema.parse(req.body);
  const user = await AdminUser.findOne({ email: email.toLowerCase(), isActive: true });

  // Always return success message to prevent email enumeration
  if (!user) {
    res.json({
      success: true,
      message: 'إذا كان البريد الإلكتروني مسجلاً لدينا، فسيتم إرسال رمز التحقق (OTP) إليه.',
    });
    return;
  }

  const otp = String(crypto.randomInt(100000, 999999));
  user.resetOtpHash = await bcrypt.hash(otp, 10);
  user.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
  await user.save();

  const emailResult = await sendAdminOtpEmail({
    email: user.email,
    name: user.name,
    otp,
  });

  await recordAuditLog({
    req,
    action: 'FORGOT_PASSWORD_OTP',
    entityType: 'AdminUser',
    entityId: String(user._id),
    details: `طلب رمز OTP لإعادة تعيين كلمة المرور (${emailResult.delivered ? 'تم الإرسال' : 'SMTP غير مضبوط'})`,
  });

  res.json({
    success: true,
    message: emailResult.delivered
      ? 'تم إرسال رمز التحقق (OTP) إلى بريدك الإلكتروني.'
      : 'تم إنشاء رمز التحقق، يرجى التأكد من إعداد بيانات SMTP في ملف البيئة لإرسال البريد.',
  });
});

const resetPasswordSchema = z.object({
  email: z.string().email('البريد الإلكتروني غير صالح'),
  otp: z.string().length(6, 'رمز التحقق يجب أن يتكون من 6 أرقام'),
  newPassword: z.string().min(8, 'كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف'),
});

export const adminResetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email, otp, newPassword } = resetPasswordSchema.parse(req.body);

  const user = await AdminUser.findOne({ email: email.toLowerCase(), isActive: true }).select(
    '+resetOtpHash +resetOtpExpiresAt'
  );

  if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
    throw new AppError('رمز التحقق غير صالح أو منتهي الصلاحية.', 400, 'INVALID_OTP');
  }

  if (user.resetOtpExpiresAt.getTime() < Date.now()) {
    throw new AppError('انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.', 400, 'OTP_EXPIRED');
  }

  const isOtpValid = await bcrypt.compare(otp, user.resetOtpHash);
  if (!isOtpValid) {
    throw new AppError('رمز التحقق غير صحيح.', 400, 'INVALID_OTP');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.resetOtpHash = undefined;
  user.resetOtpExpiresAt = undefined;
  await user.save();

  await recordAuditLog({
    req,
    action: 'RESET_PASSWORD',
    entityType: 'AdminUser',
    entityId: String(user._id),
    details: `تمت إعادة تعيين كلمة المرور عبر OTP للحساب: ${user.email}`,
  });

  res.json({
    success: true,
    message: 'تم تغيير كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.',
  });
});
