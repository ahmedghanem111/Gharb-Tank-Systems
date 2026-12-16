export interface Category {
  _id: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  descriptionAr: string;
  image: string;
  displayOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface Brand {
  _id: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  logo?: string;
  isActive: boolean;
}

export interface ProductImage {
  url: string;
  alt?: string;
  isMain: boolean;
}

export interface ProductSpec {
  keyAr: string;
  valueAr: string;
}

export interface PackagingOption {
  labelAr: string;
  unit: string;
  minOrderQty: number;
}

export interface DocumentAttachment {
  title: string;
  url: string;
}

export interface Product {
  _id: string;
  nameAr: string;
  nameEn?: string;
  slug: string;
  sku: string;
  descriptionAr: string;
  descriptionEn?: string;
  category: Category;
  brand?: Brand;
  images: ProductImage[];
  specifications: ProductSpec[];
  packagingOptions: PackagingOption[];
  unit: string;
  minimumOrderQuantity: number;
  pricingMode: 'quotation' | 'public';
  price?: number;
  currency: string;
  availability: 'in_stock' | 'upon_request' | 'out_of_stock';
  showAvailability: boolean;
  safetyInfoAr?: string;
  technicalDocuments: DocumentAttachment[];
  safetyDocuments: DocumentAttachment[];
  isActive: boolean;
  isFeatured: boolean;
  seoTitle?: string;
  seoDescription?: string;
}

export interface WebsiteSettings {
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
  pagesVisibility?: {
    about: boolean;
    faq: boolean;
    contact: boolean;
    privacyPolicy: boolean;
    terms: boolean;
    floatingWhatsapp: boolean;
    searchBar: boolean;
  };
  sectionsVisibility?: {
    hero: boolean;
    categories: boolean;
    featuredProducts: boolean;
    whyChooseUs: boolean;
    about: boolean;
    cta: boolean;
  };
  heroTitleAr: string;
  heroSubtitleAr: string;
  heroPrimaryCtaAr?: string;
  heroSecondaryCtaAr?: string;
  heroImage: string;
  categoriesTitleAr?: string;
  categoriesSubtitleAr?: string;
  featuredTitleAr?: string;
  featuredSubtitleAr?: string;
  whyChooseUsTitleAr?: string;
  whyChooseUsSubtitleAr?: string;
  whyChooseUs: Array<{
    titleAr: string;
    descriptionAr: string;
    icon: string;
  }>;
  aboutTitleAr: string;
  aboutDescriptionAr: string;
  ctaTitleAr?: string;
  ctaSubtitleAr?: string;
  ctaButtonAr?: string;
  faqItems?: Array<{
    questionAr: string;
    answerAr: string;
  }>;
  privacyPolicyAr?: string;
  termsAr?: string;
  footerDescriptionAr: string;
  seoDefaultTitle: string;
  seoDefaultDescription: string;
}

export interface CartItem {
  id: string; // productId + packagingOption
  productId: string;
  slug: string;
  nameAr: string;
  nameEn?: string;
  sku: string;
  image: string;
  packagingOption: string;
  unit: string;
  minOrderQty: number;
  quantity: number;
  availablePackaging: PackagingOption[];
  productNotes: string;
  pricingMode: 'quotation' | 'public';
  price?: number;
  currency?: string;
}

export type QuotationStatus =
  | 'new'
  | 'awaiting_whatsapp'
  | 'under_review'
  | 'quotation_sent'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export interface QuotationRecord {
  _id: string;
  quotationNumber: string;
  customerSnapshot: {
    fullName: string;
    phone: string;
    companyName?: string;
    email?: string;
    governorate?: string;
    address?: string;
  };
  items: Array<{
    product: string;
    productSnapshot: {
      nameAr: string;
      nameEn?: string;
      sku: string;
      image?: string;
    };
    packagingOption: string;
    unit: string;
    quantity: number;
    productNotes?: string;
  }>;
  generalNotes?: string;
  status: QuotationStatus;
  internalNotes?: string;
  statusHistory: Array<{
    status: QuotationStatus;
    note?: string;
    changedByName?: string;
    changedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserRecord {
  _id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'admin' | 'product_manager' | 'sales_manager';
  isActive: boolean;
  lastLoginAt?: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
