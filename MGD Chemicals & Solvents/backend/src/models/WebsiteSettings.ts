import mongoose, { Document, Schema } from 'mongoose';

export interface IWhyChooseUsItem {
  titleAr: string;
  descriptionAr: string;
  icon: string;
}

export interface IFaqItem {
  questionAr: string;
  answerAr: string;
}

export interface IWebsiteSettings extends Document {
  key: string;
  companyNameAr: string;
  companyNameEn: string;
  logoUrl: string;
  faviconUrl: string;
  whatsappNumber: string;
  phone: string;
  email: string;
  addressAr: string;
  workingHoursAr: string;
  googleMapsUrl: string;
  socialLinks: {
    facebook?: string;
    linkedin?: string;
    instagram?: string;
    youtube?: string;
  };
  pagesVisibility: {
    about: boolean;
    faq: boolean;
    contact: boolean;
    privacyPolicy: boolean;
    terms: boolean;
    floatingWhatsapp: boolean;
    searchBar: boolean;
  };
  sectionsVisibility: {
    hero: boolean;
    categories: boolean;
    featuredProducts: boolean;
    whyChooseUs: boolean;
    about: boolean;
    cta: boolean;
  };
  heroTitleAr: string;
  heroSubtitleAr: string;
  heroPrimaryCtaAr: string;
  heroSecondaryCtaAr: string;
  heroImage: string;
  categoriesTitleAr: string;
  categoriesSubtitleAr: string;
  featuredTitleAr: string;
  featuredSubtitleAr: string;
  whyChooseUsTitleAr: string;
  whyChooseUsSubtitleAr: string;
  whyChooseUs: IWhyChooseUsItem[];
  aboutTitleAr: string;
  aboutDescriptionAr: string;
  ctaTitleAr: string;
  ctaSubtitleAr: string;
  ctaButtonAr: string;
  faqItems: IFaqItem[];
  privacyPolicyAr: string;
  termsAr: string;
  footerDescriptionAr: string;
  seoDefaultTitle: string;
  seoDefaultDescription: string;
  updatedAt: Date;
}

const defaultFaqItems: IFaqItem[] = [
  {
    questionAr: 'كيف يمكنني طلب عرض سعر لعدة منتجات في نفس الوقت؟',
    answerAr:
      'يمكنك تصفح المنتجات وإضافة كل منتج مع تحديد حجم العبوة والكمية المطلوبة إلى "سلة طلب عرض السعر"، ثم إدخال بياناتك وإرسال الطلب مباشرة عبر واتساب.',
  },
  {
    questionAr: 'هل يتم الدفع الإلكتروني عبر الموقع؟',
    answerAr:
      'لا، الموقع مخصص لتقديم طلبات عروض الأسعار (B2B). بعد إرسال الطلب عبر واتساب، يقوم فريق المبيعات بتأكيد التوافر وتقديم عرض السعر الرسمي.',
  },
  {
    questionAr: 'هل تتوفر نشرات البيانات الفنية (TDS) وبيانات السلامة (SDS)؟',
    answerAr:
      'نعم، في صفحة تفاصيل كل منتج تتوفر ملفات النشرات الفنية وبيانات السلامة المعتمدة للتحميل متى ما تم إرفاقها من قبل الإدارة.',
  },
];

