import { Request, Response } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category';
import { Brand } from '../models/Brand';
import { Product } from '../models/Product';
import { AppError, asyncHandler } from '../utils/errors';
import { brandSchema, categorySchema } from '../validators/schemas';
import { recordAuditLog } from '../services/auditService';

export const adminListCategories = asyncHandler(async (_req: Request, res: Response) => {
  const categories = await Category.find().sort({ displayOrder: 1, nameAr: 1 }).lean();
  const counts = await Product.aggregate([
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const data = categories.map((cat) => ({
    ...cat,
    productCount: countMap.get(String(cat._id)) || 0,
  }));
  res.json({ success: true, data });
});

export const adminCreateCategory = asyncHandler(async (req: Request, res: Response) => {
  const parsed = categorySchema.parse(req.body);
  const created = await Category.create(parsed);

  await recordAuditLog({
    req,
    action: 'CREATE_CATEGORY',
    entityType: 'Category',
    entityId: String(created._id),
    details: `إنشاء قسم: ${created.nameAr}`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateCategory = asyncHandler(async (req: Request, res: Response) => {
  const parsed = categorySchema.partial().parse(req.body);
  const updated = await Category.findByIdAndUpdate(req.params.id, parsed, {
    new: true,
    runValidators: true,
  });
  if (!updated) {
    throw new AppError('القسم غير موجود.', 404, 'CATEGORY_NOT_FOUND');
  }

  await recordAuditLog({
    req,
    action: 'UPDATE_CATEGORY',
    entityType: 'Category',
    entityId: String(updated._id),
    details: `تحديث قسم: ${updated.nameAr}`,
  });

  res.json({ success: true, data: updated });
});

export const adminDeleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const categoryId = req.params.id;
  const reassignTo = req.query.reassignTo ? String(req.query.reassignTo) : null;

  const productCount = await Product.countDocuments({ category: categoryId });
  if (productCount > 0) {
    if (!reassignTo) {
      throw new AppError(
        `لا يمكن حذف القسم لوجود ${productCount} منتج مرتبط به. يرجى نقل المنتجات إلى قسم آخر أولاً.`,
        400,
        'CATEGORY_HAS_PRODUCTS'
      );
    }
    if (reassignTo === categoryId) {
      throw new AppError('لا يمكن نقل المنتجات إلى نفس القسم.', 400, 'INVALID_REASSIGN');
    }
    const targetCategory = await Category.findById(reassignTo);
    if (!targetCategory) {
      throw new AppError('القسم البديل غير موجود.', 404, 'TARGET_CATEGORY_NOT_FOUND');
    }
    await Product.updateMany({ category: categoryId }, { $set: { category: reassignTo } });
  }

  const deleted = await Category.findByIdAndDelete(categoryId);
  if (!deleted) {
    throw new AppError('القسم غير موجود.', 404, 'CATEGORY_NOT_FOUND');
  }

  await recordAuditLog({
    req,
    action: 'DELETE_CATEGORY',
    entityType: 'Category',
    entityId: String(deleted._id),
    details: `حذف قسم: ${deleted.nameAr}`,
  });

  res.json({ success: true, message: 'تم حذف القسم بنجاح.' });
});

const reorderSchema = z.object({
  orders: z.array(z.object({ id: z.string(), displayOrder: z.number().int() })),
});

export const adminReorderCategories = asyncHandler(async (req: Request, res: Response) => {
  const { orders } = reorderSchema.parse(req.body);
  await Promise.all(
    orders.map((item) =>
      Category.findByIdAndUpdate(item.id, { $set: { displayOrder: item.displayOrder } })
    )
  );
  res.json({ success: true, message: 'تم تحديث ترتيب الأقسام.' });
});

// Brands CRUD
export const adminListBrands = asyncHandler(async (_req: Request, res: Response) => {
  const brands = await Brand.find().sort({ nameAr: 1 }).lean();
  res.json({ success: true, data: brands });
});

export const adminCreateBrand = asyncHandler(async (req: Request, res: Response) => {
  const parsed = brandSchema.parse(req.body);
  const created = await Brand.create(parsed);
  res.status(201).json({ success: true, data: created });
});

export const adminDeleteBrand = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await Brand.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('العلامة التجارية غير موجودة.', 404, 'BRAND_NOT_FOUND');
  }
  res.json({ success: true, message: 'تم حذف العلامة التجارية.' });
});
