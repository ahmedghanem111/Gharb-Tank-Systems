import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Category } from '../models/Category';
import { Brand } from '../models/Brand';
import { Product } from '../models/Product';
import { Customer } from '../models/Customer';
import { Quotation } from '../models/Quotation';
import { WebsiteSettings } from '../models/WebsiteSettings';
import { ContactMessage } from '../models/ContactMessage';
import { AppError, asyncHandler } from '../utils/errors';
import { escapeRegex } from '../utils/sanitize';
import {
  buildWhatsAppUrl,
  formatWhatsAppQuotationMessage,
  generateQuotationNumber,
} from '../utils/quotationHelper';
import { contactMessageSchema, createQuotationSchema } from '../validators/schemas';
import { env } from '../config/env';
import { sendContactNotificationEmail } from '../services/emailService';

export const getPublicSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await WebsiteSettings.findOne({ key: 'main' }).lean();
  if (!settings) {
    const created = await WebsiteSettings.create({
      key: 'main',
      whatsappNumber: env.whatsappNumber,
      phone: env.companyPhone,
      email: env.companyEmail,
      addressAr: env.companyAddress,
    });
    res.json({ success: true, data: created });
    return;
  }
  res.json({ success: true, data: settings });
});

export const getPublicCategories = asyncHandler(async (_req: Request, res: Response) => {
  const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, nameAr: 1 }).lean();
  res.json({ success: true, data: categories });
});

export const getPublicBrands = asyncHandler(async (_req: Request, res: Response) => {
  const brands = await Brand.find({ isActive: true }).sort({ nameAr: 1 }).lean();
  res.json({ success: true, data: brands });
});

export const getPublicProducts = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '12'), 10)));
  const search = String(req.query.search || '').trim();
  const categorySlug = String(req.query.category || '').trim();
  const brandSlug = String(req.query.brand || '').trim();
  const availability = String(req.query.availability || '').trim();
  const featured = req.query.featured === 'true';
  const sortParam = String(req.query.sort || 'newest');

  const filter: Record<string, unknown> = { isActive: true };

  if (featured) {
    filter.isFeatured = true;
  }

  if (categorySlug) {
    const cat = await Category.findOne({ slug: categorySlug, isActive: true }).select('_id').lean();
    if (!cat) {
      res.json({ success: true, data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
      return;
    }
    filter.category = cat._id;
  }

  if (brandSlug) {
    const br = await Brand.findOne({ slug: brandSlug, isActive: true }).select('_id').lean();
    if (!br) {
      res.json({ success: true, data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
      return;
    }
    filter.brand = br._id;
  }

  if (availability && ['in_stock', 'upon_request', 'out_of_stock'].includes(availability)) {
    filter.availability = availability;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { nameAr: safeRegex },
      { nameEn: safeRegex },
      { sku: safeRegex },
      { descriptionAr: safeRegex },
    ];
  }

  let sort: Record<string, 1 | -1> = { createdAt: -1 };
  if (sortParam === 'name_asc') sort = { nameAr: 1 };
  else if (sortParam === 'name_desc') sort = { nameAr: -1 };
  else if (sortParam === 'oldest') sort = { createdAt: 1 };

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'nameAr nameEn slug')
      .populate('brand', 'nameAr nameEn slug')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

const getPublicProduct = async (filter: Record<string, unknown>, res: Response) => {
  const product = await Product.findOne({ ...filter, isActive: true })
    .populate('category', 'nameAr nameEn slug descriptionAr')
    .populate('brand', 'nameAr nameEn slug')
    .lean();

  if (!product) {
    throw new AppError('المنتج غير موجود أو غير متاح حالياً.', 404, 'PRODUCT_NOT_FOUND');
  }

  const related = await Product.find({
    category: product.category._id,
    _id: { $ne: product._id },
    isActive: true,
  })
    .populate('category', 'nameAr nameEn slug')
    .limit(4)
    .lean();

  res.json({ success: true, data: { product, related } });
};

export const getPublicProductBySlug = asyncHandler(async (req: Request, res: Response) => {
  await getPublicProduct({ slug: String(req.params.slug || '').toLowerCase() }, res);
});

export const getPublicProductById = asyncHandler(async (req: Request, res: Response) => {
  await getPublicProduct({ _id: req.params.id }, res);
});

export const getPublicCategoryBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const category = await Category.findOne({ slug, isActive: true }).lean();
  if (!category) {
    throw new AppError('القسم غير موجود.', 404, 'CATEGORY_NOT_FOUND');
  }
  res.json({ success: true, data: category });
});

