import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { AppError } from '../utils/errors';

const fieldLabels: Record<string, string> = {
  slug: 'الرابط (Slug)',
  sku: 'كود المنتج (SKU)',
  email: 'البريد الإلكتروني',
  phone: 'رقم الهاتف',
  nameAr: 'الاسم العربي',
  nameEn: 'الاسم الإنجليزي',
  category: 'القسم',
  brand: 'العلامة التجارية',
};

function fieldLabel(path: string): string {
  const leaf = path.split('.').pop() || path;
  return fieldLabels[leaf] || (path ? `الحقل «${path}»` : 'بيانات الإدخال');
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: err.errors[0]
        ? `خطأ في ${fieldLabel(err.errors[0].path.join('.'))}: ${err.errors[0].message}`
        : 'بيانات الإدخال غير صالحة.',
      errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      success: false,
      code: 'UPLOAD_ERROR',
      message: err.code === 'LIMIT_FILE_SIZE' ? 'حجم الملف يتجاوز الحد المسموح به.' : err.message,
    });
    return;
  }

  // Mongoose duplicate key
  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
    const duplicate = err as { keyPattern?: Record<string, unknown>; keyValue?: Record<string, unknown> };
    const field = Object.keys(duplicate.keyPattern || duplicate.keyValue || {})[0] || '';
    const value = field ? duplicate.keyValue?.[field] : undefined;
    res.status(409).json({
      success: false,
      code: 'DUPLICATE_KEY',
      message: field
        ? `القيمة «${String(value ?? '')}» في ${fieldLabel(field)} مستخدمة بالفعل. غيّرها وحاول مرة أخرى.`
        : 'توجد قيمة مكررة بالفعل. راجع الحقول المدخلة وحاول مرة أخرى.',
    });
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'حدث خطأ غير متوقع في الخادم.',
  });
}
