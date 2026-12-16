import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { WebsiteSettings } from '../models/WebsiteSettings';
import { AdminUser } from '../models/AdminUser';
import { AppError, asyncHandler } from '../utils/errors';
import { createAdminUserSchema, updateAdminUserSchema } from '../validators/schemas';
import { recordAuditLog } from '../services/auditService';

export const adminGetSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await WebsiteSettings.findOne({ key: 'main' }).lean();
  res.json({ success: true, data: settings });
});

export const adminUpdateSettings = asyncHandler(async (req: Request, res: Response) => {
  const payload = { ...req.body };
  delete payload._id;
  delete payload.key;

  if (payload.whatsappNumber) {
    payload.whatsappNumber = String(payload.whatsappNumber).replace(/\D/g, '');
  }

  const updated = await WebsiteSettings.findOneAndUpdate(
    { key: 'main' },
    { $set: payload },
    { new: true, upsert: true }
  );

  await recordAuditLog({
    req,
    action: 'UPDATE_SETTINGS',
    entityType: 'WebsiteSettings',
    details: 'تحديث إعدادات الموقع وبيانات التواصل',
  });

  res.json({ success: true, data: updated });
});

// Admin Users Management (Super Admin & Admin only)
export const adminListUsers = asyncHandler(async (_req: Request, res: Response) => {
  const users = await AdminUser.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: users });
});

export const adminCreateUser = asyncHandler(async (req: Request, res: Response) => {
  const parsed = createAdminUserSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(parsed.password, 12);

  const created = await AdminUser.create({
    name: parsed.name,
    email: parsed.email.toLowerCase(),
    passwordHash,
    role: parsed.role,
    isActive: parsed.isActive ?? true,
  });

  await recordAuditLog({
    req,
    action: 'CREATE_ADMIN_USER',
    entityType: 'AdminUser',
    entityId: String(created._id),
    details: `إنشاء حساب إداري: ${created.email} (${created.role})`,
  });

  res.status(201).json({
    success: true,
    data: {
      _id: created._id,
      name: created.name,
      email: created.email,
      role: created.role,
      isActive: created.isActive,
    },
  });
});

export const adminUpdateUser = asyncHandler(async (req: Request, res: Response) => {
  const parsed = updateAdminUserSchema.parse(req.body);
  const updateData: Record<string, unknown> = {};
  if (parsed.name !== undefined) updateData.name = parsed.name;
  if (parsed.role !== undefined) updateData.role = parsed.role;
  if (parsed.isActive !== undefined) updateData.isActive = parsed.isActive;
  if (parsed.password) {
    updateData.passwordHash = await bcrypt.hash(parsed.password, 12);
  }

  const updated = await AdminUser.findByIdAndUpdate(req.params.id, { $set: updateData }, { new: true });
  if (!updated) {
    throw new AppError('المستخدم غير موجود.', 404, 'USER_NOT_FOUND');
  }

  await recordAuditLog({
    req,
    action: 'UPDATE_ADMIN_USER',
    entityType: 'AdminUser',
    entityId: String(updated._id),
    details: `تحديث حساب إداري: ${updated.email}`,
  });

  res.json({ success: true, data: updated });
});
