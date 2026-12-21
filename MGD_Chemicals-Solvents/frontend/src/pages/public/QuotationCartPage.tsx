import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useQuotationCart } from '../../context/QuotationCartContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../api/client';
import { QuotationRecord } from '../../types';
import { CustomSelect } from '../../components/ui/CustomSelect';

const customerFormSchema = z.object({
  fullName: z.string().min(2, 'يرجى إدخال الاسم بالكامل'),
  phone: z.string().min(8, 'يرجى إدخال رقم هاتف صحيح'),
  companyName: z.string().optional(),
  email: z.string().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')),
  governorate: z.string().optional(),
  address: z.string().optional(),
  generalNotes: z.string().optional(),
});

type CustomerFormValues = z.infer<typeof customerFormSchema>;

interface SubmittedResult {
  quotationNumber: string;
  quotation: QuotationRecord;
  whatsappUrl: string;
  whatsappMessage: string;
}

export const QuotationCartPage: React.FC = () => {
  const {
    items,
    generalNotes,
    setGeneralNotes,
    updateQuantity,
    updatePackaging,
    updateProductNotes,
    removeItem,
    clearCart,
  } = useQuotationCart();
  const { showToast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedResult | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { generalNotes },
  });

  const onSubmit = async (values: CustomerFormValues) => {
    if (items.length === 0) {
      showToast('سلة طلب عرض السعر فارغة', 'error');
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    try {
      const payload = {
        customer: {
          fullName: values.fullName,
          phone: values.phone,
          companyName: values.companyName || '',
          email: values.email || '',
          governorate: values.governorate || '',
          address: values.address || '',
        },
        items: items.map((item) => ({
          productId: item.productId,
          packagingOption: item.packagingOption,
          unit: item.unit,
          quantity: item.quantity,
          productNotes: item.productNotes || '',
        })),
        generalNotes: values.generalNotes || generalNotes || '',
      };

      const res = await apiRequest<{ success: boolean; data: SubmittedResult }>('/public/quotations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setSubmitted(res.data);
      clearCart();
      showToast('تم حفظ طلب عرض السعر بنجاح! يمكنك المتابعة عبر واتساب الآن.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال الطلب';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Confirmation Screen after saving to DB
  if (submitted) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#145333]">
            <CheckCircle2 className="w-9 h-9 shrink-0" />
            <div>
              <h1 className="text-2xl font-bold text-[#202B25]">تم تسجيل طلب عرض السعر بنجاح</h1>
              <p className="text-sm text-[#758078]">
                رقم المرجع: <strong className="text-[#145333] ltr-num">{submitted.quotationNumber}</strong>
              </p>
            </div>
          </div>

          <div className="bg-[#EAF2ED] border border-[#145333]/20 rounded-lg p-4 text-sm text-[#0D3828]">
            يرجى الضغط على زر <strong>"إرسال الطلب عبر واتساب الآن"</strong> أدناه لإرسال تفاصيل الطلب مباشرة إلى فريق المبيعات وتأكيد التوافر والأسعار.
          </div>

          <div className="border border-[#E3E9E4] rounded-lg p-4 space-y-3 text-sm">
            <h2 className="font-bold text-[#202B25]">بيانات العميل</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#758078]">
              <div>الاسم: <strong className="text-[#202B25]">{submitted.quotation.customerSnapshot.fullName}</strong></div>
              <div>الهاتف: <strong className="text-[#202B25] ltr-num">{submitted.quotation.customerSnapshot.phone}</strong></div>
              {submitted.quotation.customerSnapshot.companyName && (
                <div>الشركة: <strong className="text-[#202B25]">{submitted.quotation.customerSnapshot.companyName}</strong></div>
              )}
            </div>
          </div>

          <div className="border border-[#E3E9E4] rounded-lg p-4 space-y-3 text-sm">
            <h2 className="font-bold text-[#202B25]">المنتجات المطلوبة ({submitted.quotation.items.length})</h2>
            <ul className="divide-y divide-[#E3E9E4]">
              {submitted.quotation.items.map((item, idx) => (
                <li key={idx} className="py-2.5 flex flex-wrap justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#202B25]">{item.productSnapshot.nameAr}</div>
                    <div className="text-xs text-[#758078] ltr-num">SKU: {item.productSnapshot.sku}</div>
                  </div>
                  <div className="text-left">
                    <span className="font-bold text-[#145333]">{item.quantity}</span> × {item.packagingOption}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <a
              href={submitted.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
            >
              <MessageCircle className="w-5 h-5" />
              <span>إرسال الطلب عبر واتساب الآن</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            <Link
              to="/products"
              className="inline-flex items-center justify-center px-5 py-3.5 rounded-lg border border-[#E3E9E4] text-sm font-semibold text-[#202B25] hover:bg-[#F5F7F5]"
            >
              تصفح المزيد من المنتجات
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202B25]">سلة طلب عرض السعر</h1>
          <p className="text-sm text-[#758078] mt-1">
            راجع المنتجات والكميات المطلوبة ثم أرسل طلبك عبر واتساب
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearCart();
              showToast('تم إفراغ سلة التسعير', 'info');
            }}
            className="text-xs font-semibold text-red-600 hover:underline"
          >
            إفراغ السلة
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-[#E3E9E4] rounded-xl p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#EAF2ED] text-[#145333] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#202B25]">سلة طلب عرض السعر فارغة</h2>
          <p className="text-sm text-[#758078] max-w-md mx-auto">
            تصفح أقسام المذيبات والمواد الكيميائية والتنر والدهانات والزيوت وأضف المنتجات التي تحتاجها لطلب عرض سعر.
          </p>
          <Link
            to="/products"
            className="inline-block px-6 py-3 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white text-sm font-bold transition"
          >
            استعرض المنتجات
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E3E9E4] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4"
              >
                <Link to={`/products/${item.slug}/${item.productId}`} className="w-full sm:w-28 h-28 rounded-lg overflow-hidden bg-[#F5F7F5] shrink-0">
                  <img src={item.image} alt={item.nameAr} className="w-full h-full object-cover" />
                </Link>

                <div className="flex-1 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/products/${item.slug}/${item.productId}`} className="text-base font-bold text-[#202B25] hover:text-[#145333]">
                        {item.nameAr}
                      </Link>
                      {item.nameEn && <p className="text-xs text-[#758078] ltr-num">{item.nameEn}</p>}
                      <p className="text-xs text-[#758078] ltr-num mt-0.5">SKU: {item.sku}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                      aria-label="حذف المنتج"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#758078] mb-1">حجم العبوة / الوحدة</label>
                      <CustomSelect
                        size="sm"
                        value={item.packagingOption}
                        onChange={(val) => {
                          const found = item.availablePackaging.find((p) => p.labelAr === val);
                          if (found) {
                            updatePackaging(item.id, found.labelAr, found.unit, found.minOrderQty);
                          }
                        }}
                        options={item.availablePackaging.map((pkg) => ({
                          value: pkg.labelAr,
                          label: pkg.labelAr,
                        }))}
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#758078] mb-1">
                        الكمية (الحد الأدنى: {item.minOrderQty})
                      </label>
                      <div className="flex items-center border border-[#E3E9E4] rounded-lg overflow-hidden w-fit">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="p-2 bg-[#F5F7F5] hover:bg-[#EAF2ED]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={item.minOrderQty}
                          value={item.quantity}
                          onChange={(e) =>
                            updateQuantity(item.id, parseInt(e.target.value || String(item.minOrderQty), 10))
                          }
                          className="w-16 text-center py-1.5 text-sm font-bold ltr-num"
                        />
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="p-2 bg-[#F5F7F5] hover:bg-[#EAF2ED]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={item.productNotes}
                      onChange={(e) => updateProductNotes(item.id, e.target.value)}
                      placeholder="ملاحظات على هذا المنتج (اختياري)..."
                      className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}

            <div className="bg-white border border-[#E3E9E4] rounded-xl p-4">
              <label className="block text-sm font-semibold text-[#202B25] mb-2">
                ملاحظات عامة على طلب عرض السعر (اختياري)
              </label>
              <textarea
                rows={3}
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="مثال: مواعيد التوريد المطلوبة، شروط التعبئة، أو أي استفسارات أخرى..."
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-3 text-sm"
              />
            </div>

            <div>
              <Link to="/products" className="text-sm font-semibold text-[#145333] hover:underline">
                + إضافة منتجات أخرى
              </Link>
            </div>
          </div>

          {/* Summary & Customer Quotation Form */}
          <div className="lg:col-span-4">
            <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 sticky top-24 space-y-5">
              <h2 className="text-lg font-bold text-[#202B25]">ملخص طلب التسعير</h2>
              <div className="space-y-2 text-sm border-b border-[#E3E9E4] pb-4">
                <div className="flex justify-between">
                  <span className="text-[#758078]">عدد الأصناف:</span>
                  <strong className="text-[#202B25]">{items.length}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#758078]">التسعير:</span>
                  <strong className="text-[#145333]">حسب عرض السعر</strong>
                </div>
              </div>

              {!showForm ? (
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="w-full py-3.5 px-4 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
                >
                  استكمال طلب عرض السعر
                </button>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#202B25] mb-1">
                      الاسم بالكامل <span className="text-red-600">*</span>
                    </label>
                    <input
                      {...register('fullName')}
                      className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
                      placeholder="الاسم الثلاثي"
                    />
                    {errors.fullName && (
                      <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#202B25] mb-1">
                      رقم الهاتف / واتساب <span className="text-red-600">*</span>
                    </label>
                    <input
                      {...register('phone')}
                      className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm ltr-num"
                      placeholder="01XXXXXXXXX"
                    />
                    {errors.phone && (
                      <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#202B25] mb-1">اسم الشركة (اختياري)</label>
                    <input
                      {...register('companyName')}
                      className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
                      placeholder="اسم المصنع أو الشركة"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#202B25] mb-1">البريد الإلكتروني (اختياري)</label>
                    <input
                      {...register('email')}
                      type="email"
                      className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm ltr-num"
                      placeholder="name@company.com"
                    />
                    {errors.email && (
                      <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#202B25] mb-1">المحافظة</label>
                      <input
                        {...register('governorate')}
                        className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#202B25] mb-1">العنوان</label>
                      <input
                        {...register('address')}
                        className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-lg bg-[#145333] hover:bg-[#0D3828] disabled:opacity-60 text-white font-bold text-sm transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{submitting ? 'جاري حفظ الطلب...' : 'إرسال طلب عرض السعر عبر واتساب'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
