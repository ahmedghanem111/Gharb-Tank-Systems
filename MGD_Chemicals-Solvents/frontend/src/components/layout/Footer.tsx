import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone, Clock } from 'lucide-react';
import { usePublicCategories, useWebsiteSettings } from '../../hooks/useSettings';

export const Footer: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  const { data: categories } = usePublicCategories();

  const whatsappUrl = `https://wa.me/${(settings?.whatsappNumber || '201000000000').replace(/\D/g, '')}`;

  return (
    <footer className="bg-[#0D3828] text-white mt-16 border-t border-[#145333]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-4">
            <div className="inline-block bg-white px-3 py-2 rounded-lg">
              <img
                src={settings?.logoUrl || '/images/mgd-logo.png'}
                alt="MGD Chemicals & Solvents"
                className="h-10 w-auto object-contain"
              />
            </div>
            <p className="text-sm text-emerald-100/85 leading-relaxed">
              {settings?.footerDescriptionAr ||
                'شريكك الموثوق لتوريد المذيبات الصناعية والمواد الكيميائية والتنر والدهانات والزيوت.'}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-base font-bold mb-4 text-white">روابط سريعة</h3>
            <ul className="space-y-2.5 text-sm text-emerald-100/85">
              <li>
                <Link to="/" className="hover:text-white transition">
                  الرئيسية
                </Link>
              </li>
              <li>
                <Link to="/products" className="hover:text-white transition">
                  جميع المنتجات
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-white transition">
                  سلة طلب عرض السعر
                </Link>
              </li>
              {settings?.pagesVisibility?.about !== false && (
                <li>
                  <Link to="/about" className="hover:text-white transition">
                    عن الشركة
                  </Link>
                </li>
              )}
              {settings?.pagesVisibility?.faq !== false && (
                <li>
                  <Link to="/faq" className="hover:text-white transition">
                    الأسئلة الشائعة
                  </Link>
                </li>
              )}
              {settings?.pagesVisibility?.contact !== false && (
                <li>
                  <Link to="/contact" className="hover:text-white transition">
                    تواصل معنا
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-base font-bold mb-4 text-white">أقسام المنتجات</h3>
            <ul className="space-y-2.5 text-sm text-emerald-100/85">
              {categories?.map((cat) => (
                <li key={cat._id}>
                  <Link to={`/categories/${cat.slug}`} className="hover:text-white transition">
                    {cat.nameAr}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-base font-bold mb-4 text-white">معلومات التواصل</h3>
            <ul className="space-y-3 text-sm text-emerald-100/85">
              {settings?.phone && (
                <li className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 mt-0.5 shrink-0 text-emerald-300" />
                  <a href={`tel:${settings.phone}`} className="ltr-num hover:text-white">
                    {settings.phone}
                  </a>
                </li>
              )}
              {settings?.email && (
                <li className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 mt-0.5 shrink-0 text-emerald-300" />
                  <a href={`mailto:${settings.email}`} className="ltr-num hover:text-white">
                    {settings.email}
                  </a>
                </li>
              )}
              {settings?.addressAr && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-emerald-300" />
                  <span>{settings.addressAr}</span>
                </li>
              )}
              {settings?.workingHoursAr && (
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 mt-0.5 shrink-0 text-emerald-300" />
                  <span>{settings.workingHoursAr}</span>
                </li>
              )}
              <li>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-1 px-3.5 py-2 rounded-lg bg-[#145333] hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>تواصل عبر واتساب</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-emerald-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-200/75">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <p>© {new Date().getFullYear()} {settings?.companyNameEn || 'MGD Chemicals & Solvents'}. جميع الحقوق محفوظة.</p>
            <span className="hidden sm:inline text-emerald-700">|</span>
            <p className="inline-flex items-center gap-2">
              <span>تم التطوير بواسطة</span>
              <a
                href="https://gharb-tank.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center hover:opacity-85 transition"
                title="Gharb Tank"
              >
                <img
                  src="/images/gharb-tank-logo.png"
                  alt="Gharb Tank"
                  className="h-5 w-auto object-contain"
                />
              </a>
            </p>
          </div>
          <div className="flex items-center gap-4">
            {settings?.pagesVisibility?.privacyPolicy !== false && (
              <Link to="/privacy-policy" className="hover:text-white">
                سياسة الخصوصية
              </Link>
            )}
            {settings?.pagesVisibility?.terms !== false && (
              <Link to="/terms" className="hover:text-white">
                الشروط والأحكام
              </Link>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