export const submitQuotation = asyncHandler(async (req: Request, res: Response) => {
  const parsed = createQuotationSchema.parse(req.body);

  const productIds = parsed.items.map((i) => i.productId);
  const validObjectIds = productIds.every((id) => mongoose.Types.ObjectId.isValid(id));
  if (!validObjectIds) {
    throw new AppError('معرف أحد المنتجات غير صالح.', 400, 'INVALID_PRODUCT_ID');
  }

  const products = await Product.find({ _id: { $in: productIds }, isActive: true }).lean();
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const quotationItems = parsed.items.map((item) => {
    const prod = productMap.get(item.productId);
    if (!prod) {
      throw new AppError('أحد المنتجات المطلوبة غير متاح حالياً.', 400, 'PRODUCT_UNAVAILABLE');
    }

    // Validate minimum order quantity against packaging option or product default
    const pkgOption = prod.packagingOptions?.find((p) => p.labelAr === item.packagingOption);
    const minQty = pkgOption?.minOrderQty ?? prod.minimumOrderQuantity ?? 1;
    if (item.quantity < minQty) {
      throw new AppError(
        `الحد الأدنى للطلب للمنتج "${prod.nameAr}" هو ${minQty}.`,
        400,
        'MIN_ORDER_QTY_NOT_MET'
      );
    }

    const mainImg = prod.images?.find((img) => img.isMain)?.url || prod.images?.[0]?.url || '';
    return {
      product: prod._id,
      productSnapshot: {
        nameAr: prod.nameAr,
        nameEn: prod.nameEn || '',
        sku: prod.sku,
        image: mainImg,
      },
      packagingOption: item.packagingOption,
      unit: item.unit || prod.unit,
      quantity: item.quantity,
      productNotes: item.productNotes || '',
    };
  });

  const cleanPhone = parsed.customer.phone.trim();
  let customer = await Customer.findOne({ phone: cleanPhone });
  if (!customer) {
    customer = await Customer.create({
      fullName: parsed.customer.fullName,
      phone: cleanPhone,
      companyName: parsed.customer.companyName,
      email: parsed.customer.email,
      governorate: parsed.customer.governorate,
      address: parsed.customer.address,
      quotationsCount: 1,
      lastQuotationAt: new Date(),
    });
  } else {
    customer.fullName = parsed.customer.fullName;
    if (parsed.customer.companyName) customer.companyName = parsed.customer.companyName;
    if (parsed.customer.email) customer.email = parsed.customer.email;
    if (parsed.customer.governorate) customer.governorate = parsed.customer.governorate;
    if (parsed.customer.address) customer.address = parsed.customer.address;
    customer.quotationsCount += 1;
    customer.lastQuotationAt = new Date();
    await customer.save();
  }

  const quotationNumber = await generateQuotationNumber();
  const quotation = await Quotation.create({
    quotationNumber,
    customer: customer._id,
    customerSnapshot: {
      fullName: parsed.customer.fullName,
      phone: cleanPhone,
      companyName: parsed.customer.companyName,
      email: parsed.customer.email,
      governorate: parsed.customer.governorate,
      address: parsed.customer.address,
    },
    items: quotationItems,
    generalNotes: parsed.generalNotes,
    status: 'awaiting_whatsapp',
    statusHistory: [
      {
        status: 'awaiting_whatsapp',
        note: 'تم إنشاء طلب عرض السعر وبانتظار الإرسال عبر واتساب',
        changedByName: 'العميل',
        changedAt: new Date(),
      },
    ],
  });

  const settings = await WebsiteSettings.findOne({ key: 'main' }).lean();
  const whatsappNumber = settings?.whatsappNumber || env.whatsappNumber;

  const message = formatWhatsAppQuotationMessage({
    quotationNumber,
    customer: parsed.customer,
    items: quotationItems.map((i) => ({
      nameAr: i.productSnapshot.nameAr,
      nameEn: i.productSnapshot.nameEn,
      sku: i.productSnapshot.sku,
      quantity: i.quantity,
      packagingOption: i.packagingOption,
      unit: i.unit,
      productNotes: i.productNotes,
    })),
    generalNotes: parsed.generalNotes,
  });

  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, message);

  res.status(201).json({
    success: true,
    data: {
      quotationNumber: quotation.quotationNumber,
      quotation,
      whatsappMessage: message,
      whatsappUrl,
    },
  });
});

export const submitContactMessage = asyncHandler(async (req: Request, res: Response) => {
  const parsed = contactMessageSchema.parse(req.body);
  const created = await ContactMessage.create(parsed);

  let emailDelivered = false;
  try {
    const emailRes = await sendContactNotificationEmail(parsed);
    emailDelivered = emailRes.delivered;
  } catch (err) {
    console.error('Failed to send contact email notification:', err);
  }

  res.status(201).json({
    success: true,
    message: 'تم استلام رسالتك بنجاح. سيتواصل معك فريقنا في أقرب وقت.',
    data: { id: created._id, emailDelivered },
  });
});
