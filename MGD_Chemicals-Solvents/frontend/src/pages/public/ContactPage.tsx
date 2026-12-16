import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Clock, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { useWebsiteSettings } from '../../hooks/useSettings';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../api/client';

const contactSchema = z.object({
  fullName: z.string().min(2, 'الاسم بالكامل مطلوب'),
  phone: z.string().min(8, 'رقم الهاتف مطلوب'),
  email: z.string().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')),
  companyName: z.string().optional(),
  subject: z.string().min(2, 'الموضوع مطلوب'),
  message: z.string().min(5, 'الرسالة مطلوبة'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export const ContactPage: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  const { showToast } = useToast();
  const [sending, setSending] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSending(true);
    try {
      await apiRequest('/public/contact', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      showToast('تم إرسال رسالتك بنجاح. سيتواصل معك فريقنا قريباً.');
      reset();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إرسال الرسالة', 'error');
    } finally {
      setSending(false);
    }
  };

  const whatsappUrl = `https://wa.me/${(settings?.whatsappNumber || '201000000000').replace(/\D/g, '')}`;

  if (settings?.pagesVisibility?.contact === false) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#202B25]">صفحة تواصل معنا غير متاحة حالياً</h1>
        <p className="text-sm text-[#758078]">يمكنك التواصل معنا مباشرة عبر واتساب.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div>
        <h1 className="text-3xl font-bold text-[#202B25]">تواصل معنا</h1>
        <p className="text-sm text-[#758078] mt-1">
          فريق المبيعات والدعم الفني جاهز للرد على استفساراتكم وتجهيز عروض الأسعار
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#202B25]">بيانات التواصل المباشر</h2>

            <div className="space-y-4 text-sm">
              {settings?.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#145333] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#758078]">الهاتف</div>
                    <a href={`tel:${settings.phone}`} className="font-semibold text-[#202B25] ltr-num">
                      {settings.phone}
                    </a>
                  </div>
                </div>
              )}

              {settings?.email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#145333] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#758078]">البريد الإلكتروني</div>
                    <a href={`mailto:${settings.email}`} className="font-semibold text-[#202B25] ltr-num">
                      {settings.email}
                    </a>
                  </div>
                </div>
              )}

              {settings?.addressAr && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#145333] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#758078]">العنوان</div>
                    <div className="font-semibold text-[#202B25]">{settings.addressAr}</div>
                  </div>
                </div>
              )}

              {settings?.workingHoursAr && (
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#145333] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#758078]">ساعات العمل</div>
                    <div className="font-semibold text-[#202B25]">{settings.workingHoursAr}</div>
                  </div>
                </div>
              )}
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تواصل فوري عبر واتساب</span>
            </a>

            {settings?.googleMapsUrl && (
              <a
                href={settings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center text-xs font-semibold text-[#145333] hover:underline"
              >
                عرض الموقع على خرائط جوجل
              </a>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E3E9E4] rounded-xl p-6 sm:p-8">
          <h2 className="text-lg font-bold text-[#202B25] mb-5">أرسل لنا رسالة</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">الاسم بالكامل *</label>
                <input
                  {...register('fullName')}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm"
                />
                {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">رقم الهاتف *</label>
                <input
                  {...register('phone')}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
                />
                {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">الشركة (اختياري)</label>
                <input
                  {...register('companyName')}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">البريد الإلكتروني (اختياري)</label>
                <input
                  {...register('email')}
                  type="email"
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
                />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">الموضوع *</label>
              <input
                {...register('subject')}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm"
              />
              {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">الرسالة *</label>
              <textarea
                rows={4}
                {...register('message')}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm"
              />
              {errors.message && <p className="text-xs text-red-600 mt-1">{errors.message.message}</p>}
            </div>

            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'جاري الإرسال...' : 'إرسال الرسالة'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
