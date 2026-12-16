import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('البريد الإلكتروني غير صالح'),
  password: z.string().min(6, 'كلمة المرور مطلوبة'),
});

export const createAdminUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف'),
  role: z.enum(['super_admin', 'admin', 'product_manager', 'sales_manager']),
  isActive: z.boolean().optional(),
});

export const updateAdminUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['super_admin', 'admin', 'product_manager', 'sales_manager']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

export const categorySchema = z.object({
  nameAr: z.string().min(2, 'الاسم العربي مطلوب').max(120),
  nameEn: z.string().min(2, 'الاسم الإنجليزي مطلوب').max(120),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/, 'الرابط يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطة فقط'),
  descriptionAr: z.string().max(1000).optional().default(''),
  image: z.string().optional().default(''),
  displayOrder: z.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const brandSchema = z.object({
  nameAr: z.string().min(1).max(120),
  nameEn: z.string().min(1).max(120),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
  logo: z.string().optional().default(''),
  isActive: z.boolean().optional().default(true),
});

export const productSchema = z.object({
  nameAr: z.string().min(2, 'اسم المنتج بالعربية مطلوب').max(200),
  nameEn: z.string().max(200).optional().default(''),
  slug: z.string().min(2).max(200).regex(/^[a-z0-9-]+$/, 'الرابط يجب أن يكون بالصيغة الصحيحة'),
  sku: z.string().min(2, 'كود المنتج مطلوب').max(80),
  descriptionAr: z.string().min(5, 'وصف المنتج مطلوب').max(5000),
  descriptionEn: z.string().max(5000).optional().default(''),
  category: z.string().min(1, 'القسم مطلوب'),
  brand: z.string().optional().nullable(),
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        alt: z.string().optional().default(''),
        isMain: z.boolean().default(false),
      })
    )
    .optional()
    .default([]),
  specifications: z
    .array(
      z.object({
        keyAr: z.string().min(1),
        valueAr: z.string().min(1),
      })
    )
    .optional()
    .default([]),
  packagingOptions: z
    .array(
      z.object({
        labelAr: z.string().min(1),
        unit: z.string().min(1),
        minOrderQty: z.number().int().min(1).default(1),
      })
    )
    .optional()
    .default([]),
  unit: z.string().min(1, 'وحدة القياس مطلوبة').max(60),
  minimumOrderQuantity: z.number().int().min(1).default(1),
  pricingMode: z.enum(['quotation', 'public']).default('quotation'),
  price: z.number().min(0).optional().nullable(),
  currency: z.string().max(10).optional().default('EGP'),
  availability: z.enum(['in_stock', 'upon_request', 'out_of_stock']).default('in_stock'),
  showAvailability: z.boolean().default(true),
  safetyInfoAr: z.string().max(3000).optional().default(''),
  technicalDocuments: z
    .array(z.object({ title: z.string().min(1), url: z.string().min(1) }))
    .optional()
    .default([]),
  safetyDocuments: z
    .array(z.object({ title: z.string().min(1), url: z.string().min(1) }))
    .optional()
    .default([]),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  seoTitle: z.string().max(160).optional().default(''),
  seoDescription: z.string().max(320).optional().default(''),
});

export const createQuotationSchema = z.object({
  customer: z.object({
    fullName: z.string().min(2, 'الاسم بالكامل مطلوب').max(120),
    phone: z.string().min(8, 'رقم الهاتف غير صالح').max(30),
    companyName: z.string().max(150).optional().default(''),
    email: z.string().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')).default(''),
    governorate: z.string().max(100).optional().default(''),
    address: z.string().max(300).optional().default(''),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        packagingOption: z.string().min(1, 'يرجى اختيار العبوة'),
        unit: z.string().min(1),
        quantity: z.number().int().min(1, 'الكمية يجب أن تكون 1 على الأقل'),
        productNotes: z.string().max(500).optional().default(''),
      })
    )
    .min(1, 'لا يمكن إرسال طلب عرض سعر فارغ'),
  generalNotes: z.string().max(1500).optional().default(''),
});

export const updateQuotationStatusSchema = z.object({
  status: z.enum([
    'new',
    'awaiting_whatsapp',
    'under_review',
    'quotation_sent',
    'approved',
    'rejected',
    'completed',
    'cancelled',
  ]),
  note: z.string().max(1000).optional().default(''),
  internalNotes: z.string().max(2000).optional(),
});

export const contactMessageSchema = z.object({
  fullName: z.string().min(2, 'الاسم بالكامل مطلوب').max(120),
  phone: z.string().min(8, 'رقم الهاتف مطلوب').max(30),
  email: z.string().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')).default(''),
  companyName: z.string().max(150).optional().default(''),
  subject: z.string().min(2, 'الموضوع مطلوب').max(200),
  message: z.string().min(5, 'الرسالة مطلوبة').max(2000),
});
