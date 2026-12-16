import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  FileText,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Product } from '../../types';
import { usePublicCategories, useWebsiteSettings } from '../../hooks/useSettings';
import { ProductCard } from '../../components/products/ProductCard';

const iconMap: Record<string, React.ReactNode> = {
  ShieldCheck: <ShieldCheck className="w-6 h-6 text-[#145333]" />,
  PackageCheck: <PackageCheck className="w-6 h-6 text-[#145333]" />,
  MessageSquareCheck: <MessageSquare className="w-6 h-6 text-[#145333]" />,
  FileText: <FileText className="w-6 h-6 text-[#145333]" />,
};

export const HomePage: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  const { data: categories, isLoading: catsLoading } = usePublicCategories();

  const { data: featuredData, isLoading: prodLoading } = useQuery({
    queryKey: ['featured-products'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Product[] }>(
        '/public/products?featured=true&limit=8'
      );
      return res.data;
    },
  });

  const sec = settings?.sectionsVisibility;

  return (
    <div>
      {/* Hero Section */}
      {sec?.hero !== false && (
        <section className="relative bg-[#0D3828] text-white overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-25"
            style={{ backgroundImage: `url('${settings?.heroImage || '/images/hero-industrial.png'}')` }}
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
            <div className="max-w-3xl space-y-6">
              <span className="inline-block px-3.5 py-1 rounded bg-[#145333] border border-emerald-700 text-xs font-semibold tracking-wide text-emerald-100">
                {settings?.companyNameEn || 'MGD Chemicals & Solvents'}
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight">
                {settings?.heroTitleAr || 'حلول كيميائية موثوقة تلبي احتياجات صناعتك'}
              </h1>
              <p className="text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-2xl">
                {settings?.heroSubtitleAr ||
                  'نوفر مجموعة متنوعة من المذيبات والمواد الكيميائية والدهانات والزيوت بجودة موثوقة وحلول تناسب احتياجات مختلف القطاعات.'}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-white text-[#0D3828] hover:bg-[#EAF2ED] font-bold text-sm transition shadow-sm"
                >
                  <span>{settings?.heroPrimaryCtaAr || 'استعرض منتجاتنا'}</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <Link
                  to="/cart"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#145333] hover:bg-emerald-800 border border-emerald-600 text-white font-bold text-sm transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{settings?.heroSecondaryCtaAr || 'اطلب عرض سعر'}</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Product Categories Section */}
      {sec?.categories !== false && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202B25]">
                {settings?.categoriesTitleAr || 'أقسام المنتجات الرئيسية'}
              </h2>
              <p className="text-sm text-[#758078] mt-1">
                {settings?.categoriesSubtitleAr || 'تصفح خطوط التوريد الصناعية حسب التصنيف'}
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#145333] hover:underline"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          {catsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-60 bg-white border border-[#E3E9E4] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {categories?.map((cat) => (
                <Link
                  key={cat._id}
                  to={`/categories/${cat.slug}`}
                  className="group bg-white border border-[#E3E9E4] rounded-lg overflow-hidden hover:border-[#145333] transition shadow-2xs flex flex-col"
                >
                  <div className="h-40 bg-[#F5F7F5] overflow-hidden">
                    <img
                      src={cat.image || '/images/cat-chemicals.png'}
                      alt={cat.nameAr}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-[#202B25] group-hover:text-[#145333] transition">
                        {cat.nameAr}
                      </h3>
                      <p className="text-xs text-[#758078] ltr-num mt-0.5">{cat.nameEn}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145333] mt-3">
                      <span>تصفح القسم</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Featured Products */}
      {sec?.featuredProducts !== false && (
        <section className="bg-white border-y border-[#E3E9E4] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#202B25]">
                  {settings?.featuredTitleAr || 'المنتجات المميزة'}
                </h2>
                <p className="text-sm text-[#758078] mt-1">
                  {settings?.featuredSubtitleAr ||
                    'أضف المنتجات المطلوبة إلى سلة التسعير وأرسل طلبك مباشرة عبر واتساب'}
                </p>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#145333] hover:underline"
              >
                <span>كل المنتجات</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            {prodLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-80 bg-[#F5F7F5] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : featuredData && featuredData.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featuredData.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-sm text-[#758078]">
                لا توجد منتجات مميزة حالياً. يمكنك تصفح جميع المنتجات من الكتالوج.
              </div>
            )}
          </div>
        </section>
      )}

      {/* Why Choose MGD */}
      {sec?.whyChooseUs !== false && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#202B25]">
              {settings?.whyChooseUsTitleAr || 'لماذا تختار MGD؟'}
            </h2>
            <p className="text-sm text-[#758078] mt-2">
              {settings?.whyChooseUsSubtitleAr ||
                'التزام بالمواصفات، مرونة في التعبئة والتوريد، وتواصل مباشر مع فريق المبيعات'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(settings?.whyChooseUs || []).map((item, idx) => (
              <div key={idx} className="bg-white border border-[#E3E9E4] rounded-lg p-6 space-y-3">
                <div className="w-12 h-12 rounded-lg bg-[#EAF2ED] flex items-center justify-center">
                  {iconMap[item.icon] || <ShieldCheck className="w-6 h-6 text-[#145333]" />}
                </div>
                <h3 className="text-base font-bold text-[#202B25]">{item.titleAr}</h3>
                <p className="text-sm text-[#758078] leading-relaxed">{item.descriptionAr}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* About MGD Section */}
      {sec?.about !== false && (
        <section className="bg-white border-y border-[#E3E9E4] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-4">
              <span className="text-xs font-bold text-[#145333] bg-[#EAF2ED] px-3 py-1 rounded">
                نبذة عن الشركة
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202B25]">
                {settings?.aboutTitleAr || 'عن MGD للكيماويات والمذيبات'}
              </h2>
              <p className="text-sm sm:text-base text-[#758078] leading-relaxed">
                {settings?.aboutDescriptionAr}
              </p>
              <div className="pt-2">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#145333] text-[#145333] hover:bg-[#EAF2ED] font-semibold text-sm transition"
                >
                  <span>اعرف المزيد عنا</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="rounded-lg overflow-hidden border border-[#E3E9E4] bg-[#F5F7F5] h-72 sm:h-80">
              <img
                src="/images/hero-industrial.png"
                alt="MGD Chemicals & Solvents Facility"
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          </div>
        </section>
      )}

      {/* CTA Section */}
      {sec?.cta !== false && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="bg-[#145333] rounded-xl p-8 sm:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-right">
              <h2 className="text-2xl sm:text-3xl font-bold">
                {settings?.ctaTitleAr || 'هل تبحث عن منتج كيميائي معين؟'}
              </h2>
              <p className="text-sm sm:text-base text-emerald-100">
                {settings?.ctaSubtitleAr ||
                  'تواصل معنا مباشرة لتأكيد التوافر والمواصفات والحصول على عرض سعر مخصص لاحتياجات مصنعك.'}
              </p>
            </div>
            <Link
              to="/contact"
              className="shrink-0 inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-white text-[#0D3828] hover:bg-[#EAF2ED] font-bold text-sm transition"
            >
              <span>{settings?.ctaButtonAr || 'تواصل معنا الآن'}</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
};
