import React from 'react';
import { Link } from 'react-router-dom';
import { useWebsiteSettings } from '../../hooks/useSettings';

const PageDisabledNotice: React.FC = () => (
  <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
    <h1 className="text-2xl font-bold text-[#202B25]">هذه الصفحة غير متاحة حالياً</h1>
    <p className="text-sm text-[#758078]">تم إخفاء هذه الصفحة مؤقتاً من قبل إدارة الموقع.</p>
    <Link to="/" className="inline-block px-6 py-3 rounded-lg bg-[#145333] text-white font-semibold text-sm">
      العودة إلى الرئيسية
    </Link>
  </div>
);

export const AboutPage: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  if (settings?.pagesVisibility?.about === false) return <PageDisabledNotice />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="bg-white border border-[#E3E9E4] rounded-xl p-8 space-y-5">
        <span className="text-xs font-bold text-[#145333] bg-[#EAF2ED] px-3 py-1 rounded">
          من نحن
        </span>
        <h1 className="text-3xl font-bold text-[#202B25]">
          {settings?.aboutTitleAr || 'عن MGD للكيماويات والمذيبات'}
        </h1>
        <p className="text-base text-[#758078] leading-relaxed whitespace-pre-line">
          {settings?.aboutDescriptionAr}
        </p>

        <div className="pt-4">
          <Link
            to="/products"
            className="inline-block px-6 py-3 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
          >
            استعرض كتالوج المنتجات
          </Link>
        </div>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  if (settings?.pagesVisibility?.faq === false) return <PageDisabledNotice />;

  const faqs = settings?.faqItems && settings.faqItems.length > 0
    ? settings.faqItems
    : [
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
      ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-[#202B25]">الأسئلة الشائعة</h1>
      <div className="space-y-4">
        {faqs.map((item, idx) => (
          <div key={idx} className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-2">
            <h2 className="text-base font-bold text-[#145333]">{item.questionAr}</h2>
            <p className="text-sm text-[#758078] leading-relaxed whitespace-pre-line">{item.answerAr}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  if (settings?.pagesVisibility?.privacyPolicy === false) return <PageDisabledNotice />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-[#E3E9E4] rounded-xl p-8 space-y-4">
        <h1 className="text-2xl font-bold text-[#202B25]">سياسة الخصوصية</h1>
        <p className="text-sm text-[#758078] leading-relaxed whitespace-pre-line">
          {settings?.privacyPolicyAr ||
            'تلتزم شركة MGD Chemicals & Solvents بحماية بيانات العملاء والشركات المسجلة عند طلب عروض الأسعار أو التواصل معنا.'}
        </p>
      </div>
    </div>
  );
};

export const TermsPage: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  if (settings?.pagesVisibility?.terms === false) return <PageDisabledNotice />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-[#E3E9E4] rounded-xl p-8 space-y-4">
        <h1 className="text-2xl font-bold text-[#202B25]">الشروط والأحكام</h1>
        <p className="text-sm text-[#758078] leading-relaxed whitespace-pre-line">
          {settings?.termsAr ||
            'جميع طلبات عروض الأسعار المقدمة عبر الموقع تخضع لتأكيد التوافر الفعلي والأسعار المعتمدة من فريق المبيعات في MGD Chemicals & Solvents.'}
        </p>
      </div>
    </div>
  );
};

export const NotFoundPage: React.FC = () => (
  <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
    <div className="text-6xl font-extrabold text-[#145333] ltr-num">404</div>
    <h1 className="text-2xl font-bold text-[#202B25]">الصفحة غير موجودة</h1>
    <p className="text-sm text-[#758078]">عذراً، الصفحة التي تبحث عنها غير متاحة أو تم نقلها.</p>
    <Link
      to="/"
      className="inline-block px-6 py-3 rounded-lg bg-[#145333] text-white font-semibold text-sm"
    >
      العودة إلى الرئيسية
    </Link>
  </div>
);