const websiteSettingsSchema = new Schema<IWebsiteSettings>(
  {
    key: { type: String, default: 'main', unique: true },
    companyNameAr: { type: String, default: 'MGD للكيماويات والمذيبات' },
    companyNameEn: { type: String, default: 'MGD Chemicals & Solvents' },
    logoUrl: { type: String, default: '/images/mgd-logo.png' },
    faviconUrl: { type: String, default: '/images/mgd-logo.png' },
    whatsappNumber: { type: String, default: '201000000000' },
    phone: { type: String, default: '+20 100 000 0000' },
    email: { type: String, default: 'sales@mgd-chemicals.example.com' },
    addressAr: { type: String, default: 'المنطقة الصناعية — يرجى تحديث العنوان من لوحة التحكم' },
    workingHoursAr: { type: String, default: 'السبت - الخميس: 9:00 صباحاً - 5:00 مساءً' },
    googleMapsUrl: { type: String, default: '' },
    socialLinks: {
      facebook: { type: String, default: '' },
      linkedin: { type: String, default: '' },
      instagram: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    pagesVisibility: {
      about: { type: Boolean, default: true },
      faq: { type: Boolean, default: true },
      contact: { type: Boolean, default: true },
      privacyPolicy: { type: Boolean, default: true },
      terms: { type: Boolean, default: true },
      floatingWhatsapp: { type: Boolean, default: true },
      searchBar: { type: Boolean, default: true },
    },
    sectionsVisibility: {
      hero: { type: Boolean, default: true },
      categories: { type: Boolean, default: true },
      featuredProducts: { type: Boolean, default: true },
      whyChooseUs: { type: Boolean, default: true },
      about: { type: Boolean, default: true },
      cta: { type: Boolean, default: true },
    },
    heroTitleAr: { type: String, default: 'حلول كيميائية موثوقة تلبي احتياجات صناعتك' },
    heroSubtitleAr: {
      type: String,
      default:
        'نوفر مجموعة متنوعة من المذيبات والمواد الكيميائية والدهانات والزيوت بجودة موثوقة وحلول تناسب احتياجات مختلف القطاعات.',
    },
    heroPrimaryCtaAr: { type: String, default: 'استعرض منتجاتنا' },
    heroSecondaryCtaAr: { type: String, default: 'اطلب عرض سعر' },
    heroImage: { type: String, default: '/images/hero-industrial.png' },
    categoriesTitleAr: { type: String, default: 'أقسام المنتجات الرئيسية' },
    categoriesSubtitleAr: { type: String, default: 'تصفح خطوط التوريد الصناعية حسب التصنيف' },
    featuredTitleAr: { type: String, default: 'المنتجات المميزة' },
    featuredSubtitleAr: {
      type: String,
      default: 'أضف المنتجات المطلوبة إلى سلة التسعير وأرسل طلبك مباشرة عبر واتساب',
    },
    whyChooseUsTitleAr: { type: String, default: 'لماذا تختار MGD؟' },
    whyChooseUsSubtitleAr: {
      type: String,
      default: 'التزام بالمواصفات، مرونة في التعبئة والتوريد، وتواصل مباشر مع فريق المبيعات',
    },
    whyChooseUs: [
      {
        titleAr: { type: String, required: true },
        descriptionAr: { type: String, required: true },
        icon: { type: String, default: 'ShieldCheck' },
      },
    ],
    aboutTitleAr: { type: String, default: 'عن MGD للكيماويات والمذيبات' },
    aboutDescriptionAr: {
      type: String,
      default:
        'شركة متخصصة في توريد المذيبات الصناعية والمواد الكيميائية والتنر والدهانات والزيوت للقطاعات الصناعية والتجارية. يرجى تحديث نبذة الشركة من لوحة التحكم.',
    },
    ctaTitleAr: { type: String, default: 'هل تبحث عن منتج كيميائي معين؟' },
    ctaSubtitleAr: {
      type: String,
      default: 'تواصل معنا مباشرة لتأكيد التوافر والمواصفات والحصول على عرض سعر مخصص لاحتياجات مصنعك.',
    },
    ctaButtonAr: { type: String, default: 'تواصل معنا الآن' },
    faqItems: {
      type: [
        {
          questionAr: { type: String, required: true },
          answerAr: { type: String, required: true },
        },
      ],
      default: defaultFaqItems,
    },
    privacyPolicyAr: {
      type: String,
      default:
        'تلتزم شركة MGD Chemicals & Solvents بحماية بيانات العملاء والشركات المسجلة عند طلب عروض الأسعار أو التواصل معنا. تُستخدم البيانات المقدمة حصرياً لإعداد عروض الأسعار والتواصل التجاري المباشر، ولا يتم مشاركتها مع أطراف خارجية غير ذات صلة.',
    },
    termsAr: {
      type: String,
      default:
        'جميع طلبات عروض الأسعار المقدمة عبر الموقع تخضع لتأكيد التوافر الفعلي والأسعار المعتمدة من فريق المبيعات في MGD Chemicals & Solvents. لا يُعد إرسال طلب عرض السعر عبر الموقع أو واتساب عقد بيع ملزماً إلا بعد تأكيده رسمياً من قبل الشركة.',
    },
    footerDescriptionAr: {
      type: String,
      default: 'شريكك الموثوق لتوريد المذيبات الصناعية والمواد الكيميائية والتنر والدهانات والزيوت.',
    },
    seoDefaultTitle: {
      type: String,
      default: 'MGD للكيماويات والمذيبات | مورد المواد الكيميائية والمذيبات الصناعية',
    },
    seoDefaultDescription: {
      type: String,
      default:
        'توريد المذيبات الصناعية، المواد الكيميائية، التنر والمخففات، الدهانات، والزيوت للقطاع الصناعي والتجاري.',
    },
  },
  { timestamps: true }
);

export const WebsiteSettings = mongoose.model<IWebsiteSettings>(
  'WebsiteSettings',
  websiteSettingsSchema,
  'WebsiteSettings'
);
