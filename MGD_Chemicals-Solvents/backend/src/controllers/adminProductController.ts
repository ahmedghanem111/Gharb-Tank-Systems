import { Request, Response } from 'express';
import fs from 'fs/promises';
import { z } from 'zod';
import { Product } from '../models/Product';
import { AppError, asyncHandler } from '../utils/errors';
import { escapeRegex } from '../utils/sanitize';
import { productSchema } from '../validators/schemas';
import { recordAuditLog } from '../services/auditService';
import { matchesDocumentSignature } from '../middleware/upload';

export const adminListProducts = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const status = String(req.query.status || '').trim();

  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ nameAr: safeRegex }, { nameEn: safeRegex }, { sku: safeRegex }];
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'nameAr nameEn slug')
      .populate('brand', 'nameAr nameEn slug')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: products,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const adminGetProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await Product.findById(req.params.id)
    .populate('category', 'nameAr nameEn slug')
    .populate('brand', 'nameAr nameEn slug')
    .lean();
  if (!product) {
    throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');
  }
  res.json({ success: true, data: product });
});

export const adminCreateProduct = asyncHandler(async (req: Request, res: Response) => {
  const parsed = productSchema.parse(req.body);
  const created = await Product.create({
    ...parsed,
    brand: parsed.brand || undefined,
    price: parsed.price ?? undefined,
  });

  await recordAuditLog({
    req,
    action: 'CREATE_PRODUCT',
    entityType: 'Product',
    entityId: String(created._id),
    details: `إنشاء منتج: ${created.nameAr} (${created.sku})`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateProduct = asyncHandler(async (req: Request, res: Response) => {
  const parsed = productSchema.partial().parse(req.body);
  const updated = await Product.findByIdAndUpdate(
    req.params.id,
    {
      ...parsed,
      brand: parsed.brand === null || parsed.brand === '' ? undefined : parsed.brand,
      price: parsed.price === null ? undefined : parsed.price,
    },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');
  }

  await recordAuditLog({
    req,
    action: 'UPDATE_PRODUCT',
    entityType: 'Product',
    entityId: String(updated._id),
    details: `تحديث منتج: ${updated.nameAr} (${updated.sku})`,
  });

  res.json({ success: true, data: updated });
});

export const adminDeleteProduct = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await Product.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');
  }

  await recordAuditLog({
    req,
    action: 'DELETE_PRODUCT',
    entityType: 'Product',
    entityId: String(deleted._id),
    details: `حذف منتج: ${deleted.nameAr} (${deleted.sku})`,
  });

  res.json({ success: true, message: 'تم حذف المنتج بنجاح.' });
});

const bulkStatusSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  isActive: z.boolean(),
});

export const adminBulkToggleProducts = asyncHandler(async (req: Request, res: Response) => {
  const { ids, isActive } = bulkStatusSchema.parse(req.body);
  const result = await Product.updateMany({ _id: { $in: ids } }, { $set: { isActive } });

  await recordAuditLog({
    req,
    action: isActive ? 'BULK_ACTIVATE_PRODUCTS' : 'BULK_DEACTIVATE_PRODUCTS',
    entityType: 'Product',
    details: `تحديث حالة ${result.modifiedCount} منتج إلى ${isActive ? 'نشط' : 'غير نشط'}`,
  });

  res.json({ success: true, data: { modifiedCount: result.modifiedCount } });
});

export const adminUploadImage = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError('لم يتم إرفاق أي صورة.', 400, 'NO_FILE');
  }
  const url = `/uploads/images/${req.file.filename}`;
  res.status(201).json({ success: true, data: { url, filename: req.file.filename } });
});

export const adminUploadDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError('لم يتم إرفاق أي مستند PDF.', 400, 'NO_FILE');
  }
  const contents = await fs.readFile(req.file.path);
  if (!matchesDocumentSignature(contents, req.file.mimetype)) {
    await fs.unlink(req.file.path);
    throw new AppError('محتوى الملف لا يطابق نوعه المعلن.', 400, 'INVALID_FILE_CONTENT');
  }
  const url = `/uploads/documents/${req.file.filename}`;
  res.status(201).json({ success: true, data: { url, filename: req.file.filename } });
});
