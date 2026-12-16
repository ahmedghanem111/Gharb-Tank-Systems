import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { AdminUser } from '../models/AdminUser';
import { Category } from '../models/Category';
import { Brand } from '../models/Brand';
import { Product } from '../models/Product';
import { WebsiteSettings } from '../models/WebsiteSettings';

async function seed() {
  await connectDatabase();
  console.log('Seeding MGD Chemicals & Solvents database...');

  // 1. Admin User
  const normalizedEmail = env.adminInitialEmail.toLowerCase();
  let existingAdmin = await AdminUser.findOne({ email: normalizedEmail });
  if (!existingAdmin) {
    existingAdmin = await AdminUser.findOne({ role: 'super_admin' });
  }

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.adminInitialPassword, 12);
    await AdminUser.create({
      name: 'المدير العام',
      email: normalizedEmail,
      passwordHash,
      role: 'super_admin',
      isActive: true,
    });
    console.log(`Created initial Super Admin: ${env.adminInitialEmail}`);
  } else {
    const emailChanged = existingAdmin.email !== normalizedEmail;
    const shouldResetPassword =
      process.env.RESET_ADMIN_PASSWORD === 'true' || emailChanged;

    existingAdmin.name = 'المدير العام';
    existingAdmin.email = normalizedEmail;
    existingAdmin.role = 'super_admin';
    existingAdmin.isActive = true;
    if (shouldResetPassword) {
      existingAdmin.passwordHash = await bcrypt.hash(env.adminInitialPassword, 12);
    }
    await existingAdmin.save();
    if (emailChanged) {
      console.log(`Updated Super Admin email: ${env.adminInitialEmail}`);
    }
    if (shouldResetPassword) {
      console.log(`Updated Super Admin password: ${env.adminInitialEmail}`);
    }
  }

  // 2. Website Settings
  await WebsiteSettings.findOneAndUpdate(
    { key: 'main' },
    {
      $setOnInsert: {
        key: 'main',
        companyNameAr: 'MGD للكيماويات والمذيبات',
        companyNameEn: 'MGD Chemicals & Solvents',
        logoUrl: '/images/mgd-logo.png',
        faviconUrl: '/images/mgd-logo.png',
        whatsappNumber: env.whatsappNumber,
        phone: env.companyPhone,
        email: env.companyEmail,
        addressAr: env.companyAddress,
        workingHoursAr: 'السبت - الخميس: 9:00 صباحاً - 5:00 مساءً',
        heroTitleAr: 'حلول كيميائية موثوقة تلبي احتياجات صناعتك',
        heroSubtitleAr:
          'نوفر مجموعة متنوعة من المذيبات والمواد الكيميائية والدهانات والزيوت بجودة موثوقة وحلول تناسب احتياجات مختلف القطاعات.',
        heroImage: '/images/hero-industrial.png',
        aboutTitleAr: 'عن MGD للكيماويات والمذيبات',
        aboutDescriptionAr:
          'تلتزم MGD للكيماويات والمذيبات بتوفير المذيبات الصناعية والمواد الكيميائية والتنر والدهانات والزيوت للقطاعات الصناعية والتجارية عبر منظومة توريد مرنة وخدمة عملاء متخصصة. (يمكن تعديل هذا النص من لوحة التحكم)',
        whyChooseUs: [
          {
            titleAr: 'جودة وموثوقية التوريد',
            descriptionAr: 'توفير منتجات مطابقة للمواصفات المعتمدة مع الحرص على استمرارية التوريد للمصانع والشركات.',
            icon: 'ShieldCheck',
          },
          {
            titleAr: 'تنوع العبوات والأحجام',
            descriptionAr: 'خيارات تعبئة متعددة تناسب الاحتياجات التشغيلية المختلفة من الجراكن إلى البراميل.',
            icon: 'PackageCheck',
          },
          {
            titleAr: 'استجابة سريعة لعروض الأسعار',
            descriptionAr: 'تواصل مباشر عبر واتساب وفريق مبيعات متخصص لتأكيد التوافر وتقديم الأسعار.',
            icon: 'MessageSquareCheck',
          },
          {
            titleAr: 'دعم فني ومستندات سلامة',
            descriptionAr: 'إتاحة نشرات البيانات الفنية وبيانات السلامة عند توفرها لكل منتج.',
            icon: 'FileText',
          },
        ],
        footerDescriptionAr:
          'شريكك الموثوق لتوريد المذيبات الصناعية والمواد الكيميائية والتنر والدهانات والزيوت.',
      },
    },
    { upsert: true, new: true }
  );

  // 3. Categories (5 Main Categories)
  const categoriesData = [
    {
      nameAr: 'المذيبات',
      nameEn: 'Solvents',
      slug: 'solvents',
      descriptionAr: 'مجموعة متكاملة من المذيبات الصناعية للاستخدامات الكيميائية والتصنيعية والدهانات.',
      image: '/images/cat-solvents.png',
      displayOrder: 1,
      isActive: true,
    },
    {
      nameAr: 'المواد الكيميائية',
      nameEn: 'Chemicals',
      slug: 'chemicals',
      descriptionAr: 'مواد كيميائية صناعية وخامات أساسية لمختلف خطوط الإنتاج والقطاعات.',
      image: '/images/cat-chemicals.png',
      displayOrder: 2,
      isActive: true,
    },
    {
      nameAr: 'التنر والمخففات',
      nameEn: 'Thinners',
      slug: 'thinners',
      descriptionAr: 'تنر ومخففات صناعية مخصصة لأنظمة الدهانات والطلاء المختلفة.',
      image: '/images/cat-thinners.png',
      displayOrder: 3,
      isActive: true,
    },
    {
      nameAr: 'الدهانات',
      nameEn: 'Paints',
      slug: 'paints',
      descriptionAr: 'دهانات صناعية ووقائية وطلاءات عالية الاعتمادية للأسطح والمنشآت.',
      image: '/images/cat-paints.png',
      displayOrder: 4,
      isActive: true,
    },
    {
      nameAr: 'الزيوت',
      nameEn: 'Oils',
      slug: 'oils',
      descriptionAr: 'زيوت صناعية ومعدنية مخصصة لتشغيل وحماية المعدات والآلات.',
      image: '/images/cat-oils.png',
      displayOrder: 5,
      isActive: true,
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categoriesData) {
    const doc = await Category.findOneAndUpdate({ slug: cat.slug }, { $setOnInsert: cat }, { upsert: true, new: true });
    categoryMap.set(cat.slug, String(doc._id));
  }

  // 4. Sample Brand
  const mgdBrand = await Brand.findOneAndUpdate(
    { slug: 'mgd-supply' },
    {
      $setOnInsert: {
        nameAr: 'MGD للتوريدات الصناعية (نموذج)',
        nameEn: 'MGD Industrial Supply (Sample)',
        slug: 'mgd-supply',
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // 5. Editable Sample Products (Clearly labeled as sample records)
  const existingProductsCount = await Product.countDocuments();
  if (existingProductsCount === 0) {
    const sampleProducts = [
      {
        nameAr: 'مذيب صناعي — نموذج منتج (قابل للتعديل)',
        nameEn: 'Industrial Solvent — Sample Product',
        slug: 'sample-industrial-solvent-01',
        sku: 'MGD-SOL-001',
        descriptionAr:
          'سجل منتج تجريبي لقسم المذيبات. يرجى تحديث الاسم والوصف والمواصفات الفنية المعتمدة من لوحة التحكم قبل النشر الفعلي.',
        descriptionEn: 'Editable sample record for the Solvents category.',
        category: categoryMap.get('solvents'),
        brand: mgdBrand._id,
        images: [{ url: '/images/cat-solvents.png', alt: 'نموذج منتج مذيب صناعي', isMain: true }],
        specifications: [
          { keyAr: 'الحالة الفيزيائية', valueAr: 'سائل (نموذج قابل للتعديل)' },
          { keyAr: 'الاستخدام', valueAr: 'تطبيقات صناعية متعددة' },
        ],
        packagingOptions: [
          { labelAr: 'جركن 20 لتر', unit: 'جركن', minOrderQty: 2 },
          { labelAr: 'برميل 200 لتر', unit: 'برميل', minOrderQty: 1 },
        ],
        unit: 'جركن 20 لتر',
        minimumOrderQuantity: 2,
        pricingMode: 'quotation',
        availability: 'in_stock',
        showAvailability: true,
        safetyInfoAr: 'يرجى مراجعة نشرة السلامة المعتمدة وتحديث إرشادات التداول والتخزين من لوحة التحكم.',
        isActive: true,
        isFeatured: true,
      },
      {
        nameAr: 'مادة كيميائية صناعية — نموذج منتج (قابل للتعديل)',
        nameEn: 'Industrial Chemical — Sample Product',
        slug: 'sample-industrial-chemical-01',
        sku: 'MGD-CHM-001',
        descriptionAr:
          'سجل منتج تجريبي لقسم المواد الكيميائية. يمكن للمسؤول تعديل كافة البيانات الفنية وإرفاق مستندات TDS و SDS.',
        descriptionEn: 'Editable sample record for the Chemicals category.',
        category: categoryMap.get('chemicals'),
        brand: mgdBrand._id,
        images: [{ url: '/images/cat-chemicals.png', alt: 'نموذج مادة كيميائية', isMain: true }],
        specifications: [{ keyAr: 'التصنيف', valueAr: 'خامات كيميائية صناعية (نموذج)' }],
        packagingOptions: [
          { labelAr: 'شيكارة 25 كجم', unit: 'شيكارة', minOrderQty: 5 },
          { labelAr: 'برميل 200 كجم', unit: 'برميل', minOrderQty: 1 },
        ],
        unit: 'شيكارة 25 كجم',
        minimumOrderQuantity: 5,
        pricingMode: 'quotation',
        availability: 'in_stock',
        showAvailability: true,
        isActive: true,
        isFeatured: true,
      },
      {
        nameAr: 'تنر صناعي — نموذج منتج (قابل للتعديل)',
        nameEn: 'Industrial Thinner — Sample Product',
        slug: 'sample-industrial-thinner-01',
        sku: 'MGD-THN-001',
        descriptionAr:
          'سجل منتج تجريبي لقسم التنر والمخففات. قابل للتعديل الكامل من لوحة التحكم لإضافة التركيبة المعتمدة وأحجام العبوات.',
        descriptionEn: 'Editable sample record for the Thinners category.',
        category: categoryMap.get('thinners'),
        brand: mgdBrand._id,
        images: [{ url: '/images/cat-thinners.png', alt: 'نموذج تنر صناعي', isMain: true }],
        specifications: [{ keyAr: 'التطبيق', valueAr: 'تخفيف الدهانات الصناعية (نموذج)' }],
        packagingOptions: [
          { labelAr: 'جالون 18 لتر', unit: 'جالون', minOrderQty: 4 },
          { labelAr: 'برميل 200 لتر', unit: 'برميل', minOrderQty: 1 },
        ],
        unit: 'جالون 18 لتر',
        minimumOrderQuantity: 4,
        pricingMode: 'quotation',
        availability: 'in_stock',
        showAvailability: true,
        isActive: true,
        isFeatured: true,
      },
      {
        nameAr: 'دهان صناعي وقائي — نموذج منتج (قابل للتعديل)',
        nameEn: 'Protective Industrial Paint — Sample Product',
        slug: 'sample-industrial-paint-01',
        sku: 'MGD-PNT-001',
        descriptionAr:
          'سجل منتج تجريبي لقسم الدهانات. يمكن للمسؤول إضافة الألوان المتاحة والمواصفات الفنية من لوحة التحكم.',
        descriptionEn: 'Editable sample record for the Paints category.',
        category: categoryMap.get('paints'),
        brand: mgdBrand._id,
        images: [{ url: '/images/cat-paints.png', alt: 'نموذج دهان صناعي', isMain: true }],
        specifications: [{ keyAr: 'النوع', valueAr: 'طلاء صناعي (نموذج)' }],
        packagingOptions: [
          { labelAr: 'بستلة 20 كجم', unit: 'بستلة', minOrderQty: 2 },
        ],
        unit: 'بستلة 20 كجم',
        minimumOrderQuantity: 2,
        pricingMode: 'quotation',
        availability: 'upon_request',
        showAvailability: true,
        isActive: true,
        isFeatured: true,
      },
      {
        nameAr: 'زيت صناعي — نموذج منتج (قابل للتعديل)',
        nameEn: 'Industrial Oil — Sample Product',
        slug: 'sample-industrial-oil-01',
        sku: 'MGD-OIL-001',
        descriptionAr:
          'سجل منتج تجريبي لقسم الزيوت. يرجى تعديل درجة اللزوجة والمواصفات الفنية المعتمدة من لوحة التحكم.',
        descriptionEn: 'Editable sample record for the Oils category.',
        category: categoryMap.get('oils'),
        brand: mgdBrand._id,
        images: [{ url: '/images/cat-oils.png', alt: 'نموذج زيت صناعي', isMain: true }],
        specifications: [{ keyAr: 'التصنيف', valueAr: 'زيوت معدات صناعية (نموذج)' }],
        packagingOptions: [
          { labelAr: 'جركن 20 لتر', unit: 'جركن', minOrderQty: 2 },
          { labelAr: 'برميل 208 لتر', unit: 'برميل', minOrderQty: 1 },
        ],
        unit: 'جركن 20 لتر',
        minimumOrderQuantity: 2,
        pricingMode: 'quotation',
        availability: 'in_stock',
        showAvailability: true,
        isActive: true,
        isFeatured: true,
      },
    ];

    await Product.insertMany(sampleProducts);
    console.log('Seeded 5 editable sample products.');
  }

  console.log('Database seeding completed.');
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
